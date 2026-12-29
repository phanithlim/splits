package coros

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

func TestWriteToolsAreRefused(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)

	_, err := client.callTool(t.Context(), "createSingleWorkout", nil)
	if err == nil {
		t.Fatal("no error")
	}
	if len(fake.ToolCalls()) != 0 {
		t.Errorf("COROS was called: %v", fake.ToolCalls())
	}
}

func readJanuary(t *testing.T, client *Client) ([]Activity, bool, error) {
	t.Helper()
	from := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	return client.Activities(t.Context(), from, from.AddDate(0, 0, 30))
}

func TestActivities(t *testing.T) {
	client, fake, _ := newTestClient(t)
	_, _, err := readJanuary(t, client)
	if !errors.Is(err, ErrNotConnected) {
		t.Errorf("before connecting: err = %v, want ErrNotConnected", err)
	}

	connect(t, client, fake)
	fake.SetRecords([]corostest.Record{
		{ID: "3", Day: "2026-02-01", SportCode: corostest.RunCode, Km: 5, Minutes: 30},
		{ID: "2", Day: "2026-01-31", SportCode: corostest.StrengthCode, Minutes: 45},
		{ID: "1", Day: "2026-01-01", SportCode: corostest.RunCode, Km: 8, Minutes: 50},
	})
	list, full, err := readJanuary(t, client)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 2 || list[0].ID != "2" || list[1].ID != "1" || full {
		t.Errorf("list = %+v, full = %v", list, full)
	}
}

func TestDetailHasNoPlace(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	detail, err := client.Detail(t.Context(), "1", corostest.RunCode)
	if err != nil {
		t.Fatal(err)
	}
	if len(detail.Laps) != 2 || len(detail.Metrics) != 3 {
		t.Errorf("detail = %+v", detail)
	}
	for _, metric := range detail.Metrics {
		if metric.Value == "Secret Place" {
			t.Error("the place was kept")
		}
	}
}

func TestFitness(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	days, err := client.Fitness(t.Context(), time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC), MaxFitnessDays)
	if err != nil {
		t.Fatal(err)
	}
	if len(days) != 2 || days[0].LoadStatus == nil || days[1].VO2Max == nil || *days[1].VO2Max != 40 {
		t.Errorf("days = %+v", days)
	}
}

func TestToolErrorIsAnError(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	fake.BreakAfter(0)
	if _, _, err := readJanuary(t, client); err == nil {
		t.Error("no error")
	}
	checkState(t, client, StateConnected)
}

func TestRejectedAccessTokenIsRefreshed(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	fake.ForgetAccess()
	if _, _, err := readJanuary(t, client); err != nil {
		t.Fatal(err)
	}
	if fake.RefreshCalls() != 1 {
		t.Errorf("refreshed %d times, want 1", fake.RefreshCalls())
	}
}

func TestRevokedLoginNeedsReconnect(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	fake.ForgetAll()
	_, _, err := readJanuary(t, client)
	if !errors.Is(err, ErrReconnectNeeded) {
		t.Errorf("err = %v, want ErrReconnectNeeded", err)
	}
	checkState(t, client, StateReconnectNeeded)
}

func TestSampleWritesPrivateFiles(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	dir := filepath.Join(t.TempDir(), "sample")
	if err := client.Sample(t.Context(), dir); err != nil {
		t.Fatal(err)
	}

	records, err := os.ReadFile(filepath.Join(dir, "sport-records.txt"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(string(records), "No sport records found") {
		t.Error("the records file does not hold the raw reply")
	}
	info, err := os.Stat(filepath.Join(dir, "tools.json"))
	if err != nil {
		t.Fatal(err)
	}
	if info.Mode().Perm() != 0o600 {
		t.Errorf("mode = %v, want 0600", info.Mode().Perm())
	}
}
