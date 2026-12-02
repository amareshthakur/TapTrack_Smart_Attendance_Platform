package api

import (
	"fmt"
	"net/http"

	"github.com/attendence_backend/internal/api/middleware"
	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

// ─── HOD Dashboard Stats ────────────────────────────────────────────

type HODDashboardStatsResponse struct {
	TotalTeachers int64 `json:"total_teachers"`
	TotalStudents int64 `json:"total_students"`
	TotalBatches  int64 `json:"total_batches"`
	TotalSubjects int64 `json:"total_subjects"`
	TotalClasses  int64 `json:"total_classes"`
}

func (S *Server) GetHODDashboardStats(ctx *gin.Context) {
	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	teacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "teacher profile not found"})
		return
	}

	deptID := teacher.DeptID

	teachers, err := S.store.ListTeachersByDepartment(ctx, deptID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	students, err := S.store.ListStudentsByDepartment(ctx, deptID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	programs, err := S.store.ListProgramsByDept(ctx, deptID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	batchSet := make(map[string]bool)
	var totalSubjects int64

	for _, prog := range programs {
		semesters, err := S.store.ListSemestersByProgram(ctx, prog.ID)
		if err != nil {
			continue
		}
		for _, sem := range semesters {
			batchSet[sem.AcademicYear] = true
		}
		subjects, err := S.store.ListSubjectsByProgram(ctx, prog.ID)
		if err != nil {
			continue
		}
		totalSubjects += int64(len(subjects))
	}

	routines, err := S.store.ListRoutinesByDept(ctx, deptID)
	if err != nil {
		routines = nil
	}

	ctx.JSON(http.StatusOK, HODDashboardStatsResponse{
		TotalTeachers: int64(len(teachers)),
		TotalStudents: int64(len(students)),
		TotalBatches:  int64(len(batchSet)),
		TotalSubjects: totalSubjects,
		TotalClasses:  int64(len(routines)),
	})
}

// ─── Admin Dashboard Stats (cross-department) ───────────────────────

type AdminDeptStats struct {
	DeptID   string `json:"dept_id"`
	DeptName string `json:"dept_name"`
	Teachers int64  `json:"teachers"`
	Students int64  `json:"students"`
	Batches  int64  `json:"batches"`
	Subjects int64  `json:"subjects"`
	Routines int64  `json:"routines"`
}

type AdminDashboardStatsResponse struct {
	TotalTeachers int64            `json:"total_teachers"`
	TotalStudents int64            `json:"total_students"`
	TotalBatches  int64            `json:"total_batches"`
	TotalSubjects int64            `json:"total_subjects"`
	TotalRoutines int64            `json:"total_routines"`
	ByDepartment  []AdminDeptStats `json:"by_department"`
}

func (S *Server) GetAdminDashboardStats(ctx *gin.Context) {
	departments, err := S.store.ListDepartments(ctx)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	var resp AdminDashboardStatsResponse
	resp.ByDepartment = make([]AdminDeptStats, 0, len(departments))

	globalBatchSet := make(map[string]bool)

	for _, dept := range departments {
		ds := AdminDeptStats{
			DeptID:   dept.ID.String(),
			DeptName: dept.DeptName,
		}

		teachers, _ := S.store.ListTeachersByDepartment(ctx, dept.ID)
		ds.Teachers = int64(len(teachers))

		students, _ := S.store.ListStudentsByDepartment(ctx, dept.ID)
		ds.Students = int64(len(students))

		programs, _ := S.store.ListProgramsByDept(ctx, dept.ID)
		batchSet := make(map[string]bool)
		for _, prog := range programs {
			semesters, err := S.store.ListSemestersByProgram(ctx, prog.ID)
			if err == nil {
				for _, sem := range semesters {
					batchSet[sem.AcademicYear] = true
					globalBatchSet[sem.AcademicYear] = true
				}
			}
			subjects, err := S.store.ListSubjectsByProgram(ctx, prog.ID)
			if err == nil {
				ds.Subjects += int64(len(subjects))
			}
		}
		ds.Batches = int64(len(batchSet))

		routines, _ := S.store.ListRoutinesByDept(ctx, dept.ID)
		ds.Routines = int64(len(routines))

		resp.TotalTeachers += ds.Teachers
		resp.TotalStudents += ds.Students
		resp.TotalSubjects += ds.Subjects
		resp.TotalRoutines += ds.Routines

		resp.ByDepartment = append(resp.ByDepartment, ds)
	}

	resp.TotalBatches = int64(len(globalBatchSet))

	ctx.JSON(http.StatusOK, resp)
}

// ─── Delete Teacher ─────────────────────────────────────────────────

func (S *Server) DeleteTeacherHandler(ctx *gin.Context) {
	teacherIDStr := ctx.Param("id")
	teacherID, err := uuid.Parse(teacherIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid teacher ID"})
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	hodTeacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "your profile not found"})
		return
	}

	// We need to verify department and get user_id
	// Use the Store's pool helper
	store := S.store.(*sqlc.PostgreStore)
	pool := store.GetPool()

	var targetUserID uuid.UUID
	var targetDeptID uuid.UUID
	err = pool.QueryRow(ctx, `SELECT user_id, dept_id FROM teacher_profiles WHERE id = $1`, teacherID).Scan(&targetUserID, &targetDeptID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "teacher not found"})
		return
	}

	// Admin can manage any department; HOD only their own
	if payload.Role != "admin" && targetDeptID != hodTeacher.DeptID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "teacher is not in your department"})
		return
	}

	err = S.store.ExecTx(ctx, func(q *sqlc.Queries) error {
		db := q.GetDB()
		if _, err := db.Exec(ctx, `DELETE FROM teacher_subjects WHERE teacher_id = $1`, teacherID); err != nil {
			return err
		}
		if _, err := db.Exec(ctx, `DELETE FROM teacher_profiles WHERE id = $1`, teacherID); err != nil {
			return err
		}
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, targetUserID); err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "teacher deleted successfully"})
}

