-- name: CreateUser :one
INSERT INTO users (
  email,
  password_hash,
  role
) VALUES (
  $1, $2,$3 
)
RETURNING *;

-- name: UpsertImportedStudentUser :one
INSERT INTO users (
  email,
  password_hash,
  role,
  is_email_verified,
  is_profile_completed
) VALUES (
  $1, $2, 'student', true, true
)
ON CONFLICT (email) DO UPDATE SET
  role = 'student',
  is_profile_completed = true,
  updated_at = NOW()
RETURNING *;

-- name: GetUserByEmail :one
SELECT * FROM users
WHERE email = $1 LIMIT 1;

-- name: GetUserByID :one
SELECT * FROM users
WHERE id = $1 LIMIT 1;

-- name: UpdateUserProfileCompleted :one
UPDATE users
SET is_profile_completed = $2
WHERE id = $1
RETURNING *;

-- name: UpdateUserEmailVerified :one
UPDATE users
SET is_email_verified = $2
WHERE id = $1
RETURNING *;

-- name: UpdateUserRole :one
UPDATE users
SET role = $2
WHERE id = $1
RETURNING *;

-- name: UpdateUserPassword :one
UPDATE users
SET password_hash = $2,
    updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: ListStudentsInSemester :many
SELECT u.id, u.email, sp.first_name, sp.middle_name, sp.last_name, sp.roll_no, u.role, p.program_name, s.semester_number, sp.admission_year
FROM users u
JOIN student_profiles sp ON u.id = sp.user_id
JOIN programs p ON sp.program_id = p.id
JOIN semesters s ON sp.semester_id = s.id
WHERE sp.semester_id = $1 AND sp.admission_year = $2;

-- name: ListStudentsByDepartment :many
SELECT u.id, u.email, sp.first_name, sp.middle_name, sp.last_name, sp.roll_no, u.role, p.program_name, s.semester_number, sp.admission_year
FROM users u
JOIN student_profiles sp ON u.id = sp.user_id
JOIN programs p ON sp.program_id = p.id
JOIN semesters s ON sp.semester_id = s.id
WHERE p.dept_id = $1
ORDER BY p.program_name, sp.admission_year, s.semester_number, sp.roll_no;
