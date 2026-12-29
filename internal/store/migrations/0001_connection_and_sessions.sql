-- One COROS account, so one row: id can only be true.
CREATE TABLE connection (
	id              boolean     PRIMARY KEY DEFAULT true CHECK (id),
	server_url      text        NOT NULL,
	client_id       text        NOT NULL,
	token_url       text        NOT NULL,
	revoke_url      text        NOT NULL,
	sealed_tokens   bytea       NOT NULL,
	needs_reconnect boolean     NOT NULL,
	connected_at    timestamptz NOT NULL
);

CREATE TABLE sessions (
	token_hash bytea       PRIMARY KEY,
	expires_at timestamptz NOT NULL
);
