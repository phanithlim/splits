package coros

import (
	"context"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
)

// FitnessDay has nil for everything COROS did not measure that day.
type FitnessDay struct {
	Day            time.Time
	VO2Max         *float64
	RunningLevel   *float64
	ThresholdPaceS *int32
	ThresholdHR    *int32
	Load7Day       *int32
	Load6Week      *int32
	LoadRatio      *float64
	LoadStatus     *string
	RecoveryPct    *int32
	RecoveryLevel  *string
	Race5kS        *int32
	Race10kS       *int32
	RaceHalfS      *int32
	RaceMarathonS  *int32
}

const (
	// MaxFitnessDays is the longest history COROS gives in one answer.
	MaxFitnessDays = 366
	loadStatusDays = 30
)

var (
	dayLine       = regexp.MustCompile(`(?m)^(\d{4}-\d\d-\d\d): (.+)$`)
	loadDay       = regexp.MustCompile(`(?m)^(\d{4}-\d\d-\d\d)\nComment: (.+)$`)
	historyLabels = []string{
		"VO2max", "running level", "threshold pace", "threshold HR", "load 6-week", "load 7-day", "ratio",
	}
)

// Fitness returns the last days of fitness, with today's reading included.
func (c *Client) Fitness(ctx context.Context, today time.Time, days int) ([]FitnessDay, error) {
	found := fitnessDays{}

	text, err := c.callTool(ctx, toolFitness, map[string]any{"section": "overview", "days": days})
	if err != nil {
		return nil, err
	}
	if err := found.addHistory(text); err != nil {
		return nil, err
	}
	text, err = c.callTool(ctx, toolFitness, map[string]any{"section": "recovery", "days": days})
	if err != nil {
		return nil, err
	}
	if err := found.addRecoveryHistory(text); err != nil {
		return nil, err
	}
	text, err = c.callTool(ctx, toolFitness, map[string]any{"section": "trainingLoad", "days": loadStatusDays})
	if err != nil {
		return nil, err
	}
	if err := found.addLoad(text); err != nil {
		return nil, err
	}
	text, err = c.callTool(ctx, toolFitness, map[string]any{"section": "overview"})
	if err != nil {
		return nil, err
	}
	if err := found.addOverview(today, text); err != nil {
		return nil, err
	}
	text, err = c.callTool(ctx, toolFitness, map[string]any{"section": "recovery"})
	if err != nil {
		return nil, err
	}
	if err := found.addRecovery(today, text); err != nil {
		return nil, err
	}
	return found.sorted(), nil
}

// fitnessDays collects several answers into one entry per date.
type fitnessDays map[string]*FitnessDay

func (d fitnessDays) on(date string) (*FitnessDay, error) {
	entry, found := d[date]
	if found {
		return entry, nil
	}
	day, err := time.Parse(time.DateOnly, date)
	if err != nil {
		return nil, fmt.Errorf("%w: fitness date", ErrLayout)
	}
	entry = &FitnessDay{Day: day}
	d[date] = entry
	return entry, nil
}

func (d fitnessDays) sorted() []FitnessDay {
	var list []FitnessDay
	for _, entry := range d {
		list = append(list, *entry)
	}
	slices.SortFunc(list, func(a, b FitnessDay) int {
		return a.Day.Compare(b.Day)
	})
	return list
}

func (d fitnessDays) addHistory(text string) error {
	if !strings.HasPrefix(text, "EvoLab — ") && !strings.HasPrefix(text, "No ") {
		return fmt.Errorf("%w: fitness history", ErrLayout)
	}
	for _, line := range dayLine.FindAllStringSubmatch(text, -1) {
		entry, err := d.on(line[1])
		if err != nil {
			return err
		}
		fields := map[string]string{}
		for part := range strings.SplitSeq(line[2], ", ") {
			for _, label := range historyLabels {
				value, found := strings.CutPrefix(part, label+" ")
				if found {
					fields[label] = value
				}
			}
		}
		if err := entry.readHistory(fields); err != nil {
			return err
		}
	}
	return nil
}

