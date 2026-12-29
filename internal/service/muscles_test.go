package service

import (
	"slices"
	"testing"
)

func TestMusclesOf(t *testing.T) {
	// Names as COROS writes them, with the first muscle they should show.
	want := map[string]string{
		"Arms":                         "biceps",
		"Back":                         "upper-back",
		"Bench Dips":                   "triceps",
		"Bent-over Lateral Raise":      "deltoids",
		"Bicep Curl-Machine":           "biceps",
		"Box Jumps":                    "quadriceps",
		"Cable Glute Kickbacks":        "gluteal",
		"Chest":                        "chest",
		"Chest Press-Machine":          "chest",
		"Dumbbell Flys":                "chest",
		"Dumbbell Pullover":            "chest",
		"Dumbbell Row":                 "upper-back",
		"Dumbbell Shrugs":              "trapezius",
		"Hammer Curl":                  "biceps",
		"Incline Dumbbell Bench Press": "chest",
		"Incline Leg Press":            "quadriceps",
		"Kneeling Push-Ups":            "chest",
		"Lat Pulldowns":                "upper-back",
		"Lateral Dumbbell Raise":       "deltoids",
		"Lateral Raise-Machine":        "deltoids",
		"Leg Extensions":               "quadriceps",
		"Legs/Hips":                    "quadriceps",
		"Lying Leg Curls":              "hamstring",
		"Machine Reverse Fly":          "deltoids",
		"One Arm Dumbbell Row":         "upper-back",
		"Pec Deck Flys":                "chest",
		"Plank Step Ups":               "abs",
		"Pull-ups":                     "upper-back",
		"Push-ups":                     "chest",
		"Seated Cable Row":             "upper-back",
		"Seated Calf Raise":            "calves",
		"Seated Dumbbell Press":        "deltoids",
		"Seated Lat Pulldowns":         "upper-back",
		"Shoulder Press-Machine":       "deltoids",
		"Shoulders":                    "deltoids",
		"Single Arm Lat Pulldown":      "upper-back",
		"Thigh Abductor":               "gluteal",
		"Thigh Adductor":               "adductors",
		"Triceps Pushdowns":            "triceps",
		"Incline Dumbbell Press":       "chest",
		"Triceps Kickback":             "triceps",
		"Romanian Deadlift":            "hamstring",
		"Narrow Grip Bench Press":      "chest",
	}
	for name, muscle := range want {
		found, known := musclesOf(name)
		if !known || !slices.Contains(found.Main, muscle) {
			t.Errorf("%s: main muscles = %v, want %s", name, found.Main, muscle)
		}
	}

	if found, known := musclesOf("Warm Up"); !known || len(found.Main) != 0 {
		t.Errorf("warm up = %v, %v", found, known)
	}
	if _, known := musclesOf("T1275"); known {
		t.Error("an unknown code got muscles")
	}
}
