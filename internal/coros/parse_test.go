package coros

import (
	"errors"
	"slices"
	"testing"
	"time"
)

// The layout is what COROS really sends. The values are made up.
const recordsText = `Sport Records — 2026-01-01 to 2026-01-31 (5 records)
========================

1. Outdoor Run — 2026-01-09
   Location: Test | Distance: 99 km | LabelId: 1
   Start Coordinates: 1.000000, 2.000000
   Time Window: startTimestamp=1767916800 | endTimestamp=1767920523
   Duration: 1:02:03 | Distance: 10.05 km
   Average Pace: 6:10 /km | Avg HR: 150 bpm | Calories: 1,204 kcal
   LabelId: 400000000000000005 | SportType: 100

2. Walk — 2026-01-08
   Location: Test Walk
   Start Coordinates: 1.000000, 2.000000
   Time Window: startTimestamp=1767830400 | endTimestamp=1767831000
   Duration: 10:00 | Distance: 699 m
   Average Pace: 14:18 /km | Avg HR: 101 bpm | Calories: 40 kcal
   LabelId: 400000000000000004 | SportType: 900

3. Strength — 2026-01-07
   Location: Test Strength
   Time Window: startTimestamp=1767744000 | endTimestamp=1767747000
   Duration: 50:00 | Sets: 16
 | Avg HR: 99 bpm | Calories: 200 kcal
   LabelId: 400000000000000003 | SportType: 402

4. Cycling — 2026-01-06
   Location: Test Ride
   Time Window: startTimestamp=1767657600 | endTimestamp=1767659400
   Duration: 30:00 | Distance: 10.0 km
   Average Speed: 20.5 km/h | Avg HR: 120 bpm | Calories: 210 kcal
   LabelId: 400000000000000002 | SportType: 200

5. Jump Rope — 2026-01-05
   Location: Test Rope
   Time Window: startTimestamp=1767571200 | endTimestamp=1767571500
   Duration: 5:00
 | Avg HR: -- bpm | Calories: -- kcal
   LabelId: 400000000000000001 | SportType: 901`

func checkNumber(t *testing.T, name string, got *int32, want int32) {
	t.Helper()
	if got == nil {
		t.Errorf("%s is missing, want %d", name, want)
		return
	}
	if *got != want {
		t.Errorf("%s = %d, want %d", name, *got, want)
	}
}

func TestParseRecords(t *testing.T) {
	list, err := parseRecords(recordsText)
	if err != nil {
		t.Fatal(err)
	}
	if len(list) != 5 {
		t.Fatalf("got %d activities, want 5", len(list))
	}

	// The place name looks like data here, and must be ignored.
	run := list[0]
	if run.ID != "400000000000000005" || run.SportCode != 100 || run.Sport != "Outdoor Run" {
		t.Errorf("run = %+v", run)
	}
	if run.LocalDate.Format(time.DateOnly) != "2026-01-09" || run.StartedAt.Unix() != 1767916800 {
		t.Errorf("run day %v, start %v", run.LocalDate, run.StartedAt)
	}
	if run.DurationS != 3723 {
		t.Errorf("duration = %d, want 3723", run.DurationS)
	}
	checkNumber(t, "run distance", run.DistanceM, 10050)
	checkNumber(t, "run pace", run.PaceSPerKm, 370)
	checkNumber(t, "run heart rate", run.AvgHR, 150)
	checkNumber(t, "run calories", run.Calories, 1204)

	checkNumber(t, "walk distance", list[1].DistanceM, 699)
	checkNumber(t, "strength sets", list[2].Sets, 16)
	checkNumber(t, "strength heart rate", list[2].AvgHR, 99)
	if list[2].DistanceM != nil || list[2].PaceSPerKm != nil {
		t.Error("strength has a distance or pace that COROS did not give")
	}
	if list[3].SpeedKmh == nil || *list[3].SpeedKmh != 20.5 {
		t.Errorf("ride speed = %v, want 20.5", list[3].SpeedKmh)
	}
	if list[4].AvgHR != nil || list[4].Calories != nil {
		t.Error("a missing value was turned into a number")
	}
}

func TestParseRecordsEmpty(t *testing.T) {
	list, err := parseRecords("No sport records found from 2010-01-01 to 2010-01-31.")
	if err != nil || len(list) != 0 {
		t.Errorf("list = %v, err = %v", list, err)
	}
}

