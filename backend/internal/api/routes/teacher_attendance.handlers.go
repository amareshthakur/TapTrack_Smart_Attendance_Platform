package api

import (
	"fmt"
	"net/http"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
)

type AttendanceSheetResponse struct {
	Subject struct {
		ID   string `json:"id"`
		Code string `json:"code"`
		Name string `json:"name"`
	} `json:"subject"`
	Dates    []string               `json:"dates"`
	Students []StudentAttendanceRow `json:"students"`
}

type StudentAttendanceRow struct {
	ID           string            `json:"id"`
	RollNo       string            `json:"roll_no"`
	Name         string            `json:"name"`
	BatchProgram string            `json:"batch_program"`
	Attendance   map[string]string `json:"attendance"` // map[date string] -> "present", "absent" etc.
	Percentage   int               `json:"percentage"`
}

func (S *Server) GetSubjectAttendanceSheet(ctx *gin.Context) {
	subjectIDStr := ctx.Param("subject_id")
	subjectID, err := uuid.Parse(subjectIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid subject_id"})
		return
	}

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

	if payload.Role != "teacher" && payload.Role != "hod" {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "only teachers can access this"})
		return
	}

	// Get the teacher profile ID using user ID
	teacherProfile, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "teacher profile not found"})
		return
	}

	// Check if the subject exists and get details
	subject, err := S.store.GetSubjectByID(ctx, subjectID)
	if err != nil {
		ctx.JSON(http.StatusNotFound, gin.H{"error": "subject not found"})
		return
	}

	// Verify teacher is assigned to this subject
	assigned, err := S.store.CheckTeacherSubjectExists(ctx, sqlc.CheckTeacherSubjectExistsParams{
		TeacherID: teacherProfile.ID,
		SubjectID: subjectID,
	})
	if err != nil || !assigned {
		ctx.JSON(http.StatusForbidden, gin.H{"error": "teacher is not assigned to this subject"})
		return
	}

	// 1. Get students
	studentsData, err := S.store.GetSubjectStudents(ctx, subjectID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// 2. Get Dates
	datesData, err := S.store.GetSubjectAttendanceDates(ctx, sqlc.GetSubjectAttendanceDatesParams{
		SubjectID: subjectID,
		TeacherID: teacherProfile.ID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Format dates to simple ISO strings without time for frontend mapping
	var dateStrings []string
	for _, d := range datesData {
		if d.SessionDate.Valid {
			dateStr := d.SessionDate.Time.Format("2006-01-02")
			dateStrings = append(dateStrings, dateStr)
		}
	}

	// 3. Get Records
	recordsData, err := S.store.GetSubjectAttendanceRecords(ctx, sqlc.GetSubjectAttendanceRecordsParams{
		SubjectID: subjectID,
		TeacherID: teacherProfile.ID,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Map records by studentID -> Date -> Status
	studentRecordsMap := make(map[uuid.UUID]map[string]string)
	for _, r := range recordsData {
		if !r.SessionDate.Valid {
			continue
		}
		dateStr := r.SessionDate.Time.Format("2006-01-02")
		studentID := r.StudentID
		if _, exists := studentRecordsMap[studentID]; !exists {
			studentRecordsMap[studentID] = make(map[string]string)
		}
		studentRecordsMap[studentID][dateStr] = string(r.Status)
	}

	// Construct response
	resp := AttendanceSheetResponse{}
	resp.Subject.ID = subject.ID.String()
	resp.Subject.Code = subject.SubjectCode
	resp.Subject.Name = subject.SubjectName
	resp.Dates = dateStrings
	// Initialize slice to avoid null in JSON
	if len(studentsData) == 0 {
		resp.Students = []StudentAttendanceRow{}
	}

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

		// Fill attendance and calculate score
		totalClasses := len(dateStrings)
		presentWeight := 0.0

		for _, ds := range dateStrings {
			status := "none"
			if studentMap, ok := studentRecordsMap[s.StudentID]; ok {
				if statusVal, ok2 := studentMap[ds]; ok2 {
					if statusVal == "late" {
						status = "DP"
						presentWeight += 0.7
					} else {
						status = statusVal
						if status == "present" {
							presentWeight += 1.0
						}
					}
				}
			}
			row.Attendance[ds] = status
		}

		if totalClasses > 0 {
			row.Percentage = int((presentWeight / float64(totalClasses)) * 100)
		}

		resp.Students = append(resp.Students, row)
	}

	ctx.JSON(http.StatusOK, resp)
}
