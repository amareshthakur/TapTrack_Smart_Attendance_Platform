package api

import (
	"fmt"
	"net/http"
	"strings"

	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

// ========== RFID Assignment (Admin Only) ==========

type AssignRFIDRequest struct {
	StudentID string `json:"student_id" binding:"required"`
	RFIDUID   string `json:"rfid_uid" binding:"required"`
}

type AssignRFIDResponse struct {
	Message   string `json:"message"`
	StudentID string `json:"student_id"`
	RFIDUID   string `json:"rfid_uid"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
	RollNo    string `json:"roll_no"`
}

// AssignRFIDToStudent allows admin to assign a unique RFID code to a student.
// This endpoint requires admin role authorization.
func (S *Server) AssignRFIDToStudent(ctx *gin.Context) {
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid auth payload"})
		return
	}

	var req AssignRFIDRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	// Validate inputs
	studentID, err := uuid.Parse(req.StudentID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid student_id format"})
		return
	}

	req.RFIDUID = strings.TrimSpace(req.RFIDUID)
	if req.RFIDUID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "rfid_uid cannot be empty"})
		return
	}

	// Get student profile to verify it exists
	_, err = S.store.GetStudentProfileByID(ctx, studentID)
	if err != nil {
		if err == pgx.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "student not found"})
			return
		}
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to retrieve student"})
		return
	}

	// Update student with RFID
	updatedProfile, err := S.store.UpdateStudentRFID(ctx, sqlc.UpdateStudentRFIDParams{
		ID:      studentID,
		RfidUid: pgtype.Text{String: req.RFIDUID, Valid: true},
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to assign RFID"})
		return
	}

	// Log the action
	logEntry := fmt.Sprintf("Assigned RFID %s to student %s (ID: %s)",
		req.RFIDUID, updatedProfile.FirstName+" "+updatedProfile.LastName, studentID.String())
	_ = logAdminAction(ctx, S.store, payload.Uid, "ASSIGN_RFID", logEntry)

	ctx.JSON(http.StatusOK, AssignRFIDResponse{
		Message:   "RFID successfully assigned to student",
		StudentID: studentID.String(),
		RFIDUID:   updatedProfile.RfidUid.String,
		FirstName: updatedProfile.FirstName,
		LastName:  updatedProfile.LastName,
		RollNo:    updatedProfile.RollNo,
	})
}

// ========== Edit RFID (Admin Only) ==========

type EditRFIDRequest struct {
	StudentID  string `json:"student_id" binding:"required"`
	NewRFIDUID string `json:"new_rfid_uid" binding:"required"`
}

type EditRFIDResponse struct {
	Message    string `json:"message"`
	StudentID  string `json:"student_id"`
	OldRFIDUID string `json:"old_rfid_uid"`
	NewRFIDUID string `json:"new_rfid_uid"`
	FirstName  string `json:"first_name"`
	LastName   string `json:"last_name"`
	RollNo     string `json:"roll_no"`
}

// EditRFIDCode allows admin to update/correct an RFID code that was incorrectly assigned.
func (S *Server) EditRFIDCode(ctx *gin.Context) {
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid auth payload"})
		return
	}

	var req EditRFIDRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	// Validate inputs
	studentID, err := uuid.Parse(req.StudentID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid student_id format"})
		return
	}

	req.NewRFIDUID = strings.TrimSpace(req.NewRFIDUID)
	if req.NewRFIDUID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "new_rfid_uid cannot be empty"})
		return
	}

	// Get current student profile to get old RFID
	oldProfile, err := S.store.GetStudentProfileByID(ctx, studentID)
	if err != nil {
		if err == pgx.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "student not found"})
			return
		}
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to retrieve student"})
		return
	}

	oldRFID := oldProfile.RfidUid.String

	// Update student with new RFID
	updatedProfile, err := S.store.UpdateStudentRFID(ctx, sqlc.UpdateStudentRFIDParams{
		ID:      studentID,
		RfidUid: pgtype.Text{String: req.NewRFIDUID, Valid: true},
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to update RFID"})
		return
	}

	// Log the action
	logEntry := fmt.Sprintf("Updated RFID for student %s (ID: %s) from '%s' to '%s'",
		updatedProfile.FirstName+" "+updatedProfile.LastName, studentID.String(), oldRFID, req.NewRFIDUID)
	_ = logAdminAction(ctx, S.store, payload.Uid, "EDIT_RFID", logEntry)

	ctx.JSON(http.StatusOK, EditRFIDResponse{
		Message:    "RFID successfully updated",
		StudentID:  studentID.String(),
		OldRFIDUID: oldRFID,
		NewRFIDUID: updatedProfile.RfidUid.String,
		FirstName:  updatedProfile.FirstName,
		LastName:   updatedProfile.LastName,
		RollNo:     updatedProfile.RollNo,
	})
}

// ========== Fingerprint Enrollment (Student Only) ==========

type EnrollFingerprintRequest struct {
	FingerprintID string `json:"fingerprint_id" binding:"required"`
}

type EnrollFingerprintResponse struct {
	Message   string `json:"message"`
	Enrolled  bool   `json:"enrolled"`
	FirstName string `json:"first_name"`
	LastName  string `json:"last_name"`
}

// EnrollFingerprint allows a student to enroll their fingerprint for the first time.
// This is typically called after the device detects the student has no fingerprint on file.
func (S *Server) EnrollFingerprint(ctx *gin.Context) {
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid auth payload"})
		return
	}

	var req EnrollFingerprintRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "invalid request"})
		return
	}

	req.FingerprintID = strings.TrimSpace(req.FingerprintID)
	if req.FingerprintID == "" {
		ctx.JSON(http.StatusBadRequest, gin.H{"error": "fingerprint_id cannot be empty"})
		return
	}

	// Get student profile
	_, err := S.store.GetStudentProfileByUserID(ctx, payload.Uid)
	if err != nil {
		if err == pgx.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "student profile not found"})
			return
		}
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to retrieve profile"})
		return
	}

	// Update student with fingerprint
	updatedProfile, err := S.store.UpdateStudentFingerprint(ctx, sqlc.UpdateStudentFingerprintParams{
		UserID:        payload.Uid,
		FingerprintID: pgtype.Text{String: req.FingerprintID, Valid: true},
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to enroll fingerprint"})
		return
	}

	ctx.JSON(http.StatusOK, EnrollFingerprintResponse{
		Message:   "Fingerprint successfully enrolled",
		Enrolled:  true,
		FirstName: updatedProfile.FirstName,
		LastName:  updatedProfile.LastName,
	})
}

// ========== Enrollment Status Check (Student Only) ==========

type EnrollmentStatusResponse struct {
	FingerprintEnrolled bool   `json:"fingerprint_enrolled"`
	RFIDUID             string `json:"rfid_uid,omitempty"`
	FingerprintID       string `json:"fingerprint_id,omitempty"`
	FirstName           string `json:"first_name"`
	LastName            string `json:"last_name"`
	Message             string `json:"message"`
}

// CheckEnrollmentStatus returns the enrollment status of the current student's hardware.
// This tells whether fingerprint is enrolled and whether RFID is assigned.
func (S *Server) CheckEnrollmentStatus(ctx *gin.Context) {
	payloadValue, exists := ctx.Get("authorization_payload")
	if !exists {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "unauthorized"})
		return
	}
	payload, ok := payloadValue.(*auth.Payload)
	if !ok {
		ctx.JSON(http.StatusUnauthorized, gin.H{"error": "invalid auth payload"})
		return
	}

	// Get student profile
	studentProfile, err := S.store.GetStudentProfileByUserID(ctx, payload.Uid)
	if err != nil {
		if err == pgx.ErrNoRows {
			ctx.JSON(http.StatusNotFound, gin.H{"error": "student profile not found"})
			return
		}
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to retrieve profile"})
		return
	}

	response := EnrollmentStatusResponse{
		FirstName:           studentProfile.FirstName,
		LastName:            studentProfile.LastName,
		FingerprintEnrolled: studentProfile.FingerprintID.Valid && strings.TrimSpace(studentProfile.FingerprintID.String) != "",
		RFIDUID:             studentProfile.RfidUid.String,
	}

	if response.FingerprintEnrolled {
		response.FingerprintID = studentProfile.FingerprintID.String
		response.Message = "Your fingerprint is enrolled. You can use either RFID or fingerprint for attendance."
	} else if studentProfile.RfidUid.Valid && strings.TrimSpace(studentProfile.RfidUid.String) != "" {
		response.Message = "Your RFID is assigned. You need to enroll your fingerprint at the device."
	} else {
		response.Message = "Please wait for your admin to assign you an RFID code."
	}

	ctx.JSON(http.StatusOK, response)
}

// ========== Get All Students (Admin/HOD Only) ==========

type StudentListItem struct {
	ID             string `json:"id"`
	UserID         string `json:"user_id"`
	FirstName      string `json:"first_name"`
	MiddleName     string `json:"middle_name,omitempty"`
	LastName       string `json:"last_name"`
	RollNo         string `json:"roll_no"`
	Email          string `json:"email"`
	RFIDUID        string `json:"rfid_uid,omitempty"`
	FingerprintID  string `json:"fingerprint_id,omitempty"`
	ProgramName    string `json:"program_name"`
	ProgramCode    string `json:"program_code"`
	SemesterNumber int32  `json:"semester_number"`
}

// GetAllStudents retrieves a list of all students for admin to assign RFID codes.
// Requires admin or HOD role authorization.
func (S *Server) GetAllStudents(ctx *gin.Context) {
	// Get all students from database
	students, err := S.store.GetAllStudents(ctx)
	if err != nil {
		fmt.Printf("Error fetching students: %v\n", err)
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "failed to fetch students"})
		return
	}

	// Convert to response format
	var response []StudentListItem
	for _, student := range students {
		response = append(response, StudentListItem{
			ID:             student.ID.String(),
			UserID:         student.UserID.String(),
			FirstName:      student.FirstName,
			MiddleName:     student.MiddleName.String,
			LastName:       student.LastName,
			RollNo:         student.RollNo,
			Email:          student.Email,
			RFIDUID:        student.RfidUid.String,
			FingerprintID:  student.FingerprintID.String,
			ProgramName:    student.ProgramName,
			ProgramCode:    student.ProgramCode.String,
			SemesterNumber: student.SemesterNumber,
		})
	}

	ctx.JSON(http.StatusOK, gin.H{
		"count": len(response),
		"data":  response,
	})
}

// Helper function to log admin actions
func logAdminAction(ctx *gin.Context, store sqlc.Store, adminID uuid.UUID, action string, details string) error {
	// This would call an audit logging function if you have one
	// For now, this is a placeholder
	return nil
}
