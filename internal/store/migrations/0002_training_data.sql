CREATE TABLE activities (
	id            text             PRIMARY KEY,
	sport_code    integer          NOT NULL,
	sport         text             NOT NULL,
	-- Outdoor, indoor, trail and track runs. Walks and hikes are not runs.
	kind          text             NOT NULL GENERATED ALWAYS AS (
		CASE
			WHEN sport_code IN (100, 101, 102, 103) THEN 'run'
			WHEN sport_code IN (402, 9901) THEN 'strength'
			ELSE 'other'
		END) STORED,
	local_date    date             NOT NULL,
	started_at    timestamptz      NOT NULL,
	duration_s    integer          NOT NULL,
	distance_m    integer,
	pace_s_per_km integer,
	speed_kmh     double precision,
	sets          integer,
	avg_hr        integer,
	calories      integer
);

CREATE INDEX activities_started_at ON activities (started_at DESC);
CREATE INDEX activities_kind_date ON activities (kind, local_date);

-- Always read as a whole, so the parts are stored as documents.
CREATE TABLE activity_details (
	activity_id text        PRIMARY KEY REFERENCES activities (id) ON DELETE CASCADE,
	detail      jsonb       NOT NULL,
	fetched_at  timestamptz NOT NULL
);

CREATE TABLE fitness_days (
	day              date             PRIMARY KEY,
	vo2max           double precision,
	running_level    double precision,
	threshold_pace_s integer,
	threshold_hr     integer,
	load_7_day       integer,
	load_6_week      integer,
	load_ratio       double precision,
	load_status      text,
	recovery_pct     integer,
	recovery_level   text,
	race_5k_s        integer,
	race_10k_s       integer,
	race_half_s      integer,
	race_marathon_s  integer
);

-- Past years already read from COROS, so an import can continue.
CREATE TABLE import_years (
	year        integer     PRIMARY KEY,
	activities  integer     NOT NULL,
	imported_at timestamptz NOT NULL
);

CREATE TABLE sync_state (
	id              boolean     PRIMARY KEY DEFAULT true CHECK (id),
	import_started  boolean     NOT NULL DEFAULT false,
	import_done     boolean     NOT NULL DEFAULT false,
	last_success_at timestamptz,
	last_error      text
);

INSERT INTO sync_state DEFAULT VALUES;
