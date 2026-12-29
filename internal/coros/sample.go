package coros

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
)

var (
	labelIDPattern   = regexp.MustCompile(`(?i)label_?id\W*(\d+)`)
	sportTypePattern = regexp.MustCompile(`(?i)sport_?type\W*(\d+)`)
)

// Sample saves raw replies, so the text readers match the real layout.
func (c *Client) Sample(ctx context.Context, dir string) error {
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	session, err := c.openSession(ctx)
	if err != nil {
		return err
	}
	defer session.Close()
	tools, err := session.ListTools(ctx, nil)
	if err != nil {
		return fmt.Errorf("list COROS tools: %w", err)
	}
	catalog, err := json.MarshalIndent(tools.Tools, "", "  ")
	if err != nil {
		return err
	}
	if err := os.WriteFile(filepath.Join(dir, "tools.json"), catalog, 0o600); err != nil {
		return err
	}

	records, err := c.sampleTool(ctx, dir, "sport-records.txt", toolRecords, map[string]any{
		"startDate": c.now().AddDate(0, 0, -30).Format("20060102"),
		"endDate":   c.now().Format("20060102"),
	})
	if err != nil {
		return err
	}
	if _, err := c.sampleTool(ctx, dir, "fitness-overview.txt", toolFitness, map[string]any{"section": "overview"}); err != nil {
		return err
	}
	if _, err := c.sampleTool(ctx, dir, "fitness-recovery.txt", toolFitness, map[string]any{"section": "recovery"}); err != nil {
		return err
	}
	if _, err := c.sampleTool(ctx, dir, "fitness-load.txt", toolFitness, map[string]any{"section": "trainingLoad"}); err != nil {
		return err
	}

	if _, err := c.sampleTool(ctx, dir, "personal-bests.txt", toolBests, map[string]any{"sport": "run"}); err != nil {
		return err
	}

	labelID := labelIDPattern.FindStringSubmatch(records)
	sportType := sportTypePattern.FindStringSubmatch(records)
	if labelID == nil || sportType == nil {
		return nil
	}
	sport, err := strconv.Atoi(sportType[1])
	if err != nil {
		return err
	}
	activity := map[string]any{"labelId": labelID[1], "sportType": sport}
	if _, err := c.sampleTool(ctx, dir, "activity-summary.txt", toolSummary, activity); err != nil {
		return err
	}
	_, err = c.sampleTool(ctx, dir, "activity-laps.txt", toolLaps, activity)
	return err
}

func (c *Client) sampleTool(ctx context.Context, dir, file, tool string, args map[string]any) (string, error) {
	text, err := c.callTool(ctx, tool, args)
	if err != nil {
		return "", err
	}
	return text, os.WriteFile(filepath.Join(dir, file), []byte(text), 0o600)
}
