package service

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/store/db"
)

const (
	// firstYear is older than any COROS watch, for uploaded activities.
	firstYear = 2010
	// recentDays are read again each time, because watches can upload late.
	recentDays = 14
	// climbsPerSync spreads the first reading of old activities.
	climbsPerSync = 60
)

func (s *Service) readCoros(ctx context.Context, state db.SyncState) error {
	started := s.now()
	today := s.today()
	if !state.ImportDone {
		if err := s.importYears(ctx, today); err != nil {
			return err
		}
	}
	lastRead, err := s.lastRead(ctx, state)
	if err != nil {
		return err
	}
	recentFrom := s.dateOf(lastRead).AddDate(0, 0, -recentDays)
	recent, err := s.readRange(ctx, recentFrom, today)
	if err != nil {
		return err
	}
	err = s.store.InTx(ctx, func(q *db.Queries) error {
		if err := saveActivities(ctx, q, recent); err != nil {
			return err
		}
		return q.FinishImport(ctx)
	})
	if err != nil {
		return err
	}

	fitnessDays := coros.MaxFitnessDays
	if state.LastSuccessAt != nil {
		fitnessDays = min(daysBetween(recentFrom, today), coros.MaxFitnessDays)
	}
	fitness, err := s.coros.Fitness(ctx, today, fitnessDays)
	if err != nil {
		return err
	}
	bests, err := s.coros.PersonalBests(ctx)
	if err != nil {
		return err
	}
	err = s.store.InTx(ctx, func(q *db.Queries) error {
		for _, day := range fitness {
			if err := q.SaveFitnessDay(ctx, db.SaveFitnessDayParams(day)); err != nil {
				return fmt.Errorf("save fitness: %w", err)
			}
		}
		if err := q.DeletePersonalBests(ctx); err != nil {
			return err
		}
		for _, best := range bests {
			if err := q.SavePersonalBest(ctx, db.SavePersonalBestParams(best)); err != nil {
				return fmt.Errorf("save personal best: %w", err)
			}
		}
		return q.SyncSucceeded(ctx, &started)
	})
	if err != nil {
		return err
	}
	if err := s.readClimbs(ctx); err != nil {
		return err
	}
	if !state.AutoRoutes {
		return nil
	}
	return s.readNewRoutes(ctx)
}

// readClimbs also saves the laps, so those pages open without COROS.
func (s *Service) readClimbs(ctx context.Context) error {
	unknown, err := s.store.ListClimbUnknown(ctx, climbsPerSync)
	if err != nil {
		return err
	}
	for _, activity := range unknown {
		_, err := s.readDetail(ctx, activity)
		if errors.Is(err, coros.ErrLayout) {
			// One odd activity must not block the others.
			slog.Error("read activity climb", "error", err)
			continue
		}
		if err != nil {
			return err
		}
	}
	return nil
}

// importYears saves year by year, so a stopped import continues later.
func (s *Service) importYears(ctx context.Context, today time.Time) error {
	imported, err := s.store.ListImportYears(ctx)
	if err != nil {
		return err
	}
	done := map[int]bool{}
	for _, entry := range imported {
		done[int(entry.Year)] = true
	}
	for year := today.Year(); year >= firstYear; year-- {
		if done[year] {
			continue
		}
		if err := s.importYear(ctx, year, today); err != nil {
			return fmt.Errorf("import %d: %w", year, err)
		}
	}
	return nil
}

func (s *Service) importYear(ctx context.Context, year int, today time.Time) error {
	readAt := s.now()
	from := time.Date(year, time.January, 1, 0, 0, 0, 0, time.UTC)
	to := time.Date(year, time.December, 31, 0, 0, 0, 0, time.UTC)
	if to.After(today) {
		to = today
	}
	list, err := s.readRange(ctx, from, to)
	if err != nil {
		return err
	}
	return s.store.InTx(ctx, func(q *db.Queries) error {
		if err := saveActivities(ctx, q, list); err != nil {
			return err
		}
		return q.SaveImportYear(ctx, db.SaveImportYearParams{
			Year:       int32(year),
			Activities: int32(len(list)),
			ImportedAt: readAt,
		})
	})
}

// lastRead is the last moment after which activities may be missing.
func (s *Service) lastRead(ctx context.Context, state db.SyncState) (time.Time, error) {
	if state.LastSuccessAt != nil {
		return *state.LastSuccessAt, nil
	}
	years, err := s.store.ListImportYears(ctx)
	if err != nil {
		return time.Time{}, err
	}
	oldest := s.now()
	for _, entry := range years {
		if entry.ImportedAt.Before(oldest) {
			oldest = entry.ImportedAt
		}
	}
	return oldest, nil
}

// readRange asks again in halves when COROS may have cut the answer.
func (s *Service) readRange(ctx context.Context, from, to time.Time) ([]coros.Activity, error) {
	list, full, err := s.coros.Activities(ctx, from, to)
	if err != nil || !full {
		return list, err
	}
	days := daysBetween(from, to)
	if days == 0 {
		return nil, fmt.Errorf("COROS gave %d activities for one day", len(list))
	}
	middle := from.AddDate(0, 0, days/2)
	older, err := s.readRange(ctx, from, middle)
	if err != nil {
		return nil, err
	}
	newer, err := s.readRange(ctx, middle.AddDate(0, 0, 1), to)
	if err != nil {
		return nil, err
	}
	return append(older, newer...), nil
}

func daysBetween(from, to time.Time) int {
	return int(to.Sub(from).Hours() / 24)
}

func saveActivities(ctx context.Context, q *db.Queries, list []coros.Activity) error {
	for _, activity := range list {
		if err := q.SaveActivity(ctx, db.SaveActivityParams(activity)); err != nil {
			return fmt.Errorf("save activity: %w", err)
		}
	}
	return nil
}
