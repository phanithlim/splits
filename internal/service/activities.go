package service

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
)

const (
	pageSize = 30
	// Laps and training load can still change on the first day.
	detailSettles = 24 * time.Hour
	detailMaxAge  = time.Hour
	// Longer than the name of any sport.
	maxSportLength = 100
	jumpRopeCode   = 901
)

type Activity struct {
	ID    string `json:"id"`
	Sport string `json:"sport"`
	Kind  string `json:"kind"`
	Date  string `json:"date"`
	// StartedAt has the clock time of my own zone, so pages show it as it is.
	StartedAt  time.Time `json:"started_at"`
	DurationS  int32     `json:"duration_s"`
	DistanceM  *int32    `json:"distance_m"`
	PaceSPerKm *int32    `json:"pace_s_per_km"`
	SpeedKmh   *float64  `json:"speed_kmh"`
	Sets       *int32    `json:"sets"`
	Jumps      *int32    `json:"jumps"`
	AvgHR      *int32    `json:"avg_hr"`
	Calories   *int32    `json:"calories"`
}

func (s *Service) toActivities(rows []db.Activity) []Activity {
	list := []Activity{}
	for _, row := range rows {
		list = append(list, s.toActivity(row))
	}
	return list
}

func (s *Service) toActivity(row db.Activity) Activity {
	activity := Activity{
		ID:         row.ID,
		Sport:      row.Sport,
		Kind:       row.Kind,
		Date:       row.LocalDate.Format(time.DateOnly),
		StartedAt:  row.StartedAt.In(s.zone),
		DurationS:  row.DurationS,
		DistanceM:  row.DistanceM,
		PaceSPerKm: row.PaceSPerKm,
		SpeedKmh:   row.SpeedKmh,
		Sets:       row.Sets,
		AvgHR:      row.AvgHR,
		Calories:   row.Calories,
	}
	// COROS writes the number of jumps in the field for sets.
	if row.SportCode == jumpRopeCode {
		activity.Jumps = row.Sets
		activity.Sets = nil
	}
	return activity
}

// ActivityFilter shows everything when Sport is "", and Year and Month are 0.
type ActivityFilter struct {
	Sport string
	Year  int
	Month int
	Page  int
}

func (f ActivityFilter) Validate() error {
	if len(f.Sport) > maxSportLength {
		return ErrBadFilter
	}
	if f.Year < 0 || f.Year > 9999 || f.Page < 1 || f.Page > 100_000 {
		return ErrBadFilter
	}
	if f.Month < 0 || f.Month > 12 {
		return ErrBadFilter
	}
	if f.Month != 0 && f.Year == 0 {
		return ErrBadFilter
	}
	return nil
}

// dates gives the first and the last day, or nil for all time.
func (f ActivityFilter) dates() (*time.Time, *time.Time) {
	if f.Year == 0 {
		return nil, nil
	}
	from := time.Date(f.Year, time.January, 1, 0, 0, 0, 0, time.UTC)
	next := from.AddDate(1, 0, 0)
	if f.Month != 0 {
		from = time.Date(f.Year, time.Month(f.Month), 1, 0, 0, 0, 0, time.UTC)
		next = from.AddDate(0, 1, 0)
	}
	to := next.AddDate(0, 0, -1)
	return &from, &to
}

// covers takes a month like 2026-12.
func (f ActivityFilter) covers(month string) bool {
	if f.Year == 0 {
		return true
	}
	if f.Month == 0 {
		return strings.HasPrefix(month, fmt.Sprintf("%04d-", f.Year))
	}
	return month == fmt.Sprintf("%04d-%02d", f.Year, f.Month)
}

type ActivityPage struct {
	Activities []Activity `json:"activities"`
	Page       int        `json:"page"`
	PageSize   int        `json:"page_size"`
	Total      int64      `json:"total"`
	DistanceM  int64      `json:"distance_m"`
	DurationS  int64      `json:"duration_s"`
	// Months follows the sport of the filter, but has the months of all years.
	Months []MonthTotal `json:"months"`
	Sports []SportCount `json:"sports"`
	Years  []int32      `json:"years"`
}

type MonthTotal struct {
	Month      string `json:"month"`
	Activities int64  `json:"activities"`
	DistanceM  int64  `json:"distance_m"`
	DurationS  int64  `json:"duration_s"`
}

// SportCount follows the dates of the filter, but not its sport.
type SportCount struct {
	Sport      string `json:"sport"`
	Kind       string `json:"kind"`
	Activities int64  `json:"activities"`
}

