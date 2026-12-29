package service

import (
	"encoding/json"
	"errors"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

func walk(id, day string, km float64) corostest.Record {
	return corostest.Record{ID: id, Day: day, SportCode: corostest.WalkCode, Km: km, Minutes: 30}
}

func strength(id, day string) corostest.Record {
	return corostest.Record{ID: id, Day: day, SportCode: corostest.StrengthCode, Minutes: 45}
}

func newImportedService(t *testing.T, records []corostest.Record) (*Service, *corostest.Server) {
	t.Helper()
	s, fake := newTestService(t)
	connect(t, s, fake)
	fake.SetRecords(records)
	runImport(t, s)
	return s, fake
}

func TestOverview(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{
		strength("7", "2026-01-15"),
		run("6", "2026-01-12", 10),
		run("5", "2026-01-11", 21.1),
		walk("4", "2026-01-05", 3),
		run("3", "2026-01-01", 5),
		run("2", "2025-12-29", 6),
		run("1", "2025-12-28", 7),
	})
	view, err := s.Overview(t.Context())
	if err != nil {
		t.Fatal(err)
	}

	if view.Today != "2026-01-15" {
		t.Errorf("today = %s", view.Today)
	}
	if len(view.Activities) != 5 || view.Activities[0].ID != "7" {
		t.Errorf("activities = %+v", view.Activities)
	}

	// The runs of December belong to last year, and February is still to come.
	if len(view.Months) != 1 {
		t.Fatalf("months = %+v", view.Months)
	}
	january := view.Months[0]
	if january.Month != 1 || january.Runs != 3 || january.DistanceKm != 36.1 || january.PaceSPerKm == nil {
		t.Errorf("january = %+v", january)
	}

	totals := view.Totals
	if totals.Runs != 5 || totals.AllM != 49100 || totals.YearM != 36100 || totals.WeekM != 10000 ||
		totals.LongestM != 21100 || *totals.Since != "2025-12-28" {
		t.Errorf("totals = %+v", totals)
	}
	if view.Now.VO2Max == nil || *view.Now.VO2Max != 40 || view.Now.ThresholdHR != nil {
		t.Errorf("fitness = %+v", view.Now)
	}
	if view.Before.VO2Max != nil {
		t.Error("fitness from 4 weeks ago was made up")
	}
}

func TestOverviewVO2MaxRange(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	// The first day is more than a year before 15 January 2026.
	fake.SetFitness("overview history", `EvoLab — 2025-01-14 to 2026-01-15
2025-01-14: VO2max 30
2025-01-15: VO2max 38
2025-06-01: VO2max 45
2025-06-02: running level 60, load 7-day 50
2025-06-20: running level 62.5
2025-08-02: running level 65`)
	runImport(t, s)
	view, err := s.Overview(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if view.VO2MaxYear == nil || view.VO2MaxYear.Low != 38 || view.VO2MaxYear.High != 45 {
		t.Errorf("range = %+v", view.VO2MaxYear)
	}
	levels := []MonthLevel{{"2025-06", 62.5}, {"2025-08", 65}, {"2026-01", 50}}
	if !slices.Equal(view.RunningLevels, levels) {
		t.Errorf("running levels = %+v", view.RunningLevels)
	}
	if view.Load[0].Date < "2025-09-29" {
		t.Errorf("load starts on %s, before the 16 weeks", view.Load[0].Date)
	}
}

func TestOverviewWithoutData(t *testing.T) {
	s, _ := newTestService(t)
	view, err := s.Overview(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	body, err := json.Marshal(view)
	if err != nil {
		t.Fatal(err)
	}
	if view.Totals.Since != nil || len(view.Months) != 1 || view.Activities == nil || view.Load == nil ||
		view.VO2MaxYear != nil {
		t.Errorf("overview = %s", body)
	}
}

func TestActivitiesFilter(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{
		strength("4", "2026-01-15"), run("3", "2026-01-12", 10), walk("2", "2026-01-05", 3), run("1", "2025-12-31", 6),
	})
	tests := []struct {
		filter   ActivityFilter
		total    int64
		distance int64
	}{
		{ActivityFilter{Page: 1}, 4, 19000},
		{ActivityFilter{Page: 1, Sport: "Outdoor Run"}, 2, 16000},
		{ActivityFilter{Page: 1, Sport: "Outdoor Run", Year: 2025}, 1, 6000},
		{ActivityFilter{Page: 1, Year: 2026}, 3, 13000},
		{ActivityFilter{Page: 1, Year: 2026, Month: 1}, 3, 13000},
		{ActivityFilter{Page: 1, Year: 2025, Month: 12}, 1, 6000},
		{ActivityFilter{Page: 1, Year: 2026, Month: 12}, 0, 0},
		{ActivityFilter{Page: 1, Sport: "Walk"}, 1, 3000},
		{ActivityFilter{Page: 1, Sport: "Swimming"}, 0, 0},
	}
	for _, test := range tests {
		page, err := s.Activities(t.Context(), test.filter)
		if err != nil {
			t.Fatal(err)
		}
		if page.Total != test.total || page.DistanceM != test.distance || int64(len(page.Activities)) != test.total {
			t.Errorf("%+v: total %d, distance %d, listed %d", test.filter, page.Total, page.DistanceM, len(page.Activities))
		}
		if !slices.Equal(page.Years, []int32{2026, 2025}) {
			t.Errorf("years = %v", page.Years)
		}
	}
	page, err := s.Activities(t.Context(), ActivityFilter{Page: 1, Year: 2026, Month: 1})
	if err != nil {
		t.Fatal(err)
	}
	months := []MonthTotal{{"2026-01", 3, 13000, page.DurationS}, {"2025-12", 1, 6000, page.Months[1].DurationS}}
	if !slices.Equal(page.Months, months) {
		t.Errorf("months = %+v", page.Months)
	}
	// Runs of both years put it first. The other two are equal, so they follow the alphabet.
	sports := []SportCount{{"Outdoor Run", "run", 1}, {"Strength", "strength", 1}, {"Walk", "other", 1}}
	if !slices.Equal(page.Sports, sports) {
		t.Errorf("sports = %+v", page.Sports)
	}
	page, err = s.Activities(t.Context(), ActivityFilter{Page: 2})
	if err != nil || len(page.Activities) != 0 {
		t.Errorf("page 2 = %+v, err = %v", page.Activities, err)
	}
	for _, filter := range []ActivityFilter{
		{Page: 0},
		{Page: 1, Sport: strings.Repeat("x", 101)},
		{Page: 1, Year: -1},
		{Page: 1, Month: 1},
		{Page: 1, Year: 2026, Month: 13},
	} {
		if _, err := s.Activities(t.Context(), filter); !errors.Is(err, ErrBadFilter) {
			t.Errorf("%+v: err = %v", filter, err)
		}
	}
}

func countDetailReads(fake *corostest.Server) int {
	count := 0
	for _, name := range fake.ToolCalls() {
		if name == "queryActivitySummary" {
			count++
		}
	}
	return count
}

func readActivity(t *testing.T, s *Service, id string) ActivityDetail {
	t.Helper()
	view, err := s.Activity(t.Context(), id)
	if err != nil {
		t.Fatal(err)
	}
	return view
}

// COROS writes the number of jumps in the field for sets.
func TestJumpRopeHasJumpsAndNoSets(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{
		{ID: "2", Day: "2026-01-12", SportCode: corostest.JumpRopeCode, Minutes: 12},
		strength("1", "2026-01-11"),
	})
	page, err := s.Activities(t.Context(), ActivityFilter{Page: 1})
	if err != nil {
		t.Fatal(err)
	}
	rope, gym := page.Activities[0], page.Activities[1]
	if rope.Jumps == nil || *rope.Jumps != 640 || rope.Sets != nil {
		t.Errorf("jump rope: jumps = %v, sets = %v", rope.Jumps, rope.Sets)
	}
	if gym.Sets == nil || *gym.Sets != 12 || gym.Jumps != nil {
		t.Errorf("strength: sets = %v, jumps = %v", gym.Sets, gym.Jumps)
	}
}

