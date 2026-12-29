-- name: SaveGitHubDay :exec
INSERT INTO github_days (day, contributions) VALUES ($1, $2)
ON CONFLICT (day) DO UPDATE SET contributions = excluded.contributions;

-- name: ListGitHubDays :many
SELECT * FROM github_days ORDER BY day;
