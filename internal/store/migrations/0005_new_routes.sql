-- COROS gives files only when asked, so this starts off and is turned on in Settings.
ALTER TABLE sync_state ADD COLUMN auto_routes boolean NOT NULL DEFAULT false;

-- Routes that COROS did not give. After a few tries only the button asks again.
CREATE TABLE route_tries (
	activity_id text        PRIMARY KEY REFERENCES activities (id) ON DELETE CASCADE,
	tries       integer     NOT NULL,
	tried_at    timestamptz NOT NULL
);
