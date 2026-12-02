-- name: GetSemesterByProgramAndNumber :one
SELECT * FROM semesters
WHERE program_id = $1 AND semester_number = $2 AND is_active = true
LIMIT 1;

-- name: GetSemesterByProgramNumberAndBatch :one
SELECT * FROM semesters
WHERE program_id = $1 AND semester_number = $2 AND academic_year = $3 AND is_active = true
LIMIT 1;

-- name: CreateSemester :one
INSERT INTO semesters (
  program_id,
  semester_number,
  academic_year,
  is_active
) VALUES (
  $1, $2, $3, $4
)
RETURNING *;

-- name: BulkCreateSemesters :many
INSERT INTO semesters (
  program_id,
  semester_number,
  academic_year,
  is_active
)
SELECT 
  unnest(@program_ids::uuid[]),
  unnest(@semester_numbers::int[]),
  unnest(@academic_years::text[]),
  unnest(@is_actives::boolean[])
RETURNING *;

-- name: ListSemestersByProgram :many
SELECT * FROM semesters
WHERE program_id = $1
ORDER BY semester_number;

-- name: GetSemester :one
SELECT * FROM semesters
WHERE id = $1 LIMIT 1;

-- name: ActivateSemester :exec
UPDATE semesters SET is_active = true, updated_at = NOW()
WHERE id = $1;

-- name: DeactivateOtherSemestersInBatch :exec
UPDATE semesters SET is_active = false, updated_at = NOW()
WHERE program_id = $1 AND academic_year = $2 AND id != $3;

-- name: GetSemestersByProgramAndBatch :many
SELECT * FROM semesters
WHERE program_id = $1 AND academic_year = $2
ORDER BY semester_number;
