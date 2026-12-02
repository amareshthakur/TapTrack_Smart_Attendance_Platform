package api

import (
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/attendence_backend/internal/util"
	"github.com/gin-gonic/gin"
)

const passwordResetOTPTTL = 5 * time.Minute

type forgotPasswordRequest struct {
	Email string `json:"email" binding:"required,email"`
}

func (S *Server) ForgotPassword(ctx *gin.Context) {
	var req forgotPasswordRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	user, err := S.store.GetUserByEmail(ctx, req.Email)
	if err != nil {
		// Generic reply to prevent user enumeration
		ctx.JSON(http.StatusOK, gin.H{"message": "If that email is registered, a password reset OTP has been sent."})
		return
	}

	otp := util.RandomOTP()
	_, err = S.store.CreatePasswordReset(ctx, sqlc.CreatePasswordResetParams{
		UserID:    user.ID,
		Otp:       otp,
		ExpiresAt: time.Now().Add(passwordResetOTPTTL),
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to create password reset request"})
		return
	}

	emailAddr := user.Email
	emailContent := fmt.Sprintf(
		`<p>Your OTP for password reset is <b>%s</b>.</p><p>This OTP expires in 5 minutes.</p><p>If you did not request a password reset, please ignore this email.</p>`,
		otp,
	)
	go func() {
		if err := S.emailSender.SendEmail(
			"Password Reset OTP",
			emailContent,
			[]string{emailAddr},
			nil, nil, nil,
		); err != nil {
			log.Printf("SMTP ERROR - failed to send password reset OTP to %s: %v", emailAddr, err)
		}
	}()

	ctx.JSON(http.StatusOK, gin.H{"message": "If that email is registered, a password reset OTP has been sent."})
}

type resetPasswordRequest struct {
	Email       string `json:"email" binding:"required,email"`
	OTP         string `json:"otp" binding:"required,len=6"`
	NewPassword string `json:"new_password" binding:"required,min=8,max=128"`
}

func (S *Server) ResetPassword(ctx *gin.Context) {
	var req resetPasswordRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	if err := util.ValidatePasswordStrength(req.NewPassword); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	user, err := S.store.GetUserByEmail(ctx, req.Email)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "user not found"})
		return
	}

	resetRecord, err := S.store.GetLatestPasswordResetByUserID(ctx, user.ID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "no password reset request found. Please request a new OTP."})
		return
	}

	if time.Now().After(resetRecord.ExpiresAt) {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "OTP has expired. Please request a new one."})
		return
	}

	if resetRecord.IsUsed {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "this OTP has already been used"})
		return
	}

	if resetRecord.Otp != req.OTP {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid OTP code"})
		return
	}

	hashedPassword, err := util.HashPassword(req.NewPassword)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to process request"})
		return
	}

	_, err = S.store.UpdateUserPassword(ctx, sqlc.UpdateUserPasswordParams{
		ID:           user.ID,
		PasswordHash: hashedPassword,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update password"})
		return
	}

	err = S.store.MarkPasswordResetAsUsed(ctx, resetRecord.ID)
	if err != nil {
		log.Printf("Warning: failed to mark password reset OTP as used: %v", err)
	}

	ctx.JSON(http.StatusOK, gin.H{
		"message":    "Password has been reset successfully. Please login with your new password.",
		"redirectTo": "/login",
	})
}
