package api

import (
	"fmt"
	"net/http"
	"time"

	"github.com/attendence_backend/internal/api/middleware"
	"github.com/attendence_backend/internal/auth"
	"github.com/attendence_backend/internal/db/sqlc"
	"github.com/gin-gonic/gin"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
)

type createRoutineRequest struct {
	SemesterID string `json:"semester_id" binding:"required"`
	Shift      string `json:"shift" binding:"required"`
}

func (S *Server) CreateRoutineHandler(ctx *gin.Context) {
	var req createRoutineRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	semesterID, err := uuid.Parse(req.SemesterID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid semester_id format")))
		return
	}

	// First, check if routine already exists
	existing, err := S.store.GetRoutineBySemesterAndShift(ctx, sqlc.GetRoutineBySemesterAndShiftParams{
		SemesterID: semesterID,
		Shift:      req.Shift,
	})
	if err == nil {
		ctx.JSON(http.StatusOK, existing)
		return
	}

	arg := sqlc.CreateRoutineParams{
		SemesterID: semesterID,
		Shift:      req.Shift,
	}

	routine, err := S.store.CreateRoutine(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, routine)
}

func (S *Server) GetRoutineHandler(ctx *gin.Context) {
	// e.g. /routines?semester_id=123&shift=MORNING
	semesterIDStr := ctx.Query("semester_id")
	shift := ctx.Query("shift")

	if semesterIDStr == "" || shift == "" {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("semester_id and shift are required")))
		return
	}

	semesterID, err := uuid.Parse(semesterIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid semester_id format")))
		return
	}

	arg := sqlc.GetRoutineBySemesterAndShiftParams{
		SemesterID: semesterID,
		Shift:      shift,
	}

	routine, err := S.store.GetRoutineBySemesterAndShift(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusNotFound, ErrorResponse(err))
		return
	}

	semester, err := S.store.GetSemester(ctx, routine.SemesterID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	slots, err := S.store.ListRoutineSlotsByRoutine(ctx, sqlc.ListRoutineSlotsByRoutineParams{
		RoutineID:      routine.ID,
		IncludePending: false, // Don't show pending proposals by default
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Enrich routine with program_id for frontend (e.g. AddClassModal subject-teachers filter)
	ctx.JSON(http.StatusOK, gin.H{
		"routine": gin.H{
			"id":          routine.ID,
			"semester_id": routine.SemesterID,
			"shift":       routine.Shift,
			"created_at":  routine.CreatedAt,
			"updated_at":  routine.UpdatedAt,
			"program_id":  semester.ProgramID,
		},
		"slots": slots,
	})
}

func (S *Server) ListRoutinesByDeptHandler(ctx *gin.Context) {
	deptIDStr := ctx.Query("dept_id")

	if deptIDStr == "" {
		// If no dept_id is provided, return all routines (for admin view)
		routines, err := S.store.ListRoutines(ctx)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		// Convert ListRoutinesRow to match expected frontend structure loosely
		var formattedRoutines []map[string]interface{}
		for _, r := range routines {
			formattedRoutines = append(formattedRoutines, map[string]interface{}{
				"id":              r.ID,
				"semester_id":     r.SemesterID,
				"shift":           r.Shift,
				"semester_number": r.SemesterNumber,
				"program_name":    r.ProgramName,
				"program_id":      r.ProgramID,
				"program_code":    r.ProgramCode,
				"academic_year":   r.AcademicYear,
			})
		}
		ctx.JSON(http.StatusOK, gin.H{"routines": formattedRoutines})
		return
	}

	deptID, err := uuid.Parse(deptIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid dept_id format")))
		return
	}
	routines, err := S.store.ListRoutinesByDept(ctx, deptID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	ctx.JSON(http.StatusOK, gin.H{"routines": routines})
}

type createRoutineSlotRequest struct {
	RoutineID        string `json:"routine_id" binding:"required"`
	DayOfWeek        int32  `json:"day_of_week"`
	StartTime        string `json:"start_time" binding:"required"`
	EndTime          string `json:"end_time" binding:"required"`
	TeacherSubjectID string `json:"teacher_subject_id" binding:"required"`
	ClassroomID      string `json:"classroom_id"`
	IsPermanent      bool   `json:"is_permanent"`
	SpecificDate     string `json:"specific_date"`
}

type confirmRoutineRequest struct {
	RoutineID string                     `json:"routine_id" binding:"required"`
	Slots     []createRoutineSlotRequest `json:"slots" binding:"required"`
}

func (S *Server) ConfirmRoutineHandler(ctx *gin.Context) {
	var req confirmRoutineRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	routineID, err := uuid.Parse(req.RoutineID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid routine_id")))
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	// HOD check: only for their department
	if payload.Role == "hod" {
		teacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		routine, err := S.store.GetRoutine(ctx, routineID)
		if err != nil {
			ctx.JSON(http.StatusNotFound, ErrorResponse(err))
			return
		}

		semester, err := S.store.GetSemester(ctx, routine.SemesterID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		program, err := S.store.GetProgram(ctx, semester.ProgramID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		if program.DeptID != teacher.DeptID {
			ctx.JSON(http.StatusForbidden, ErrorResponse(fmt.Errorf("this routine does not belong to your department")))
			return
		}
	}

	// 1. Validate all slots for conflicts
	// We do this in a single transaction if possible, or at least before writing anything.
	// For now, let's use a simple approach: check all, then write.

	type preparedSlot struct {
		arg      sqlc.CreateRoutineSlotParams
		teacher  uuid.UUID
		roomID   pgtype.UUID
		specDate pgtype.Date
	}

	preparedSlots := make([]preparedSlot, len(req.Slots))

	for i, s := range req.Slots {
		tsID, err := uuid.Parse(s.TeacherSubjectID)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid teacher_subject_id at index %d", i)))
			return
		}

		startTime, err := parseTime(s.StartTime)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid start_time at index %d", i)))
			return
		}

		endTime, err := parseTime(s.EndTime)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid end_time at index %d", i)))
			return
		}

		specDate, err := parseDate(s.SpecificDate)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid specific_date at index %d", i)))
			return
		}

		var roomID pgtype.UUID
		if s.ClassroomID != "" {
			parsed, err := uuid.Parse(s.ClassroomID)
			if err == nil {
				roomID = pgtype.UUID{Bytes: parsed, Valid: true}
			}
		}

		teacherSubject, err := S.store.GetTeacherSubject(ctx, tsID)
		if err != nil {
			ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid teacher_subject_id at index %d", i)))
			return
		}

		// Validation: check conflicts
		teacherConflicts, err := S.store.CheckTeacherConflict(ctx, sqlc.CheckTeacherConflictParams{
			TeacherID:     teacherSubject.TeacherID,
			DayOfWeek:     s.DayOfWeek,
			ExcludeSlotID: uuid.Nil,
			StartTime:     startTime,
			EndTime:       endTime,
			IsPermanent:   s.IsPermanent,
			SpecificDate:  specDate,
		})
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		if len(teacherConflicts) > 0 {
			conflict := teacherConflicts[0]
			teacherName := "Teacher"
			if tn, ok := teacherSubject.TeacherName.(string); ok {
				teacherName = tn
			}
			msg := fmt.Sprintf("Conflict: Teacher %s is already assigned to subject %v in room %v on %v from %v to %v",
				teacherName, conflict.SubjectCode, conflict.RoomName, s.DayOfWeek, s.StartTime, s.EndTime)
			ctx.JSON(http.StatusConflict, ErrorResponse(fmt.Errorf("%s", msg)))
			return
		}

		if roomID.Valid {
			roomConflicts, err := S.store.CheckClassroomConflict(ctx, sqlc.CheckClassroomConflictParams{
				ClassroomID:   roomID,
				DayOfWeek:     s.DayOfWeek,
				ExcludeSlotID: uuid.Nil,
				StartTime:     startTime,
				EndTime:       endTime,
				SpecificDate:  specDate,
			})
			if err != nil {
				ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
				return
			}
			if len(roomConflicts) > 0 {
				conflict := roomConflicts[0]
				teacherName := "Unknown"
				if tn, ok := conflict.TeacherName.(string); ok {
					teacherName = tn
				}
				msg := fmt.Sprintf("Conflict: Room %v is already occupied by teacher %v for subject %v on %v from %v to %v",
					conflict.RoomName, teacherName, conflict.SubjectCode, s.DayOfWeek, s.StartTime, s.EndTime)
				ctx.JSON(http.StatusConflict, ErrorResponse(fmt.Errorf("%s", msg)))
				return
			}
		}

		preparedSlots[i] = preparedSlot{
			arg: sqlc.CreateRoutineSlotParams{
				RoutineID:        routineID,
				DayOfWeek:        s.DayOfWeek,
				StartTime:        startTime,
				EndTime:          endTime,
				TeacherSubjectID: tsID,
				ClassroomID:      roomID,
				IsPermanent:      s.IsPermanent,
				SpecificDate:     specDate,
				Status:           "APPROVED",
			},
		}
	}

	// 2. Clear existing slots for this routine and insert new ones in a transaction
	var createdSlots []sqlc.RoutineSlot
	err = S.store.ExecTx(ctx, func(q *sqlc.Queries) error {
		// List existing slots to delete
		existingSlots, err := q.ListRoutineSlotsByRoutine(ctx, sqlc.ListRoutineSlotsByRoutineParams{
			RoutineID:      routineID,
			IncludePending: true,
		})
		if err != nil {
			return err
		}

		// Delete existing slots
		for _, es := range existingSlots {
			if err := q.DeleteRoutineSlot(ctx, es.ID); err != nil {
				return err
			}
		}

		// Insert new slots
		createdSlots = make([]sqlc.RoutineSlot, len(preparedSlots))
		for i, ps := range preparedSlots {
			slot, err := q.CreateRoutineSlot(ctx, ps.arg)
			if err != nil {
				return err
			}
			createdSlots[i] = slot
			
			// Automatically create/sync class schedule for approved slots
			if slot.Status == "APPROVED" {
				_, _ = q.CreateClassScheduleForRoutineSlot(ctx, slot.ID)
			}
		}
		return nil
	})

	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, createdSlots)
}

func parseTime(t string) (pgtype.Time, error) {
	if len(t) == 5 {
		t += ":00" // convert 10:05 to 10:05:00
	}
	pt, err := time.Parse("15:04:05", t)
	if err != nil {
		return pgtype.Time{}, err
	}
	return pgtype.Time{
		Microseconds: int64(pt.Hour()*3600000000 + pt.Minute()*60000000 + pt.Second()*1000000),
		Valid:        true,
	}, nil
}

func parseDate(d string) (pgtype.Date, error) {
	if d == "" {
		return pgtype.Date{}, nil
	}
	t, err := time.Parse("2006-01-02", d)
	if err != nil {
		return pgtype.Date{}, err
	}
	return pgtype.Date{
		Time:  t,
		Valid: true,
	}, nil
}

func (S *Server) AdminCreateRoutineSlotHandler(ctx *gin.Context) {
	S.createOrProposeSlot(ctx, "APPROVED")
}

func (S *Server) TeacherProposeSlotHandler(ctx *gin.Context) {
	S.createOrProposeSlot(ctx, "PROPOSED")
}

func (S *Server) createOrProposeSlot(ctx *gin.Context, status string) {
	var req createRoutineSlotRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	routineID, _ := uuid.Parse(req.RoutineID)
	tsID, _ := uuid.Parse(req.TeacherSubjectID)

	var roomID pgtype.UUID
	if req.ClassroomID != "" {
		parsed, err := uuid.Parse(req.ClassroomID)
		if err == nil {
			roomID = pgtype.UUID{Bytes: parsed, Valid: true}
		}
	}

	startTime, err := parseTime(req.StartTime)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid start_time")))
		return
	}
	endTime, err := parseTime(req.EndTime)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid end_time")))
		return
	}

	specDate, err := parseDate(req.SpecificDate)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid specific_date")))
		return
	}

	// 1. Check teacher double booking
	teacherSubject, err := S.store.GetTeacherSubject(ctx, tsID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid teacher_subject_id")))
		return
	}

	teacherConflicts, err := S.store.CheckTeacherConflict(ctx, sqlc.CheckTeacherConflictParams{
		TeacherID:     teacherSubject.TeacherID,
		DayOfWeek:     req.DayOfWeek,
		ExcludeSlotID: uuid.Nil,
		StartTime:     startTime,
		EndTime:       endTime,
		IsPermanent:   req.IsPermanent,
		SpecificDate:  specDate,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	if len(teacherConflicts) > 0 {
		ctx.JSON(http.StatusConflict, ErrorResponse(fmt.Errorf("teacher is already booked at this time")))
		return
	}

	// 2. Check classroom collision
	if roomID.Valid {
		roomConflicts, err := S.store.CheckClassroomConflict(ctx, sqlc.CheckClassroomConflictParams{
			ClassroomID:   roomID,
			DayOfWeek:     req.DayOfWeek,
			ExcludeSlotID: uuid.Nil,
			StartTime:     startTime,
			EndTime:       endTime,
			SpecificDate:  specDate,
		})
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		if len(roomConflicts) > 0 {
			ctx.JSON(http.StatusConflict, ErrorResponse(fmt.Errorf("classroom is already booked at this time")))
			return
		}
	}

	arg := sqlc.CreateRoutineSlotParams{
		RoutineID:        routineID,
		DayOfWeek:        req.DayOfWeek,
		StartTime:        startTime,
		EndTime:          endTime,
		TeacherSubjectID: tsID,
		ClassroomID:      roomID,
		IsPermanent:      req.IsPermanent,
		SpecificDate:     specDate,
		Status:           status,
	}

	slot, err := S.store.CreateRoutineSlot(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Automatically create class schedule for approved slots
	if slot.Status == "APPROVED" {
		_, _ = S.store.CreateClassScheduleForRoutineSlot(ctx, slot.ID)
	}

	ctx.JSON(http.StatusOK, slot)
}

func (S *Server) checkRoutineCR(ctx *gin.Context, slotID uuid.UUID) error {
	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	// Admin and HOD bypass check
	if payload.Role == "admin" || payload.Role == "hod" {
		return nil
	}

	// 1. Get the slot and routine
	slot, err := S.store.GetRoutineSlot(ctx, slotID)
	if err != nil {
		return fmt.Errorf("slot not found")
	}

	routine, err := S.store.GetRoutine(ctx, slot.RoutineID)
	if err != nil {
		return fmt.Errorf("routine not found")
	}

	// 2. Get user's student profile
	profile, err := S.store.GetStudentProfileByUserID(ctx, payload.Uid)
	if err != nil {
		return fmt.Errorf("student profile not found")
	}

	// 3. Compare semester IDs
	if profile.SemesterID != routine.SemesterID {
		return fmt.Errorf("you are not a CR/VCR for this semester")
	}

	return nil
}

func (S *Server) CRApproveSlotHandler(ctx *gin.Context) {
	slotIDStr := ctx.Param("id")
	slotID, err := uuid.Parse(slotIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid id")))
		return
	}

	if err := S.checkRoutineCR(ctx, slotID); err != nil {
		ctx.JSON(http.StatusForbidden, ErrorResponse(err))
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	arg := sqlc.UpdateRoutineSlotStatusParams{
		ID:         slotID,
		Status:     "APPROVED",
		ApprovedBy: pgtype.UUID{Bytes: payload.Uid, Valid: true},
	}

	slot, err := S.store.UpdateRoutineSlotStatus(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Automatically create class schedule when approved
	if slot.Status == "APPROVED" {
		_, _ = S.store.CreateClassScheduleForRoutineSlot(ctx, slot.ID)
	}

	ctx.JSON(http.StatusOK, slot)
}

func (S *Server) CRRejectSlotHandler(ctx *gin.Context) {
	slotIDStr := ctx.Param("id")
	slotID, err := uuid.Parse(slotIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid id")))
		return
	}

	if err := S.checkRoutineCR(ctx, slotID); err != nil {
		ctx.JSON(http.StatusForbidden, ErrorResponse(err))
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	arg := sqlc.UpdateRoutineSlotStatusParams{
		ID:         slotID,
		Status:     "REJECTED",
		ApprovedBy: pgtype.UUID{Bytes: payload.Uid, Valid: true},
	}

	slot, err := S.store.UpdateRoutineSlotStatus(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	ctx.JSON(http.StatusOK, slot)
}

func (S *Server) AdminDeleteRoutineSlotHandler(ctx *gin.Context) {
	slotIDStr := ctx.Param("id")
	slotID, err := uuid.Parse(slotIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid id")))
		return
	}

	err = S.store.DeleteRoutineSlot(ctx, slotID)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "slot deleted successfully"})
}

func (S *Server) AdminUpdateRoutineSlotHandler(ctx *gin.Context) {
	slotIDStr := ctx.Param("id")
	slotID, err := uuid.Parse(slotIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid slot id")))
		return
	}

	var req createRoutineSlotRequest
	if err := ctx.ShouldBindJSON(&req); err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(err))
		return
	}

	tsID, _ := uuid.Parse(req.TeacherSubjectID)
	var roomID pgtype.UUID
	if req.ClassroomID != "" {
		parsed, err := uuid.Parse(req.ClassroomID)
		if err == nil {
			roomID = pgtype.UUID{Bytes: parsed, Valid: true}
		}
	}

	startTime, err := parseTime(req.StartTime)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid start_time")))
		return
	}
	endTime, err := parseTime(req.EndTime)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid end_time")))
		return
	}
	specDate, err := parseDate(req.SpecificDate)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid specific_date")))
		return
	}

	// 1. Check teacher double booking (exclude current slot)
	teacherSubject, err := S.store.GetTeacherSubject(ctx, tsID)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid teacher_subject_id")))
		return
	}

	teacherConflicts, err := S.store.CheckTeacherConflict(ctx, sqlc.CheckTeacherConflictParams{
		TeacherID:     teacherSubject.TeacherID,
		DayOfWeek:     req.DayOfWeek,
		ExcludeSlotID: slotID,
		StartTime:     startTime,
		EndTime:       endTime,
		IsPermanent:   req.IsPermanent,
		SpecificDate:  specDate,
	})
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}
	if len(teacherConflicts) > 0 {
		ctx.JSON(http.StatusConflict, ErrorResponse(fmt.Errorf("teacher is already booked at this time")))
		return
	}

	// 2. Check classroom collision (exclude current slot)
	if roomID.Valid {
		roomConflicts, err := S.store.CheckClassroomConflict(ctx, sqlc.CheckClassroomConflictParams{
			ClassroomID:   roomID,
			DayOfWeek:     req.DayOfWeek,
			ExcludeSlotID: slotID,
			StartTime:     startTime,
			EndTime:       endTime,
			SpecificDate:  specDate,
		})
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}
		if len(roomConflicts) > 0 {
			ctx.JSON(http.StatusConflict, ErrorResponse(fmt.Errorf("classroom is already booked at this time")))
			return
		}
	}

	arg := sqlc.UpdateRoutineSlotParams{
		ID:               slotID,
		StartTime:        startTime,
		EndTime:          endTime,
		TeacherSubjectID: tsID,
		ClassroomID:      roomID,
		IsPermanent:      req.IsPermanent,
		SpecificDate:     specDate,
	}

	slot, err := S.store.UpdateRoutineSlot(ctx, arg)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	// Re-sync class schedule if approved
	if slot.Status == "APPROVED" {
		_, _ = S.store.CreateClassScheduleForRoutineSlot(ctx, slot.ID)
	}

	ctx.JSON(http.StatusOK, slot)
}

