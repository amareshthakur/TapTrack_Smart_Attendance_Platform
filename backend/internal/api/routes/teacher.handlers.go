package api

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type createTeacherRequest struct {
	CardNo         string `json:"card_no" binding:"required"`
	FirstName      string `json:"first_name" binding:"required"`
	MiddleName     string `json:"middle_name"`
	LastName       string `json:"last_name" binding:"required"`
	DepartmentName string `json:"department_name" binding:"required"`
	Designation    string `json:"designation" binding:"required"`
	Email          string `json:"email"`
}

func (S *Server) CreateTeacherProfile(ctx *gin.Context) {
	var req createTeacherRequest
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

	// Validate employee_id requirement - required for all roles
	if req.CardNo == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "employee ID is required"})
		return
	}

	// Validate department selection based on role
	// Admin can ONLY select "Administrator" department
	// Teacher, HOD and DHOD CANNOT select "Administrator" department
	deptNameLower := strings.ToLower(strings.TrimSpace(req.DepartmentName))
	isAdministratorDept := deptNameLower == "administrator"

	if payload.Role == "admin" && !isAdministratorDept {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "admin users must select Administrator department"})
		return
	}

	if payload.Role != "admin" && isAdministratorDept {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "only admin users can select Administrator department"})
		return
	}

	// 1. Get Department ID
	dept, err := S.store.GetDepartmentByName(ctx, req.DepartmentName)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("department not found: %s", req.DepartmentName)))
		return
	}

	// 2. Create Profile and Update User Profile Completed in a transaction
	err = S.store.ExecTx(ctx, func(q *sqlc.Queries) error {
		// Employee ID is always required now, so Valid is always true
		employeeID := pgtype.Text{
			String: req.CardNo,
			Valid:  true,
		}

		arg := sqlc.CreateTeacherProfileParams{
			UserID:         payload.Uid,
			FirstName:      strings.ToUpper(req.FirstName),
			MiddleName:     pgtype.Text{String: strings.ToUpper(req.MiddleName), Valid: req.MiddleName != ""},
			LastName:       strings.ToUpper(req.LastName),
			EmployeeID:     employeeID,
			Designation:    req.Designation,
			DeptID:         dept.ID,
			Specialization: pgtype.Text{String: "", Valid: false},
		}

		_, err = q.CreateTeacherProfile(ctx, arg)
		if err != nil {
			if strings.Contains(err.Error(), "unique constraint") || strings.Contains(err.Error(), "23505") {
				return fmt.Errorf("profile already exists for this account")
			}
			return err
		}

		// 3. Update User Profile Completed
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

	ctx.JSON(http.StatusOK, gin.H{"message": "Profile created successfully"})
}

type TeacherSubject struct {
	SubjectID            string `json:"subjectId"`
	SubjectCode          string `json:"subjectCode"`
	SubjectName          string `json:"subjectName"`
	ProgramCode          string `json:"programCode"`
	TotalClasses         int    `json:"totalClasses"`
	TotalStudents        int    `json:"totalStudents"`
	PresentStudents      int    `json:"presentStudents"`
	AttendancePercentage int    `json:"attendancePercentage"`
	Status               string `json:"status"`
}

type TeacherDashboardResponse struct {
	Teacher struct {
		ID           string `json:"id"`
		Name         string `json:"name"`
		Email        string `json:"email"`
		Department   string `json:"department"`
		DepartmentID string `json:"department_id"`
		ImageURL     string `json:"image_url"`
		EmployeeID   string `json:"employee_id"`
	} `json:"teacher"`
	Subjects []TeacherSubject `json:"subjects"`
}

func (S *Server) GetTeacherDashboard(ctx *gin.Context) {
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

	// 1. Get Teacher Profile (includes email and department name - no N+1)
	teacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("teacher profile not found")))
		return
	}

	// 2. Get Subjects
	dbSubjects, err := S.store.GetTeacherDashboardSubjects(ctx, teacher.ID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(fmt.Errorf("failed to fetch subjects: %v", err)))
		return
	}

	subjects := make([]TeacherSubject, 0, len(dbSubjects))
	for _, s := range dbSubjects {
		status := "good"
		if s.AttendancePercentage < 70 {
			status = "critical"
		} else if s.AttendancePercentage < 80 {
			status = "warning"
		}

		subjects = append(subjects, TeacherSubject{
			SubjectID:            s.SubjectID.String(),
			SubjectCode:          s.SubjectCode,
			SubjectName:          s.SubjectName,
			ProgramCode:          s.ProgramCode.String,
			TotalClasses:         int(s.TotalClasses),
			TotalStudents:        int(s.TotalStudents),
			PresentStudents:      int(s.PresentStudents),
			AttendancePercentage: int(s.AttendancePercentage),
			Status:               status,
		})
	}

	teacherName := teacher.FirstName + " " + teacher.LastName
	if teacher.MiddleName.Valid {
		teacherName = teacher.FirstName + " " + teacher.MiddleName.String + " " + teacher.LastName
	}

	ctx.JSON(http.StatusOK, TeacherDashboardResponse{
		Teacher: struct {
			ID           string `json:"id"`
			Name         string `json:"name"`
			Email        string `json:"email"`
			Department   string `json:"department"`
			DepartmentID string `json:"department_id"`
			ImageURL     string `json:"image_url"`
			EmployeeID   string `json:"employee_id"`
		}{
			ID:           teacher.ID.String(),
			Name:         teacherName,
			Email:        teacher.TeacherEmail,
			Department:   teacher.DepartmentName,
			DepartmentID: teacher.DeptID.String(),
			ImageURL:     teacher.ImageUrl.String,
			EmployeeID:   teacher.EmployeeID.String, // Convert pgtype.Text to string
		},
		Subjects: subjects,
	})
}

