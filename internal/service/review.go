package service

import (
	"context"
	"strings"
	"time"

	"github.com/phanithlim/splits/internal/store/db"
)

// YearReview looks back at one year, with every sport.
type YearReview struct {
	Today string `json:"today"`
	// Years has the years with activities, the newest first.
	Years      []int32    `json:"years"`
	Totals     SportYear  `json:"totals"`
	Activities []Activity `json:"activities"`
	LongestRun *Activity  `json:"longest_run"`
	BestWeek   ReviewWeek `json:"best_week"`
	Streak     Streak     `json:"streak"`
	// StartHours counts the activities that began in each hour of the day.
	StartHours [24]int `json:"start_hours"`
	// PersonalBests are those of today that were set in this year.
	PersonalBests []PersonalBest `json:"personal_bests"`
}

// ReviewWeek runs from Monday to Sunday, but counts the days of its year only.
type ReviewWeek struct {
	From       string `json:"from"`
	Activities int    `json:"activities"`
	DurationS  int64  `json:"duration_s"`
}

// Streak is a row of days with at least one activity each.
type Streak struct {
	From  string `json:"from"`
	Until string `json:"until"`
	Days  int    `json:"days"`
}

// YearReview takes the newest year with activities when year is 0.
func (s *Service) YearReview(ctx context.Context, year int) (YearReview, error) {
	years, err := s.sportYears(ctx)
	if err != nil {
		return YearReview{}, err
	}
	if len(years) == 0 {
		return YearReview{}, ErrNoYear
	}
	if year == 0 {
		year = int(years[0].Year)
	}
	out := YearReview{Today: s.today().Format(time.DateOnly), PersonalBests: []PersonalBest{}}
	found := false
	for _, totals := range years {
		out.Years = append(out.Years, totals.Year)
		if int(totals.Year) == year {
			out.Totals = totals
			found = true
		}
	}
	if !found {
		return YearReview{}, ErrNoYear
	}

	from, to := ActivityFilter{Year: year}.dates()
	rows, err := s.store.ListActivities(ctx, db.ListActivitiesParams{
		FromDate: from,
		ToDate:   to,
		RowLimit: yearActivities,
	})
	if err != nil {
		return YearReview{}, err
	}
	out.Activities = s.toActivities(rows)
	out.LongestRun = longestRun(out.Activities)
	out.BestWeek = bestWeek(rows)
	out.Streak = longestStreak(rows)
	for _, row := range rows {
		out.StartHours[row.StartedAt.In(s.zone).Hour()]++
	}

	bests, err := s.personalBests(ctx)
	if err != nil {
		return YearReview{}, err
	}
	for _, best := range bests {
		if strings.HasPrefix(best.Date, from.Format("2006-")) {
			out.PersonalBests = append(out.PersonalBests, best)
		}
	}
	return out, nil
}

func longestRun(activities []Activity) *Activity {
	var longest *Activity
	for _, activity := range activities {
		if activity.Kind != "run" || activity.DistanceM == nil {
			continue
		}
		if longest == nil || *activity.DistanceM > *longest.DistanceM {
			longest = &activity
		}
	}
	return longest
}

// bestWeek has the most training time. Rows are sorted, so a week is never split.
func bestWeek(rows []db.Activity) ReviewWeek {
	var best ReviewWeek
	var week ReviewWeek
	for _, row := range rows {
		from := weekStart(row.LocalDate).Format(time.DateOnly)
		if week.From != from {
			week = ReviewWeek{From: from}
		}
		week.Activities++
		week.DurationS += int64(row.DurationS)
		if week.DurationS > best.DurationS {
			best = week
		}
	}
	return best
}

// longestStreak goes back in time, as rows have the newest first.
func longestStreak(rows []db.Activity) Streak {
	var best Streak
	var streak Streak
	for _, row := range rows {
		day := row.LocalDate.Format(time.DateOnly)
		if day == streak.From {
			continue
		}
		if row.LocalDate.AddDate(0, 0, 1).Format(time.DateOnly) == streak.From {
			streak.From = day
			streak.Days++
		} else {
			streak = Streak{From: day, Until: day, Days: 1}
		}
		if streak.Days > best.Days {
			best = streak
		}
	}
	return best
}
