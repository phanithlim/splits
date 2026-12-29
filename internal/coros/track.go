package coros

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"math"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/muktihari/fit/decoder"
	"github.com/muktihari/fit/profile/basetype"
	"github.com/muktihari/fit/profile/filedef"
	"github.com/muktihari/fit/profile/mesgdef"
)

const (
	// The watch writes one point per second. This many still look smooth.
	maxPoints = 1200
	// One second of GPS is too rough for a pace.
	paceWindow = 20 * time.Second
	// Slower than this is standing still.
	slowestPaceS = 20 * 60
)

// ErrNoFile means COROS did not give the file, for example after its daily limit.
var ErrNoFile = errors.New("COROS did not give the activity file")

// Track is the route and the curves of one activity.
type Track struct {
	Points []Point `json:"points"`
}

// Point has nil for what the watch did not measure. Indoors there is no position.
type Point struct {
	TimeS      int32    `json:"time_s"`
	DistanceM  *int32   `json:"distance_m"`
	Lat        *float64 `json:"lat"`
	Lng        *float64 `json:"lng"`
	AltitudeM  *int32   `json:"altitude_m"`
	HR         *int32   `json:"hr"`
	PaceSPerKm *int32   `json:"pace_s_per_km"`
}

// Track downloads the original file of one activity. COROS limits these per day.
func (c *Client) Track(ctx context.Context, id string, sportCode int32) (Track, error) {
	result, err := c.call(ctx, toolFile, map[string]any{"labelId": id, "sportType": sportCode})
	if err != nil {
		return Track{}, err
	}
	for _, content := range result.Content {
		file, isFile := content.(*mcp.EmbeddedResource)
		if isFile && len(file.Resource.Blob) > 0 {
			return parseTrack(file.Resource.Blob)
		}
	}
	return Track{}, ErrNoFile
}

func parseTrack(file []byte) (Track, error) {
	decoded, err := decoder.New(bytes.NewReader(file)).Decode()
	if err != nil {
		return Track{}, fmt.Errorf("%w: activity file: %w", ErrLayout, err)
	}
	records := filedef.NewActivity(decoded.Messages...).Records
	if len(records) == 0 {
		return Track{}, fmt.Errorf("%w: activity file without points", ErrLayout)
	}

	track := Track{Points: []Point{}}
	step := max(1, int(math.Ceil(float64(len(records))/maxPoints)))
	for index := 0; index < len(records); index += step {
		track.Points = append(track.Points, toPoint(records, index))
	}
	// The end of the route matters more than an even step.
	if (len(records)-1)%step != 0 {
		track.Points = append(track.Points, toPoint(records, len(records)-1))
	}
	return track, nil
}

func toPoint(records []*mesgdef.Record, index int) Point {
	record := records[index]
	point := Point{
		TimeS:      int32(record.Timestamp.Sub(records[0].Timestamp).Seconds()),
		PaceSPerKm: paceAround(records, index),
	}
	if record.Distance != basetype.Uint32Invalid {
		metres := int32(math.Round(record.DistanceScaled()))
		point.DistanceM = &metres
	}
	if record.PositionLat != basetype.Sint32Invalid && record.PositionLong != basetype.Sint32Invalid {
		lat := roundPlace(record.PositionLatDegrees())
		lng := roundPlace(record.PositionLongDegrees())
		point.Lat = &lat
		point.Lng = &lng
	}
	if record.EnhancedAltitude != basetype.Uint32Invalid {
		metres := int32(math.Round(record.EnhancedAltitudeScaled()))
		point.AltitudeM = &metres
	}
	if record.HeartRate != basetype.Uint8Invalid {
		rate := int32(record.HeartRate)
		point.HR = &rate
	}
	return point
}

// paceAround is the pace of the seconds before and after one point.
func paceAround(records []*mesgdef.Record, index int) *int32 {
	here := records[index].Timestamp
	first := index
	for first > 0 && here.Sub(records[first-1].Timestamp) <= paceWindow/2 {
		first--
	}
	last := index
	for last < len(records)-1 && records[last+1].Timestamp.Sub(here) <= paceWindow/2 {
		last++
	}
	from, to := records[first], records[last]
	if from.Distance == basetype.Uint32Invalid || to.Distance == basetype.Uint32Invalid {
		return nil
	}
	metres := to.DistanceScaled() - from.DistanceScaled()
	seconds := to.Timestamp.Sub(from.Timestamp).Seconds()
	if metres <= 0 || seconds <= 0 {
		return nil
	}
	pace := int32(math.Round(seconds / metres * 1000))
	if pace > slowestPaceS {
		return nil
	}
	return &pace
}

// roundPlace keeps about one metre.
func roundPlace(degrees float64) float64 {
	return math.Round(degrees*1e5) / 1e5
}
