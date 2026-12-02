package api

import (
	"net/netip"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

// logLoginAttempt records a login attempt (success or failure) to the login_logs table.
// Errors are silently ignored so that the login flow is not disrupted by audit logging failures.
func (S *Server) logLoginAttempt(ctx *gin.Context, userID uuid.UUID, success bool, failureReason string) {
	ip, err := netip.ParseAddr(ctx.ClientIP())
	if err != nil {
		// If we can't parse the IP, use a zero value
		ip = netip.MustParseAddr("0.0.0.0")
	}

	var reason pgtype.Text
	if failureReason != "" {
		reason = pgtype.Text{String: failureReason, Valid: true}
	}

	_ = S.store.CreateLoginLog(ctx, sqlc.CreateLoginLogParams{
		UserID:    userID,
		IpAddress: ip,
		UserAgent: pgtype.Text{
			String: ctx.Request.UserAgent(),
			Valid:  true,
		},
		Success:       success,
		FailureReason: reason,
	})
}
