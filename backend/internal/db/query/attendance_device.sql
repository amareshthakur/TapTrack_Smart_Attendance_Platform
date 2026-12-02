-- name: GetStudentByDeviceCredential :one
SELECT
    id,
    user_id,
    first_name,
    middle_name,
    last_name,
    roll_no,
    semester_id,
    program_id
FROM student_profiles
WHERE (
    UPPER(sqlc.arg('method')::text) = 'RFID'
    AND UPPER(rfid_uid) = UPPER(sqlc.arg('uid')::text)
) OR (
    UPPER(sqlc.arg('method')::text) IN ('FINGERPRINT', 'FINGER')
    AND fingerprint_id = sqlc.arg('uid')::text
)
LIMIT 1;

-- name: UpdateStudentFingerprintByRFID :one
UPDATE student_profiles
SET fingerprint_id = sqlc.arg('fingerprint_id')::text, updated_at = NOW()
WHERE UPPER(rfid_uid) = UPPER(sqlc.arg('rfid_uid')::text)
RETURNING id, user_id, first_name, last_name, rfid_uid, fingerprint_id;

-- name: GetActiveRoutineSlotForStudent :one
SELECT
    rs.id AS routine_slot_id,
    ts.teacher_id,
    ts.subject_id,
    r.semester_id,
    s.program_id,
    c.id AS classroom_id,
    c.room_number,
    c.block,
    rs.day_of_week,
    rs.start_time,
    rs.end_time
FROM routine_slots rs
JOIN routines r ON rs.routine_id = r.id
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
JOIN subjects s ON ts.subject_id = s.id
LEFT JOIN classrooms c ON rs.classroom_id = c.id
JOIN student_profiles sp ON sp.semester_id = r.semester_id AND sp.program_id = s.program_id
WHERE sp.id = sqlc.arg('student_id')::uuid
AND s.semester_id = r.semester_id
AND rs.day_of_week = sqlc.arg('day_of_week')::int
AND rs.status = 'APPROVED'
AND (sqlc.arg('session_date')::date + rs.start_time) - interval '15 minutes' <= (sqlc.arg('session_date')::date + sqlc.arg('current_time')::time)
AND (sqlc.arg('session_date')::date + rs.end_time) + interval '5 minutes' >= (sqlc.arg('session_date')::date + sqlc.arg('current_time')::time)
AND (
    rs.is_permanent = true
    OR rs.specific_date = sqlc.arg('session_date')::date
)
ORDER BY
    CASE WHEN rs.specific_date = sqlc.arg('session_date')::date THEN 0 ELSE 1 END,
    rs.start_time DESC
LIMIT 1;

-- name: GetActiveRoutineSlotForStudentAtDevice :one
SELECT
    rs.id AS routine_slot_id,
    ts.teacher_id,
    ts.subject_id,
    r.semester_id,
    s.program_id,
    c.id AS classroom_id,
    c.room_number,
    c.block,
    rs.day_of_week,
    rs.start_time,
    rs.end_time
FROM routine_slots rs
JOIN routines r ON rs.routine_id = r.id
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
JOIN subjects s ON ts.subject_id = s.id
JOIN classrooms c ON rs.classroom_id = c.id
JOIN student_profiles sp ON sp.program_id = s.program_id AND sp.semester_id = s.semester_id
WHERE sp.id = sqlc.arg('student_id')::uuid
AND s.semester_id = r.semester_id
AND UPPER(c.device_id) = UPPER(sqlc.arg('device_id')::text)
AND rs.day_of_week = sqlc.arg('day_of_week')::int
AND rs.status = 'APPROVED'
AND (sqlc.arg('session_date')::date + rs.start_time) - interval '15 minutes' <= (sqlc.arg('session_date')::date + sqlc.arg('current_time')::time)
AND (sqlc.arg('session_date')::date + rs.end_time) + interval '5 minutes' >= (sqlc.arg('session_date')::date + sqlc.arg('current_time')::time)
AND (
    rs.is_permanent = true
    OR rs.specific_date = sqlc.arg('session_date')::date
)
ORDER BY
    CASE WHEN rs.specific_date = sqlc.arg('session_date')::date THEN 0 ELSE 1 END,
    rs.start_time DESC
LIMIT 1;

-- name: CheckStudentEnrolledForSubject :one
SELECT EXISTS(
    SELECT 1
    FROM student_profiles sp
    JOIN subjects s ON sp.program_id = s.program_id AND sp.semester_id = s.semester_id
    WHERE sp.id = sqlc.arg('student_id')::uuid
    AND s.id = sqlc.arg('subject_id')::uuid
);

-- name: GetClassScheduleForRoutineSlot :one
SELECT cs.id
FROM class_schedules cs
JOIN routine_slots rs ON rs.id = sqlc.arg('routine_slot_id')::uuid
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
LEFT JOIN classrooms c ON rs.classroom_id = c.id
WHERE cs.teacher_id = ts.teacher_id
AND cs.subject_id = ts.subject_id
AND cs.day_of_week = rs.day_of_week
AND cs.start_time = rs.start_time
AND cs.end_time = rs.end_time
AND cs.room_number = COALESCE(c.room_number, 'N/A')
AND cs.is_active = true
LIMIT 1;

-- name: CreateClassScheduleForRoutineSlot :one
INSERT INTO class_schedules (
    teacher_id,
    subject_id,
    day_of_week,
    start_time,
    end_time,
    room_number
)
SELECT
    ts.teacher_id,
    ts.subject_id,
    rs.day_of_week,
    rs.start_time,
    rs.end_time,
    COALESCE(c.room_number, 'N/A')
FROM routine_slots rs
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
LEFT JOIN classrooms c ON rs.classroom_id = c.id
WHERE rs.id = sqlc.arg('routine_slot_id')::uuid
RETURNING *;

-- name: UpsertDeviceAttendanceRecord :one
INSERT INTO attendance_records (
    attendance_session_id,
    student_id,
    status,
    marker,
    marked_by_user_id,
    rfid_timestamp,
    fingerprint_timestamp,
    notes
) VALUES (
    sqlc.arg('attendance_session_id')::uuid,
    sqlc.arg('student_id')::uuid,
    sqlc.arg('status')::attendance_status,
    'device',
    NULL,
    CASE WHEN UPPER(sqlc.arg('method')::text) = 'RFID' THEN NOW() ELSE NULL END,
    CASE WHEN UPPER(sqlc.arg('method')::text) IN ('FINGERPRINT', 'FINGER') THEN NOW() ELSE NULL END,
    sqlc.arg('notes')::text
)
ON CONFLICT (attendance_session_id, student_id) DO UPDATE SET
    status = sqlc.arg('status')::attendance_status,
    marker = 'device',
    marked_by_user_id = NULL,
    marked_at = NOW(),
    rfid_timestamp = COALESCE(EXCLUDED.rfid_timestamp, attendance_records.rfid_timestamp),
    fingerprint_timestamp = COALESCE(EXCLUDED.fingerprint_timestamp, attendance_records.fingerprint_timestamp),
    notes = EXCLUDED.notes,
    updated_at = NOW()
RETURNING *;