// ListTeachersHandler returns a list of teachers for a given department
func (S *Server) ListTeachersHandler(ctx *gin.Context) {
	deptIDStr := ctx.Query("dept_id")
	if deptIDStr == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "dept_id is required"})
		return
	}

	deptID, err := uuid.Parse(deptIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid dept_id"})
		return
	}

	teachers, err := S.store.ListTeachersByDepartment(ctx, deptID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"teachers": teachers})
}

// ListTeachersWithRolesHandler returns teachers with their user role for admin role management
func (S *Server) ListTeachersWithRolesHandler(ctx *gin.Context) {
	deptIDStr := ctx.Query("dept_id")
	if deptIDStr == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "dept_id is required"})
		return
	}

	deptID, err := uuid.Parse(deptIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid dept_id"})
		return
	}

	store := S.store.(*sqlc.PostgreStore)
	pool := store.GetPool()

	rows, err := pool.Query(ctx,
		`SELECT tp.id, tp.user_id, tp.first_name, tp.middle_name, tp.last_name,
				tp.employee_id, tp.designation, tp.dept_id, tp.image_url,
				u.email, u.role
		 FROM teacher_profiles tp
		 JOIN users u ON tp.user_id = u.id
		 WHERE tp.dept_id = $1
		 ORDER BY tp.first_name, tp.last_name`, deptID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	defer rows.Close()

	type teacherWithRole struct {
		ID          string `json:"id"`
		UserID      string `json:"user_id"`
		FirstName   string `json:"first_name"`
		MiddleName  string `json:"middle_name"`
		LastName    string `json:"last_name"`
		EmployeeID  string `json:"employee_id"`
		Designation string `json:"designation"`
		DeptID      string `json:"dept_id"`
		ImageURL    string `json:"image_url"`
		Email       string `json:"email"`
		Role        string `json:"role"`
	}

	teachers_with_roles := []teacherWithRole{}
	for rows.Next() {
		var t teacherWithRole
		var middleName, employeeID, imageURL pgtype.Text
		var tid, uid, did uuid.UUID
		err := rows.Scan(&tid, &uid, &t.FirstName, &middleName, &t.LastName,
			&employeeID, &t.Designation, &did, &imageURL,
			&t.Email, &t.Role)
		if err != nil {
			continue
		}
		t.ID = tid.String()
		t.UserID = uid.String()
		t.DeptID = did.String()
		if middleName.Valid {
			t.MiddleName = middleName.String
		}
		if employeeID.Valid {
			t.EmployeeID = employeeID.String
		}
		if imageURL.Valid {
			t.ImageURL = imageURL.String
		}
		teachers_with_roles = append(teachers_with_roles, t)
	}

	ctx.JSON(http.StatusOK, gin.H{"teachers": teachers_with_roles})
}