func (S *Server) DeleteRoutineHandler(ctx *gin.Context) {
	routineIDStr := ctx.Param("id")
	routineID, err := uuid.Parse(routineIDStr)
	if err != nil {
		ctx.JSON(http.StatusBadRequest, ErrorResponse(fmt.Errorf("invalid routine_id")))
		return
	}

	payload := ctx.MustGet(middleware.AuthorizationPayloadKey).(*auth.Payload)

	// HOD check: only for their department
	if payload.Role == "hod" {
		teacher, err := S.store.GetTeacherProfileByUserID(ctx, payload.Uid)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		routine, err := S.store.GetRoutine(ctx, routineID)
		if err != nil {
			ctx.JSON(http.StatusNotFound, ErrorResponse(err))
			return
		}

		semester, err := S.store.GetSemester(ctx, routine.SemesterID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		program, err := S.store.GetProgram(ctx, semester.ProgramID)
		if err != nil {
			ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
			return
		}

		if program.DeptID != teacher.DeptID {
			ctx.JSON(http.StatusForbidden, ErrorResponse(fmt.Errorf("this routine does not belong to your department")))
			return
		}
	}

	// 2. Clear existing slots for this routine and delete routine in a transaction
	err = S.store.ExecTx(ctx, func(q *sqlc.Queries) error {
		// List existing slots to delete
		existingSlots, err := q.ListRoutineSlotsByRoutine(ctx, sqlc.ListRoutineSlotsByRoutineParams{
			RoutineID:      routineID,
			IncludePending: true,
		})
		if err != nil {
			return err
		}

		// Delete existing slots
		for _, es := range existingSlots {
			if err := q.DeleteRoutineSlot(ctx, es.ID); err != nil {
				return err
			}
		}

		// Delete the routine itself
		if err := q.DeleteRoutine(ctx, routineID); err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		ctx.JSON(http.StatusInternalServerError, ErrorResponse(err))
		return
	}

	ctx.JSON(http.StatusOK, gin.H{"message": "routine and all slots deleted successfully"})
}
