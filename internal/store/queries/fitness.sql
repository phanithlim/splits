-- name: SaveFitnessDay :exec
-- COROS leaves out what it did not measure, so keep what we already know.
INSERT INTO fitness_days (day, vo2max, running_level, threshold_pace_s, threshold_hr,
	load_7_day, load_6_week, load_ratio, load_status, recovery_pct, recovery_level,
	race_5k_s, race_10k_s, race_half_s, race_marathon_s)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
ON CONFLICT (day) DO UPDATE SET
	vo2max           = coalesce(excluded.vo2max, fitness_days.vo2max),
	running_level    = coalesce(excluded.running_level, fitness_days.running_level),
	threshold_pace_s = coalesce(excluded.threshold_pace_s, fitness_days.threshold_pace_s),
	threshold_hr     = coalesce(excluded.threshold_hr, fitness_days.threshold_hr),
	load_7_day       = coalesce(excluded.load_7_day, fitness_days.load_7_day),
	load_6_week      = coalesce(excluded.load_6_week, fitness_days.load_6_week),
	load_ratio       = coalesce(excluded.load_ratio, fitness_days.load_ratio),
	load_status      = coalesce(excluded.load_status, fitness_days.load_status),
	recovery_pct     = coalesce(excluded.recovery_pct, fitness_days.recovery_pct),
	recovery_level   = coalesce(excluded.recovery_level, fitness_days.recovery_level),
	race_5k_s        = coalesce(excluded.race_5k_s, fitness_days.race_5k_s),
	race_10k_s       = coalesce(excluded.race_10k_s, fitness_days.race_10k_s),
	race_half_s      = coalesce(excluded.race_half_s, fitness_days.race_half_s),
	race_marathon_s  = coalesce(excluded.race_marathon_s, fitness_days.race_marathon_s);

-- name: ListFitnessDays :many
SELECT * FROM fitness_days WHERE day >= $1 ORDER BY day;

-- name: DeleteFitnessDays :exec
DELETE FROM fitness_days;
