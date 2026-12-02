-- name: CreateSubject :one
INSERT INTO subjects (
  semester_id,
  program_id,
  subject_name,
  subject_code,
  is_elective
) VALUES (
  $1, $2, $3, $4, $5
)
RETURNING *;

-- name: ListSubjectsByProgram :many
SELECT * FROM subjects
WHERE program_id = $1
ORDER BY subject_name ASC;

-- name: ListSubjectsBySemester :many
SELECT * FROM subjects
WHERE semester_id = $1
ORDER BY subject_name ASC;

-- name: GetSubjectByID :one
SELECT * FROM subjects
WHERE id = $1 LIMIT 1;

-- name: DeleteSubject :exec
DELETE FROM subjects WHERE id = $1;

-- name: ListAllSubjects :many
SELECT * FROM subjects
ORDER BY subject_name ASC;
