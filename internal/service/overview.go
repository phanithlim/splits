package service

import (
	"context"
	"errors"
	"time"

	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
)

const (
	loadWeeks   = 16
	compareDays = 28
	// Far more than anyone does in a year.
	yearActivities = 5000
)

// Overview has the months and the activities of this year.
type Overview struct {
	Today      string       `json:"today"`
	Months     []RunMonth   `json:"months"`
	Activities []Activity   `json:"activities"`
	Totals     RunTotals    `json:"totals"`
	Now        FitnessState `json:"fitness_now"`
	Before     FitnessState `json:"fitness_before"`
	VO2MaxYear *Range       `json:"vo2max_year"`
	// VO2MaxLimits is nil until the profile is filled in.
	VO2MaxLimits  *Limits      `json:"vo2max_limits"`
	RunningLevels []MonthLevel `json:"running_levels"`
	Load          []LoadDay    `json:"load"`
}

// MonthLevel is the last running level of a month, like 2026-01.
type MonthLevel struct {
	Month string  `json:"month"`
	Level float64 `json:"level"`
}

type Range struct {
	Low  float64 `json:"low"`
	High float64 `json:"high"`
}

type RunTotals struct {
	Runs     int64   `json:"runs"`
	WeekM    int64   `json:"week_m"`
	YearM    int64   `json:"year_m"`
	AllM     int64   `json:"all_m"`
	LongestM int32   `json:"longest_m"`
	Since    *string `json:"since"`
}

// FitnessState holds the last known value of each figure in a period.
type FitnessState struct {
	VO2Max         *float64 `json:"vo2max"`
	RunningLevel   *float64 `json:"running_level"`
	ThresholdPaceS *int32   `json:"threshold_pace_s"`
	ThresholdHR    *int32   `json:"threshold_hr"`
	RecoveryPct    *int32   `json:"recovery_pct"`
	RecoveryLevel  *string  `json:"recovery_level"`
	LoadStatus     *string  `json:"load_status"`
	Race5kS        *int32   `json:"race_5k_s"`
	Race10kS       *int32   `json:"race_10k_s"`
	RaceHalfS      *int32   `json:"race_half_s"`
	RaceMarathonS  *int32   `json:"race_marathon_s"`
}

type LoadDay struct {
	Date     string `json:"date"`
	Load7Day *int32 `json:"load_7_day"`
	Load6Wk  *int32 `json:"load_6_week"`
}

// Overview covers the last 16 weeks, so the page can show each of them at once.
func (s *Service) Overview(ctx context.Context) (Overview, error) {
	today := s.today()
	out := Overview{Today: today.Format(time.DateOnly)}

	newYear := yearStart(today)
	activities, err := s.store.ListActivities(ctx, db.ListActivitiesParams{
		FromDate: &newYear,
		RowLimit: yearActivities,
	})
	if err != nil {
		return Overview{}, err
	}
	out.Activities = s.toActivities(activities)

	months, err := s.store.RunMonths(ctx)
	if err != nil {
		return Overview{}, err
	}
	out.Months = s.fillMonths(months, int32(today.Year()))
	out.Totals, err = s.runTotals(ctx, today)
	if err != nil {
		return Overview{}, err
	}

	days, err := s.store.ListFitnessDays(ctx, today.AddDate(-1, 0, 0))
	if err != nil {
		return Overview{}, err
	}
	out.VO2MaxYear = vo2MaxRange(days)
	out.RunningLevels = runningLevels(days)
	profile, err := s.Profile(ctx)
	if err != nil {
		return Overview{}, err
	}
	out.VO2MaxLimits = ratingLimits(profile, today.Year())
	compareFrom := today.AddDate(0, 0, -compareDays)
	out.Now = lastKnown(days, compareFrom, today)
	out.Before = lastKnown(days, compareFrom.AddDate(0, 0, -compareDays), compareFrom)
	loadFrom := weekStart(today).AddDate(0, 0, -7*(loadWeeks-1))
	out.Load = []LoadDay{}
	for _, day := range days {
		if day.Day.Before(loadFrom) {
			continue
		}
		out.Load = append(out.Load, LoadDay{
			Date:     day.Day.Format(time.DateOnly),
			Load7Day: day.Load7Day,
			Load6Wk:  day.Load6Week,
		})
	}
	return out, nil
}

func (s *Service) runTotals(ctx context.Context, today time.Time) (RunTotals, error) {
	row, err := s.store.RunTotals(ctx, db.RunTotalsParams{
		YearStart: yearStart(today),
		WeekStart: weekStart(today),
	})
	if err != nil {
		return RunTotals{}, err
	}
	totals := RunTotals{
		Runs:     row.Runs,
		WeekM:    row.WeekM,
		YearM:    row.YearM,
		AllM:     row.AllM,
		LongestM: row.LongestM,
	}
	first, err := s.store.FirstRunDate(ctx)
	if errors.Is(err, store.ErrNotFound) {
		return totals, nil
	}
	if err != nil {
		return RunTotals{}, err
	}
	since := first.Format(time.DateOnly)
	totals.Since = &since
	return totals, nil
}

func yearStart(day time.Time) time.Time {
	return time.Date(day.Year(), time.January, 1, 0, 0, 0, 0, time.UTC)
}

func vo2MaxRange(days []db.FitnessDay) *Range {
	var found *Range
	for _, day := range days {
		if day.VO2Max == nil {
			continue
		}
		if found == nil {
			found = &Range{Low: *day.VO2Max, High: *day.VO2Max}
		}
		found.Low = min(found.Low, *day.VO2Max)
		found.High = max(found.High, *day.VO2Max)
	}
	return found
}

func runningLevels(days []db.FitnessDay) []MonthLevel {
	levels := []MonthLevel{}
	for _, day := range days {
		if day.RunningLevel == nil {
			continue
		}
		month := day.Day.Format("2006-01")
		if len(levels) == 0 || levels[len(levels)-1].Month != month {
			levels = append(levels, MonthLevel{Month: month})
		}
		levels[len(levels)-1].Level = *day.RunningLevel
	}
	return levels
}

// lastKnown reads days after the first date, up to and including the last.
func lastKnown(days []db.FitnessDay, after, until time.Time) FitnessState {
	var state FitnessState
	for _, day := range days {
		if !day.Day.After(after) || day.Day.After(until) {
			continue
		}
		if day.VO2Max != nil {
			state.VO2Max = day.VO2Max
		}
		if day.RunningLevel != nil {
			state.RunningLevel = day.RunningLevel
		}
		if day.ThresholdPaceS != nil {
			state.ThresholdPaceS = day.ThresholdPaceS
		}
		if day.ThresholdHR != nil {
			state.ThresholdHR = day.ThresholdHR
		}
		if day.RecoveryPct != nil {
			state.RecoveryPct = day.RecoveryPct
			state.RecoveryLevel = day.RecoveryLevel
		}
		if day.LoadStatus != nil {
			state.LoadStatus = day.LoadStatus
		}
		if day.Race5kS != nil {
			state.Race5kS = day.Race5kS
		}
		if day.Race10kS != nil {
			state.Race10kS = day.Race10kS
		}
		if day.RaceHalfS != nil {
			state.RaceHalfS = day.RaceHalfS
		}
		if day.RaceMarathonS != nil {
			state.RaceMarathonS = day.RaceMarathonS
		}
	}
	return state
}
