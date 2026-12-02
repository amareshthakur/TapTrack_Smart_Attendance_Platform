package api

import (
	"fmt"
	"net/http"
	"time"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/attendence_backend/internal/util"
	"github.com/gin-gonic/gin"
)

type verifyEmailRequest struct {
	Email string `json:"email" binding:"required,email"`
	OTP   string `json:"otp" binding:"required,len=6"`
}

type verifyEmailResponse struct {
	IsEmailVerified bool   `json:"is_email_verified"`
	Message         string `json:"message"`
	RedirectTo      string `json:"redirectTo,omitempty"`
}

func (S *Server) VerifyEmail(ctx *gin.Context) {
	var req verifyEmailRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	// Get user by email
	user, err := S.store.GetUserByEmail(ctx, req.Email)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("user not found")))
		return
	}

	// Check if already verified
	if user.IsEmailVerified {
		ctx.JSON(http.StatusOK, verifyEmailResponse{
			IsEmailVerified: true,
			Message:         "email is already verified",
			RedirectTo:      "/login",
		})
		return
	}

	// Get the latest email verification record
	emailVerification, err := S.store.GetLatestEmailVerificationByUserID(ctx, user.ID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("no verification code found for this email")))
		return
	}

	// Check if OTP has expired
	if time.Now().After(emailVerification.ExpiresAt) {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("OTP has expired. Please request a new code")))
		return
	}

	// Check if OTP is already used
	if emailVerification.IsUsed {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("this OTP has already been used")))
		return
	}

	// Verify OTP matches
	if emailVerification.Otp != req.OTP {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("invalid OTP code")))
		return
	}

	// Update user's email verification status
	_, err = S.store.UpdateUserEmailVerified(ctx, sqlc.UpdateUserEmailVerifiedParams{
		ID:              user.ID,
		IsEmailVerified: true,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(fmt.Errorf("failed to update email verification status")))
		return
	}

	// Mark the OTP as used
	err = S.store.MarkEmailVerificationAsUsed(ctx, emailVerification.ID)
	if err != nil {
		// Log error but don't fail the request since the main operation succeeded
		fmt.Printf("Warning: failed to mark OTP as used: %v\n", err)
	}

	ctx.JSON(http.StatusOK, verifyEmailResponse{
		IsEmailVerified: true,
		Message:         "email verified successfully",
		RedirectTo:      "/login",
	})
}

// ResendOTP generates a fresh OTP and emails it to an unverified user.
func (S *Server) ResendOTP(ctx *gin.Context) {
	var req struct {
		Email string `json:"email" binding:"required,email"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	user, err := S.store.GetUserByEmail(ctx, req.Email)
	if err != nil {
		// Generic reply to avoid user-enumeration
		ctx.JSON(http.StatusOK, gin.H{"message": "if that email is registered and unverified, a new OTP has been sent"})
		return
	}

	if user.IsEmailVerified {
		ctx.JSON(http.StatusOK, gin.H{"message": "email is already verified, please login"})
		return
	}

	otp := util.RandomOTP()
	_, err = S.store.CreateEmailVerification(ctx, sqlc.CreateEmailVerificationParams{
		UserID:    user.ID,
		Otp:       otp,
		ExpiresAt: time.Now().Add(5 * time.Minute),
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create OTP record"})
		return
	}

	// Send in background so the HTTP response is never blocked by SMTP latency.
	emailAddr := user.Email
	emailContent := fmt.Sprintf(
		`<p>Your new OTP for email verification is <b>%s</b>.</p><p>This OTP expires in 5 minutes.</p>`,
		otp,
	)
	go func() {
		if err := S.emailSender.SendEmail(
			"Verify your email",
			emailContent,
			[]string{emailAddr},
			nil, nil, nil,
		); err != nil {
			fmt.Printf("SMTP ERROR - failed to resend OTP to %s: %v\n", emailAddr, err)
		}
	}()

	ctx.JSON(http.StatusOK, gin.H{"message": "OTP sent successfully — check your inbox in a few seconds"})
}
