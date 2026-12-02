-- name: GetDepartmentByName :one
SELECT * FROM departments
WHERE dept_name = $1 LIMIT 1;

-- name: GetDepartmentByID :one
SELECT * FROM departments
WHERE id = $1 LIMIT 1;

-- name: CreateDepartment :one
INSERT INTO departments (
  dept_name
) VALUES (
  $1
)
RETURNING *;

-- name: BulkCreateDepartments :many
INSERT INTO departments (
  dept_name
) 
SELECT unnest(@dept_names::text[])
RETURNING *;

-- name: ListDepartments :many
SELECT * FROM departments
ORDER BY dept_name ASC;