// ─── Update Teacher ─────────────────────────────────────────────────

type updateTeacherRequest struct {
	FirstName   string `json:"first_name"`
	MiddleName  string `json:"middle_name"`
	LastName    string `json:"last_name"`
	Designation string `json:"designation"`
}

func (S *Server) UpdateTeacherHandler(ctx *gin.Context) {
	teacherIDStr := ctx.Param("id")
	teacherID, err := uuid.Parse(teacherIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid teacher ID"})
		return
	}

	var req updateTeacherRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	hodTeacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "your profile not found"})
		return
	}

	store := S.store.(*sqlc.PostgreStore)
	pool := store.GetPool()

	var deptID uuid.UUID
	err = pool.QueryRow(ctx, `SELECT dept_id FROM teacher_profiles WHERE id = $1`, teacherID).Scan(&deptID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "teacher not found"})
		return
	}
	// Admin can manage any department; HOD only their own
	if payload.Role != "admin" && deptID != hodTeacher.DeptID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "teacher is not in your department"})
		return
	}

	middleName := pgtype.Text{String: req.MiddleName, Valid: req.MiddleName != ""}
	_, err = pool.Exec(ctx,
		`UPDATE teacher_profiles SET first_name = $1, middle_name = $2, last_name = $3, designation = $4, updated_at = NOW() WHERE id = $5`,
		req.FirstName, middleName, req.LastName, req.Designation, teacherID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "teacher updated successfully"})
}

// ─── Delete Student ─────────────────────────────────────────────────

func (S *Server) DeleteStudentHandler(ctx *gin.Context) {
	userIDStr := ctx.Param("id")
	userID, err := uuid.Parse(userIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid user ID"})
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	hodTeacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "your profile not found"})
		return
	}

	store := S.store.(*sqlc.PostgreStore)
	pool := store.GetPool()

	var deptID uuid.UUID
	err = pool.QueryRow(ctx,
		`SELECT p.dept_id FROM student_profiles sp JOIN programs p ON sp.program_id = p.id WHERE sp.user_id = $1`,
		userID).Scan(&deptID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "student not found"})
		return
	}
	// Admin can manage any department; HOD only their own
	if payload.Role != "admin" && deptID != hodTeacher.DeptID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "student is not in your department"})
		return
	}

	err = S.store.ExecTx(ctx, func(q *sqlc.Queries) error {
		db := q.GetDB()
		if _, err := db.Exec(ctx, `DELETE FROM attendance_records WHERE student_id IN (SELECT id FROM student_profiles WHERE user_id = $1)`, userID); err != nil {
			return err
		}
		if _, err := db.Exec(ctx, `DELETE FROM student_profiles WHERE user_id = $1`, userID); err != nil {
			return err
		}
		if _, err := db.Exec(ctx, `DELETE FROM users WHERE id = $1`, userID); err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "student deleted successfully"})
}

// ─── HOD Subject Attendance (bypass teacher-assignment check) ────────

