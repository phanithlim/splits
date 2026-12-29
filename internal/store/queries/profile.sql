-- name: GetProfile :one
SELECT birth_year, sex FROM profile;

-- name: SaveProfile :exec
INSERT INTO profile (birth_year, sex) VALUES ($1, $2)
ON CONFLICT (id) DO UPDATE SET
	birth_year = excluded.birth_year,
	sex        = excluded.sex;

-- name: DeleteProfile :exec
DELETE FROM profile;
