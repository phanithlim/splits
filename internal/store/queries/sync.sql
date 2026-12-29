-- name: GetSyncState :one
SELECT * FROM sync_state;

-- name: StartImport :exec
UPDATE sync_state SET import_started = true;

-- name: FinishImport :exec
UPDATE sync_state SET import_done = true;

-- name: SyncSucceeded :exec
UPDATE sync_state SET last_success_at = $1, last_error = NULL;

-- name: SyncFailed :exec
UPDATE sync_state SET last_error = $1;

-- name: ResetSync :exec
UPDATE sync_state SET import_started = false, import_done = false, last_success_at = NULL, last_error = NULL,
	auto_routes = false;

-- name: ListImportYears :many
SELECT * FROM import_years ORDER BY year DESC;

-- name: SaveImportYear :exec
INSERT INTO import_years (year, activities, imported_at) VALUES ($1, $2, $3)
ON CONFLICT (year) DO UPDATE SET
	activities  = excluded.activities,
	imported_at = excluded.imported_at;

-- name: DeleteImportYears :exec
DELETE FROM import_years;
