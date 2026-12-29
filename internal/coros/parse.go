package coros

import (
	"errors"
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// ErrLayout means COROS changed its text. Its details never quote the text.
var ErrLayout = errors.New("COROS changed how it writes its answers")

// missingValue is how COROS writes a value it does not have.
const missingValue = "--"

var (
	recordsHeader = regexp.MustCompile(`^Sport Records — \S+ to \S+ \((\d+) records?\)`)
	recordTitle   = regexp.MustCompile(`(?m)^\d+\. (.+) — (\d{4}-\d\d-\d\d)$`)
	startTime     = regexp.MustCompile(`startTimestamp=(\d+)`)
)

// Activity has nil where COROS gave no value. Places are never read.
type Activity struct {
	ID         string
	SportCode  int32
	Sport      string
	LocalDate  time.Time
	StartedAt  time.Time
	DurationS  int32
	DistanceM  *int32
	PaceSPerKm *int32
	SpeedKmh   *float64
	Sets       *int32
	AvgHR      *int32
	Calories   *int32
}

func parseRecords(text string) ([]Activity, error) {
	if strings.HasPrefix(text, "No sport records found") {
		return nil, nil
	}
	header := recordsHeader.FindStringSubmatch(text)
	if header == nil {
		return nil, fmt.Errorf("%w: no records header", ErrLayout)
	}
	titles := recordTitle.FindAllStringSubmatchIndex(text, -1)
	if strconv.Itoa(len(titles)) != header[1] {
		return nil, fmt.Errorf("%w: found %d records, the header says %s", ErrLayout, len(titles), header[1])
	}

	var list []Activity
	for i, title := range titles {
		end := len(text)
		if i+1 < len(titles) {
			end = titles[i+1][0]
		}
		activity, err := parseRecord(text[title[2]:title[3]], text[title[4]:title[5]], text[title[1]:end])
		if err != nil {
			return nil, fmt.Errorf("record %d: %w", i+1, err)
		}
		list = append(list, activity)
	}
	return list, nil
}

func parseRecord(sport, day, body string) (Activity, error) {
	fields := readFields(body)
	activity := Activity{Sport: sport, ID: fields["LabelId"]}
	if activity.ID == "" {
		return Activity{}, fmt.Errorf("%w: no LabelId", ErrLayout)
	}
	date, err := time.Parse(time.DateOnly, day)
	if err != nil {
		return Activity{}, fmt.Errorf("%w: date", ErrLayout)
	}
	activity.LocalDate = date

	started := startTime.FindStringSubmatch(body)
	if started == nil {
		return Activity{}, fmt.Errorf("%w: no start time", ErrLayout)
	}
	seconds, err := strconv.ParseInt(started[1], 10, 64)
	if err != nil {
		return Activity{}, fmt.Errorf("%w: start time", ErrLayout)
	}
	activity.StartedAt = time.Unix(seconds, 0)

	sportCode, err := readInt(fields, "SportType", "")
	if err != nil {
		return Activity{}, err
	}
	duration, err := readClock(fields, "Duration", "")
	if err != nil {
		return Activity{}, err
	}
	if sportCode == nil || duration == nil {
		return Activity{}, fmt.Errorf("%w: no SportType or Duration", ErrLayout)
	}
	activity.SportCode = *sportCode
	activity.DurationS = *duration

	if activity.DistanceM, err = readDistance(fields, "Distance"); err != nil {
		return Activity{}, err
	}
	if activity.PaceSPerKm, err = readClock(fields, "Average Pace", "/km"); err != nil {
		return Activity{}, err
	}
	if activity.SpeedKmh, err = readFloat(fields, "Average Speed", "km/h"); err != nil {
		return Activity{}, err
	}
	if activity.Sets, err = readInt(fields, "Sets", ""); err != nil {
		return Activity{}, err
	}
	if activity.AvgHR, err = readInt(fields, "Avg HR", "bpm"); err != nil {
		return Activity{}, err
	}
	if activity.Calories, err = readInt(fields, "Calories", "kcal"); err != nil {
		return Activity{}, err
	}
	return activity, nil
}

// readFields splits "Label: value | Label: value" lines.
func readFields(body string) map[string]string {
	fields := map[string]string{}
	for line := range strings.Lines(body) {
		line = strings.TrimSpace(line)
		// People name their own places, so these lines can hold anything.
		if isPlace(line) {
			continue
		}
		for part := range strings.SplitSeq(line, "|") {
			label, value, found := strings.Cut(part, ":")
			if found {
				fields[strings.TrimSpace(label)] = strings.TrimSpace(value)
			}
		}
	}
	return fields
}

func isPlace(label string) bool {
	label = strings.ToLower(label)
	return strings.HasPrefix(label, "location") || strings.HasPrefix(label, "start coordinates")
}

// readNumber returns the text before the unit, or "" when there is no value.
func readNumber(fields map[string]string, label, unit string) (string, error) {
	value := fields[label]
	if value == "" || strings.HasPrefix(value, missingValue) {
		return "", nil
	}
	number, found := strings.CutSuffix(value, unit)
	if !found {
		return "", fmt.Errorf("%w: unit of %s", ErrLayout, label)
	}
	return strings.ReplaceAll(strings.TrimSpace(number), ",", ""), nil
}

func readInt(fields map[string]string, label, unit string) (*int32, error) {
	number, err := readNumber(fields, label, unit)
	if err != nil || number == "" {
		return nil, err
	}
	parsed, err := strconv.ParseInt(number, 10, 32)
	if err != nil {
		return nil, fmt.Errorf("%w: %s", ErrLayout, label)
	}
	value := int32(parsed)
	return &value, nil
}

func readFloat(fields map[string]string, label, unit string) (*float64, error) {
	number, err := readNumber(fields, label, unit)
	if err != nil || number == "" {
		return nil, err
	}
	value, err := strconv.ParseFloat(number, 64)
	if err != nil {
		return nil, fmt.Errorf("%w: %s", ErrLayout, label)
	}
	return &value, nil
}

// readDistance accepts "699 m" and "5.03 km".
func readDistance(fields map[string]string, label string) (*int32, error) {
	unit := "m"
	metres := 1.0
	if strings.HasSuffix(fields[label], "km") {
		unit = "km"
		metres = 1000
	}
	number, err := readFloat(fields, label, unit)
	if err != nil || number == nil {
		return nil, err
	}
	value := int32(math.Round(*number * metres))
	return &value, nil
}

// readClock turns "31:49" or "1:02:03" into seconds.
func readClock(fields map[string]string, label, unit string) (*int32, error) {
	clock, err := readNumber(fields, label, unit)
	if err != nil || clock == "" {
		return nil, err
	}
	parts := strings.Split(clock, ":")
	if len(parts) < 2 || len(parts) > 3 {
		return nil, fmt.Errorf("%w: %s", ErrLayout, label)
	}
	var seconds int32
	for _, part := range parts {
		number, err := strconv.ParseUint(part, 10, 16)
		if err != nil {
			return nil, fmt.Errorf("%w: %s", ErrLayout, label)
		}
		seconds = seconds*60 + int32(number)
	}
	return &seconds, nil
}
