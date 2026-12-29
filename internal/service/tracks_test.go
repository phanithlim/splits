package service

import (
	"errors"
	"testing"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/coros/corostest"
	"github.com/phanithlim/splits/internal/store"
)

func TestTrackIsDownloadedOnce(t *testing.T) {
	s, fake := newImportedService(t, []corostest.Record{run("1", "2026-01-10", 5)})
	if readActivity(t, s, "1").Track != nil {
		t.Error("the file was downloaded without asking")
	}
	if _, err := s.ReadTrack(t.Context(), "1"); !errors.Is(err, coros.ErrNoFile) {
		t.Errorf("no file: err = %v", err)
	}

	fake.SetFile(t, []corostest.FilePoint{{Metres: 0, Lat: 1, Lng: 2, HR: 90}, {Metres: 3, Lat: 1, Lng: 2, HR: 91}})
	before := len(fake.ToolCalls())
	for range 2 {
		track, err := s.ReadTrack(t.Context(), "1")
		if err != nil || len(track.Points) != 2 {
			t.Fatalf("track = %+v, err = %v", track, err)
		}
	}
	if len(fake.ToolCalls()) != before+1 {
		t.Errorf("COROS was asked %d times, want once", len(fake.ToolCalls())-before)
	}
	if track := readActivity(t, s, "1").Track; track == nil || *track.Points[1].HR != 91 {
		t.Errorf("saved track = %+v", track)
	}
	if _, err := s.ReadTrack(t.Context(), "9"); !errors.Is(err, ErrNotFound) {
		t.Errorf("unknown activity: err = %v", err)
	}

	if err := s.Disconnect(t.Context(), true); err != nil {
		t.Fatal(err)
	}
	if _, err := s.store.GetTrack(t.Context(), "1"); !errors.Is(err, store.ErrNotFound) {
		t.Errorf("the route is still saved after deleting my data: err = %v", err)
	}
}

func TestExercisesHaveMuscles(t *testing.T) {
	s, _ := newImportedService(t, []corostest.Record{strength("1", "2026-01-10")})
	view := readActivity(t, s, "1")
	for _, set := range view.Detail.Sets {
		if len(view.Muscles[set.Exercise].Main) == 0 {
			t.Errorf("%q has no muscles", set.Exercise)
		}
	}
}
