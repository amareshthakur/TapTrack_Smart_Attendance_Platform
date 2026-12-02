-- name: CreatePasswordReset :one
INSERT INTO password_resets (
  user_id,
  otp,
  expires_at
) VALUES (
  $1, $2, $3
)
RETURNING *;

-- name: GetLatestPasswordResetByUserID :one
SELECT * FROM password_resets
WHERE user_id = $1
AND is_used = false
ORDER BY created_at DESC
LIMIT 1;

-- name: MarkPasswordResetAsUsed :exec
UPDATE password_resets
SET is_used = true,
    updated_at = NOW()
WHERE id = $1;
