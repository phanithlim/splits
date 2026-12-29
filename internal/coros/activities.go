package coros

import (
	"context"
	"encoding/json"
	"fmt"
	"math"
	"strings"
	"time"
)

// MaxRecords is a size COROS is known to allow. A full answer may be cut short.
const MaxRecords = 200

// strengthSet is how COROS marks a real set, not a rest or a subtotal.
const strengthSet = 14

// Activities returns the activities between two dates, both included.
// full means there may be more: ask again with a shorter range.
func (c *Client) Activities(ctx context.Context, from, to time.Time) (list []Activity, full bool, err error) {
	text, err := c.callTool(ctx, toolRecords, map[string]any{
		"startDate": from.Format("20060102"),
		"endDate":   to.Format("20060102"),
		"limit":     MaxRecords,
	})
	if err != nil {
		return nil, false, err
	}
	list, err = parseRecords(text)
	if err != nil {
		return nil, false, err
	}
	return list, len(list) >= MaxRecords, nil
}

// Detail is what COROS shows for one activity, without place names.
type Detail struct {
	Metrics []Metric `json:"metrics"`
	ClimbM  *int32   `json:"climb_m"`
	Laps    []Lap    `json:"laps"`
	Sets    []Set    `json:"sets"`
}

// Metric keeps the label and value as COROS wrote them.
type Metric struct {
	Label string `json:"label"`
	Value string `json:"value"`
}

type Lap struct {
	DistanceM  *int32 `json:"distance_m"`
	DurationS  int32  `json:"duration_s"`
	PaceSPerKm *int32 `json:"pace_s_per_km"`
	AvgHR      *int32 `json:"avg_hr"`
	ClimbM     *int32 `json:"climb_m"`
}

type Set struct {
	Exercise  string   `json:"exercise"`
	DurationS int32    `json:"duration_s"`
	Reps      *int32   `json:"reps"`
	WeightKg  *float64 `json:"weight_kg"`
}

func (c *Client) Detail(ctx context.Context, id string, sportCode int32) (Detail, error) {
	args := map[string]any{"labelId": id, "sportType": sportCode}
	text, err := c.callTool(ctx, toolSummary, args)
	if err != nil {
		return Detail{}, err
	}
	metrics, err := parseSummary(text)
	if err != nil {
		return Detail{}, err
	}
	climb, err := findClimb(metrics)
	if err != nil {
		return Detail{}, err
	}
	text, err = c.callTool(ctx, toolLaps, args)
	if err != nil {
		return Detail{}, err
	}
	laps, sets, err := parseLaps(text)
	if err != nil {
		return Detail{}, err
	}
	return Detail{Metrics: metrics, ClimbM: climb, Laps: laps, Sets: sets}, nil
}

func parseSummary(text string) ([]Metric, error) {
	metrics := []Metric{}
	for line := range strings.Lines(text) {
		label, value, found := strings.Cut(line, ":")
		label = strings.TrimSpace(label)
		value = strings.TrimSpace(value)
		if !found || value == "" || isPlace(label) {
			continue
		}
		metrics = append(metrics, Metric{Label: label, Value: value})
	}
	if len(metrics) == 0 {
		return nil, fmt.Errorf("%w: activity summary", ErrLayout)
	}
	return metrics, nil
}

// findClimb reads "10 m" or "10 m / 12 m". The label depends on the sport.
func findClimb(metrics []Metric) (*int32, error) {
	for _, metric := range metrics {
		switch metric.Label {
		case "Elevation Gain", "Elevation Gain / Loss", "Total Ascent":
			gain, _, _ := strings.Cut(metric.Value, "/")
			fields := map[string]string{metric.Label: strings.TrimSpace(gain)}
			return readDistance(fields, metric.Label)
		}
	}
	return nil, nil
}

type lapAnswer struct {
	LapGroups []struct {
		LapDistance *float64 `json:"lapDistance"`
		Laps        []struct {
			Mode     int      `json:"mode"`
			Distance *float64 `json:"distance"`
			Time     float64  `json:"time"`
			AvgPace  *float64 `json:"avgPace"`
			AvgHR    *float64 `json:"avgHr"`
			Climb    *float64 `json:"elevGain"`
			Exercise string   `json:"exerciseNameKey"`
			Reps     *float64 `json:"reps"`
			Weight   *float64 `json:"weight"`
		} `json:"laps"`
	} `json:"lapGroups"`
}

func parseLaps(text string) ([]Lap, []Set, error) {
	laps := []Lap{}
	sets := []Set{}
	var answer lapAnswer
	if err := json.Unmarshal([]byte(text), &answer); err != nil {
		return nil, nil, fmt.Errorf("%w: laps", ErrLayout)
	}
	for _, group := range answer.LapGroups {
		// Other groups cut the same activity into equal distances.
		if group.LapDistance != nil {
			continue
		}
		for _, lap := range group.Laps {
			if lap.Exercise == "" {
				laps = append(laps, Lap{
					DistanceM:  rounded(lap.Distance, 100),
					DurationS:  int32(math.Round(lap.Time)),
					PaceSPerKm: rounded(lap.AvgPace, 1),
					AvgHR:      rounded(lap.AvgHR, 1),
					ClimbM:     rounded(lap.Climb, 1),
				})
			} else if lap.Mode == strengthSet {
				sets = append(sets, Set{
					Exercise:  lap.Exercise,
					DurationS: int32(math.Round(lap.Time)),
					Reps:      rounded(lap.Reps, 1),
					WeightKg:  lap.Weight,
				})
			}
		}
		break
	}
	return laps, sets, nil
}

// rounded divides by the unit size and keeps a missing value missing.
func rounded(value *float64, unit float64) *int32 {
	if value == nil {
		return nil
	}
	whole := int32(math.Round(*value / unit))
	return &whole
}
