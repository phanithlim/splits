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
	checkEvery  = 10 * time.Minute
	syncEvery   = 6 * time.Hour
	retryAfter  = time.Hour
	manualEvery = 5 * time.Minute
	staleAfter  = 12 * time.Hour
)

type SyncStatus struct {
	ImportStarted bool       `json:"import_started"`
	ImportDone    bool       `json:"import_done"`
	Running       bool       `json:"running"`
	Stale         bool       `json:"stale"`
	LastSuccessAt *time.Time `json:"last_success_at"`
	LastError     *string    `json:"last_error"`
	Activities    int64      `json:"activities"`
}

func (s *Service) SyncStatus(ctx context.Context) (SyncStatus, error) {
	state, err := s.store.GetSyncState(ctx)
	if err != nil {
		return SyncStatus{}, err
	}
	saved, err := s.store.CountActivities(ctx)
	if err != nil {
		return SyncStatus{}, err
	}
	status := SyncStatus{
		ImportStarted: state.ImportStarted,
		ImportDone:    state.ImportDone,
		LastSuccessAt: state.LastSuccessAt,
		LastError:     state.LastError,
		Activities:    saved,
	}
	if state.LastSuccessAt != nil {
		status.Stale = s.now().Sub(*state.LastSuccessAt) > staleAfter
	}
	s.mu.Lock()
	status.Running = s.busy
	s.mu.Unlock()
	return status, nil
}

// RequestSync reads COROS in the background. The first one is the import.
func (s *Service) RequestSync(ctx context.Context) error {
	status, err := s.coros.Status(ctx)
	if err != nil {
		return err
	}
	if status.State == coros.StateDisconnected {
		return coros.ErrNotConnected
	}
	if status.State == coros.StateReconnectNeeded {
		return coros.ErrReconnectNeeded
	}
	state, err := s.store.GetSyncState(ctx)
	if err != nil {
		return err
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	if state.ImportStarted && s.now().Sub(s.lastTry) < manualEvery {
		return ErrTooSoon
	}
	if err := s.store.StartImport(ctx); err != nil {
		return err
	}
	s.busy = true
	s.Wake()
	return nil
}

// Wake makes Run read COROS now instead of waiting.
func (s *Service) Wake() {
	select {
	case s.wake <- struct{}{}:
	default:
		// A wake-up is already waiting.
	}
}

// Run keeps the saved data fresh until the server stops.
func (s *Service) Run(ctx context.Context) {
	asked := false
	for {
		if asked || s.due(ctx) {
			if err := s.Sync(ctx); err != nil {
				slog.Error("sync COROS", "error", err)
			}
		}
		s.keepGitHubFresh(ctx)
		select {
		case <-ctx.Done():
			return
		case <-s.wake:
			asked = true
		case <-time.After(checkEvery):
			asked = false
		}
	}
}

func (s *Service) due(ctx context.Context) bool {
	state, err := s.store.GetSyncState(ctx)
	if err != nil {
		slog.Error("read sync state", "error", err)
		return false
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.now().Sub(s.lastTry) < retryAfter {
		return false
	}
	return state.LastSuccessAt == nil || s.now().Sub(*state.LastSuccessAt) >= syncEvery
}

// Sync does nothing until the import was asked for and COROS is connected.
func (s *Service) Sync(ctx context.Context) error {
	s.syncing.Lock()
	defer s.syncing.Unlock()
	syncCtx, stop := context.WithCancel(ctx)
	defer stop()
	s.mu.Lock()
	s.busy = true
	s.stopSync = stop
	s.mu.Unlock()
	defer func() {
		s.mu.Lock()
		s.busy = false
		s.stopSync = nil
		s.mu.Unlock()
	}()

	state, err := s.store.GetSyncState(syncCtx)
	if err != nil {
		return err
	}
	status, err := s.coros.Status(syncCtx)
	if err != nil {
		return err
	}
	if !state.ImportStarted || status.State == coros.StateDisconnected {
		return nil
	}

	s.mu.Lock()
	s.lastTry = s.now()
	s.mu.Unlock()
	err = s.readCoros(syncCtx, state)
	// Stopped by Disconnect or shutdown, so nothing went wrong.
	if err == nil || syncCtx.Err() != nil {
		return nil
	}
	problem := syncProblem(err)
	return errors.Join(err, s.store.SyncFailed(ctx, &problem))
}

func syncProblem(err error) string {
	if errors.Is(err, coros.ErrReconnectNeeded) {
		return "The COROS login no longer works. Connect again in Settings."
	}
	if errors.Is(err, coros.ErrLayout) {
		return "COROS changed how it writes its answers, so Splits could not read the new ones."
	}
	return "COROS did not answer as expected. Splits tries again in about an hour."
}

// Disconnect stops a running sync first, so nothing is saved after deleting.
func (s *Service) Disconnect(ctx context.Context, deleteData bool) error {
	s.mu.Lock()
	if s.stopSync != nil {
		s.stopSync()
	}
	s.mu.Unlock()
	s.syncing.Lock()
	defer s.syncing.Unlock()

	disconnectErr := s.coros.Disconnect(ctx)
	if disconnectErr != nil && !errors.Is(disconnectErr, coros.ErrNotRevoked) {
		return disconnectErr
	}
	if !deleteData {
		return disconnectErr
	}
	err := s.store.InTx(ctx, func(q *db.Queries) error {
		if err := q.DeleteActivities(ctx); err != nil {
			return err
		}
		if err := q.DeleteFitnessDays(ctx); err != nil {
			return err
		}
		if err := q.DeletePersonalBests(ctx); err != nil {
			return err
		}
		if err := q.DeleteImportYears(ctx); err != nil {
			return err
		}
		return q.ResetSync(ctx)
	})
	if err != nil {
		return fmt.Errorf("delete saved data: %w", err)
	}
	return disconnectErr
}
