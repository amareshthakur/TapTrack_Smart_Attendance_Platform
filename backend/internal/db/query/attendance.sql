-- name: GetStudentAttendanceStats :many
SELECT 
    s.id AS subject_id,
    s.subject_code,
    s.subject_name,
    tp.first_name || ' ' || COALESCE(tp.middle_name || ' ', '') || tp.last_name AS teacher_name,
    COUNT(DISTINCT asess.id) AS total_classes,
    COUNT(DISTINCT CASE WHEN ar.status = 'present' THEN ar.id END) AS present_count,
    COUNT(DISTINCT CASE WHEN ar.status = 'absent' THEN ar.id END) AS absent_count,
    COUNT(DISTINCT CASE WHEN ar.status = 'excused' THEN ar.id END) AS excused_count,
    COUNT(DISTINCT CASE WHEN ar.status = 'late' THEN ar.id END) AS late_count
FROM subjects s
LEFT JOIN teacher_subjects ts ON s.id = ts.subject_id
LEFT JOIN teacher_profiles tp ON ts.teacher_id = tp.id
LEFT JOIN class_schedules cs ON s.id = cs.subject_id AND cs.teacher_id = ts.teacher_id
LEFT JOIN attendance_sessions asess ON cs.id = asess.class_schedule_id
LEFT JOIN attendance_records ar ON asess.id = ar.attendance_session_id AND ar.student_id = $1
WHERE s.semester_id = $2
GROUP BY s.id, s.subject_code, s.subject_name, tp.id, tp.first_name, tp.middle_name, tp.last_name;

-- name: GetStudentAttendanceRecordsBySubject :many
SELECT
    asess.session_date,
    COALESCE(ar.status::text, 'absent') AS status,
    ar.marked_at,
    ar.rfid_timestamp,
    ar.fingerprint_timestamp
FROM class_schedules cs
JOIN attendance_sessions asess ON asess.class_schedule_id = cs.id
LEFT JOIN attendance_records ar ON asess.id = ar.attendance_session_id
    AND ar.student_id = sqlc.arg('student_id')::uuid
WHERE cs.subject_id = sqlc.arg('subject_id')::uuid
ORDER BY asess.session_date DESC;