func TestParseRecordsRefusesUnknownLayouts(t *testing.T) {
	tests := map[string]string{
		"other text":    "Here are your workouts!",
		"empty":         "",
		"wrong count":   "Sport Records — 2026-01-01 to 2026-01-31 (2 records)\n\n1. Walk — 2026-01-08\n   Time Window: startTimestamp=1 | endTimestamp=2\n   Duration: 10:00\n   LabelId: 4 | SportType: 900",
		"no activity":   "Sport Records — 2026-01-01 to 2026-01-31 (1 records)\n\n1. Walk — 2026-01-08\n   Time Window: startTimestamp=1 | endTimestamp=2\n   Duration: 10:00\n   SportType: 900",
		"miles":         "Sport Records — 2026-01-01 to 2026-01-31 (1 records)\n\n1. Walk — 2026-01-08\n   Time Window: startTimestamp=1 | endTimestamp=2\n   Duration: 10:00 | Distance: 3.1 mi\n   LabelId: 4 | SportType: 900",
		"broken length": "Sport Records — 2026-01-01 to 2026-01-31 (1 records)\n\n1. Walk — 2026-01-08\n   Time Window: startTimestamp=1 | endTimestamp=2\n   Duration: ten\n   LabelId: 4 | SportType: 900",
	}
	for name, text := range tests {
		_, err := parseRecords(text)
		if !errors.Is(err, ErrLayout) {
			t.Errorf("%s: err = %v, want ErrLayout", name, err)
		}
	}
}

func TestParseFitness(t *testing.T) {
	days := fitnessDays{}
	today := time.Date(2026, 1, 9, 0, 0, 0, 0, time.UTC)

	err := days.addHistory(`EvoLab — 2026-01-08 to 2026-01-09
2026-01-08: load 6-week 40, load 7-day 50, ratio 1.25
2026-01-09: VO2max 45, running level 60, threshold pace 5:30 /km, threshold HR 170 bpm, load 6-week 41, load 7-day 52, ratio 1.3`)
	if err != nil {
		t.Fatal(err)
	}
	err = days.addOverview(today, `Fitness Assessment Overview
========================

VO2max: 46
Running Level: 61
Threshold Pace: 5:28 /km
5 km Prediction: 25:10
10 km Prediction: 53:20
Half Marathon Prediction: 1:59:59
Marathon Prediction: --`)
	if err != nil {
		t.Fatal(err)
	}
	if err := days.addRecoveryHistory("Recovery — 2026-01-08 to 2026-01-09\n2026-01-08: 80 %\n2026-01-09: 100 %"); err != nil {
		t.Fatal(err)
	}
	if err := days.addRecovery(today, "Recovery Status\n========================\n\nRecovery: 96%\nLevel: Fresh\nEstimated Full Recovery: 2h"); err != nil {
		t.Fatal(err)
	}
	err = days.addLoad("Training Load Assessment\n========================\n\n2026-01-08\nComment: Performance\nShort-Term Load: 50\nLong-Term Load: 40\nLoad Ratio: 1.25")
	if err != nil {
		t.Fatal(err)
	}

	list := days.sorted()
	if len(list) != 2 {
		t.Fatalf("got %d days, want 2", len(list))
	}
	first := list[0]
	if first.VO2Max != nil {
		t.Error("VO2 max appeared on a day COROS did not measure it")
	}
	checkNumber(t, "7-day load", first.Load7Day, 50)
	checkNumber(t, "6-week load", first.Load6Week, 40)
	checkNumber(t, "recovery", first.RecoveryPct, 80)
	if first.LoadStatus == nil || *first.LoadStatus != "Performance" {
		t.Errorf("load status = %v", first.LoadStatus)
	}

	// The current reading is newer than the history line of the same day.
	last := list[1]
	if last.VO2Max == nil || *last.VO2Max != 46 {
		t.Errorf("VO2 max = %v, want 46", last.VO2Max)
	}
	checkNumber(t, "threshold pace", last.ThresholdPaceS, 328)
	checkNumber(t, "threshold heart rate", last.ThresholdHR, 170)
	checkNumber(t, "recovery now", last.RecoveryPct, 96)
	checkNumber(t, "half marathon", last.RaceHalfS, 7199)
	if last.RaceMarathonS != nil {
		t.Error("a missing prediction was turned into a number")
	}
}

func TestParseFitnessRefusesUnknownLayouts(t *testing.T) {
	days := fitnessDays{}
	if err := days.addHistory("Something new"); !errors.Is(err, ErrLayout) {
		t.Errorf("history: err = %v", err)
	}
	if err := days.addOverview(time.Now(), "Something new"); !errors.Is(err, ErrLayout) {
		t.Errorf("overview: err = %v", err)
	}
	if err := days.addRecovery(time.Now(), "Something new"); !errors.Is(err, ErrLayout) {
		t.Errorf("recovery: err = %v", err)
	}
}

