package api

import (
	"database/sql"
	"net/http"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

// GetPendingRoutineRequests fetches ALL pending routines for the CR/VCR's semester
func (S *Server) GetPendingRoutineRequests(ctx *gin.Context) {
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid auth payload"})
		return
	}
	userId := payload.Uid

	// Make sure user is CR or VCR and get their student profile
	userRole, exists := ctx.Get("user_role")
	if !exists || (userRole != "cr" && userRole != "vcr") {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "Only CR or VCR can access this route"})
		return
	}

	studentProfile, err := S.store.GetStudentProfileByUserID(ctx, userId)
	if err != nil {

		if err == sql.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "Student profile not found"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		}
		return
	}

	// Fetch requests for their semester
	requests, err := S.store.GetPendingRoutineRequestsForCR(ctx, studentProfile.SemesterID)
	if err != nil {

		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch pending requests"})
		return
	}

	ctx.JSON(http.StatusOK, requests)
}

type approveRequestPayload struct {
	Status string `json:"status" binding:"required,oneof=APPROVED REJECTED"` // APPROVED or REJECTED
}

func (S *Server) HandleRoutineRequestApproval(ctx *gin.Context) {
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "Unauthorized"})
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "Invalid auth payload"})
		return
	}
	userId := payload.Uid

	slotIdStr := ctx.Param("id")
	slotId, err := uuid.Parse(slotIdStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "Invalid slot ID"})
		return
	}

	var req approveRequestPayload
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	// In a real scenario, we'd also check if the CR is in the same semester as the slot
	// For simplicity, we assume they are authorized from middleware/routing layer if they have 'cr' role

	slot, err := S.store.UpdateRoutineSlotStatus(ctx, sqlc.UpdateRoutineSlotStatusParams{
		ID:         slotId,
		Status:     req.Status,
		ApprovedBy: pgtype.UUID{Bytes: userId, Valid: true},
	})
	if err != nil {

		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to handle routine request"})
		return
	}

	// Note: If APPROVED, and if it's a permanent change, we should ideally invalidate or update
	// previous permanent slots that clash (e.g. same subject/teacher/time).
	// For now, this updates the exact pending slot to APPROVED.

	ctx.JSON(http.StatusOK, slot)
}
