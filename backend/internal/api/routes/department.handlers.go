package api

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

type createDepartmentsRequest struct {
	Departments []struct {
		DeptName string `json:"dept_name" binding:"required"`
	} `json:"departments" binding:"required,min=1"`
}

func (S *Server) CreateDepartments(ctx *gin.Context) {
	var req createDepartmentsRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	deptNames := make([]string, len(req.Departments))
	for i, d := range req.Departments {
		deptNames[i] = strings.ToLower(d.DeptName)
	}

	depts, err := S.store.BulkCreateDepartments(ctx, deptNames)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, depts)
}

type departmentResponse struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

// GetDepartments returns list of all departments for dropdown selection
func (S *Server) GetDepartments(ctx *gin.Context) {
	departments, err := S.store.ListDepartments(ctx)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	response := make([]departmentResponse, len(departments))
	for i, dept := range departments {
		response[i] = departmentResponse{
			ID:   dept.ID.String(),
			Name: dept.DeptName,
		}
	}

	ctx.JSON(http.StatusOK, gin.H{"departments": response})
}
