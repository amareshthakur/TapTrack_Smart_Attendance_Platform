package api

import (
	"fmt"
	"net/http"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type createSemestersRequest struct {
	Semesters []struct {
		ProgramCode    string `json:"program_code" binding:"required"`
		SemesterNumber int32  `json:"semester_no" binding:"required"`
		AcademicYear   string `json:"academic_year" binding:"required"`
		IsActive       bool   `json:"is_active,omitempty"`
	} `json:"semesters" binding:"required,min=1"`
}

func (S *Server) CreateSemesters(ctx *gin.Context) {
	var req createSemestersRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	programIDs := make([]uuid.UUID, len(req.Semesters))
	semesterNumbers := make([]int32, len(req.Semesters))
	academicYears := make([]string, len(req.Semesters))
	isActives := make([]bool, len(req.Semesters))

	// Cache program lookups to avoid redundant DB calls if multiple semesters are for the same program
	programCache := make(map[string]uuid.UUID)

	for i, s := range req.Semesters {
		// Default IsActive to true if not specified
		// Assuming creation implies active.
		isActives[i] = true

		if id, ok := programCache[s.ProgramCode]; ok {
			programIDs[i] = id
		} else {
			program, err := S.store.GetProgramByCode(ctx, pgtype.Text{String: s.ProgramCode, Valid: true})
			if err != nil {
				ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("program not found for code '%s' at index %d", s.ProgramCode, i)))
				return
			}
			programCache[s.ProgramCode] = program.ID
			programIDs[i] = program.ID
		}

		semesterNumbers[i] = s.SemesterNumber
		academicYears[i] = s.AcademicYear
	}

	arg := sqlc.BulkCreateSemestersParams{
		ProgramIds:      programIDs,
		SemesterNumbers: semesterNumbers,
		AcademicYears:   academicYears,
		IsActives:       isActives,
	}

	semesters, err := S.store.BulkCreateSemesters(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, semesters)
}

func (S *Server) ActivateSemesterHandler(ctx *gin.Context) {
	idStr := ctx.Param("id")
	semID, err := uuid.Parse(idStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid semester id")))
		return
	}

	// Get the semester to find its program_id and academic_year (the batch identifiers)
	sem, err := S.store.GetSemester(ctx, semID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("semester not found")))
		return
	}

	// Deactivate all other semesters in this batch
	err = S.store.DeactivateOtherSemestersInBatch(ctx, sqlc.DeactivateOtherSemestersInBatchParams{
		ProgramID:    sem.ProgramID,
		AcademicYear: sem.AcademicYear,
		ID:           semID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Activate the target semester
	err = S.store.ActivateSemester(ctx, semID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "semester activated successfully"})
}
