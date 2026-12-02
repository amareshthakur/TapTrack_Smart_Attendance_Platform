package api

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type createProgramsRequest struct {
	Programs []struct {
		DeptName    string `json:"dept_name" binding:"required"`
		ProgramName string `json:"program_name" binding:"required"`
		ProgramCode string `json:"program_code" binding:"required"`
	} `json:"programs" binding:"required,min=1"`
}

func (S *Server) CreatePrograms(ctx *gin.Context) {
	var req createProgramsRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	deptIDs := make([]uuid.UUID, len(req.Programs))
	programNames := make([]string, len(req.Programs))
	programCodes := make([]string, len(req.Programs))

	for i, p := range req.Programs {
		dept, err := S.store.GetDepartmentByName(ctx, strings.ToLower(p.DeptName))
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid dept_id at index %d: %v", i, err)))
			return
		}
		deptIDs[i] = dept.ID
		programNames[i] = p.ProgramName
		programCodes[i] = p.ProgramCode
	}

	arg := sqlc.BulkCreateProgramsParams{
		DeptIds:      deptIDs,
		ProgramNames: programNames,
		ProgramCodes: programCodes,
	}

	programs, err := S.store.BulkCreatePrograms(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, programs)
}
