package service

import (
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/github"
	"github.com/phanithlim/splits/internal/github/githubtest"
)

func TestGitHubYears(t *testing.T) {
	s, _ := newTestService(t)
	// Today is 15 January 2026. 2023 is empty, so 2022 is never read.
	address, reads := githubtest.New(t, map[string]int{
		"2026-01-01": 2, "2026-01-02": 3, "2026-01-04": 9, "2026-01-20": 50,
		"2025-12-31": 1, "2024-02-29": 4, "2022-05-05": 7,
	})
	s.github = github.NewAt(address, "someone")
	if stats, err := s.publicGitHub(t.Context()); err != nil || stats != nil {
		t.Errorf("before reading: %+v, err = %v", stats, err)
	}
	s.keepGitHubFresh(t.Context())

	stats, err := s.publicGitHub(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if stats.User != "someone" || len(stats.Years) != 3 || stats.Years[2].Year != 2024 {
		t.Fatalf("GitHub = %+v", stats)
	}
	now := stats.Years[0]
	if now.Year != 2026 || now.Contributions != 14 || now.ActiveDays != 3 || now.LongestStreak != 2 || len(now.Days) != 15 {
		t.Errorf("2026 = %+v", now)
	}
	if len(stats.Years[2].Days) != 366 || stats.Years[1].LongestStreak != 1 {
		t.Errorf("older years = %+v", stats.Years[1:])
	}

	// Nothing is asked again before the time is up, and old years never.
	s.keepGitHubFresh(t.Context())
	s.now = func() time.Time { return testNow.Add(syncEvery) }
	s.keepGitHubFresh(t.Context())
	if reads["2026"] != 2 || reads["2025"] != 2 || reads["2024"] != 1 || reads["2022"] != 0 {
		t.Errorf("reads = %v", reads)
	}
}
