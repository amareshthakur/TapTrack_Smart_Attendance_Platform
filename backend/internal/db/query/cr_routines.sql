-- name: GetPendingRoutineRequestsForCR :many
SELECT 
    rs.*,
    t.first_name || ' ' || t.last_name as teacher_name,
    s.subject_name,
    s.subject_code,
    c.room_number,
    r.shift,
    u.email as proposer_email
FROM routine_slots rs
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
JOIN teacher_profiles t ON ts.teacher_id = t.id
JOIN subjects s ON ts.subject_id = s.id
JOIN routines r ON rs.routine_id = r.id
JOIN semesters sem ON r.semester_id = sem.id
LEFT JOIN classrooms c ON rs.classroom_id = c.id
LEFT JOIN users u ON rs.proposed_by = u.id
WHERE rs.status = 'PENDING'
AND sem.id = $1
ORDER BY rs.created_at DESC;
