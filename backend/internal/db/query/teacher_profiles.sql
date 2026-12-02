-- name: CreateTeacherProfile :one
INSERT INTO teacher_profiles (
  user_id,
  first_name,
  middle_name,
  last_name,
  employee_id,
  designation,
  dept_id,
  specialization
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8
)
RETURNING *;

-- name: UpdateTeacherProfileImage :one
UPDATE teacher_profiles
SET image_url = $2, updated_at = NOW()
WHERE user_id = $1
RETURNING *;

-- name: GetTeacherProfileByUserID :one
SELECT 
    tp.*, 
    u.email as teacher_email,
    d.dept_name as department_name
FROM teacher_profiles tp
JOIN users u ON tp.user_id = u.id
JOIN departments d ON tp.dept_id = d.id
WHERE tp.user_id = $1 LIMIT 1;

-- name: ListTeachersByDepartment :many
SELECT tp.*, u.email 
FROM teacher_profiles tp
JOIN users u ON tp.user_id = u.id
WHERE tp.dept_id = $1
ORDER BY tp.first_name, tp.last_name;