func TestDetailIsReadOnce(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{run("2", "2026-01-14", 10), strength("1", "2025-12-31")})
	if countDetailReads(fake) != 1 {
		t.Errorf("the import read %d details, want only the run", countDetailReads(fake))
	}

	for range 2 {
		view := readActivity(t, s, "1")
		if view.Detail == nil || len(view.Detail.Sets) != 2 || view.Problem != nil {
			t.Fatalf("detail = %+v", view.Detail)
		}
	}
	if countDetailReads(fake) != 2 {
		t.Errorf("details were read %d times, want 2", countDetailReads(fake))
	}

	// Yesterday's run can still change, so it is read again later.
	readActivity(t, s, "2")
	s.now = func() time.Time { return testNow.Add(2 * time.Hour) }
	readActivity(t, s, "2")
	if countDetailReads(fake) != 3 {
		t.Errorf("details were read %d times, want 3", countDetailReads(fake))
	}

	_, err := s.Activity(t.Context(), "3")
	if !errors.Is(err, ErrNotFound) {
		t.Errorf("unknown activity: err = %v", err)
	}
}

func TestDetailProblemStillShowsTheActivity(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{strength("1", "2026-01-10")})
	if err := s.Disconnect(t.Context(), false); err != nil {
		t.Fatal(err)
	}
	view := readActivity(t, s, "1")
	if view.Activity.ID != "1" || view.Detail != nil || view.Problem == nil {
		t.Errorf("view = %+v", view)
	}
}

// The made-up activities start at 05:30 in Phnom Penh. Their day comes from COROS.
func TestTimeZoneDecidesStartTimeAndToday(t *testing.T) {
	tests := []struct {
		zone    string
		started string
		today   string
	}{
		{"Asia/Phnom_Penh", "2026-01-12T05:30:00+07:00", "2026-01-16"},
		{"America/New_York", "2026-01-11T17:30:00-05:00", "2026-01-15"},
	}
	for _, test := range tests {
		t.Run(test.zone, func(t *testing.T) {
			s, fake := newTestService(t)
			zone, err := time.LoadLocation(test.zone)
			if err != nil {
				t.Fatal(err)
			}
			s.zone = zone
			s.now = func() time.Time { return time.Date(2026, 1, 15, 20, 0, 0, 0, time.UTC) }
			connect(t, s, fake)
			fake.SetRecords([]corostest.Record{run("1", "2026-01-12", 5)})
			runImport(t, s)

			page, err := s.Activities(t.Context(), ActivityFilter{Page: 1})
			if err != nil {
				t.Fatal(err)
			}
			activity := page.Activities[0]
			if activity.Date != "2026-01-12" {
				t.Errorf("date = %s", activity.Date)
			}
			if started := activity.StartedAt.Format(time.RFC3339); started != test.started {
				t.Errorf("started at %s, want %s", started, test.started)
			}
			if today := s.today().Format(time.DateOnly); today != test.today {
				t.Errorf("today = %s, want %s", today, test.today)
			}
		})
	}
}
