package coros

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"time"
)

var bestLine = regexp.MustCompile(`(?m)^(.+): (\d+(?::\d\d)+) \((\d{4}-\d\d-\d\d)\b.*\)$`)

// PersonalBest is a best running time, with the name COROS gives it.
type PersonalBest struct {
	Name       string
	TimeS      int32
	AchievedOn time.Time
}

func (c *Client) PersonalBests(ctx context.Context) ([]PersonalBest, error) {
	text, err := c.callTool(ctx, toolBests, map[string]any{"sport": "run"})
	if err != nil {
		return nil, err
	}
	return parseBests(text)
}

// parseBests skips records without a time, like the longest run.
func parseBests(text string) ([]PersonalBest, error) {
	if !strings.HasPrefix(text, "Running personal records") && !strings.HasPrefix(text, "No ") {
		return nil, fmt.Errorf("%w: personal records", ErrLayout)
	}
	var bests []PersonalBest
	for _, line := range bestLine.FindAllStringSubmatch(text, -1) {
		seconds, err := readClock(map[string]string{"time": line[2]}, "time", "")
		if err != nil {
			return nil, err
		}
		day, err := time.Parse(time.DateOnly, line[3])
		if err != nil {
			return nil, fmt.Errorf("%w: personal record date", ErrLayout)
		}
		bests = append(bests, PersonalBest{Name: line[1], TimeS: *seconds, AchievedOn: day})
	}
	return bests, nil
}
