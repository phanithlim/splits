package service

import (
	"fmt"
	"slices"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

const fileTool = "downloadActivityFitFiles"

var shortFile = []corostest.FilePoint{{Metres: 0, Lat: 1, Lng: 2}, {Metres: 3, Lat: 1, Lng: 2}}

func syncLater(t *testing.T, s *Service, later time.Duration) {
	t.Helper()
	s.now = func() time.Time { return testNow.Add(later) }
	if err := s.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
}

func filesAsked(fake *corostest.Server) int {
	count := 0
	for _, name := range fake.ToolCalls() {
		if name == fileTool {
			count++
		}
	}
	return count
}

func hasTrack(t *testing.T, s *Service, id string) bool {
	t.Helper()
	saved, err := s.store.ListTrackIDs(t.Context(), []string{id})
	if err != nil {
		t.Fatal(err)
	}
	return slices.Contains(saved, id)
}

func TestNewRoutesNeedMyPermission(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{
		run("4", "2026-01-14", 5),
		{ID: "3", Day: "2026-01-13", SportCode: corostest.IndoorRunCode, Km: 5, Minutes: 30},
		strength("2", "2026-01-12"),
		walk("1", "2026-01-11", 3),
	})
	fake.SetFile(t, shortFile)
	syncLater(t, s, time.Hour)
	if filesAsked(fake) != 0 {
		t.Fatal("a file was read without permission")
	}
	status := readStatus(t, s)
	if status.AutoRoutes || status.MissingRoutes != 2 {
		t.Errorf("status = %+v", status)
	}

	if err := s.SetAutoRoutes(t.Context(), true); err != nil {
		t.Fatal(err)
	}
	syncLater(t, s, 2*time.Hour)
	if !hasTrack(t, s, "4") || !hasTrack(t, s, "1") || filesAsked(fake) != 2 {
		t.Errorf("asked for %d files, want the run and the walk", filesAsked(fake))
	}
	status = readStatus(t, s)
	if !status.AutoRoutes || status.MissingRoutes != 0 {
		t.Errorf("status = %+v", status)
	}

	// Deleting my data also ends the permission.
	if err := s.Disconnect(t.Context(), true); err != nil {
		t.Fatal(err)
	}
	if readStatus(t, s).AutoRoutes {
		t.Error("new routes are still allowed")
	}
}

func TestNewRoutesStayUnderTheDailyLimit(t *testing.T) {
	var records []corostest.Record
	newest := time.Date(2026, 1, 14, 0, 0, 0, 0, time.UTC)
	for number := range filesPerDay + 5 {
		records = append(records, run(fmt.Sprintf("%02d", number), newest.AddDate(0, 0, -number).Format(time.DateOnly), 5))
	}
	s, fake := newImportedService(t, records)
	fake.SetFile(t, shortFile)
	// One that I asked for myself, the oldest, counts too.
	if _, err := s.ReadTrack(t.Context(), "14"); err != nil {
		t.Fatal(err)
	}
	if err := s.SetAutoRoutes(t.Context(), true); err != nil {
		t.Fatal(err)
	}
	syncLater(t, s, time.Hour)
	if filesAsked(fake) != filesPerDay || !hasTrack(t, s, "00") || hasTrack(t, s, "10") {
		t.Errorf("asked for %d files, want the newest up to %d", filesAsked(fake), filesPerDay)
	}
	syncLater(t, s, 7*time.Hour)
	if filesAsked(fake) != filesPerDay {
		t.Errorf("asked for %d files on one day", filesAsked(fake))
	}
	syncLater(t, s, 26*time.Hour)
	if filesAsked(fake) != len(records) || readStatus(t, s).MissingRoutes != 0 {
		t.Errorf("asked for %d files, want all %d the next day", filesAsked(fake), len(records))
	}
}

func TestRefusedRoutesWaitAndEnd(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{run("2", "2026-01-14", 5), run("1", "2026-01-13", 5)})
	if err := s.SetAutoRoutes(t.Context(), true); err != nil {
		t.Fatal(err)
	}
	// Without a file from COROS only one is asked for, and nothing more that day.
	syncLater(t, s, time.Hour)
	syncLater(t, s, 7*time.Hour)
	if filesAsked(fake) != 1 || readStatus(t, s).LastError != nil {
		t.Errorf("asked for %d files, want 1. Status = %+v", filesAsked(fake), readStatus(t, s))
	}
	// The next day the other one comes first.
	fake.SetFile(t, shortFile)
	syncLater(t, s, 26*time.Hour)
	if !hasTrack(t, s, "1") || !hasTrack(t, s, "2") {
		t.Error("the routes were not read the next day")
	}

	fake.SetRecords([]corostest.Record{run("3", "2026-01-15", 5)})
	fake.SetFile(t, nil)
	before := filesAsked(fake)
	for day := 2; day < 9; day++ {
		syncLater(t, s, time.Duration(day)*25*time.Hour)
	}
	if filesAsked(fake)-before != mostRouteTries {
		t.Errorf("asked %d times for a file that does not exist, want %d", filesAsked(fake)-before, mostRouteTries)
	}
}

func TestWaitForSync(t *testing.T) {
	s, fake := newTestService(t)
	started := time.Now()
	s.WaitForSync(t.Context())
	if time.Since(started) > waitStep {
		t.Error("waited without a sync")
	}
	connect(t, s, fake)
	if err := s.RequestSync(t.Context()); err != nil {
		t.Fatal(err)
	}
	go func() {
		time.Sleep(3 * waitStep)
		s.mu.Lock()
		s.busy = false
		s.mu.Unlock()
	}()
	s.WaitForSync(t.Context())
	waited := time.Since(started)
	if s.isBusy() || waited < 2*waitStep || waited > longestWait {
		t.Errorf("waited %v", waited)
	}
}

func TestSleepingServerReadsOnlyWhenAsked(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{run("1", "2026-01-13", 5)})
	// The import left one wake-up, because the test played the loop itself.
	<-s.wake
	s.now = func() time.Time { return testNow.Add(7 * time.Hour) }
	before := len(fake.ToolCalls())
	finished := make(chan struct{})
	go func() {
		s.RunWhenAsked(t.Context())
		close(finished)
	}()
	time.Sleep(100 * time.Millisecond)
	if len(fake.ToolCalls()) != before {
		t.Error("COROS was read although nobody asked")
	}
	if err := s.SyncNow(t.Context()); err != nil {
		t.Fatal(err)
	}
	if len(fake.ToolCalls()) == before {
		t.Error("the timer read nothing")
	}
}
