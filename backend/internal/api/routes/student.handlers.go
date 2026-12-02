package api

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgtype"
)

type createStudentRequest struct {
	RollNo     string `json:"roll_no" binding:"required"`
	FirstName  string `json:"first_name" binding:"required"`
	MiddleName string `json:"middle_name"`
	LastName   string `json:"last_name" binding:"required"`
	BranchCode string `json:"branch_code" binding:"required"`
	SemesterNo int32  `json:"semester_no" binding:"required"`
	Batch      string `json:"batch" binding:"required"`
	Email      string `json:"email"`
}

func (S *Server) CreateStudentProfile(ctx *gin.Context) {
	var req createStudentRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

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

	// 1. Get Program ID
	// Assuming BranchCode matches ProgramCode in DB
	program, err := S.store.GetProgramByCode(ctx, pgtype.Text{String: req.BranchCode, Valid: true})
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("program not found for code: %s", req.BranchCode)))
		return
	}

	// 2. Get Semester ID
	semester, err := S.store.GetSemesterByProgramAndNumber(ctx, sqlc.GetSemesterByProgramAndNumberParams{
		ProgramID:      program.ID,
		SemesterNumber: req.SemesterNo,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(fmt.Errorf("semester not found/inactive: %v", err)))
		return
	}

	// 3. Create Profile and Update User Profile Completed in a transaction
	err = S.store.ExecTx(ctx, func(q *sqlc.Queries) error {
		arg := sqlc.CreateStudentProfileParams{
			UserID:        payload.Uid,
			FirstName:     strings.ToUpper(req.FirstName),
			MiddleName:    pgtype.Text{String: strings.ToUpper(req.MiddleName), Valid: req.MiddleName != ""},
			LastName:      strings.ToUpper(req.LastName),
			RollNo:        req.RollNo,
			ProgramID:     program.ID,
			SemesterID:    semester.ID,
			AdmissionYear: req.Batch,
		}

		_, err = q.CreateStudentProfile(ctx, arg)
		if err != nil {
			return err
		}

		// 4. Update User Profile Completed
		_, err = q.UpdateUserProfileCompleted(ctx, sqlc.UpdateUserProfileCompletedParams{
			ID:                 payload.Uid,
			IsProfileCompleted: true,
		})
		return err
	})

	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "Student profile created successfully"})
}
