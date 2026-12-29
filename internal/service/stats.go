package service

import (
	"context"
	"math"
	"slices"
	"time"

	"github.com/phanithlim/splits/internal/store/db"
)

// publicBests are the race distances shown. COROS has more, like 1 mi.
var publicBests = []string{"1 km", "5 km", "10 km", "Half marathon", "Marathon"}

// PublicStats is everything the portfolio can see. Add nothing private here.
type PublicStats struct {
	UpdatedAt     time.Time      `json:"updated_at"`
	Running       PublicRunning  `json:"running"`
	PersonalBests []PersonalBest `json:"personal_bests"`
	Years         []SportYear    `json:"years"`
	GitHub        *PublicGitHub  `json:"github"`
}

// PublicRunning counts every run ever saved.
type PublicRunning struct {
	DistanceKm   float64 `json:"distance_km"`
	Runs         int64   `json:"runs"`
	LongestRunKm float64 `json:"longest_run_km"`
	Since        *string `json:"since"`
}

type PersonalBest struct {
	Name  string `json:"name"`
	TimeS int32  `json:"time_s"`
	Date  string `json:"date"`
}

// SportYear counts every sport. Only Months and LongestRunKm are about running.
type SportYear struct {
	Year         int32        `json:"year"`
	Activities   int64        `json:"activities"`
	ActiveDays   int64        `json:"active_days"`
	Hours        float64      `json:"hours"`
	DistanceKm   float64      `json:"distance_km"`
	LongestRunKm float64      `json:"longest_run_km"`
	ClimbM       *int64       `json:"climb_m"`
	Sports       []SportTotal `json:"sports"`
	Months       []RunMonth   `json:"months"`
	// WeekHours starts with 1 to 7 January and ends with the last week with sport.
	WeekHours []float64 `json:"week_hours"`
}

type SportTotal struct {
	Sport      string  `json:"sport"`
	Kind       string  `json:"kind"`
	Activities int64   `json:"activities"`
	Hours      float64 `json:"hours"`
	DistanceKm float64 `json:"distance_km"`
}

// RunMonth has no pace when there was no run that month.
type RunMonth struct {
	Month      int32   `json:"month"`
	Runs       int64   `json:"runs"`
	DistanceKm float64 `json:"distance_km"`
	PaceSPerKm *int32  `json:"pace_s_per_km"`
}

func (s *Service) PublicStats(ctx context.Context) (PublicStats, error) {
	state, err := s.store.GetSyncState(ctx)
	if err != nil {
		return PublicStats{}, err
	}
	// Half an import would show totals that are too low.
	if !state.ImportDone || state.LastSuccessAt == nil {
		return PublicStats{}, ErrNotReady
	}
	stats := PublicStats{UpdatedAt: state.LastSuccessAt.UTC()}
	stats.Running, err = s.publicRunning(ctx)
	if err != nil {
		return PublicStats{}, err
	}
	stats.PersonalBests, err = s.personalBests(ctx)
	if err != nil {
		return PublicStats{}, err
	}
	stats.Years, err = s.sportYears(ctx)
	if err != nil {
		return PublicStats{}, err
	}
	stats.GitHub, err = s.publicGitHub(ctx)
	if err != nil {
		return PublicStats{}, err
	}
	return stats, nil
}

func (s *Service) publicRunning(ctx context.Context) (PublicRunning, error) {
	totals, err := s.runTotals(ctx, s.today())
	if err != nil {
		return PublicRunning{}, err
	}
	running := PublicRunning{
		DistanceKm:   kilometres(totals.AllM),
		Runs:         totals.Runs,
		LongestRunKm: kilometres(int64(totals.LongestM)),
	}
	if totals.Since != nil {
		// Only the month, like 2025-12. The exact day stays private.
		month := (*totals.Since)[:len("2006-01")]
		running.Since = &month
	}
	return running, nil
}

func (s *Service) personalBests(ctx context.Context) ([]PersonalBest, error) {
	rows, err := s.store.ListPersonalBests(ctx)
	if err != nil {
		return nil, err
	}
	bests := []PersonalBest{}
	for _, row := range rows {
		if !slices.Contains(publicBests, row.Name) {
			continue
		}
		bests = append(bests, PersonalBest{
			Name:  row.Name,
			TimeS: row.TimeS,
			Date:  row.AchievedOn.Format(time.DateOnly),
		})
	}
	return bests, nil
}

// sportYears gives the newest year first.
func (s *Service) sportYears(ctx context.Context) ([]SportYear, error) {
	totals, err := s.store.YearTotals(ctx)
	if err != nil {
		return nil, err
	}
	sports, err := s.store.YearSports(ctx)
	if err != nil {
		return nil, err
	}
	months, err := s.store.RunMonths(ctx)
	if err != nil {
		return nil, err
	}
	weeks, err := s.store.YearWeeks(ctx)
	if err != nil {
		return nil, err
	}

	years := []SportYear{}
	for _, total := range totals {
		year := SportYear{
			Year:         total.Year,
			Activities:   total.Activities,
			ActiveDays:   total.ActiveDays,
			Hours:        hours(total.DurationS),
			DistanceKm:   kilometres(total.DistanceM),
			LongestRunKm: kilometres(total.LongestRunM),
			Sports:       []SportTotal{},
			Months:       s.fillMonths(months, total.Year),
			WeekHours:    fillWeekHours(weeks, total.Year),
		}
		// A sum with activities missing would look like the whole year.
		if total.ClimbUnknown == 0 {
			year.ClimbM = &total.ClimbM
		}
		for _, sport := range sports {
			if sport.Year != total.Year {
				continue
			}
			year.Sports = append(year.Sports, SportTotal{
				Sport:      sport.Sport,
				Kind:       sport.Kind,
				Activities: sport.Activities,
				Hours:      hours(sport.DurationS),
				DistanceKm: kilometres(sport.DistanceM),
			})
		}
		years = append(years, year)
	}
	return years, nil
}

// fillMonths adds the months without a run, but none in the future.
func (s *Service) fillMonths(rows []db.RunMonthsRow, year int32) []RunMonth {
	today := s.today()
	last := int32(12)
	if int(year) == today.Year() {
		last = int32(today.Month())
	}
	months := []RunMonth{}
	for number := int32(1); number <= last; number++ {
		month := RunMonth{Month: number}
		for _, row := range rows {
			if row.Year == year && row.Month == number {
				pace := int32(math.Round(float64(row.DurationS) / float64(row.DistanceM) * 1000))
				month.Runs = row.Runs
				month.DistanceKm = kilometres(row.DistanceM)
				month.PaceSPerKm = &pace
			}
		}
		months = append(months, month)
	}
	return months
}

func fillWeekHours(rows []db.YearWeeksRow, year int32) []float64 {
	list := []float64{}
	for _, row := range rows {
		if row.Year != year {
			continue
		}
		for int(row.Week) > len(list) {
			list = append(list, 0)
		}
		list = append(list, hours(row.DurationS))
	}
	return list
}

// kilometres keeps one decimal, like 1234.5.
func kilometres(metres int64) float64 {
	return math.Round(float64(metres)/100) / 10
}

func hours(seconds int64) float64 {
	return math.Round(float64(seconds)/360) / 10
}
