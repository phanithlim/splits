package service

import (
	"bytes"
	"errors"
	"fmt"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/coros/corostest"
	"github.com/phanithlim/splits/internal/store/storetest"
)

// 2026-01-15 is a Thursday. In UTC it is still the 14th.
var testNow = time.Date(2026, 1, 14, 18, 0, 0, 0, time.UTC)

const (
	// One call per year, one for recent days, five for fitness, one for bests.
	importCalls = 2026 - firstYear + 1 + 1 + 5 + 1
	// The summary and the laps of an activity with a distance.
	detailCalls = 2
)

func newTestService(t *testing.T) (*Service, *corostest.Server) {
	t.Helper()
	fake := corostest.New(t)
	st := storetest.New(t)
	client, err := coros.New(coros.Config{
		ServerURL:   fake.URL(),
		CallbackURL: "http://127.0.0.1:8080/api/v1/coros/callback",
		TokenKey:    bytes.Repeat([]byte{1}, 32),
	}, st)
	if err != nil {
		t.Fatal(err)
	}
	zone, err := time.LoadLocation("Asia/Phnom_Penh")
	if err != nil {
		t.Fatal(err)
	}
	s := New(st, client, nil, zone)
	s.now = func() time.Time { return testNow }
	return s, fake
}

func connect(t *testing.T, s *Service, fake *corostest.Server) {
	t.Helper()
	authorizeURL, err := s.coros.BeginConnect(t.Context(), "session")
	if err != nil {
		t.Fatal(err)
	}
	state, code := fake.Approve(t, authorizeURL)
	if err := s.coros.FinishConnect(t.Context(), "session", state, code); err != nil {
		t.Fatal(err)
	}
}

