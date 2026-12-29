-- name: GetConnection :one
SELECT * FROM connection;

-- name: SaveConnection :exec
INSERT INTO connection (server_url, client_id, token_url, revoke_url, sealed_tokens, needs_reconnect, connected_at)
VALUES ($1, $2, $3, $4, $5, false, $6)
ON CONFLICT (id) DO UPDATE SET
	server_url      = excluded.server_url,
	client_id       = excluded.client_id,
	token_url       = excluded.token_url,
	revoke_url      = excluded.revoke_url,
	sealed_tokens   = excluded.sealed_tokens,
	needs_reconnect = false,
	connected_at    = excluded.connected_at;

-- name: SaveTokens :exec
UPDATE connection SET sealed_tokens = $1, needs_reconnect = false;

-- name: MarkNeedsReconnect :exec
UPDATE connection SET needs_reconnect = true;

-- name: DeleteConnection :exec
DELETE FROM connection;