func (f *FitnessDay) readHistory(fields map[string]string) (err error) {
	if f.VO2Max, err = readFloat(fields, "VO2max", ""); err != nil {
		return err
	}
	if f.RunningLevel, err = readFloat(fields, "running level", ""); err != nil {
		return err
	}
	if f.ThresholdPaceS, err = readClock(fields, "threshold pace", "/km"); err != nil {
		return err
	}
	if f.ThresholdHR, err = readInt(fields, "threshold HR", "bpm"); err != nil {
		return err
	}
	if f.Load6Week, err = readInt(fields, "load 6-week", ""); err != nil {
		return err
	}
	if f.Load7Day, err = readInt(fields, "load 7-day", ""); err != nil {
		return err
	}
	f.LoadRatio, err = readFloat(fields, "ratio", "")
	return err
}

func (d fitnessDays) addRecoveryHistory(text string) error {
	if !strings.HasPrefix(text, "Recovery — ") && !strings.HasPrefix(text, "No ") {
		return fmt.Errorf("%w: recovery history", ErrLayout)
	}
	for _, line := range dayLine.FindAllStringSubmatch(text, -1) {
		entry, err := d.on(line[1])
		if err != nil {
			return err
		}
		entry.RecoveryPct, err = readInt(map[string]string{"recovery": line[2]}, "recovery", "%")
		if err != nil {
			return err
		}
	}
	return nil
}

func (d fitnessDays) addLoad(text string) error {
	if !strings.HasPrefix(text, "Training Load Assessment") && !strings.HasPrefix(text, "No ") {
		return fmt.Errorf("%w: training load", ErrLayout)
	}
	for _, block := range loadDay.FindAllStringSubmatch(text, -1) {
		entry, err := d.on(block[1])
		if err != nil {
			return err
		}
		entry.LoadStatus = readWord(block[2])
	}
	return nil
}

func (d fitnessDays) addOverview(today time.Time, text string) error {
	if !strings.HasPrefix(text, "Fitness Assessment Overview") {
		return fmt.Errorf("%w: fitness overview", ErrLayout)
	}
	entry, err := d.on(today.Format(time.DateOnly))
	if err != nil {
		return err
	}
	fields := readFields(text)
	vo2max, err := readFloat(fields, "VO2max", "")
	if err != nil {
		return err
	}
	if vo2max != nil {
		entry.VO2Max = vo2max
	}
	level, err := readFloat(fields, "Running Level", "")
	if err != nil {
		return err
	}
	if level != nil {
		entry.RunningLevel = level
	}
	pace, err := readClock(fields, "Threshold Pace", "/km")
	if err != nil {
		return err
	}
	if pace != nil {
		entry.ThresholdPaceS = pace
	}
	if entry.Race5kS, err = readClock(fields, "5 km Prediction", ""); err != nil {
		return err
	}
	if entry.Race10kS, err = readClock(fields, "10 km Prediction", ""); err != nil {
		return err
	}
	if entry.RaceHalfS, err = readClock(fields, "Half Marathon Prediction", ""); err != nil {
		return err
	}
	entry.RaceMarathonS, err = readClock(fields, "Marathon Prediction", "")
	return err
}

func (d fitnessDays) addRecovery(today time.Time, text string) error {
	if !strings.HasPrefix(text, "Recovery Status") {
		return fmt.Errorf("%w: recovery status", ErrLayout)
	}
	entry, err := d.on(today.Format(time.DateOnly))
	if err != nil {
		return err
	}
	fields := readFields(text)
	percent, err := readInt(fields, "Recovery", "%")
	if err != nil {
		return err
	}
	if percent != nil {
		entry.RecoveryPct = percent
	}
	entry.RecoveryLevel = readWord(fields["Level"])
	return nil
}

func readWord(value string) *string {
	value = strings.TrimSpace(value)
	if value == "" || strings.HasPrefix(value, missingValue) {
		return nil
	}
	return &value
}
