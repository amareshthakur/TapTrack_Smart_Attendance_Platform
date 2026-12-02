package api

import (
	"fmt"
	"log"
	"net/http"
	"net/netip"
	"time"

	"github.com/attendence_backend/internal/api/middleware"
	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/attendence_backend/internal/util"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type createUserRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=8,max=128"`
	UserRole string `json:"user_role" binding:"required,alphanum"`
}

type userResponse struct {
	ID                 uuid.UUID          `json:"id"`
	Email              string             `json:"email"`
	Role               sqlc.UserRole      `json:"role"`
	IsEmailVerified    bool               `json:"is_email_verified"`
	IsProfileCompleted bool               `json:"is_profile_completed"`
	IsActive           bool               `json:"is_active"`
	LastLogin          pgtype.Timestamptz `json:"last_login"`
	CreatedAt          time.Time          `json:"created_at"`
}

func newUserResponse(user sqlc.User) userResponse {
	return userResponse{
		ID:                 user.ID,
		Email:              user.Email,
		Role:               user.Role,
		IsEmailVerified:    user.IsEmailVerified,
		IsProfileCompleted: user.IsProfileCompleted,
		IsActive:           user.IsActive,
		LastLogin:          user.LastLogin,
		CreatedAt:          user.CreatedAt,
	}
}

func (S *Server) CreateUser(ctx *gin.Context) {
	var req createUserRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid request data"})
		return
	}

	// Validate email format
	if err := util.ValidateEmail(req.Email); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// Validate password strength
	if err := util.ValidatePasswordStrength(req.Password); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	hashedPassword, err := util.HashPassword(req.Password)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to process request"})
		return
	}

	// Only allow student and teacher roles at signup
	// Admin/HOD/DHOD roles must be assigned by an admin through the dashboard
	role := sqlc.UserRole(req.UserRole)
	if role != sqlc.UserRoleStudent && role != sqlc.UserRoleTeacher {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "only 'student' and 'teacher' roles can be created at signup. For admin/hod/dhod roles, register as a teacher first and request promotion from an admin."})
		return
	}

	arg := sqlc.CreateUserParams{
		Email:        util.SanitizeString(req.Email),
		PasswordHash: hashedPassword,
		Role:         role,
	}

	user, err := S.store.CreateUser(ctx, arg)
	if err != nil {
		// Don't expose internal database errors
		ctx.JSON(http.StatusConflict, gin.H{"error": "email already exists or invalid data"})
		return
	}
	ctx.JSON(http.StatusCreated, newUserResponse(user))
}

type loginRequest struct {
	Email    string `json:"email" binding:"required,email"`
	Password string `json:"password" binding:"required,min=8"`
}

type loginUserResponse struct {
	SessionID             uuid.UUID    `json:"session_id"`
	AccessToken           string       `json:"access_token"`
	AccessTokenExpiresAt  time.Time    `json:"access_token_expires_at"`
	RefreshToken          string       `json:"refresh_token"`
	RefreshTokenExpiresAt time.Time    `json:"refresh_token_expires_at"`
	User                  userResponse `json:"user"`
	IsEmailVerified       bool         `json:"is_email_verified"`
	IsProfileCompleted    bool         `json:"is_profile_completed"`
	Role                  string       `json:"role"`
	Email                 string       `json:"email,omitempty"`
	Message               string       `json:"message,omitempty"`
	RedirectTo            string       `json:"redirectTo,omitempty"`
}

const emailVerificationOTPTTL = 5 * time.Minute

func (S *Server) Login(ctx *gin.Context) {
	var req loginRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	user, err := S.store.GetUserByEmail(ctx, req.Email)
	if err != nil {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid email or password"})
		return
	}

	err = util.CheckPassword(user.PasswordHash, req.Password)
	if err != nil {
		S.logLoginAttempt(ctx, user.ID, false, "invalid password")
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid email or password"})
		return
	}

	accessToken, accessPayload, err := S.tokenMaker.CreateToken(user.ID, string(user.Role), S.config.AccessTokenDuration, auth.AccessToken)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	refreshToken, refreshPayload, err := S.tokenMaker.CreateToken(user.ID, string(user.Role), S.config.RefreshTokenDuration, auth.RefreshToken)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ip, err := netip.ParseAddr(ctx.ClientIP())
	if err != nil {
		// Log the error but continue with nil IP address
		// This prevents session creation failure due to invalid IP formats
		util.Logger.Warn("failed to parse client IP address")
	}

	var ipAddress *netip.Addr
	if err == nil {
		ipAddress = &ip
	}

	session, err := S.store.CreateSession(ctx, sqlc.CreateSessionParams{
		ID:           refreshPayload.ID,
		UserID:       user.ID,
		RefreshToken: refreshToken,
		IpAddress:    ipAddress,
		UserAgent: pgtype.Text{
			String: ctx.Request.UserAgent(),
			Valid:  true,
		},
		ExpiresAt: refreshPayload.ExpiredAt,
	})

	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	rsp := loginUserResponse{
		SessionID:             session.ID,
		AccessToken:           accessToken,
		AccessTokenExpiresAt:  accessPayload.ExpiredAt,
		RefreshToken:          refreshToken,
		RefreshTokenExpiresAt: refreshPayload.ExpiredAt,
		User:                  newUserResponse(user),
		IsEmailVerified:       user.IsEmailVerified,
		IsProfileCompleted:    user.IsProfileCompleted,
		Role:                  string(user.Role),
	}

	// Check email verification status
	if !user.IsEmailVerified {
		// Generate OTP and send email
		otp := util.RandomOTP()
		_, err = S.store.CreateEmailVerification(ctx, sqlc.CreateEmailVerificationParams{
			UserID:    user.ID,
			Otp:       otp,
			ExpiresAt: time.Now().Add(emailVerificationOTPTTL),
		})
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		// Send OTP email in the background so the login response is never
		// blocked by a slow or mis-configured SMTP server.
		emailAddr := user.Email
		emailContent := fmt.Sprintf(`<p>Your OTP for email verification is <b>%s</b>.</p><p>This OTP expires in 5 minutes.</p>`, otp)
		go func() {
			if err := S.emailSender.SendEmail(
				"Verify your email",
				emailContent,
				[]string{emailAddr},
				nil, nil, nil,
			); err != nil {
				log.Printf("SMTP ERROR - failed to send OTP to %s: %v", emailAddr, err)
			}
		}()

		rsp.Email = user.Email
		rsp.Message = "email not verified. otp sent to your inbox"
		rsp.RedirectTo = "/email-verify"
	}

	// Log successful login
	S.logLoginAttempt(ctx, user.ID, true, "")

	ctx.JSON(http.StatusOK, rsp)

}

// GetCurrentUser returns the current authenticated user's information
type currentUserResponse struct {
	ID                 uuid.UUID `json:"id"`
	Email              string    `json:"email"`
	Role               string    `json:"role"`
	IsEmailVerified    bool      `json:"is_email_verified"`
	IsProfileCompleted bool      `json:"is_profile_completed"`
}

func (S *Server) GetCurrentUser(ctx *gin.Context) {
	// Get the payload from the authorization middleware
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("authorization payload is missing")))
		return
	}

	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("invalid authorization payload")))
		return
	}

	// Get user from database
	user, err := S.store.GetUserByID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("user not found")))
		return
	}

	// Return user information (excluding sensitive data like password_hash)
	ctx.JSON(http.StatusOK, currentUserResponse{
		ID:                 user.ID,
		Email:              user.Email,
		Role:               string(user.Role),
		IsEmailVerified:    user.IsEmailVerified,
		IsProfileCompleted: user.IsProfileCompleted,
	})

}

type listStudentsInSemesterRequest struct {
	SemesterID    uuid.UUID `form:"semester_id" binding:"required"`
	AdmissionYear string    `form:"admission_year" binding:"required"`
}

func (S *Server) ListStudentsInSemesterHandler(ctx *gin.Context) {
	var req listStudentsInSemesterRequest
	if err := ctx.ShouldBindQuery(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	if payload.Role == "hod" || payload.Role == "dhod" {
		teacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		// Verify semester belongs to HOD's department
		semester, err := S.store.GetSemester(ctx, req.SemesterID)
		if err != nil {
			ctx.JSON(http.StatusNotFound, ErrorResponse(err))
			return
		}
		program, err := S.store.GetProgram(ctx, semester.ProgramID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		if program.DeptID != teacher.DeptID {
			ctx.JSON(http.StatusForbidden, ErrorResponse(fmt.Errorf("this semester does not belong to your department")))
			return
		}
	}

	students, err := S.store.ListStudentsInSemester(ctx, sqlc.ListStudentsInSemesterParams{
		SemesterID:    req.SemesterID,
		AdmissionYear: req.AdmissionYear,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, students)
}

func (S *Server) ListStudentsByDepartmentHandler(ctx *gin.Context) {
	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)
	var deptID uuid.UUID

	if payload.Role == "hod" || payload.Role == "dhod" {
		teacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		deptID = teacher.DeptID
	} else if payload.Role == "admin" {
		deptIDStr := ctx.Query("dept_id")
		if deptIDStr == "" {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "dept_id is required for admin"})
			return
		}
		var err error
		deptID, err = uuid.Parse(deptIDStr)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
			return
		}
	} else {
		ctx.JSON(http.StatusForbidden, ErrorResponse(fmt.Errorf("unauthorized")))
		return
	}

	students, err := S.store.ListStudentsByDepartment(ctx, deptID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, students)
}

type assignUserRoleRequest struct {
	UserID uuid.UUID     `json:"user_id" binding:"required"`
	Role   sqlc.UserRole `json:"role" binding:"required"`
}

func (S *Server) AssignUserRoleHandler(ctx *gin.Context) {
	var req assignUserRoleRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	// Determine which roles the caller can assign
	// Admin can assign: hod, dhod, admin, teacher, cr, vcr, student
	// HOD/DHOD can assign: cr, vcr, student, teacher
	isCallerAdmin := payload.Role == "admin"
	isPrivilegedRole := req.Role == sqlc.UserRoleHod || req.Role == sqlc.UserRoleDhod || req.Role == sqlc.UserRoleAdmin

	if isPrivilegedRole && !isCallerAdmin {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only admin can assign hod, dhod, or admin roles"})
		return
	}

	// Validate role is a recognized assignable role
	allowedRoles := map[sqlc.UserRole]bool{
		sqlc.UserRoleCr:      true,
		sqlc.UserRoleVcr:     true,
		sqlc.UserRoleStudent: true,
		sqlc.UserRoleTeacher: true,
		sqlc.UserRoleHod:     true,
		sqlc.UserRoleDhod:    true,
		sqlc.UserRoleAdmin:   true,
	}
	if !allowedRoles[req.Role] {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid role for assignment")))
		return
	}

	// For HOD/DHOD assignment: verify target is a teacher and enforce one-per-department
	if req.Role == sqlc.UserRoleHod || req.Role == sqlc.UserRoleDhod {
		// Target must have a teacher profile
		targetTeacher, err := S.store.GetTeacherProfileByUserID(ctx, req.UserID)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "target user must have a teacher profile to be assigned HOD/DHOD"})
			return
		}

		// Check uniqueness: only one HOD and one DHOD per department
		deptTeachers, err := S.store.ListTeachersByDepartment(ctx, targetTeacher.DeptID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		for _, t := range deptTeachers {
			if t.UserID == req.UserID {
				continue
			}
			existingUser, err := S.store.GetUserByID(ctx, t.UserID)
			if err != nil {
				continue
			}
			if existingUser.Role == req.Role {
				roleLabel := "HOD"
				if req.Role == sqlc.UserRoleDhod {
					roleLabel = "DHOD"
				}
				ctx.JSON(http.StatusConflict, gin.H{"error": fmt.Sprintf("another teacher is already assigned as %s for this department. Revoke their role first.", roleLabel)})
				return
			}
		}
	}

	// For Admin assignment: verify target has a teacher profile
	if req.Role == sqlc.UserRoleAdmin {
		_, err := S.store.GetTeacherProfileByUserID(ctx, req.UserID)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "target user must have a teacher profile to be promoted to admin"})
			return
		}
	}

	// If assigning CR or VCR, ensure uniqueness in the semester/batch
	if req.Role == sqlc.UserRoleCr || req.Role == sqlc.UserRoleVcr {
		// 1. Get the student profile to know their semester and batch
		profile, err := S.store.GetStudentProfileByUserID(ctx, req.UserID)
		if err != nil {
			ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("student profile not found: %w", err)))
			return
		}

		// 2. Check if anyone else in the same semester and batch already has this role
		students, err := S.store.ListStudentsInSemester(ctx, sqlc.ListStudentsInSemesterParams{
			SemesterID:    profile.SemesterID,
			AdmissionYear: profile.AdmissionYear,
		})
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		for _, s := range students {
			user, err := S.store.GetUserByID(ctx, s.ID)
			if err == nil && user.Role == req.Role && user.ID != req.UserID {
				ctx.JSON(http.StatusConflict, ErrorResponse(fmt.Errorf("another student is already assigned as %s for this semester", req.Role)))
				return
			}
		}
	}

	user, err := S.store.UpdateUserRole(ctx, sqlc.UpdateUserRoleParams{
		ID:   req.UserID,
		Role: req.Role,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, newUserResponse(user))
}
