package corostest

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	RunCode       = 100
	IndoorRunCode = 101
	StrengthCode  = 402
	WalkCode      = 900
	JumpRopeCode  = 901
)

// Record is one made-up activity. Day is like 2026-01-06.
type Record struct {
	ID        string
	Day       string
	SportCode int
	Km        float64
	Minutes   int
}

type arguments struct {
	StartDate string `json:"startDate"`
	EndDate   string `json:"endDate"`
	Limit     int    `json:"limit"`
	SportType int    `json:"sportType"`
	Section   string `json:"section"`
	Days      int    `json:"days"`
}

// SetRecords replaces every activity. Give the newest first, like COROS.
func (s *Server) SetRecords(records []Record) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.records = records
}

// SetFitness replaces one answer, such as "overview" or "overview history".
func (s *Server) SetFitness(name, text string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.fitness[name] = text
}

func defaultFitness() map[string]string {
	return map[string]string{
		"overview":             "Fitness Assessment Overview\n====\n\nVO2max: 40\nRunning Level: 50\nThreshold Pace: 6:00 /km\n5 km Prediction: 28:00",
		"overview history":     "EvoLab — 2026-01-01 to 2026-01-02\n2026-01-01: load 6-week 40, load 7-day 50, ratio 1.25",
		"recovery":             "Recovery Status\n====\n\nRecovery: 90%\nLevel: Fresh\nEstimated Full Recovery: 5h",
		"recovery history":     "Recovery — 2026-01-01 to 2026-01-02\n2026-01-01: 80 %",
		"trainingLoad history": "Training Load Assessment\n====\n\n2026-01-01\nComment: Optimized\nShort-Term Load: 50",
	}
}

// tool answers with a JSON string, as COROS does for most of its text.
func (s *Server) tool(answer func(arguments) string) mcp.ToolHandler {
	return func(_ context.Context, request *mcp.CallToolRequest) (*mcp.CallToolResult, error) {
		s.mu.Lock()
		delay := s.delay
		s.mu.Unlock()
		time.Sleep(delay)

		s.mu.Lock()
		defer s.mu.Unlock()
		s.toolCalls = append(s.toolCalls, request.Params.Name)
		var args arguments
		if err := json.Unmarshal(request.Params.Arguments, &args); err != nil {
			return nil, err
		}
		quoted, err := json.Marshal(answer(args))
		if err != nil {
			return nil, err
		}
		broken := s.callsLeft == 0
		if s.callsLeft > 0 {
			s.callsLeft--
		}
		return &mcp.CallToolResult{
			IsError: broken,
			Content: []mcp.Content{&mcp.TextContent{Text: string(quoted)}},
		}, nil
	}
}

func (s *Server) answerFitness(args arguments) string {
	if args.Days > 0 {
		return s.fitness[args.Section+" history"]
	}
	return s.fitness[args.Section]
}

func (s *Server) answerRecords(args arguments) string {
	var blocks []string
	for _, record := range s.records {
		day := strings.ReplaceAll(record.Day, "-", "")
		if day < args.StartDate || day > args.EndDate || len(blocks) == args.Limit {
			continue
		}
		blocks = append(blocks, record.text(len(blocks)+1))
	}
	if len(blocks) == 0 {
		return fmt.Sprintf("No sport records found from %s to %s.", args.StartDate, args.EndDate)
	}
	header := fmt.Sprintf("Sport Records — %s to %s (%d records)\n====\n\n", args.StartDate, args.EndDate, len(blocks))
	return header + strings.Join(blocks, "\n\n")
}

func (r Record) text(number int) string {
	day, err := time.Parse(time.DateOnly, r.Day)
	if err != nil {
		panic(err)
	}
	// Half past five in the morning in Phnom Penh.
	start := day.Add(-90 * time.Minute).Unix()
	seconds := r.Minutes * 60

	name := "Outdoor Run"
	numbers := fmt.Sprintf("Duration: %d:%02d:00 | Distance: %.2f km", r.Minutes/60, r.Minutes%60, r.Km)
	effort := "   Average Pace: -- /km | Avg HR: 150 bpm | Calories: 500 kcal"
	if r.Km > 0 {
		pace := int(float64(seconds) / r.Km)
		effort = fmt.Sprintf("   Average Pace: %d:%02d /km | Avg HR: 150 bpm | Calories: 500 kcal", pace/60, pace%60)
	}
	switch r.SportCode {
	case StrengthCode:
		name = "Strength"
		numbers = fmt.Sprintf("Duration: %d:%02d:00 | Sets: 12", r.Minutes/60, r.Minutes%60)
		effort = " | Avg HR: 100 bpm | Calories: 200 kcal"
	case IndoorRunCode:
		name = "Indoor Run"
	case WalkCode:
		name = "Walk"
	case JumpRopeCode:
		// The real COROS also writes the number of jumps as sets.
		name = "Jump Rope"
		numbers = fmt.Sprintf("Duration: %d:%02d:00 | Sets: 640", r.Minutes/60, r.Minutes%60)
	}
	return fmt.Sprintf("%d. %s — %s\n   Location: Secret Place\n   Start Coordinates: 1.234567, 2.345678\n"+
		"   Time Window: startTimestamp=%d | endTimestamp=%d\n   %s\n%s\n   LabelId: %s | SportType: %d",
		number, name, r.Day, start, start+int64(seconds), numbers, effort, r.ID, r.SportCode)
}

func answerSummary(arguments) string {
	return "🏃 Activity Details\n====\n\nLocation: Secret Place\nWorkout Time: 50:00\nTraining Load: 120\nElevation Gain / Loss: 10 m / 12 m"
}

func answerBests(arguments) string {
	return `Running personal records
1 km: 5:01 (2026-01-02, activity 400000000000000001)
1 mi: 8:30 (2026-01-02, activity 400000000000000001)
5 km: 28:15 (2026-01-03, activity 400000000000000002)
Half marathon: 2:10:05 (2025-12-04)
Longest run: 21.30 km (2025-12-04, activity 400000000000000003)
Biggest climb: 88 m (2025-12-04, activity 400000000000000003)`
}

func answerLaps(args arguments) string {
	if args.SportType == StrengthCode {
		return `{"lapGroups":[{"type":2,"laps":[
			{"lapIndex":"1-1","exerciseNameKey":"Pull-ups","reps":8,"time":30.0,"mode":14},
			{"exerciseNameKey":"Rest","time":90.0,"mode":15},
			{"lapIndex":"2-1","exerciseNameKey":"Chest Press-Machine","reps":10,"weight":35.0,"time":40.0,"mode":14}]}]}`
	}
	return `{"lapGroups":[{"type":2,"laps":[
		{"lapIndex":1,"distance":100000,"time":350.0,"avgPace":350.0,"avgHr":140,"elevGain":3.0},
		{"lapIndex":2,"distance":50000,"time":180.0,"avgPace":360.0,"avgHr":150,"elevGain":1.0}]}]}`
}