func (s *Service) Activities(ctx context.Context, filter ActivityFilter) (ActivityPage, error) {
	if err := filter.Validate(); err != nil {
		return ActivityPage{}, err
	}
	from, to := filter.dates()
	params := db.ListActivitiesParams{
		FromDate:  from,
		ToDate:    to,
		RowLimit:  pageSize,
		RowOffset: int32((filter.Page - 1) * pageSize),
	}
	if filter.Sport != "" {
		params.Sport = &filter.Sport
	}

	rows, err := s.store.ListActivities(ctx, params)
	if err != nil {
		return ActivityPage{}, err
	}
	months, err := s.store.ActivityMonths(ctx, params.Sport)
	if err != nil {
		return ActivityPage{}, err
	}
	sports, err := s.store.ActivitySports(ctx, db.ActivitySportsParams{FromDate: from, ToDate: to})
	if err != nil {
		return ActivityPage{}, err
	}
	years, err := s.store.ActivityYears(ctx)
	if err != nil {
		return ActivityPage{}, err
	}

	page := ActivityPage{
		Activities: s.toActivities(rows),
		Page:       filter.Page,
		PageSize:   pageSize,
		Months:     []MonthTotal{},
		Sports:     []SportCount{},
		Years:      years,
	}
	for _, month := range months {
		page.Months = append(page.Months, MonthTotal(month))
		if !filter.covers(month.Month) {
			continue
		}
		page.Total += month.Activities
		page.DistanceM += month.DistanceM
		page.DurationS += month.DurationS
	}
	for _, sport := range sports {
		page.Sports = append(page.Sports, SportCount(sport))
	}
	return page, nil
}

// ActivityDetail has a nil Detail and a Problem when COROS cannot be read.
type ActivityDetail struct {
	Activity Activity      `json:"activity"`
	Detail   *coros.Detail `json:"detail"`
	Problem  *string       `json:"problem"`
	// Muscles is by exercise name. Exercises that Splits does not know are missing.
	Muscles map[string]Muscles `json:"muscles"`
	// Track is nil until it was asked for on the page.
	Track *coros.Track `json:"track"`
}

func (s *Service) Activity(ctx context.Context, id string) (ActivityDetail, error) {
	out, err := s.readActivity(ctx, id)
	if err != nil {
		return ActivityDetail{}, err
	}
	out.Muscles = map[string]Muscles{}
	if out.Detail != nil {
		for _, set := range out.Detail.Sets {
			muscles, known := musclesOf(set.Exercise)
			if known {
				out.Muscles[set.Exercise] = muscles
			}
		}
	}
	return out, nil
}

func (s *Service) readActivity(ctx context.Context, id string) (ActivityDetail, error) {
	row, err := s.store.GetActivity(ctx, id)
	if errors.Is(err, store.ErrNotFound) {
		return ActivityDetail{}, ErrNotFound
	}
	if err != nil {
		return ActivityDetail{}, err
	}
	out := ActivityDetail{Activity: s.toActivity(row)}
	out.Track, err = s.savedTrack(ctx, id)
	if err != nil {
		return ActivityDetail{}, err
	}

	saved, err := s.store.GetDetail(ctx, id)
	if err != nil && !errors.Is(err, store.ErrNotFound) {
		return ActivityDetail{}, err
	}
	isSaved := err == nil
	if isSaved {
		var detail coros.Detail
		if err := json.Unmarshal(saved.Detail, &detail); err != nil {
			return ActivityDetail{}, fmt.Errorf("read saved detail: %w", err)
		}
		out.Detail = &detail
		settled := saved.FetchedAt.Sub(row.StartedAt) > detailSettles
		if settled || s.now().Sub(saved.FetchedAt) < detailMaxAge {
			return out, nil
		}
	}

	fresh, err := s.readDetail(ctx, row)
	if err != nil {
		slog.Error("read activity detail", "error", err)
		if !isSaved {
			problem := detailProblem(err)
			out.Problem = &problem
		}
		return out, nil
	}
	out.Detail = &fresh
	return out, nil
}

func (s *Service) readDetail(ctx context.Context, row db.Activity) (coros.Detail, error) {
	detail, err := s.coros.Detail(ctx, row.ID, row.SportCode)
	if err != nil {
		return coros.Detail{}, err
	}
	document, err := json.Marshal(detail)
	if err != nil {
		return coros.Detail{}, err
	}
	err = s.store.SaveDetail(ctx, db.SaveDetailParams{
		ActivityID: row.ID,
		Detail:     document,
		FetchedAt:  s.now(),
	})
	return detail, err
}

func detailProblem(err error) string {
	if errors.Is(err, coros.ErrNotConnected) {
		return "Laps and details are read from COROS when you open an activity. Connect COROS in Settings to see them."
	}
	if errors.Is(err, coros.ErrReconnectNeeded) {
		return "The COROS login no longer works. Connect again in Settings to see laps and details."
	}
	if errors.Is(err, coros.ErrLayout) {
		return "COROS changed how it writes its answers, so Splits could not read the details."
	}
	return "COROS did not answer. Open this page again in a few minutes to see laps and details."
}
