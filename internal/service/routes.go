package service

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/store/db"
)

const (
	// COROS limits the files per day, but does not say how many. This stays far below.
	filesPerDay = 10
	// Some activities never had a route, so asking has to end.
	mostRouteTries = 3
)

// SetAutoRoutes lets each sync download the newest missing routes, or stops that.
func (s *Service) SetAutoRoutes(ctx context.Context, allowed bool) error {
	return s.store.SetAutoRoutes(ctx, allowed)
}

// readNewRoutes also counts the files I asked for myself, so both share one limit.
func (s *Service) readNewRoutes(ctx context.Context) error {
	dayAgo := s.now().Add(-24 * time.Hour)
	failed, err := s.store.RouteFailedSince(ctx, dayAgo)
	if err != nil {
		return err
	}
	if failed {
		return nil
	}
	files, err := s.store.CountFilesSince(ctx, dayAgo)
	if err != nil {
		return err
	}
	if files >= filesPerDay {
		return nil
	}
	missing, err := s.store.ListMissingRoutes(ctx, db.ListMissingRoutesParams{
		MostTries: mostRouteTries,
		RowLimit:  int32(filesPerDay - files),
	})
	if err != nil {
		return err
	}
	for _, activity := range missing {
		_, err := s.ReadTrack(ctx, activity.ID)
		if errors.Is(err, coros.ErrNoFile) || errors.Is(err, coros.ErrRefused) || errors.Is(err, coros.ErrLayout) {
			// It can be the daily limit, so the next try is tomorrow.
			slog.Warn("read new routes", "error", err)
			return s.store.SaveRouteTry(ctx, db.SaveRouteTryParams{ActivityID: activity.ID, TriedAt: s.now()})
		}
		if err != nil {
			return err
		}
	}
	return nil
}