func TestParseSummaryDropsPlaces(t *testing.T) {
	metrics, err := parseSummary("🏃 Outdoor Run Activity Details\n====\n\nWorkout Time: 50:00\nLocation: Secret\nStart Coordinates: 1, 2\nTraining Load: 120\nElevation Gain / Loss: 10 m / 12 m")
	if err != nil {
		t.Fatal(err)
	}
	want := []Metric{{"Workout Time", "50:00"}, {"Training Load", "120"}, {"Elevation Gain / Loss", "10 m / 12 m"}}
	if len(metrics) != len(want) {
		t.Fatalf("metrics = %v", metrics)
	}
	for i := range want {
		if metrics[i] != want[i] {
			t.Errorf("metric %d = %v, want %v", i, metrics[i], want[i])
		}
	}
}

func TestFindClimb(t *testing.T) {
	tests := []struct {
		label string
		value string
		want  int32
	}{
		{"Elevation Gain", "9 m", 9},
		{"Elevation Gain / Loss", "1,210 m / 1,190 m", 1210},
		{"Total Ascent", "12 m", 12},
	}
	for _, test := range tests {
		climb, err := findClimb([]Metric{{"Workout Time", "50:00"}, {test.label, test.value}})
		if err != nil {
			t.Fatal(err)
		}
		checkNumber(t, test.label, climb, test.want)
	}

	climb, err := findClimb([]Metric{{"Workout Time", "50:00"}})
	if climb != nil || err != nil {
		t.Errorf("without a climb: %v, %v", climb, err)
	}
	_, err = findClimb([]Metric{{"Elevation Gain", "30 ft"}})
	if !errors.Is(err, ErrLayout) {
		t.Errorf("feet: err = %v, want ErrLayout", err)
	}
}

func TestParseBests(t *testing.T) {
	bests, err := parseBests(`Running personal records
1 km: 5:01 (2026-01-02, activity 400000000000000001)
Marathon: 4:59:59 (2025-12-04)
Longest run: 42.30 km (2025-12-04, activity 400000000000000003)
Biggest climb: 88 m (2025-12-04, activity 400000000000000003)`)
	if err != nil {
		t.Fatal(err)
	}
	want := []PersonalBest{
		{"1 km", 301, time.Date(2026, 1, 2, 0, 0, 0, 0, time.UTC)},
		{"Marathon", 17999, time.Date(2025, 12, 4, 0, 0, 0, 0, time.UTC)},
	}
	if !slices.Equal(bests, want) {
		t.Errorf("bests = %v", bests)
	}
	if _, err := parseBests("Something new"); !errors.Is(err, ErrLayout) {
		t.Errorf("err = %v, want ErrLayout", err)
	}
}

func TestParseLapsUsesRecordedLapsOnly(t *testing.T) {
	laps, sets, err := parseLaps(`{"lapGroups":[
		{"type":-1,"lapDistance":200000,"laps":[{"lapIndex":1,"distance":200000,"time":700.5}]},
		{"type":2,"laps":[
			{"lapIndex":1,"distance":100000,"time":350.4,"avgPace":350.4,"avgHr":140,"elevGain":3.0},
			{"lapIndex":2,"distance":50000,"time":180.0}]}]}`)
	if err != nil {
		t.Fatal(err)
	}
	if len(laps) != 2 || len(sets) != 0 {
		t.Fatalf("laps = %v, sets = %v", laps, sets)
	}
	checkNumber(t, "lap distance", laps[0].DistanceM, 1000)
	checkNumber(t, "lap pace", laps[0].PaceSPerKm, 350)
	checkNumber(t, "lap heart rate", laps[0].AvgHR, 140)
	if laps[0].DurationS != 350 || laps[1].PaceSPerKm != nil || laps[1].AvgHR != nil {
		t.Errorf("laps = %+v", laps)
	}
}

func TestParseLapsReadsStrengthSets(t *testing.T) {
	laps, sets, err := parseLaps(`{"lapGroups":[{"type":2,"laps":[
		{"lapIndex":"1-1","exerciseNameKey":"Pull-ups","reps":8,"time":30.0,"mode":14,"setIndex":1},
		{"exerciseNameKey":"Rest","time":90.0,"mode":15,"setIndex":1},
		{"lapIndex":"1-2","exerciseNameKey":"Pull-ups","reps":7,"weight":2.5,"time":28.0,"mode":14,"setIndex":2},
		{"lapIndex":1,"exerciseNameKey":"Pull-ups","sets":2,"reps":15,"time":58.0,"mode":16},
		{"exerciseNameKey":"Rest","time":120.0,"mode":17}]}]}`)
	if err != nil {
		t.Fatal(err)
	}
	if len(laps) != 0 || len(sets) != 2 {
		t.Fatalf("laps = %v, sets = %v", laps, sets)
	}
	checkNumber(t, "reps", sets[0].Reps, 8)
	if sets[0].WeightKg != nil {
		t.Error("a missing weight was turned into a number")
	}
	if sets[1].WeightKg == nil || *sets[1].WeightKg != 2.5 {
		t.Errorf("weight = %v, want 2.5", sets[1].WeightKg)
	}
}
