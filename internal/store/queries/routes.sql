-- name: SetAutoRoutes :exec
UPDATE sync_state SET auto_routes = $1;

-- name: ListMissingRoutes :many
-- Newest first. One that failed waits behind all that were never tried.
SELECT activities.* FROM activities
LEFT JOIN activity_tracks ON activity_tracks.activity_id = activities.id
LEFT JOIN route_tries ON route_tries.activity_id = activities.id
WHERE activities.distance_m > 0
	AND activities.sport NOT ILIKE '%indoor%'
	AND activities.sport NOT ILIKE '%pool%'
	AND activity_tracks.activity_id IS NULL
	AND coalesce(route_tries.tries, 0) < sqlc.arg(most_tries)::integer
ORDER BY coalesce(route_tries.tries, 0), activities.started_at DESC
LIMIT sqlc.arg(row_limit);

-- name: CountMissingRoutes :one
SELECT count(*) FROM activities
LEFT JOIN activity_tracks ON activity_tracks.activity_id = activities.id
LEFT JOIN route_tries ON route_tries.activity_id = activities.id
WHERE activities.distance_m > 0
	AND activities.sport NOT ILIKE '%indoor%'
	AND activities.sport NOT ILIKE '%pool%'
	AND activity_tracks.activity_id IS NULL
	AND coalesce(route_tries.tries, 0) < sqlc.arg(most_tries)::integer;

-- name: CountFilesSince :one
SELECT count(*) FROM activity_tracks WHERE fetched_at > $1;

-- name: RouteFailedSince :one
SELECT EXISTS (SELECT 1 FROM route_tries WHERE tried_at > $1);

-- name: SaveRouteTry :exec
INSERT INTO route_tries (activity_id, tries, tried_at) VALUES ($1, 1, $2)
ON CONFLICT (activity_id) DO UPDATE SET
	tries    = route_tries.tries + 1,
	tried_at = excluded.tried_at;

-- name: ListRivals :many
-- The same sport and about the same length, with a file. The route itself is compared later.
SELECT activities.* FROM activities
JOIN activity_tracks ON activity_tracks.activity_id = activities.id
WHERE activities.sport_code = sqlc.arg(sport_code)
	AND activities.id <> sqlc.arg(id)
	AND activities.distance_m BETWEEN sqlc.arg(shortest_m)::integer AND sqlc.arg(longest_m)::integer
ORDER BY activities.started_at DESC, activities.id
LIMIT sqlc.arg(row_limit);
