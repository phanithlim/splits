-- Only used to rate the VO2 max, which depends on both.
CREATE TABLE profile (
	id         boolean PRIMARY KEY DEFAULT true CHECK (id),
	birth_year integer NOT NULL,
	sex        text    NOT NULL CHECK (sex IN ('male', 'female'))
);

-- The route and curves of one activity. Saved only after pressing the button on its page.
CREATE TABLE activity_tracks (
	activity_id text        PRIMARY KEY REFERENCES activities (id) ON DELETE CASCADE,
	track       jsonb       NOT NULL,
	fetched_at  timestamptz NOT NULL
);

-- A copy of the public calendar on the GitHub profile page.
CREATE TABLE github_days (
	day           date    PRIMARY KEY,
	contributions integer NOT NULL
);
