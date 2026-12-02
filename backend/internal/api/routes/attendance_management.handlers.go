package api

import (
	"database/sql"
	"fmt"
	"net/http"
	"time"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

// --- Request/Response types ---

type ManualMarkRequest struct {
	SubjectID string                      `json:"subject_id" binding:"required"`
	Date      string                      `json:"date" binding:"required"` // "2006-01-02"
	Records   []ManualMarkStudentRecord   `json:"records" binding:"required"`
}

type ManualMarkStudentRecord struct {
	StudentID string `json:"student_id" binding:"required"`
	Status    string `json:"status" binding:"required"` // "present", "absent", "excused"
}

type ManualMarkResponse struct {
	Marked   int    `json:"marked"`
	Overrides int   `json:"overrides"`
	Message  string `json:"message"`
}

// ManualMarkAttendance allows a teacher to mark/override attendance for a specific date and subject.
func (S *Server) ManualMarkAttendance(ctx *gin.Context) {
	var req ManualMarkRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid auth payload"})
		return
	}

	subjectID, err := uuid.Parse(req.SubjectID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid subject_id"})
		return
	}

	sessionDate, err := time.Parse("2006-01-02", req.Date)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid date, use YYYY-MM-DD"})
		return
	}

	// Get teacher profile
	teacherProfile, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "teacher profile not found"})
		return
	}

	// Verify teacher is assigned to this subject
	assigned, err := S.store.CheckTeacherSubjectExists(ctx, sqlc.CheckTeacherSubjectExistsParams{
		TeacherID: teacherProfile.ID,
		SubjectID: subjectID,
	})
	if err != nil || !assigned {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "not assigned to this subject"})
		return
	}

	// Get or create the class schedule (if doesn't exist, create one)
	classScheduleID, err := S.store.GetClassScheduleForSubjectTeacher(ctx, sqlc.GetClassScheduleForSubjectTeacherParams{
		SubjectID: subjectID,
		TeacherID: teacherProfile.ID,
	})
	if err != nil {
		if err == sql.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "No class schedule found for this subject. Please ask admin/HOD to create one."})
			return
		}
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to get class schedule"})
		return
	}

	// Get or create the attendance session for this date
	attendanceSession, err := S.store.GetOrCreateAttendanceSession(ctx, sqlc.GetOrCreateAttendanceSessionParams{
		ClassScheduleID: classScheduleID,
		SessionDate:     pgtype.Date{Time: sessionDate, Valid: true},
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": fmt.Sprintf("failed to create attendance session: %v", err)})
		return
	}

	markedByUserID := pgtype.UUID{Bytes: payload.Uid, Valid: true}

	markedCount := 0
	overrideCount := 0

	for _, rec := range req.Records {
		studentID, err := uuid.Parse(rec.StudentID)
		if err != nil {
			continue
		}

		status := sqlc.AttendanceStatus(rec.Status)

		// Check if a record already exists (for override tracking)
		existingRecord, err := S.store.GetAttendanceRecordForOverride(ctx, sqlc.GetAttendanceRecordForOverrideParams{
			AttendanceSessionID: attendanceSession.ID,
			StudentID:           studentID,
		})

		if err == nil && string(existingRecord.Status) != rec.Status {
			// Record exists with a different status — create an override audit entry
			_, _ = S.store.CreateAttendanceOverride(ctx, sqlc.CreateAttendanceOverrideParams{
				AttendanceRecordID: existingRecord.ID,
				OldStatus:          existingRecord.Status,
				NewStatus:          status,
				ChangedBy:          payload.Uid,
				Reason:             "Manual correction by teacher",
			})
			overrideCount++
		}

		// Upsert the attendance record
		_, err = S.store.UpsertAttendanceRecord(ctx, sqlc.UpsertAttendanceRecordParams{
			AttendanceSessionID: attendanceSession.ID,
			StudentID:           studentID,
			Status:              status,
			MarkedByUserID:      markedByUserID,
		})
		if err != nil {
			continue
		}
		markedCount++
	}

	ctx.JSON(http.StatusOK, ManualMarkResponse{
		Marked:    markedCount,
		Overrides: overrideCount,
		Message:   fmt.Sprintf("Successfully marked %d students, %d overrides recorded", markedCount, overrideCount),
	})
}
