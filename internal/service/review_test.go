package service

import (
	"errors"
	"slices"
	"testing"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

func TestYearReview(t *testing.T) {
	// 5 January 2026 is a Monday.
	s, _ := newImportedService(t, []corostest.Record{
		strength("8", "2026-01-15"),
		walk("7", "2026-01-13", 3),
		run("6", "2026-01-12", 10),
		run("5", "2026-01-11", 21.1),
		strength("4", "2026-01-11"),
		run("3", "2026-01-10", 5),
		run("2", "2026-01-01", 5),
		run("1", "2025-12-31", 30),
	})
	review, err := s.YearReview(t.Context(), 2026)
	if err != nil {
		t.Fatal(err)
	}
	if review.Today != "2026-01-15" || !slices.Equal(review.Years, []int32{2026, 2025}) {
		t.Errorf("today = %s, years = %v", review.Today, review.Years)
	}
	if review.Totals.Year != 2026 || review.Totals.Activities != 7 || len(review.Activities) != 7 {
		t.Errorf("totals = %+v, listed %d", review.Totals, len(review.Activities))
	}
	if review.LongestRun == nil || review.LongestRun.ID != "5" {
		t.Errorf("longest run = %+v", review.LongestRun)
	}
	// 10 to 13 January. The second activity of the 11th does not add a day.
	if review.Streak != (Streak{From: "2026-01-10", Until: "2026-01-13", Days: 4}) {
		t.Errorf("streak = %+v", review.Streak)
	}
	// 50, 50 and 45 minutes from 5 to 11 January.
	if review.BestWeek != (ReviewWeek{From: "2026-01-05", Activities: 3, DurationS: 145 * 60}) {
		t.Errorf("best week = %+v", review.BestWeek)
	}
	started := 0
	for _, count := range review.StartHours {
		started += count
	}
	if started != 7 {
		t.Errorf("start hours = %v", review.StartHours)
	}
	for _, best := range review.PersonalBests {
		if best.Date[:4] != "2026" {
			t.Errorf("best = %+v", best)
		}
	}

	newest, err := s.YearReview(t.Context(), 0)
	if err != nil || newest.Totals.Year != 2026 {
		t.Errorf("newest = %d, err = %v", newest.Totals.Year, err)
	}
	if _, err := s.YearReview(t.Context(), 2020); !errors.Is(err, ErrNoYear) {
		t.Errorf("2020: err = %v", err)
	}
}

func TestYearReviewWithoutActivities(t *testing.T) {
	s, _ := newTestService(t)
	if _, err := s.YearReview(t.Context(), 0); !errors.Is(err, ErrNoYear) {
		t.Errorf("err = %v", err)
	}
}
