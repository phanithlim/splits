// Package store holds plain data and SQL.
package store

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/phanithlim/splits/internal/store/db"
)

const connectTimeout = 10 * time.Second

// ErrNotFound means the row does not exist.
var ErrNotFound = pgx.ErrNoRows

// Store has every query from the queries folder as a method.
type Store struct {
	*db.Queries
	pool *pgxpool.Pool
}

// Open connects to PostgreSQL and brings the tables up to date.
func Open(ctx context.Context, databaseURL string) (*Store, error) {
	cfg, err := pgxpool.ParseConfig(databaseURL)
	if err != nil {
		return nil, fmt.Errorf("DATABASE_URL is not a valid PostgreSQL address")
	}
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("open database: %w", err)
	}

	st := &Store{Queries: db.New(pool), pool: pool}
	connectCtx, cancel := context.WithTimeout(ctx, connectTimeout)
	defer cancel()
	if err := st.Ping(connectCtx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("cannot reach database %q on %s:%d: %w",
			cfg.ConnConfig.Database, cfg.ConnConfig.Host, cfg.ConnConfig.Port, err)
	}
	if err := st.migrate(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("update database tables: %w", err)
	}
	return st, nil
}

func (s *Store) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}

func (s *Store) Close() {
	s.pool.Close()
}

// InTx saves everything the work does, or nothing if it fails.
func (s *Store) InTx(ctx context.Context, work func(*db.Queries) error) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := work(s.WithTx(tx)); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
