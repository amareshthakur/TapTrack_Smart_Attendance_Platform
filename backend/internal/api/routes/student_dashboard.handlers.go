package api

import (
	"fmt"
	"net/http"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type dashboardSubject struct {
	ID                   string  `json:"id"`
	Code                 string  `json:"code"`
	Name                 string  `json:"name"`
	TeacherName          string  `json:"teacher_name"`
	AttendancePercentage float64 `json:"attendance_percentage"`
	TotalClasses         int64   `json:"total_classes"`
	Present              int64   `json:"present"`
	Late                 int64   `json:"late"`
	Absent               int64   `json:"absent"`
	Status               string  `json:"status"` // good, warning, critical
}

type studentDashboardResponse struct {
	Student  interface{}        `json:"student"`
	Subjects []dashboardSubject `json:"subjects"`
}

func (S *Server) GetStudentDashboard(ctx *gin.Context) {
	// 1. Get User ID from Token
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

	// 2. Get Student Profile (includes email, program, semester - no N+1)
	student, err := S.store.GetStudentProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("student profile not found")))
		return
	}

	// 3. Get Attendance Stats
	stats, err := S.store.GetStudentAttendanceStats(ctx, sqlc.GetStudentAttendanceStatsParams{
		StudentID:  student.ID,
		SemesterID: student.SemesterID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// 4. Transform Data
	subjects := make([]dashboardSubject, len(stats))
	for i, stat := range stats {
		// Calculate percentage
		presentWeight := float64(stat.PresentCount) + (float64(stat.LateCount) * 0.7)
		var percentage float64
		if stat.TotalClasses > 0 {
			percentage = presentWeight / float64(stat.TotalClasses) * 100
		}

		// Determine Status
		status := "good"
		if percentage < 70 {
			status = "critical"
		} else if percentage < 80 {
			status = "warning"
		}

		// Safely extract teacher name (interface{} from SQL expression)
		teacherName := ""
		if stat.TeacherName != nil {
			if tn, ok := stat.TeacherName.(string); ok {
				teacherName = tn
			}
		}

		subjects[i] = dashboardSubject{
			ID:                   stat.SubjectID.String(),
			Code:                 stat.SubjectCode,
			Name:                 stat.SubjectName,
			TeacherName:          teacherName,
			AttendancePercentage: percentage,
			TotalClasses:         stat.TotalClasses,
			Present:              stat.PresentCount,
			Late:                 stat.LateCount,
			Absent:               stat.AbsentCount,
			Status:               status,
		}
	}

	ctx.JSON(http.StatusOK, studentDashboardResponse{
		Student: struct {
			ID            string `json:"id"`
			FirstName     string `json:"first_name"`
			MiddleName    string `json:"middle_name,omitempty"`
			LastName      string `json:"last_name"`
			RollNo        string `json:"roll_no"`
			ImageUrl      string `json:"image_url,omitempty"`
			SemesterID    string `json:"semester_id"`
			ProgramID     string `json:"program_id"`
			SemesterNo    int32  `json:"semester_no"`
			ProgramName   string `json:"program_name"`
			ProgramCode   string `json:"program_code"`
			AdmissionYear string `json:"admission_year"`
			Email         string `json:"email"`
		}{
			ID:            student.ID.String(),
			FirstName:     student.FirstName,
			MiddleName:    student.MiddleName.String,
			LastName:      student.LastName,
			RollNo:        student.RollNo,
			ImageUrl:      student.ImageUrl.String,
			SemesterID:    student.SemesterID.String(),
			ProgramID:     student.ProgramID.String(),
			SemesterNo:    student.SemesterNumber,
			ProgramName:   student.ProgramName,
			ProgramCode:   student.ProgramCode.String,
			AdmissionYear: student.AdmissionYear,
			Email:         student.Email,
		},
		Subjects: subjects,
	})
}

// GetStudentAvailableSemesters returns all semesters for the student's program and batch.
// This allows the student to see which semesters are available (including newly activated ones).
func (S *Server) GetStudentAvailableSemesters(ctx *gin.Context) {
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

	student, err := S.store.GetStudentProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("student profile not found")))
		return
	}

	semesters, err := S.store.GetSemestersByProgramAndBatch(ctx, sqlc.GetSemestersByProgramAndBatchParams{
		ProgramID:    student.ProgramID,
		AcademicYear: student.AdmissionYear,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	type semesterItem struct {
		ID             string `json:"id"`
		SemesterNumber int32  `json:"semester_number"`
		AcademicYear   string `json:"academic_year"`
		IsActive       bool   `json:"is_active"`
	}

	items := make([]semesterItem, len(semesters))
	for i, s := range semesters {
		items[i] = semesterItem{
			ID:             s.ID.String(),
			SemesterNumber: s.SemesterNumber,
			AcademicYear:   s.AcademicYear,
			IsActive:       s.IsActive,
		}
	}

	ctx.JSON(http.StatusOK, gin.H{
		"current_semester_id": student.SemesterID.String(),
		"semesters":           items,
	})
}

// UpdateStudentSemesterHandler allows a student to update their semester
// (e.g. when HOD/Admin activates a new semester for their batch).
func (S *Server) UpdateStudentSemesterHandler(ctx *gin.Context) {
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

	var req struct {
		SemesterID string `json:"semester_id" binding:"required"`
	}
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	semesterUUID, err := uuid.Parse(req.SemesterID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid semester_id")))
		return
	}

	// Get student profile to validate the semester belongs to their program/batch
	student, err := S.store.GetStudentProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("student profile not found")))
		return
	}

	// Verify the semester belongs to the student's program and batch
	semester, err := S.store.GetSemester(ctx, semesterUUID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("semester not found")))
		return
	}

	if semester.ProgramID != student.ProgramID || semester.AcademicYear != student.AdmissionYear {
		ctx.JSON(http.StatusForbidden, ErrorResponse(fmt.Errorf("semester does not belong to your program/batch")))
		return
	}

	// Update the student's semester
	_, err = S.store.UpdateStudentSemester(ctx, sqlc.UpdateStudentSemesterParams{
		UserID:     payload.Uid,
		SemesterID: semesterUUID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{
		"message":       "semester updated successfully",
		"semester_id":   semester.ID.String(),
		"semester_no":   semester.SemesterNumber,
		"academic_year": semester.AcademicYear,
	})
}