func (S *Server) GetSubjectAttendanceForHOD(ctx *gin.Context) {
	subjectIDStr := ctx.Param("subject_id")
	subjectID, err := uuid.Parse(subjectIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid subject_id"})
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	hodTeacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "teacher profile not found"})
		return
	}

	subject, err := S.store.GetSubjectByID(ctx, subjectID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "subject not found"})
		return
	}

	program, err := S.store.GetProgram(ctx, subject.ProgramID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	if payload.Role != "admin" && program.DeptID != hodTeacher.DeptID {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "subject is not in your department"})
		return
	}

	// Find assigned teacher(s)
	teacherAssignments, err := S.store.ListSubjectTeachers(ctx, sqlc.ListSubjectTeachersParams{
		SubjectID: pgtype.UUID{Bytes: subjectID, Valid: true},
	})

	sem, _ := S.store.GetSemester(ctx, subject.SemesterID)

	if err != nil || len(teacherAssignments) == 0 {
		ctx.JSON(http.StatusOK, gin.H{
			"subject": gin.H{
				"id":              subject.ID.String(),
				"code":            subject.SubjectCode,
				"name":            subject.SubjectName,
				"program":         program.ProgramCode.String,
				"semester_number": sem.SemesterNumber,
			},
			"teacher": gin.H{
				"name":          "Not Assigned",
				"total_classes": 0,
			},
			"dates":    []string{},
			"students": []StudentAttendanceRow{},
		})
		return
	}

	assignment := teacherAssignments[0]
	teacherName := fmt.Sprintf("%s %s", assignment.FirstName, assignment.LastName)
	if assignment.MiddleName.Valid && assignment.MiddleName.String != "" {
		teacherName = fmt.Sprintf("%s %s %s", assignment.FirstName, assignment.MiddleName.String, assignment.LastName)
	}

	studentsData, err := S.store.GetSubjectStudents(ctx, subjectID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	datesData, err := S.store.GetSubjectAttendanceDates(ctx, sqlc.GetSubjectAttendanceDatesParams{
		SubjectID: subjectID,
		TeacherID: assignment.TeacherID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	var dateStrings []string
	for _, d := range datesData {
		if d.SessionDate.Valid {
			dateStrings = append(dateStrings, d.SessionDate.Time.Format("2006-01-02"))
		}
	}

	recordsData, err := S.store.GetSubjectAttendanceRecords(ctx, sqlc.GetSubjectAttendanceRecordsParams{
		SubjectID: subjectID,
		TeacherID: assignment.TeacherID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	studentRecordsMap := make(map[uuid.UUID]map[string]string)
	for _, r := range recordsData {
		if !r.SessionDate.Valid {
			continue
		}
		dateStr := r.SessionDate.Time.Format("2006-01-02")
		if _, exists := studentRecordsMap[r.StudentID]; !exists {
			studentRecordsMap[r.StudentID] = make(map[string]string)
		}
		studentRecordsMap[r.StudentID][dateStr] = string(r.Status)
	}

	students := []StudentAttendanceRow{}
	for _, s := range studentsData {
		row := StudentAttendanceRow{
			ID:           s.StudentID.String(),
			RollNo:       s.RollNo,
			Name:         s.FirstName + " " + s.LastName,
			BatchProgram: s.AcademicYear + " " + s.ProgramCode.String,
			Attendance:   make(map[string]string),
			Percentage:   0,
		}
		if s.MiddleName.Valid && s.MiddleName.String != "" {
			row.Name = s.FirstName + " " + s.MiddleName.String + " " + s.LastName
		}

		totalClasses := len(dateStrings)
		presentCount := 0
		for _, ds := range dateStrings {
			status := "none"
			if studentMap, ok := studentRecordsMap[s.StudentID]; ok {
				if statusVal, ok2 := studentMap[ds]; ok2 {
					status = statusVal
					if status == "present" {
						presentCount++
					}
				}
			}
			row.Attendance[ds] = status
		}
		if totalClasses > 0 {
			row.Percentage = int(float64(presentCount) / float64(totalClasses) * 100)
		}
		students = append(students, row)
	}

	ctx.JSON(http.StatusOK, gin.H{
		"subject": gin.H{
			"id":              subject.ID.String(),
			"code":            subject.SubjectCode,
			"name":            subject.SubjectName,
			"program":         program.ProgramCode.String,
			"semester_number": sem.SemesterNumber,
		},
		"teacher": gin.H{
			"name":          teacherName,
			"total_classes": len(dateStrings),
		},
		"dates":    dateStrings,
		"students": students,
	})
}
