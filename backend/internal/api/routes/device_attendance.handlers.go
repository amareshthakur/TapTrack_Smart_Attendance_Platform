package api

import (
	"crypto/subtle"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

type DeviceAttendanceRequest struct {
	UID      string `json:"uid" binding:"required"`
	Method   string `json:"method" binding:"required"`
	DeviceID string `json:"device_id" binding:"required"`
}

type DeviceAttendanceResponse struct {
	Status              string `json:"status"`
	Name                string `json:"name,omitempty"`
	Message             string `json:"message"`
	FingerprintEnrolled bool   `json:"fingerprint_enrolled"`
}

func (S *Server) MarkDeviceAttendance(ctx *gin.Context) {
	if !S.isAuthorizedDevice(ctx) {
		ctx.JSON(http.StatusUnauthorized, DeviceAttendanceResponse{
			Status:  "error",
			Message: "Unauthorized device",
		})
		return
	}

	var req DeviceAttendanceRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, DeviceAttendanceResponse{
			Status:  "error",
			Message: "Invalid attendance payload",
		})
		return
	}

	req.UID = strings.TrimSpace(req.UID)
	req.Method = strings.ToUpper(strings.TrimSpace(req.Method))
	req.DeviceID = strings.TrimSpace(req.DeviceID)
	if req.UID == "" || req.DeviceID == "" || (req.Method != "RFID" && req.Method != "FINGERPRINT" && req.Method != "FINGER") {
		ctx.JSON(http.StatusBadRequest, DeviceAttendanceResponse{
			Status:  "error",
			Message: "Invalid uid, method, or device_id",
		})
		return
	}

	student, err := S.store.GetStudentByDeviceCredential(ctx, sqlc.GetStudentByDeviceCredentialParams{
		Method: req.Method,
		Uid:    req.UID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			ctx.JSON(http.StatusOK, DeviceAttendanceResponse{
				Status:  "new",
				Message: fmt.Sprintf("%s not registered. Ask your admin to register your data.", req.Method),
			})
			return
		}
		ctx.JSON(http.StatusInternalServerError, DeviceAttendanceResponse{
			Status:  "error",
			Message: "Student lookup failed",
		})
		return
	}

	fingerprintEnrolled := false
	if req.Method == "RFID" {
		enrolled, err := S.store.CheckStudentFingerprintEnrolled(ctx, student.ID)
		if err == nil {
			if b, ok := enrolled.(bool); ok {
				fingerprintEnrolled = b
			}
		}
	}

	studentName := formatDeviceStudentName(student.FirstName, student.MiddleName, student.LastName)

	// Use Nepal timezone (Asia/Kathmandu) to ensure correct day_of_week and time
	// regardless of server system timezone
	nepalTZ, err := time.LoadLocation("Asia/Kathmandu")
	if err != nil {
		// Fallback: manually create Nepal timezone offset (+5:45)
		nepalTZ = time.FixedZone("NPT", 5*3600+45*60)
	}
	now := time.Now().In(nepalTZ)
	sessionDate := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())

	dayOfWeek := int32(now.Weekday())
	currentTime := timeToPgTime(now)

	fmt.Printf("[DeviceAttendance] Student=%s, ID=%s, Day=%d (%s), Time=%02d:%02d:%02d, Date=%s\n",
		studentName, student.ID, dayOfWeek, now.Weekday().String(),
		now.Hour(), now.Minute(), now.Second(), sessionDate.Format("2006-01-02"))

	activeSlot, err := S.store.GetActiveRoutineSlotForStudentAtDevice(ctx, sqlc.GetActiveRoutineSlotForStudentAtDeviceParams{
		StudentID:   student.ID,
		DeviceID:    req.DeviceID,
		DayOfWeek:   dayOfWeek,
		CurrentTime: currentTime,
		SessionDate: pgtype.Date{Time: sessionDate, Valid: true},
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			fallbackSlot, fallbackErr := S.store.GetActiveRoutineSlotForStudent(ctx, sqlc.GetActiveRoutineSlotForStudentParams{
				StudentID:   student.ID,
				DayOfWeek:   dayOfWeek,
				CurrentTime: currentTime,
				SessionDate: pgtype.Date{Time: sessionDate, Valid: true},
			})
			if fallbackErr != nil {
				if errors.Is(fallbackErr, pgx.ErrNoRows) {
					fmt.Printf("[DeviceAttendance] No active class for student %s on device=%s day=%d at %02d:%02d\n",
						studentName, req.DeviceID, dayOfWeek, now.Hour(), now.Minute())
					ctx.JSON(http.StatusOK, DeviceAttendanceResponse{
						Status:              "rejected",
						Name:                studentName,
						Message:             fmt.Sprintf("No active class (day=%d, time=%02d:%02d)", dayOfWeek, now.Hour(), now.Minute()),
						FingerprintEnrolled: fingerprintEnrolled,
					})
					return
				}
				fmt.Printf("[DeviceAttendance] Routine fallback lookup error for student %s: %v\n", studentName, fallbackErr)
				ctx.JSON(http.StatusInternalServerError, DeviceAttendanceResponse{
					Status:  "error",
					Message: "Routine lookup failed",
				})
				return
			}
			activeSlot = sqlc.GetActiveRoutineSlotForStudentAtDeviceRow{
				RoutineSlotID: fallbackSlot.RoutineSlotID,
				TeacherID:     fallbackSlot.TeacherID,
				SubjectID:     fallbackSlot.SubjectID,
				SemesterID:    fallbackSlot.SemesterID,
				ProgramID:     fallbackSlot.ProgramID,
				DayOfWeek:     fallbackSlot.DayOfWeek,
				StartTime:     fallbackSlot.StartTime,
				EndTime:       fallbackSlot.EndTime,
			}
		} else {
			fmt.Printf("[DeviceAttendance] Routine device lookup error for student %s: %v\n", studentName, err)
			ctx.JSON(http.StatusInternalServerError, DeviceAttendanceResponse{
				Status:  "error",
				Message: "Routine lookup failed",
			})
			return
		}
	}

	fmt.Printf("[DeviceAttendance] Found active slot: routine_slot_id=%s, start=%v, end=%v\n",
		activeSlot.RoutineSlotID, activeSlot.StartTime, activeSlot.EndTime)

	// Calculate DP (Late) Status
	status := sqlc.AttendanceStatusPresent
	slotStartTimeStr := activeSlot.StartTime.Microseconds / 1000000 // pgtype.Time is in microseconds
	// StartTime is microseconds since midnight
	slotStartSeconds := slotStartTimeStr
	nowSeconds := int64(now.Hour()*3600 + now.Minute()*60 + now.Second())
	delaySeconds := nowSeconds - slotStartSeconds
	if delaySeconds > 45*60 {
		status = sqlc.AttendanceStatusLate
	}

	var record sqlc.AttendanceRecord
	err = S.store.ExecTx(ctx, func(q *sqlc.Queries) error {
		classScheduleID, err := q.GetClassScheduleForRoutineSlot(ctx, activeSlot.RoutineSlotID)
		if err != nil {
			if !errors.Is(err, pgx.ErrNoRows) {
				return err
			}

			classSchedule, err := q.CreateClassScheduleForRoutineSlot(ctx, activeSlot.RoutineSlotID)
			if err != nil {
				return err
			}
			classScheduleID = classSchedule.ID
		}

		attendanceSession, err := q.GetOrCreateAttendanceSession(ctx, sqlc.GetOrCreateAttendanceSessionParams{
			ClassScheduleID: classScheduleID,
			SessionDate:     pgtype.Date{Time: sessionDate, Valid: true},
		})
		if err != nil {
			return err
		}

		record, err = q.UpsertDeviceAttendanceRecord(ctx, sqlc.UpsertDeviceAttendanceRecordParams{
			AttendanceSessionID: attendanceSession.ID,
			StudentID:           student.ID,
			Status:              status,
			Method:              req.Method,
			Notes:               fmt.Sprintf("device_id=%s", req.DeviceID),
		})
		return err
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, DeviceAttendanceResponse{
			Status:  "rejected",
			Message: "Save Failed",
		})
		return
	}

	ctx.JSON(http.StatusOK, DeviceAttendanceResponse{
		Status:              "known",
		Name:                studentName,
		Message:             fmt.Sprintf("Attendance OK at %s", record.MarkedAt.Format("15:04")),
		FingerprintEnrolled: fingerprintEnrolled,
	})
}

