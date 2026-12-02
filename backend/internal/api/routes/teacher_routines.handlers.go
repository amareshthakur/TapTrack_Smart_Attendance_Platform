package api

import (
	"database/sql"
	"net/http"
	"time"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"

	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

// GetTeacherInvolvedRoutines fetches all routines where the teacher has at least one subject assigned.
func (S *Server) GetTeacherInvolvedRoutines(ctx *gin.Context) {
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

	// First find the teacher profile ID connected to this user.
	teacherProfile, err := S.store.GetTeacherProfileByUserID(ctx, userId)
	if err != nil {

		if err == sql.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "Teacher profile not found"})
		} else {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Internal server error"})
		}
		return
	}

	routines, err := S.store.GetTeacherInvolvedRoutines(ctx, teacherProfile.ID)
	if err != nil {

		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch routines"})
		return
	}

	ctx.JSON(http.StatusOK, routines)
}

func (S *Server) GetTeacherSpecificRoutine(ctx *gin.Context) {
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

	teacherProfile, err := S.store.GetTeacherProfileByUserID(ctx, userId)
	if err != nil {

		ctx.JSON(http.StatusNotFound, gin.H{"error": "Teacher profile not found"})
		return
	}

	// Include pending if they want to see what they've requested
	slots, err := S.store.GetTeacherSpecificRoutineSlots(ctx, sqlc.GetTeacherSpecificRoutineSlotsParams{
		TeacherID:      teacherProfile.ID,
		IncludePending: true,
	})
	if err != nil {

		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch specific routines"})
		return
	}

	ctx.JSON(http.StatusOK, slots)
}

type routineChangeRequest struct {
	RoutineID        string  `json:"routine_id"`
	TeacherSubjectID string  `json:"teacher_subject_id"`
	ClassroomID      *string `json:"classroom_id"` // Optional
	DayOfWeek        int32   `json:"day_of_week"`
	StartTime        string  `json:"start_time"`
	EndTime          string  `json:"end_time"`
	IsPermanent      bool    `json:"is_permanent"`
	SpecificDate     *string `json:"specific_date"` // Required if is_permanent == false
	IsCancellation   bool    `json:"is_cancellation"`
}

func (S *Server) RequestTeacherRoutineChange(ctx *gin.Context) {
	var req routineChangeRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	payloadValue, _ := ctx.Get("authorization_payload")
	payload := payloadValue.(*auth.Payload)
	userId := payload.Uid

	routineID, _ := uuid.Parse(req.RoutineID)
	tsID, _ := uuid.Parse(req.TeacherSubjectID)

	var classID pgtype.UUID
	if req.ClassroomID != nil && *req.ClassroomID != "" {
		cID, _ := uuid.Parse(*req.ClassroomID)
		classID = pgtype.UUID{Bytes: cID, Valid: true}
	}

	// Parse timestamps
	sTime, _ := time.Parse("15:04:05", req.StartTime)
	eTime, _ := time.Parse("15:04:05", req.EndTime)

	// Build pgtype.Time
	pgStartTime := pgtype.Time{
		Microseconds: int64(sTime.Hour())*3600000000 + int64(sTime.Minute())*60000000 + int64(sTime.Second())*1000000,
		Valid:        true,
	}
	pgEndTime := pgtype.Time{
		Microseconds: int64(eTime.Hour())*3600000000 + int64(eTime.Minute())*60000000 + int64(eTime.Second())*1000000,
		Valid:        true,
	}

	var specificDate pgtype.Date
	if req.SpecificDate != nil && *req.SpecificDate != "" {
		t, _ := time.Parse("2006-01-02", *req.SpecificDate)
		specificDate = pgtype.Date{
			Time:  t,
			Valid: true,
		}
	}

	userIdPgtype := pgtype.UUID{Bytes: userId, Valid: true}

	if req.IsCancellation {
		slot, err := S.store.CancelRoutineSlotOverride(ctx, sqlc.CancelRoutineSlotOverrideParams{
			RoutineID:        routineID,
			DayOfWeek:        req.DayOfWeek,
			StartTime:        pgStartTime,
			EndTime:          pgEndTime,
			TeacherSubjectID: tsID,
			ClassroomID:      classID,
			IsPermanent:      req.IsPermanent,
			SpecificDate:     specificDate,
			ProposedBy:       userIdPgtype,
		})
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to cancel routine slot"})
			return
		}
		ctx.JSON(http.StatusOK, slot)
		return
	}

	// Reschedule Request => PENDING status
	slot, err := S.store.CreateRoutineSlot(ctx, sqlc.CreateRoutineSlotParams{
		RoutineID:        routineID,
		DayOfWeek:        req.DayOfWeek,
		StartTime:        pgStartTime,
		EndTime:          pgEndTime,
		TeacherSubjectID: tsID,
		ClassroomID:      classID,
		IsPermanent:      req.IsPermanent,
		SpecificDate:     specificDate,
		Status:           "PENDING",
		ProposedBy:       userIdPgtype,
	})
	if err != nil {

		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to request override"})
		return
	}

	ctx.JSON(http.StatusOK, slot)
}
