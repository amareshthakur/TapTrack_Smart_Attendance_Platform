-- name: CreateRoutineSlot :one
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
  proposed_by,
  approved_by
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11
) RETURNING *;

-- name: GetRoutineSlot :one
SELECT * FROM routine_slots
WHERE id = $1 LIMIT 1;

-- name: ListRoutineSlotsByRoutine :many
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
    c.block
FROM routine_slots rs
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
JOIN teacher_profiles t ON ts.teacher_id = t.id
JOIN users u ON t.user_id = u.id
JOIN subjects s ON ts.subject_id = s.id
LEFT JOIN classrooms c ON rs.classroom_id = c.id
WHERE rs.routine_id = $1
AND (rs.status = 'APPROVED' OR sqlc.arg('include_pending')::boolean = true)
ORDER BY rs.day_of_week, rs.start_time;

-- name: UpdateRoutineSlotStatus :one
UPDATE routine_slots
SET 
    status = $2,
    approved_by = $3,
    updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: DeleteRoutineSlot :exec
DELETE FROM routine_slots
WHERE id = $1;

-- name: CheckTeacherConflict :many
SELECT 
    rs.*,
    s.subject_code,
    s.subject_name,
    c.room_number as room_name
FROM routine_slots rs
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
JOIN subjects s ON ts.subject_id = s.id
LEFT JOIN classrooms c ON rs.classroom_id = c.id
WHERE ts.teacher_id = sqlc.arg('teacher_id')
AND rs.day_of_week = sqlc.arg('day_of_week')
AND rs.status = 'APPROVED'
AND rs.id != sqlc.arg('exclude_slot_id')
AND (
    -- Time overlaps
    (rs.start_time < sqlc.arg('end_time') AND rs.end_time > sqlc.arg('start_time'))
)
AND (
    -- Both permanent
    (rs.is_permanent = true AND sqlc.arg('is_permanent')::boolean = true) OR
    -- One is permanent, other is specific date matching the same day of week (we just check day of week which is already done above)
    -- Actually, if a specific date is provided, we should check if they clash on that exact date, but for simplicity we rely on application level logic for date exact match if needed.
    -- Better: if either is not permanent, check specifics:
    (sqlc.arg('specific_date')::date IS NULL OR rs.specific_date IS NULL OR rs.specific_date = sqlc.arg('specific_date')::date)
);

-- name: CheckClassroomConflict :many
SELECT 
    rs.*,
    s.subject_code,
    s.subject_name,
    t.first_name || ' ' || t.last_name as teacher_name,
    c.room_number as room_name
FROM routine_slots rs
JOIN teacher_subjects ts ON rs.teacher_subject_id = ts.id
JOIN subjects s ON ts.subject_id = s.id
JOIN teacher_profiles t ON ts.teacher_id = t.id
JOIN classrooms c ON rs.classroom_id = c.id
WHERE rs.classroom_id = sqlc.arg('classroom_id')
AND rs.day_of_week = sqlc.arg('day_of_week')
AND rs.status = 'APPROVED'
AND rs.id != sqlc.arg('exclude_slot_id')
AND (
    -- Time overlaps
    (rs.start_time < sqlc.arg('end_time') AND rs.end_time > sqlc.arg('start_time'))
)
AND (
    (sqlc.arg('specific_date')::date IS NULL OR rs.specific_date IS NULL OR rs.specific_date = sqlc.arg('specific_date')::date)
);

-- name: UpdateRoutineSlot :one
UPDATE routine_slots
SET 
    start_time = $2,
    end_time = $3,
    teacher_subject_id = $4,
    classroom_id = $5,
    is_permanent = $6,
    specific_date = $7,
    updated_at = NOW()
WHERE id = $1
RETURNING *;
