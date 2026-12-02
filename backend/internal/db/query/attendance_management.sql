-- name: GetClassScheduleForSubjectTeacher :one
SELECT cs.id
FROM class_schedules cs
WHERE cs.subject_id = $1 AND cs.teacher_id = $2 AND cs.is_active = true
LIMIT 1;

-- name: GetOrCreateAttendanceSession :one
INSERT INTO attendance_sessions (
    class_schedule_id,
    session_date,
    started_at
) VALUES (
    $1, $2, NOW()
)
ON CONFLICT (class_schedule_id, session_date) DO UPDATE SET updated_at = NOW()
RETURNING *;

-- name: UpsertAttendanceRecord :one
INSERT INTO attendance_records (
    attendance_session_id,
    student_id,
    status,
    marker,
    marked_by_user_id
) VALUES (
    $1, $2, $3, 'teacher', $4
)
ON CONFLICT (attendance_session_id, student_id) DO UPDATE SET
    status = EXCLUDED.status,
    marker = 'teacher',
    marked_by_user_id = EXCLUDED.marked_by_user_id,
    updated_at = NOW()
RETURNING *;

-- name: GetAttendanceRecordForOverride :one
SELECT id, status FROM attendance_records
WHERE attendance_session_id = $1 AND student_id = $2
LIMIT 1;

-- name: CreateAttendanceOverride :one
INSERT INTO attendance_overrides (
    attendance_record_id,
    old_status,
    new_status,
    changed_by,
    reason
) VALUES (
    $1, $2, $3, $4, $5
) RETURNING *;

-- name: GetSessionAttendance :many
SELECT 
    ar.id AS record_id,
    ar.student_id,
    sp.first_name,
    sp.middle_name,
    sp.last_name,
    sp.roll_no,
    ar.status,
    ar.marker,
    ar.marked_at
FROM attendance_records ar
JOIN student_profiles sp ON ar.student_id = sp.id
WHERE ar.attendance_session_id = $1
ORDER BY sp.roll_no;
