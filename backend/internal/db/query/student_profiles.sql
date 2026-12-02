-- name: CreateStudentProfile :one
INSERT INTO student_profiles (
  user_id,
  first_name,
  middle_name,
  last_name,
  roll_no,
  program_id,
  semester_id,
  admission_year
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8
)
RETURNING *;

-- name: UpsertImportedStudentProfile :one
INSERT INTO student_profiles (
  user_id,
  rfid_uid,
  fingerprint_id,
  first_name,
  middle_name,
  last_name,
  roll_no,
  program_id,
  semester_id,
  admission_year
) VALUES (
  $1, $2, $3, $4, $5, $6, $7, $8, $9, $10
)
ON CONFLICT (user_id) DO UPDATE SET
  rfid_uid = COALESCE(EXCLUDED.rfid_uid, student_profiles.rfid_uid),
  fingerprint_id = COALESCE(EXCLUDED.fingerprint_id, student_profiles.fingerprint_id),
  first_name = EXCLUDED.first_name,
  middle_name = EXCLUDED.middle_name,
  last_name = EXCLUDED.last_name,
  roll_no = EXCLUDED.roll_no,
  program_id = EXCLUDED.program_id,
  semester_id = EXCLUDED.semester_id,
  admission_year = EXCLUDED.admission_year,
  updated_at = NOW()
RETURNING *;

-- name: GetStudentProfileByUserID :one
SELECT 
  sp.*,
  s.semester_number,
  p.program_name,
  p.program_code,
  u.email
FROM student_profiles sp
JOIN semesters s ON sp.semester_id = s.id
JOIN programs p ON sp.program_id = p.id
JOIN users u ON sp.user_id = u.id
WHERE sp.user_id = $1 LIMIT 1;

-- name: UpdateStudentProfileImage :one
UPDATE student_profiles
SET image_url = $2, updated_at = NOW()
WHERE user_id = $1
RETURNING *;

-- name: UpdateStudentSemester :one
UPDATE student_profiles
SET semester_id = $2, updated_at = NOW()
WHERE user_id = $1
RETURNING *;

-- name: UpdateStudentRFID :one
UPDATE student_profiles
SET rfid_uid = $2, updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: UpdateStudentFingerprint :one
UPDATE student_profiles
SET fingerprint_id = $2, updated_at = NOW()
WHERE user_id = $1
RETURNING *;

-- name: GetStudentProfileByID :one
SELECT * FROM student_profiles
WHERE id = $1 LIMIT 1;

-- name: CheckStudentFingerprintEnrolled :one
SELECT COALESCE(fingerprint_id IS NOT NULL AND fingerprint_id != '', false) as is_enrolled
FROM student_profiles
WHERE id = $1 LIMIT 1;

-- name: GetAllStudents :many
SELECT 
  sp.id,
  sp.user_id,
  sp.first_name,
  sp.middle_name,
  sp.last_name,
  sp.roll_no,
  sp.rfid_uid,
  sp.fingerprint_id,
  sp.program_id,
  sp.semester_id,
  u.email,
  p.program_name,
  p.program_code,
  s.semester_number
FROM student_profiles sp
JOIN users u ON sp.user_id = u.id
JOIN programs p ON sp.program_id = p.id
JOIN semesters s ON sp.semester_id = s.id
ORDER BY sp.first_name, sp.last_name;
