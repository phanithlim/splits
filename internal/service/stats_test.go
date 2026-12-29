package service

import (
	"encoding/json"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/coros/corostest"
	"github.com/phanithlim/splits/internal/store/db"
)

func readStats(t *testing.T, s *Service) PublicStats {
	t.Helper()
	stats, err := s.PublicStats(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	return stats
}

// The whole answer is written out, so nothing private can slip in unseen.
func TestPublicStatsIsExactlyThis(t *testing.T) {
	s, _ := newTestService(t)
	if _, err := s.PublicStats(t.Context()); !errors.Is(err, ErrNotReady) {
		t.Errorf("before the import: err = %v, want ErrNotReady", err)
	}

	s, _ = newImportedService(t, []corostest.Record{
		run("5", "2026-01-12", 10), walk("4", "2026-01-05", 3), strength("3", "2026-01-04"),
		run("2", "2026-01-02", 6), run("1", "2025-12-31", 6),
	})
	stats := readStats(t, s)
	if len(stats.Years) != 2 {
		t.Fatalf("years = %+v", stats.Years)
	}
	december := stats.Years[1].Months
	if len(december) != 12 || december[0].PaceSPerKm != nil || december[0].Runs != 0 || *december[11].PaceSPerKm != 500 {
		t.Errorf("2025 months = %+v", december)
	}
	stats.Years[1].Months = december[11:]
	// 31 December is alone in the 53rd week.
	hours := stats.Years[1].WeekHours
	if len(hours) != 53 || hours[0] != 0 || hours[52] != 0.8 {
		t.Errorf("2025 week hours = %v", hours)
	}
	stats.Years[1].WeekHours = hours[52:]

	body, err := json.MarshalIndent(stats, "", " ")
	if err != nil {
		t.Fatal(err)
	}
	want := `{
 "updated_at": "2026-01-14T18:00:00Z",
 "running": {
  "distance_km": 22,
  "runs": 3,
  "longest_run_km": 10,
  "since": "2025-12"
 },
 "personal_bests": [
  {
   "name": "1 km",
   "time_s": 301,
   "date": "2026-01-02"
  },
  {
   "name": "5 km",
   "time_s": 1695,
   "date": "2026-01-03"
  },
  {
   "name": "Half marathon",
   "time_s": 7805,
   "date": "2025-12-04"
  }
 ],
 "years": [
  {
   "year": 2026,
   "activities": 4,
   "active_days": 4,
   "hours": 2.9,
   "distance_km": 19,
   "longest_run_km": 10,
   "climb_m": 30,
   "sports": [
    {
     "sport": "Outdoor Run",
     "kind": "run",
     "activities": 2,
     "hours": 1.7,
     "distance_km": 16
    },
    {
     "sport": "Strength",
     "kind": "strength",
     "activities": 1,
     "hours": 0.8,
     "distance_km": 0
    },
    {
     "sport": "Walk",
     "kind": "other",
     "activities": 1,
     "hours": 0.5,
     "distance_km": 3
    }
   ],
   "months": [
    {
     "month": 1,
     "runs": 2,
     "distance_km": 16,
     "pace_s_per_km": 375
    }
   ],
   "week_hours": [
    2.1,
    0.8
   ]
  },
  {
   "year": 2025,
   "activities": 1,
   "active_days": 1,
   "hours": 0.8,
   "distance_km": 6,
   "longest_run_km": 6,
   "climb_m": 10,
   "sports": [
    {
     "sport": "Outdoor Run",
     "kind": "run",
     "activities": 1,
     "hours": 0.8,
     "distance_km": 6
    }
   ],
   "months": [
    {
     "month": 12,
     "runs": 1,
     "distance_km": 6,
     "pace_s_per_km": 500
    }
   ],
   "week_hours": [
    0.8
   ]
  }
 ],
 "github": null
}`
	if string(body) != want {
		t.Errorf("stats = %s", body)
	}
}

func TestClimbIsHiddenUntilAllIsRead(t *testing.T) {
	var records []corostest.Record
	day := time.Date(2026, 1, 15, 0, 0, 0, 0, time.UTC)
	for number := range climbsPerSync + 5 {
		records = append(records, run(fmt.Sprint(number), day.AddDate(0, 0, -number/10).Format(time.DateOnly), 5))
	}
	s, _ := newImportedService(t, records)
	if climb := readStats(t, s).Years[0].ClimbM; climb != nil {
		t.Errorf("climb = %d while 5 activities are not read", *climb)
	}

	if err := s.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
	climb := readStats(t, s).Years[0].ClimbM
	if climb == nil || *climb != int64(len(records)*10) {
		t.Errorf("climb = %v, want %d", climb, len(records)*10)
	}
}

func saveDocument(t *testing.T, s *Service, document map[string]any) {
	t.Helper()
	body, err := json.Marshal(document)
	if err != nil {
		t.Fatal(err)
	}
	err = s.store.SaveDetail(t.Context(), db.SaveDetailParams{ActivityID: "1", Detail: body, FetchedAt: testNow})
	if err != nil {
		t.Fatal(err)
	}
}

// Details saved before this version have no climb.
func TestOldDetailsAreReadAgain(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{run("1", "2026-01-10", 5)})
	saved, err := s.store.GetDetail(t.Context(), "1")
	if err != nil {
		t.Fatal(err)
	}
	var document map[string]any
	if err := json.Unmarshal(saved.Detail, &document); err != nil {
		t.Fatal(err)
	}
	delete(document, "climb_m")
	saveDocument(t, s, document)
	if readStats(t, s).Years[0].ClimbM != nil {
		t.Error("an unknown climb was counted as zero")
	}
	if err := s.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
	if readStats(t, s).Years[0].ClimbM == nil {
		t.Error("the climb was not read again")
	}

	// COROS gave no climb: known to be missing, so not asked for again.
	document["climb_m"] = nil
	saveDocument(t, s, document)
	unknown, err := s.store.ListClimbUnknown(t.Context(), climbsPerSync)
	if err != nil {
		t.Fatal(err)
	}
	if len(unknown) != 0 {
		t.Error("an activity without a climb is read at every sync")
	}
}