// GetStudentAttendanceRecords returns per-class attendance records for the
// logged-in student for a given subject, with timestamps.
func (S *Server) GetStudentAttendanceRecords(ctx *gin.Context) {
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

	subjectIDStr := ctx.Query("subject_id")
	subjectID, err := uuid.Parse(subjectIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid subject_id")))
		return
	}

	student, err := S.store.GetStudentProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(fmt.Errorf("student profile not found")))
		return
	}

	records, err := S.store.GetStudentAttendanceRecordsBySubject(ctx, sqlc.GetStudentAttendanceRecordsBySubjectParams{
		StudentID: student.ID,
		SubjectID: subjectID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	type recordItem struct {
		Date        string `json:"date"`
		Status      string `json:"status"`
		MarkedAt    string `json:"marked_at,omitempty"`
		ScanTime    string `json:"scan_time,omitempty"`
	}

	items := make([]recordItem, len(records))
	for i, r := range records {
		statusStr := ""
		if s, ok := r.Status.(string); ok {
			statusStr = s
		}
		item := recordItem{
			Status: statusStr,
		}
		if r.SessionDate.Valid {
			item.Date = r.SessionDate.Time.Format("2006-01-02")
		}
		if r.MarkedAt.Valid {
			item.MarkedAt = r.MarkedAt.Time.Format("15:04")
		}
		// Prefer RFID timestamp, fall back to fingerprint, then marked_at
		if r.RfidTimestamp.Valid {
			item.ScanTime = r.RfidTimestamp.Time.Format("15:04")
		} else if r.FingerprintTimestamp.Valid {
			item.ScanTime = r.FingerprintTimestamp.Time.Format("15:04")
		} else if r.MarkedAt.Valid {
			item.ScanTime = r.MarkedAt.Time.Format("15:04")
		}
		items[i] = item
	}

	ctx.JSON(http.StatusOK, gin.H{"records": items})
}
