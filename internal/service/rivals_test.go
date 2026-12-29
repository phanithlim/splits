package service

import (
	"errors"
	"testing"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

// streetRun goes straight north, or straight east, a little beside the middle of the street.
func streetRun(goesEast bool, beside float64) []corostest.FilePoint {
	points := []corostest.FilePoint{}
	for second := range 1000 {
		metres := float64(second) * 5
		along, across := metres/metresPerLat, beside/metresPerLat
		point := corostest.FilePoint{Metres: metres, Lat: 1 + along, Lng: 2 + across}
		if goesEast {
			point = corostest.FilePoint{Metres: metres, Lat: 1 + across, Lng: 2 + along}
		}
		points = append(points, point)
	}
	return points
}

func TestRivals(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{
		run("7", "2026-01-14", 5),
		run("6", "2026-01-13", 5.2),
		run("5", "2026-01-12", 5),
		run("4", "2026-01-11", 5),
		run("3", "2026-01-10", 10),
		walk("2", "2026-01-09", 5),
		run("1", "2026-01-08", 5),
	})
	save := func(id string, points []corostest.FilePoint) {
		t.Helper()
		fake.SetFile(t, points)
		if _, err := s.ReadTrack(t.Context(), id); err != nil {
			t.Fatal(err)
		}
	}
	save("7", streetRun(false, 0))
	save("6", streetRun(false, 12))
	// Another street, a longer run, a walk, and one without a file yet.
	save("5", streetRun(true, 0))
	save("3", streetRun(false, 0))
	save("2", streetRun(false, 0))
	save("1", streetRun(false, -12))

	found, err := s.Rivals(t.Context(), "7")
	if err != nil {
		t.Fatal(err)
	}
	if found.Activity.ID != "7" || len(found.Rivals) != 2 || found.Rivals[0].ID != "6" || found.Rivals[1].ID != "1" {
		t.Errorf("rivals = %+v", found)
	}
	for _, id := range []string{"4", "3"} {
		found, err := s.Rivals(t.Context(), id)
		if err != nil || found.Rivals == nil || len(found.Rivals) != 0 {
			t.Errorf("rivals of %s = %+v, err = %v", id, found, err)
		}
	}
	if _, err := s.Rivals(t.Context(), "9"); !errors.Is(err, ErrNotFound) {
		t.Errorf("unknown activity: err = %v", err)
	}
}

func TestIndoorRunHasNoRivals(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{run("2", "2026-01-14", 5), run("1", "2026-01-13", 5)})
	fake.SetFile(t, []corostest.FilePoint{{Metres: 0}, {Metres: 5000}})
	for _, id := range []string{"1", "2"} {
		if _, err := s.ReadTrack(t.Context(), id); err != nil {
			t.Fatal(err)
		}
	}
	found, err := s.Rivals(t.Context(), "2")
	if err != nil || len(found.Rivals) != 0 {
		t.Errorf("rivals = %+v, err = %v", found, err)
	}
}
