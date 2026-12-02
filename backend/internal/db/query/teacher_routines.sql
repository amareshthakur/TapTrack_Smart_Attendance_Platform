-- name: GetTeacherInvolvedRoutines :many
SELECT r.*, s.program_id, s.academic_year, s.semester_number, p.program_name
FROM routines r
JOIN semesters s ON r.semester_id = s.id
JOIN programs p ON s.program_id = p.id
WHERE r.id IN (
    SELECT DISTINCT rs.routine_id
    FROM routine_slots rs
    JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
    WHERE ts.teacher_id = $1
)
ORDER BY s.academic_year DESC, s.semester_number ASC;

-- name: GetTeacherSpecificRoutineSlots :many
SELECT 
    rs.*,
    ts.teacher_id,
    ts.subject_id,
    t.user_id as teacher_user_id,
    t.first_name as teacher_first_name,
    t.middle_name as teacher_middle_name,
    t.last_name as teacher_last_name,
    s.subject_name,
    s.subject_code,
    c.room_number,
    c.block,
    sem.program_id,
    sem.academic_year,
    sem.semester_number,
    p.program_name,
    r.shift
FROM routine_slots rs
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
JOIN teacher_profiles t ON ts.teacher_id = t.id
JOIN subjects s ON ts.subject_id = s.id
JOIN routines r ON rs.routine_id = r.id
JOIN semesters sem ON r.semester_id = sem.id
JOIN programs p ON sem.program_id = p.id
LEFT JOIN classrooms c ON rs.classroom_id = c.id
WHERE ts.teacher_id = $1
AND (rs.status = 'APPROVED' OR sqlc.arg('include_pending')::boolean = true)
ORDER BY rs.day_of_week, rs.start_time;

-- name: CancelRoutineSlotOverride :one
INSERT INTO routine_slots (
    routine_id,
    day_of_week,
    start_time,
    end_time,
    teacher_subject_id,
    classroom_id,
    is_permanent,
    specific_date,
    status,
    proposed_by
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8, 'CANCELLED', $9
) RETURNING *;
