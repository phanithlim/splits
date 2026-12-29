package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
)

func (s *Service) savedTrack(ctx context.Context, id string) (*coros.Track, error) {
	saved, err := s.store.GetTrack(ctx, id)
	if errors.Is(err, store.ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var track coros.Track
	if err := json.Unmarshal(saved.Track, &track); err != nil {
		return nil, fmt.Errorf("read saved track: %w", err)
	}
	return &track, nil
}

// ReadTrack asks COROS for the file only once, because it limits them per day.
func (s *Service) ReadTrack(ctx context.Context, id string) (coros.Track, error) {
	row, err := s.store.GetActivity(ctx, id)
	if errors.Is(err, store.ErrNotFound) {
		return coros.Track{}, ErrNotFound
	}
	if err != nil {
		return coros.Track{}, err
	}
	saved, err := s.savedTrack(ctx, id)
	if err != nil {
		return coros.Track{}, err
	}
	if saved != nil {
		return *saved, nil
	}
	track, err := s.coros.Track(ctx, row.ID, row.SportCode)
	if err != nil {
		return coros.Track{}, err
	}
	document, err := json.Marshal(track)
	if err != nil {
		return coros.Track{}, err
	}
	err = s.store.SaveTrack(ctx, db.SaveTrackParams{ActivityID: row.ID, Track: document, FetchedAt: s.now()})
	return track, err
}