// runImport presses the button and then plays the background loop.
func runImport(t *testing.T, s *Service) {
	t.Helper()
	if err := s.RequestSync(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := s.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
}

func run(id, day string, km float64) corostest.Record {
	return corostest.Record{ID: id, Day: day, SportCode: corostest.RunCode, Km: km, Minutes: 50}
}

func checkSaved(t *testing.T, s *Service, want int64) {
	t.Helper()
	saved, err := s.store.CountActivities(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if saved != want {
		t.Errorf("%d activities are saved, want %d", saved, want)
	}
}

func readStatus(t *testing.T, s *Service) SyncStatus {
	t.Helper()
	status, err := s.SyncStatus(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	return status
}

func TestNothingIsReadBeforeTheImportIsAskedFor(t *testing.T) {
	s, fake := newTestService(t)
	if err := s.RequestSync(t.Context()); !errors.Is(err, coros.ErrNotConnected) {
		t.Errorf("not connected: err = %v", err)
	}
	connect(t, s, fake)
	if err := s.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
	if len(fake.ToolCalls()) != 0 {
		t.Errorf("COROS was read: %v", fake.ToolCalls())
	}
}

func TestImportReadsEveryYear(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	// The years between have nothing, and must not end the import.
	fake.SetRecords([]corostest.Record{
		run("4", "2026-01-15", 5), run("3", "2025-12-31", 5), run("2", "2019-06-01", 5), run("1", "2010-01-01", 5),
	})
	runImport(t, s)

	checkSaved(t, s, 4)
	status := readStatus(t, s)
	if !status.ImportDone || status.Running || status.LastError != nil || !status.LastSuccessAt.Equal(testNow) {
		t.Errorf("status = %+v", status)
	}
	want := importCalls + 4*detailCalls
	if len(fake.ToolCalls()) != want {
		t.Errorf("COROS was called %d times, want %d", len(fake.ToolCalls()), want)
	}
}

func TestStoppedImportContinues(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	fake.SetRecords([]corostest.Record{run("2", "2026-01-02", 5), run("1", "2020-01-01", 5)})
	fake.BreakAfter(3)
	if err := s.RequestSync(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := s.Sync(t.Context()); err == nil {
		t.Fatal("a broken import gave no error")
	}
	checkSaved(t, s, 1)
	status := readStatus(t, s)
	if status.ImportDone || status.Running || status.LastError == nil || status.LastSuccessAt != nil {
		t.Errorf("status = %+v", status)
	}

	fake.Repair()
	callsBefore := len(fake.ToolCalls())
	if err := s.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
	checkSaved(t, s, 2)
	want := importCalls - 3 + 2*detailCalls
	if len(fake.ToolCalls())-callsBefore != want {
		t.Errorf("read %d answers, want only the %d missing ones", len(fake.ToolCalls())-callsBefore, want)
	}
	if readStatus(t, s).LastError != nil {
		t.Error("the old problem is still shown")
	}
}

func TestBusyYearIsReadInParts(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	var records []corostest.Record
	day := time.Date(2025, 12, 31, 0, 0, 0, 0, time.UTC)
	for number := range coros.MaxRecords + 100 {
		records = append(records, run(fmt.Sprint(number), day.AddDate(0, 0, -number).Format(time.DateOnly), 5))
	}
	fake.SetRecords(records)
	runImport(t, s)
	checkSaved(t, s, coros.MaxRecords+100)
}

func TestSyncUpdatesAndFillsTimeOffline(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	fake.SetRecords([]corostest.Record{run("1", "2026-01-10", 5)})
	runImport(t, s)

	// Two months later, with one old activity corrected in COROS.
	s.now = func() time.Time { return testNow.AddDate(0, 2, 0) }
	fake.SetRecords([]corostest.Record{run("3", "2026-03-14", 7), run("2", "2026-01-16", 6), run("1", "2026-01-10", 5.5)})
	if err := s.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
	checkSaved(t, s, 3)
	saved, err := s.store.GetActivity(t.Context(), "1")
	if err != nil {
		t.Fatal(err)
	}
	if *saved.DistanceM != 5500 {
		t.Errorf("distance = %d, want 5500", *saved.DistanceM)
	}
}

func TestUnreadableAnswerSavesNothing(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	fake.SetFitness("overview", "Welcome to the new COROS!")
	if err := s.RequestSync(t.Context()); err != nil {
		t.Fatal(err)
	}
	if err := s.Sync(t.Context()); !errors.Is(err, coros.ErrLayout) {
		t.Errorf("err = %v, want ErrLayout", err)
	}
	days, err := s.store.ListFitnessDays(t.Context(), time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	if len(days) != 0 {
		t.Errorf("%d fitness days were saved", len(days))
	}
}

func TestWhenToSync(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	runImport(t, s)
	if err := s.RequestSync(t.Context()); !errors.Is(err, ErrTooSoon) {
		t.Errorf("a second refresh at once: err = %v, want ErrTooSoon", err)
	}

	tests := []struct {
		later  time.Duration
		due    bool
		stale  bool
		manual error
	}{
		{time.Minute, false, false, ErrTooSoon},
		{10 * time.Minute, false, false, nil},
		{5 * time.Hour, false, false, nil},
		{7 * time.Hour, true, false, nil},
		{13 * time.Hour, true, true, nil},
	}
	for _, test := range tests {
		s.now = func() time.Time { return testNow.Add(test.later) }
		if s.due(t.Context()) != test.due {
			t.Errorf("%v later: due = %v", test.later, !test.due)
		}
		if readStatus(t, s).Stale != test.stale {
			t.Errorf("%v later: stale = %v", test.later, !test.stale)
		}
		if err := s.RequestSync(t.Context()); !errors.Is(err, test.manual) {
			t.Errorf("%v later: refresh gave %v, want %v", test.later, err, test.manual)
		}
	}
}

func TestDisconnectKeepsOrDeletesData(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	fake.SetRecords([]corostest.Record{run("1", "2026-01-10", 5)})
	runImport(t, s)

	if err := s.Disconnect(t.Context(), false); err != nil {
		t.Fatal(err)
	}
	checkSaved(t, s, 1)

	connect(t, s, fake)
	if err := s.Disconnect(t.Context(), true); err != nil {
		t.Fatal(err)
	}
	checkSaved(t, s, 0)
	status := readStatus(t, s)
	if status.ImportStarted || status.ImportDone || status.LastSuccessAt != nil {
		t.Errorf("status = %+v", status)
	}
	days, err := s.store.ListFitnessDays(t.Context(), time.Time{})
	if err != nil {
		t.Fatal(err)
	}
	if len(days) != 0 {
		t.Errorf("%d fitness days are left", len(days))
	}
}

func TestDeletingStopsARunningSync(t *testing.T) {
	s, fake := newTestService(t)
	connect(t, s, fake)
	fake.SetRecords([]corostest.Record{run("1", "2026-01-10", 5)})
	if err := s.RequestSync(t.Context()); err != nil {
		t.Fatal(err)
	}
	fake.SetDelay(100 * time.Millisecond)
	finished := make(chan error)
	go func() {
		finished <- s.Sync(t.Context())
	}()
	for len(fake.ToolCalls()) < 2 {
		time.Sleep(10 * time.Millisecond)
	}

	if err := s.Disconnect(t.Context(), true); err != nil {
		t.Fatal(err)
	}
	if err := <-finished; err != nil {
		t.Errorf("stopping on purpose was reported as a problem: %v", err)
	}
	if len(fake.ToolCalls()) > importCalls/2 {
		t.Errorf("the sync went on for %d calls", len(fake.ToolCalls()))
	}
	checkSaved(t, s, 0)
	if readStatus(t, s).ImportStarted {
		t.Error("the import is still wanted")
	}
}

func TestDeletingWaitsForTheSync(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{run("1", "2026-01-10", 5)})
	// A sync holds this while it saves.
	s.syncing.Lock()
	finished := make(chan error, 1)
	go func() {
		finished <- s.Disconnect(t.Context(), true)
	}()
	select {
	case <-finished:
		t.Fatal("the data was deleted while a sync was saving")
	case <-time.After(200 * time.Millisecond):
	}
	checkSaved(t, s, 1)

	s.syncing.Unlock()
	if err := <-finished; err != nil {
		t.Fatal(err)
	}
	checkSaved(t, s, 0)
}
