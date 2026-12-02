-- name: CreateLoginLog :exec
INSERT INTO login_logs (
    user_id,
    ip_address,
    user_agent,
    success,
    failure_reason
) VALUES (
    $1, $2, $3, $4, $5
);

-- name: CreateActivityLog :exec
INSERT INTO activity_logs (
    user_id,
    action,
    entity_type,
    entity_id,
    details,
    ip_address,
    user_agent
) VALUES (
    $1, $2, $3, $4, $5, $6, $7
);
