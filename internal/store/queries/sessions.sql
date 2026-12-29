-- name: DeleteExpiredSessions :exec
DELETE FROM sessions WHERE expires_at <= now();

-- name: AddSession :exec
INSERT INTO sessions (token_hash, expires_at) VALUES ($1, $2);

-- name: SessionValid :one
SELECT EXISTS (SELECT 1 FROM sessions WHERE token_hash = $1 AND expires_at > now());

-- name: DeleteSession :exec
DELETE FROM sessions WHERE token_hash = $1;
