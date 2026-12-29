-- name: DeletePersonalBests :exec
DELETE FROM personal_bests;

-- name: SavePersonalBest :exec
INSERT INTO personal_bests (name, time_s, achieved_on) VALUES ($1, $2, $3);

-- name: ListPersonalBests :many
SELECT * FROM personal_bests ORDER BY time_s;

-- name: ListClimbUnknown :many
-- Older details have no climb_m, so they are read again too.
SELECT activities.* FROM activities
LEFT JOIN activity_details ON activity_details.activity_id = activities.id
WHERE activities.distance_m IS NOT NULL AND activity_details.detail->'climb_m' IS NULL
ORDER BY activities.started_at DESC
LIMIT $1;

-- name: YearTotals :many
SELECT extract(year FROM local_date)::integer AS year,
	count(*) AS activities,
	sum(duration_s)::bigint AS duration_s,
	coalesce(sum(distance_m), 0)::bigint AS distance_m,
	count(DISTINCT local_date) AS active_days,
	coalesce(max(distance_m) FILTER (WHERE kind = 'run'), 0)::bigint AS longest_run_m,
	coalesce(sum((activity_details.detail->>'climb_m')::integer), 0)::bigint AS climb_m,
	count(*) FILTER (WHERE distance_m IS NOT NULL AND activity_details.detail->'climb_m' IS NULL) AS climb_unknown
FROM activities
LEFT JOIN activity_details ON activity_details.activity_id = activities.id
GROUP BY year
ORDER BY year DESC;

-- name: YearSports :many
SELECT extract(year FROM local_date)::integer AS year,
	sport,
	kind,
	count(*) AS activities,
	sum(duration_s)::bigint AS duration_s,
	coalesce(sum(distance_m), 0)::bigint AS distance_m
FROM activities
GROUP BY year, sport, kind
ORDER BY year DESC, duration_s DESC, sport;

-- name: RunMonths :many
SELECT extract(year FROM local_date)::integer AS year,
	extract(month FROM local_date)::integer AS month,
	count(*) AS runs,
	sum(duration_s)::bigint AS duration_s,
	sum(distance_m)::bigint AS distance_m
FROM activities
WHERE kind = 'run' AND distance_m > 0
GROUP BY year, month;

-- name: YearWeeks :many
-- Week 0 is 1 to 7 January, whatever day of the week that is.
SELECT extract(year FROM local_date)::integer AS year,
	((extract(doy FROM local_date)::integer - 1) / 7)::integer AS week,
	sum(duration_s)::bigint AS duration_s
FROM activities
GROUP BY year, week
ORDER BY year, week;
