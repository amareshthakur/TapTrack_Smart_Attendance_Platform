package api

import (
	"database/sql"
	"fmt"
	"net/http"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

// ============================================================
// Teacher Subjects Handlers (Admin/HOD only)
// ============================================================

type assignSubjectRequest struct {
	TeacherID string `json:"teacher_id" binding:"required"`
	SubjectID string `json:"subject_id" binding:"required"`
}

func (S *Server) AssignSubjectHandler(ctx *gin.Context) {
	// Only admin and hod can assign subjects
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("authorization payload missing")))
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("invalid authorization payload")))
		return
	}
	if payload.Role != "admin" && payload.Role != "hod" {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only admin or hod can assign subjects"})
		return
	}

	var req assignSubjectRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	teacherID, err := uuid.Parse(req.TeacherID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid teacher_id"})
		return
	}
	subjectID, err := uuid.Parse(req.SubjectID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid subject_id"})
		return
	}

	// Check if assignment already exists
	existsCheck, err := S.store.CheckTeacherSubjectExists(ctx, sqlc.CheckTeacherSubjectExistsParams{
		TeacherID: teacherID,
		SubjectID: subjectID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	if existsCheck {
		ctx.JSON(http.StatusConflict, gin.H{"error": "Teacher is already assigned to this subject"})
		return
	}

	assignment, err := S.store.AssignSubjectToTeacher(ctx, sqlc.AssignSubjectToTeacherParams{
		TeacherID: teacherID,
		SubjectID: subjectID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusCreated, gin.H{
		"message":    "Subject assigned successfully",
		"assignment": assignment,
	})
}

type unassignSubjectRequest struct {
	TeacherID string `json:"teacher_id" binding:"required"`
	SubjectID string `json:"subject_id" binding:"required"`
}

func (S *Server) RemoveSubjectAssignmentHandler(ctx *gin.Context) {
	// Only admin and hod can remove subject assignments
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("authorization payload missing")))
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, ErrorResponse(fmt.Errorf("invalid authorization payload")))
		return
	}
	if payload.Role != "admin" && payload.Role != "hod" {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only admin or hod can remove subject assignments"})
		return
	}

	var req unassignSubjectRequest
	// allow DELETE with body
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	teacherID, err := uuid.Parse(req.TeacherID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid teacher_id"})
		return
	}
	subjectID, err := uuid.Parse(req.SubjectID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid subject_id"})
		return
	}

	if err := S.store.RemoveSubjectFromTeacher(ctx, sqlc.RemoveSubjectFromTeacherParams{
		TeacherID: teacherID,
		SubjectID: subjectID,
	}); err != nil {
		if err == sql.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "assignment not found"})
			return
		}
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "Subject assignment removed successfully"})
}

func (S *Server) ListTeacherAssignmentsHandler(ctx *gin.Context) {
	teacherIDStr := ctx.Query("teacher_id")

	if teacherIDStr == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "teacher_id is required"})
		return
	}

	teacherID, err := uuid.Parse(teacherIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid teacher_id"})
		return
	}

	associations, err := S.store.ListTeacherSubjects(ctx, teacherID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"assignments": associations})
}

func (S *Server) ListSubjectTeachersHandler(ctx *gin.Context) {
	subjectIDStr := ctx.Query("subject_id")
	programIDStr := ctx.Query("program_id")
	semesterIDStr := ctx.Query("semester_id")

	var subjectID pgtype.UUID
	if subjectIDStr != "" {
		id, err := uuid.Parse(subjectIDStr)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid subject_id"})
			return
		}
		subjectID = pgtype.UUID{Bytes: id, Valid: true}
	}

	var programID pgtype.UUID
	if programIDStr != "" {
		id, err := uuid.Parse(programIDStr)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid program_id"})
			return
		}
		programID = pgtype.UUID{Bytes: id, Valid: true}
	}

	var semesterID pgtype.UUID
	if semesterIDStr != "" {
		id, err := uuid.Parse(semesterIDStr)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid semester_id"})
			return
		}
		semesterID = pgtype.UUID{Bytes: id, Valid: true}
	}

	teachers, err := S.store.ListSubjectTeachers(ctx, sqlc.ListSubjectTeachersParams{
		SubjectID:  subjectID,
		ProgramID:  programID,
		SemesterID: semesterID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	result := make([]gin.H, len(teachers))
	for i, t := range teachers {
		result[i] = gin.H{
			"assignment_id": t.AssignmentID.String(),
			"teacher_id":    t.TeacherID.String(),
			"subject_id":    t.SubjectID.String(),
			"subject_name":  t.SubjectName,
			"subject_code":  t.SubjectCode,
			"first_name":    t.FirstName,
			"middle_name":   t.MiddleName.String,
			"last_name":     t.LastName,
			"employee_id":   t.EmployeeID.String,
			"designation":   t.Designation,
		}
	}

	ctx.JSON(http.StatusOK, gin.H{"teachers": result})
}
