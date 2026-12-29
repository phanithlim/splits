-- name: SaveActivity :exec
INSERT INTO activities (id, sport_code, sport, local_date, started_at, duration_s,
	distance_m, pace_s_per_km, speed_kmh, sets, avg_hr, calories)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
ON CONFLICT (id) DO UPDATE SET
	sport_code    = excluded.sport_code,
	sport         = excluded.sport,
	local_date    = excluded.local_date,
	started_at    = excluded.started_at,
	duration_s    = excluded.duration_s,
	distance_m    = excluded.distance_m,
	pace_s_per_km = excluded.pace_s_per_km,
	speed_kmh     = excluded.speed_kmh,
	sets          = excluded.sets,
	avg_hr        = excluded.avg_hr,
	calories      = excluded.calories;

-- name: GetActivity :one
SELECT * FROM activities WHERE id = $1;

-- name: ListActivities :many
SELECT * FROM activities
WHERE (sqlc.narg(sport)::text IS NULL OR sport = sqlc.narg(sport))
	AND (sqlc.narg(from_date)::date IS NULL OR local_date >= sqlc.narg(from_date))
	AND (sqlc.narg(to_date)::date IS NULL OR local_date <= sqlc.narg(to_date))
ORDER BY started_at DESC, id
LIMIT sqlc.arg(row_limit) OFFSET sqlc.arg(row_offset);

-- name: ActivityMonths :many
-- Months look like 2026-12.
SELECT to_char(local_date, 'YYYY-MM') AS month,
	count(*) AS activities,
	coalesce(sum(distance_m), 0)::bigint AS distance_m,
	sum(duration_s)::bigint AS duration_s
FROM activities
WHERE sqlc.narg(sport)::text IS NULL OR sport = sqlc.narg(sport)
GROUP BY month
ORDER BY month DESC;

-- name: ActivitySports :many
-- A sport without activities in these dates counts 0, so the list keeps its order.
SELECT sport, kind,
	count(*) FILTER (
		WHERE (sqlc.narg(from_date)::date IS NULL OR local_date >= sqlc.narg(from_date))
			AND (sqlc.narg(to_date)::date IS NULL OR local_date <= sqlc.narg(to_date))
	) AS activities
FROM activities
GROUP BY sport, kind
ORDER BY count(*) DESC, sport;

-- name: CountActivities :one
SELECT count(*) FROM activities;

-- name: ActivityYears :many
SELECT DISTINCT extract(year FROM local_date)::integer AS year FROM activities ORDER BY year DESC;

-- name: RunTotals :one
SELECT count(*) AS runs,
	coalesce(sum(distance_m), 0)::bigint AS all_m,
	coalesce(sum(distance_m) FILTER (WHERE local_date >= sqlc.arg(year_start)), 0)::bigint AS year_m,
	coalesce(sum(distance_m) FILTER (WHERE local_date >= sqlc.arg(week_start)), 0)::bigint AS week_m,
	coalesce(max(distance_m), 0)::integer AS longest_m
FROM activities
WHERE kind = 'run';

-- name: FirstRunDate :one
SELECT local_date FROM activities WHERE kind = 'run' ORDER BY local_date LIMIT 1;

-- name: GetDetail :one
SELECT * FROM activity_details WHERE activity_id = $1;

-- name: SaveDetail :exec
INSERT INTO activity_details (activity_id, detail, fetched_at) VALUES ($1, $2, $3)
ON CONFLICT (activity_id) DO UPDATE SET
	detail     = excluded.detail,
	fetched_at = excluded.fetched_at;

-- name: DeleteActivities :exec
DELETE FROM activities;

-- name: GetTrack :one
SELECT * FROM activity_tracks WHERE activity_id = $1;

-- name: SaveTrack :exec
INSERT INTO activity_tracks (activity_id, track, fetched_at) VALUES ($1, $2, $3)
ON CONFLICT (activity_id) DO UPDATE SET
	track      = excluded.track,
	fetched_at = excluded.fetched_at;

-- name: ListActivitiesByID :many
SELECT * FROM activities WHERE id = ANY(sqlc.arg(ids)::text[]) ORDER BY started_at DESC, id;

-- name: ListTrackIDs :many
SELECT activity_id FROM activity_tracks WHERE activity_id = ANY(sqlc.arg(ids)::text[]);

-- name: ListRoutes :many
-- About 300 places of each downloaded track, enough for a small drawing.
SELECT activity_id,
	(point->>'lat')::double precision AS lat,
	(point->>'lng')::double precision AS lng
FROM activity_tracks
CROSS JOIN LATERAL jsonb_array_elements(track->'points') WITH ORDINALITY AS points (point, place)
WHERE activity_id = ANY(sqlc.arg(ids)::text[])
	AND point->>'lat' IS NOT NULL
	AND point->>'lng' IS NOT NULL
	AND (place - 1) % greatest(1, jsonb_array_length(track->'points') / 300) = 0
ORDER BY activity_id, place;
