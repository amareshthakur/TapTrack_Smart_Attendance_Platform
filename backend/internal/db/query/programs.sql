-- name: GetProgramByCode :one
SELECT * FROM programs
WHERE program_code = $1 LIMIT 1;

-- name: CreateProgram :one
INSERT INTO programs (
  dept_id,
  program_name,
  program_code
) VALUES (
  $1, $2, $3
)
RETURNING *;

-- name: BulkCreatePrograms :many
INSERT INTO programs (
  dept_id,
  program_name,
  program_code
)
SELECT 
  unnest(@dept_ids::uuid[]),
  unnest(@program_names::text[]),
  unnest(@program_codes::text[])
RETURNING *;

-- name: ListProgramsByDept :many
SELECT * FROM programs
WHERE dept_id = $1
ORDER BY program_name;

-- name: ListPrograms :many
SELECT * FROM programs
ORDER BY program_name;

-- name: GetProgram :one
SELECT * FROM programs
WHERE id = $1 LIMIT 1;
