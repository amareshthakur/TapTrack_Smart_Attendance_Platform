-- name: CreateRoutine :one
INSERT INTO routines (
  semester_id,
  shift
) VALUES (
  $1, $2
) RETURNING *;

-- name: GetRoutine :one
SELECT * FROM routines
WHERE id = $1 LIMIT 1;

-- name: GetRoutineBySemesterAndShift :one
SELECT * FROM routines
WHERE semester_id = $1 AND shift = $2 LIMIT 1;

-- name: ListRoutines :many
SELECT r.id, r.semester_id, r.shift, r.created_at, r.updated_at, s.semester_number, s.program_id, s.academic_year, p.program_name, p.program_code
FROM routines r
JOIN semesters s ON r.semester_id = s.id
JOIN programs p ON s.program_id = p.id
ORDER BY p.program_name, s.academic_year DESC, s.semester_number;

-- name: ListRoutinesByDept :many
SELECT r.id, r.semester_id, r.shift, r.created_at, r.updated_at, s.semester_number, s.program_id, s.academic_year, p.program_name, p.program_code
FROM routines r
JOIN semesters s ON r.semester_id = s.id
JOIN programs p ON s.program_id = p.id
WHERE p.dept_id = $1 AND s.is_active = true
ORDER BY p.program_name, s.academic_year DESC, s.semester_number;

-- name: DeleteRoutine :exec
DELETE FROM routines
WHERE id = $1;
