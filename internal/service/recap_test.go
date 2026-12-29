package service

import (
	"errors"
	"slices"
	"strings"
	"testing"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

func recapIDs(t *testing.T, s *Service, filter RecapFilter) []string {
	t.Helper()
	recap, err := s.Recap(t.Context(), filter)
	if err != nil {
		t.Fatal(err)
	}
	ids := []string{}
	for _, activity := range recap.Activities {
		ids = append(ids, activity.ID)
	}
	return ids
}

func TestRecapTakesDaysOrChosenActivities(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{
		strength("5", "2026-01-15"), run("4", "2026-01-12", 10), run("3", "2026-01-11", 5),
		run("2", "2025-01-16", 6), run("1", "2025-01-15", 7),
	})
	tests := []struct {
		filter RecapFilter
		want   []string
	}{
		// Today is 15 January 2026, so the last 12 months begin on 16 January 2025.
		{RecapFilter{}, []string{"5", "4", "3", "2"}},
		{RecapFilter{From: "2026-01-12", Until: "2026-01-18"}, []string{"5", "4"}},
		{RecapFilter{From: "2024-01-01", Until: "2024-12-31"}, []string{}},
		{RecapFilter{IDs: []string{"1", "4", "9"}}, []string{"4", "1"}},
	}
	for _, test := range tests {
		if got := recapIDs(t, s, test.filter); !slices.Equal(got, test.want) {
			t.Errorf("%+v: got %v, want %v", test.filter, got, test.want)
		}
	}
	for _, filter := range []RecapFilter{
		{From: "2026-01-12"},
		{From: "x", Until: "2026-01-12"},
		{From: "2026-01-12", Until: "2026-01-11"},
		{From: "2024-01-01", Until: "2026-01-01"},
		{IDs: []string{""}},
		{IDs: []string{strings.Repeat("1", 65)}},
		{IDs: slices.Repeat([]string{"1"}, 61)},
		{IDs: []string{"1"}, From: "2026-01-12", Until: "2026-01-12"},
	} {
		if _, err := s.Recap(t.Context(), filter); !errors.Is(err, ErrBadFilter) {
			t.Errorf("%+v: err = %v", filter, err)
		}
	}
}

func TestRecapHasOnlyDownloadedRoutes(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{run("2", "2026-01-12", 5), run("1", "2026-01-11", 5)})
	points := []corostest.FilePoint{}
	for metre := range 900 {
		points = append(points, corostest.FilePoint{Metres: float64(metre), Lat: 1 + float64(metre)/1000, Lng: 2})
	}
	fake.SetFile(t, points)
	if _, err := s.ReadTrack(t.Context(), "2"); err != nil {
		t.Fatal(err)
	}
	recap, err := s.Recap(t.Context(), RecapFilter{})
	if err != nil {
		t.Fatal(err)
	}
	if len(recap.Routes) != 1 || len(recap.Routes["2"]) != 300 {
		t.Fatalf("%d routes, the first with %d places", len(recap.Routes), len(recap.Routes["2"]))
	}
	first := recap.Routes["2"][0]
	last := recap.Routes["2"][299]
	if first[0] > 1.001 || last[0] < 1.89 || first[1] < 1.99 || first[1] > 2.01 {
		t.Errorf("the route goes from %v to %v", first, last)
	}
}

// Or else the page would ask for the same file again and again.
func TestRecapKnowsFilesWithoutGPS(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{run("2", "2026-01-12", 5), run("1", "2026-01-11", 5)})
	fake.SetFile(t, make([]corostest.FilePoint, 60))
	if _, err := s.ReadTrack(t.Context(), "2"); err != nil {
		t.Fatal(err)
	}
	recap, err := s.Recap(t.Context(), RecapFilter{})
	if err != nil {
		t.Fatal(err)
	}
	route, isRead := recap.Routes["2"]
	if !isRead || route == nil || len(route) != 0 {
		t.Errorf("route = %v, read = %v, want an empty one", route, isRead)
	}
	if _, isRead := recap.Routes["1"]; isRead {
		t.Error("a file that was never downloaded counts as read")
	}
}
