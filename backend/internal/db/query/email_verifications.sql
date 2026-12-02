-- name: CreateEmailVerification :one
INSERT INTO email_verifications (
  user_id,
  otp,
  expires_at
) VALUES (
  $1, $2, $3
)
RETURNING *;

-- name: GetLatestEmailVerificationByUserID :one
SELECT * FROM email_verifications
WHERE user_id = $1
AND is_used = false
ORDER BY created_at DESC
LIMIT 1;

-- name: MarkEmailVerificationAsUsed :exec
UPDATE email_verifications
SET is_used = true,
    updated_at = NOW()
WHERE id = $1;

-- name: DeleteEmailVerification :exec
DELETE FROM email_verifications
WHERE id = $1;
