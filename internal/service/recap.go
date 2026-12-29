package service

import (
	"context"
	"time"

	"github.com/phanithlim/splits/internal/store/db"
)

const (
	maxRecapIDs      = 60
	maxActivityIDLen = 64
)

// Recap is several activities together.
type Recap struct {
	Today      string     `json:"today"`
	Activities []Activity `json:"activities"`
	// Routes is by activity ID, for each downloaded file. It is empty when the watch had no GPS.
	Routes map[string][][2]float64 `json:"routes"`
}

// RecapFilter takes chosen activities, or all of some days. An empty one means the last 12 months.
type RecapFilter struct {
	IDs   []string
	From  string
	Until string
}

func (f RecapFilter) Validate() error {
	if len(f.IDs) > maxRecapIDs {
		return ErrBadFilter
	}
	for _, id := range f.IDs {
		if id == "" || len(id) > maxActivityIDLen {
			return ErrBadFilter
		}
	}
	if f.From == "" && f.Until == "" {
		return nil
	}
	if len(f.IDs) > 0 {
		return ErrBadFilter
	}
	from, err := time.Parse(time.DateOnly, f.From)
	if err != nil {
		return ErrBadFilter
	}
	until, err := time.Parse(time.DateOnly, f.Until)
	if err != nil {
		return ErrBadFilter
	}
	if until.Before(from) || until.After(from.AddDate(1, 0, 0)) {
		return ErrBadFilter
	}
	return nil
}

func (s *Service) Recap(ctx context.Context, filter RecapFilter) (Recap, error) {
	if err := filter.Validate(); err != nil {
		return Recap{}, err
	}
	rows, err := s.recapRows(ctx, filter)
	if err != nil {
		return Recap{}, err
	}
	out := Recap{
		Today:      s.today().Format(time.DateOnly),
		Activities: s.toActivities(rows),
		Routes:     map[string][][2]float64{},
	}
	ids := []string{}
	for _, row := range rows {
		ids = append(ids, row.ID)
	}
	downloaded, err := s.store.ListTrackIDs(ctx, ids)
	if err != nil {
		return Recap{}, err
	}
	for _, id := range downloaded {
		out.Routes[id] = [][2]float64{}
	}
	places, err := s.store.ListRoutes(ctx, ids)
	if err != nil {
		return Recap{}, err
	}
	for _, place := range places {
		out.Routes[place.ActivityID] = append(out.Routes[place.ActivityID], [2]float64{place.Lat, place.Lng})
	}
	return out, nil
}

func (s *Service) recapRows(ctx context.Context, filter RecapFilter) ([]db.Activity, error) {
	if len(filter.IDs) > 0 {
		return s.store.ListActivitiesByID(ctx, filter.IDs)
	}
	until := s.today()
	from := until.AddDate(-1, 0, 1)
	if filter.From != "" {
		var err error
		from, err = time.Parse(time.DateOnly, filter.From)
		if err != nil {
			return nil, ErrBadFilter
		}
		until, err = time.Parse(time.DateOnly, filter.Until)
		if err != nil {
			return nil, ErrBadFilter
		}
	}
	return s.store.ListActivities(ctx, db.ListActivitiesParams{
		FromDate: &from,
		ToDate:   &until,
		RowLimit: yearActivities,
	})
}
