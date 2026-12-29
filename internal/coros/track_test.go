package coros

import (
	"errors"
	"testing"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

// steadyRun goes north at 2.5 metres per second, which is 6:40 per km.
func steadyRun(seconds int) []corostest.FilePoint {
	var points []corostest.FilePoint
	for second := range seconds {
		points = append(points, corostest.FilePoint{
			Metres:   float64(second) * 2.5,
			Lat:      10 + float64(second)*0.00002,
			Lng:      20,
			Altitude: 12,
			HR:       150,
		})
	}
	return points
}

func TestParseTrack(t *testing.T) {
	track, err := parseTrack(corostest.MakeFile(t, steadyRun(3000)))
	if err != nil {
		t.Fatal(err)
	}
	if len(track.Points) > maxPoints+1 || len(track.Points) < maxPoints/2 {
		t.Errorf("%d points", len(track.Points))
	}
	last := track.Points[len(track.Points)-1]
	if last.TimeS != 2999 || *last.DistanceM != 7498 || *last.Lat != 10.05998 || *last.Lng != 20 ||
		*last.AltitudeM != 12 || *last.HR != 150 || *last.PaceSPerKm != 400 {
		t.Errorf("last point = %+v", last)
	}
}

func TestParseTrackIndoorsAndStandingStill(t *testing.T) {
	points := make([]corostest.FilePoint, 60)
	track, err := parseTrack(corostest.MakeFile(t, points))
	if err != nil {
		t.Fatal(err)
	}
	point := track.Points[30]
	if point.Lat != nil || point.Lng != nil {
		t.Error("an indoor run got a position")
	}
	if point.PaceSPerKm != nil {
		t.Error("standing still got a pace")
	}
}

func TestParseTrackRefusesOtherFiles(t *testing.T) {
	_, err := parseTrack([]byte("not an activity file"))
	if !errors.Is(err, ErrLayout) {
		t.Errorf("err = %v, want ErrLayout", err)
	}
}