func (S *Server) isAuthorizedDevice(ctx *gin.Context) bool {
	expectedKey := strings.TrimSpace(S.config.DeviceAPIKey)
	if expectedKey == "" {
		return true
	}

	actualKey := ctx.GetHeader("X-Device-API-Key")
	return subtle.ConstantTimeCompare([]byte(actualKey), []byte(expectedKey)) == 1
}

// ========== Device Fingerprint Enrollment ==========

type DeviceFingerprintEnrollRequest struct {
	RFIDUID       string `json:"rfid_uid" binding:"required"`
	FingerprintID string `json:"fingerprint_id" binding:"required"`
	DeviceID      string `json:"device_id" binding:"required"`
}

type DeviceFingerprintEnrollResponse struct {
	Status    string `json:"status"`
	Message   string `json:"message"`
	FirstName string `json:"first_name,omitempty"`
	LastName  string `json:"last_name,omitempty"`
}

// DeviceEnrollFingerprint allows the ESP32 device to save a fingerprint ID
// for a student identified by their RFID UID. Authenticated via X-Device-API-Key.
func (S *Server) DeviceEnrollFingerprint(ctx *gin.Context) {
	if !S.isAuthorizedDevice(ctx) {
		ctx.JSON(http.StatusUnauthorized, DeviceFingerprintEnrollResponse{
			Status:  "error",
			Message: "Unauthorized device",
		})
		return
	}

	var req DeviceFingerprintEnrollRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, DeviceFingerprintEnrollResponse{
			Status:  "error",
			Message: "Invalid request payload",
		})
		return
	}

	req.RFIDUID = strings.TrimSpace(req.RFIDUID)
	req.FingerprintID = strings.TrimSpace(req.FingerprintID)
	req.DeviceID = strings.TrimSpace(req.DeviceID)

	if req.RFIDUID == "" || req.FingerprintID == "" {
		ctx.JSON(http.StatusBadRequest, DeviceFingerprintEnrollResponse{
			Status:  "error",
			Message: "rfid_uid and fingerprint_id are required",
		})
		return
	}

	// Update student fingerprint by RFID
	updated, err := S.store.UpdateStudentFingerprintByRFID(ctx, sqlc.UpdateStudentFingerprintByRFIDParams{
		RfidUid:       req.RFIDUID,
		FingerprintID: req.FingerprintID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			ctx.JSON(http.StatusNotFound, DeviceFingerprintEnrollResponse{
				Status:  "error",
				Message: "No student found with this RFID",
			})
			return
		}
		fmt.Printf("Error enrolling fingerprint for RFID %s: %v\n", req.RFIDUID, err)
		ctx.JSON(http.StatusInternalServerError, DeviceFingerprintEnrollResponse{
			Status:  "error",
			Message: "Failed to save fingerprint",
		})
		return
	}

	fmt.Printf("Fingerprint %s enrolled for student %s %s (RFID: %s) via device %s\n",
		req.FingerprintID, updated.FirstName, updated.LastName, req.RFIDUID, req.DeviceID)

	ctx.JSON(http.StatusOK, DeviceFingerprintEnrollResponse{
		Status:    "success",
		Message:   "Fingerprint enrolled successfully",
		FirstName: updated.FirstName,
		LastName:  updated.LastName,
	})
}

func formatDeviceStudentName(firstName string, middleName pgtype.Text, lastName string) string {
	parts := []string{firstName}
	if middleName.Valid && strings.TrimSpace(middleName.String) != "" {
		parts = append(parts, strings.TrimSpace(middleName.String))
	}
	parts = append(parts, lastName)
	return strings.Join(parts, " ")
}

func timeToPgTime(t time.Time) pgtype.Time {
	return pgtype.Time{
		Microseconds: int64(t.Hour())*3_600_000_000 + int64(t.Minute())*60_000_000 + int64(t.Second())*1_000_000 + int64(t.Nanosecond()/1_000),
		Valid:        true,
	}
}
