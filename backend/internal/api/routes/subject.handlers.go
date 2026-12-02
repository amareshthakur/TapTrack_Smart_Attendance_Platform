package api

import (
	"fmt"
	"net/http"

	"strings"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

// ============================================================
// Subject Handlers (Admin/HOD only for mutations)
// ============================================================

type createSubjectRequest struct {
	SemesterID  string `json:"semester_id" binding:"required"`
	ProgramID   string `json:"program_id" binding:"required"`
	SubjectName string `json:"subject_name" binding:"required"`
	SubjectCode string `json:"subject_code" binding:"required"`
	IsElective  bool   `json:"is_elective"`
}

func (S *Server) CreateSubjectHandler(ctx *gin.Context) {
	// Only admin and hod can create subjects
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
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only admin or hod can create subjects"})
		return
	}

	var req createSubjectRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	semesterID, err := uuid.Parse(req.SemesterID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid semester_id"})
		return
	}
	programID, err := uuid.Parse(req.ProgramID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid program_id"})
		return
	}

	// Convert subject name to Proper Case (Title Case)
	words := strings.Fields(req.SubjectName)
	for i, w := range words {
		if len(w) > 0 {
			words[i] = strings.ToUpper(string(w[0])) + strings.ToLower(w[1:])
		}
	}
	properSubjectName := strings.Join(words, " ")

	subject, err := S.store.CreateSubject(ctx, sqlc.CreateSubjectParams{
		SemesterID:  semesterID,
		ProgramID:   programID,
		SubjectName: properSubjectName,
		SubjectCode: strings.ToUpper(req.SubjectCode),
		IsElective:  req.IsElective,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusCreated, gin.H{
		"message": "Subject created successfully",
		"subject": gin.H{
			"id":           subject.ID.String(),
			"subject_name": subject.SubjectName,
			"subject_code": subject.SubjectCode,
			"semester_id":  subject.SemesterID.String(),
			"program_id":   subject.ProgramID.String(),
			"is_elective":  subject.IsElective,
		},
	})
}

func (S *Server) ListSubjectsHandler(ctx *gin.Context) {
	programIDStr := ctx.Query("program_id")
	semesterIDStr := ctx.Query("semester_id")

	if semesterIDStr != "" {
		semesterID, err := uuid.Parse(semesterIDStr)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid semester_id"})
			return
		}
		subjects, err := S.store.ListSubjectsBySemester(ctx, semesterID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		ctx.JSON(http.StatusOK, gin.H{"subjects": formatSubjects(subjects)})
		return
	}

	if programIDStr != "" {
		programID, err := uuid.Parse(programIDStr)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid program_id"})
			return
		}
		subjects, err := S.store.ListSubjectsByProgram(ctx, programID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		ctx.JSON(http.StatusOK, gin.H{"subjects": formatSubjects(subjects)})
		return
	}

	// No filter: list all
	subjects, err := S.store.ListAllSubjects(ctx)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"subjects": formatSubjects(subjects)})
}

func formatSubjects(subjects []sqlc.Subject) []gin.H {
	result := make([]gin.H, len(subjects))
	for i, s := range subjects {
		result[i] = gin.H{
			"id":           s.ID.String(),
			"subject_name": s.SubjectName,
			"subject_code": s.SubjectCode,
			"semester_id":  s.SemesterID.String(),
			"program_id":   s.ProgramID.String(),
			"is_elective":  s.IsElective,
		}
	}
	return result
}

func (S *Server) DeleteSubjectHandler(ctx *gin.Context) {
	// Only admin and hod can delete subjects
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
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only admin or hod can delete subjects"})
		return
	}

	idStr := ctx.Param("id")
	subjectID, err := uuid.Parse(idStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid subject id"})
		return
	}

	if err := S.store.DeleteSubject(ctx, subjectID); err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "Subject deleted successfully"})
}

// ============================================================
// Programs List Handler (for cascading dropdowns in UI)
// ============================================================

func (S *Server) ListProgramsHandler(ctx *gin.Context) {
	deptIDStr := ctx.Query("dept_id")

	if deptIDStr != "" {
		deptID, err := uuid.Parse(deptIDStr)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid dept_id"})
			return
		}
		programs, err := S.store.ListProgramsByDept(ctx, deptID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		ctx.JSON(http.StatusOK, gin.H{"programs": formatPrograms(programs)})
		return
	}

	programs, err := S.store.ListPrograms(ctx)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"programs": formatPrograms(programs)})
}

func formatPrograms(programs []sqlc.Program) []gin.H {
	result := make([]gin.H, len(programs))
	for i, p := range programs {
		result[i] = gin.H{
			"id":           p.ID.String(),
			"dept_id":      p.DeptID.String(),
			"program_name": p.ProgramName,
			"program_code": p.ProgramCode.String,
		}
	}
	return result
}

// ============================================================
// Semesters List Handler (for cascading dropdowns in UI)
// ============================================================

func (S *Server) ListSemestersHandler(ctx *gin.Context) {
	programIDStr := ctx.Query("program_id")
	if programIDStr == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "program_id is required"})
		return
	}

	programID, err := uuid.Parse(programIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid program_id"})
		return
	}

	semesters, err := S.store.ListSemestersByProgram(ctx, programID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	result := make([]gin.H, len(semesters))
	for i, s := range semesters {
		result[i] = gin.H{
			"id":              s.ID.String(),
			"program_id":      s.ProgramID.String(),
			"semester_number": s.SemesterNumber,
			"academic_year":   s.AcademicYear,
			"is_active":       s.IsActive,
		}
	}
	ctx.JSON(http.StatusOK, gin.H{"semesters": result})
}
