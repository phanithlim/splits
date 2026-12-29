package service

import "strings"

// Muscles names the parts of the body drawing that an exercise trains.
type Muscles struct {
	Main []string `json:"main"`
	Also []string `json:"also"`
}

type muscleRule struct {
	words []string
	Muscles
}

// COROS sends only the English name of an exercise, so the muscles come from
// the words in it. The first rule that fits wins, so the special ones are first.
var muscleRules = []muscleRule{
	{[]string{"warm up", "cool down", "stretch"}, Muscles{}},
	{[]string{"box jump", "burpee", "jump squat"}, Muscles{[]string{"quadriceps", "gluteal"}, []string{"calves", "hamstring"}}},
	{[]string{"side plank", "russian twist", "side bend", "oblique", "wood chop"}, Muscles{[]string{"obliques"}, []string{"abs"}}},
	{[]string{"plank", "crunch", "sit-up", "sit up", "leg raise", "knee raise", "mountain climber", "abs", "core"}, Muscles{[]string{"abs"}, []string{"obliques"}}},
	{[]string{"abductor", "glute", "hip thrust"}, Muscles{[]string{"gluteal"}, []string{"hamstring"}}},
	{[]string{"adductor"}, Muscles{[]string{"adductors"}, nil}},
	{[]string{"leg curl", "hamstring", "nordic"}, Muscles{[]string{"hamstring"}, []string{"calves"}}},
	{[]string{"leg extension"}, Muscles{[]string{"quadriceps"}, nil}},
	{[]string{"calf", "calves"}, Muscles{[]string{"calves"}, nil}},
	{[]string{"deadlift"}, Muscles{[]string{"hamstring", "gluteal", "lower-back"}, []string{"upper-back", "trapezius", "forearm"}}},
	{[]string{"back extension", "hyperextension", "good morning", "superman"}, Muscles{[]string{"lower-back"}, []string{"gluteal", "hamstring"}}},
	{[]string{"squat", "leg press", "lunge", "step up", "legs", "hips"}, Muscles{[]string{"quadriceps", "gluteal"}, []string{"hamstring", "adductors", "calves"}}},
	{[]string{"reverse fly", "rear delt", "face pull", "bent-over lateral"}, Muscles{[]string{"deltoids"}, []string{"upper-back", "trapezius"}}},
	{[]string{"shrug"}, Muscles{[]string{"trapezius"}, []string{"forearm"}}},
	{[]string{"pullover"}, Muscles{[]string{"chest", "upper-back"}, []string{"triceps"}}},
	{[]string{"upright row"}, Muscles{[]string{"deltoids", "trapezius"}, []string{"biceps"}}},
	{[]string{"pulldown", "pull-up", "pull up", "chin-up", "chin up", " row", " back"}, Muscles{[]string{"upper-back"}, []string{"biceps", "trapezius", "forearm"}}},
	{[]string{"dips"}, Muscles{[]string{"triceps"}, []string{"chest", "deltoids"}}},
	{[]string{"tricep", "pushdown", "skull crusher"}, Muscles{[]string{"triceps"}, nil}},
	{[]string{" arms"}, Muscles{[]string{"biceps", "triceps"}, []string{"forearm"}}},
	{[]string{"wrist", "farmer"}, Muscles{[]string{"forearm"}, nil}},
	{[]string{"curl", "bicep"}, Muscles{[]string{"biceps"}, []string{"forearm"}}},
	{[]string{"chest", "incline", "decline", "bench press", "pec ", "fly", "push-up", "push up"}, Muscles{[]string{"chest"}, []string{"triceps", "deltoids"}}},
	{[]string{"lateral", "front raise"}, Muscles{[]string{"deltoids"}, []string{"trapezius"}}},
	{[]string{"shoulder", "military", "overhead press", "arnold", "dumbbell press"}, Muscles{[]string{"deltoids"}, []string{"triceps", "trapezius"}}},
}

// musclesOf returns false for an exercise that no rule knows.
func musclesOf(exercise string) (Muscles, bool) {
	// The space lets " row" find a word at the start, but not "narrow".
	name := " " + strings.ToLower(exercise)
	for _, rule := range muscleRules {
		for _, word := range rule.words {
			if strings.Contains(name, word) {
				// An empty list is easier for the page than null.
				main := append([]string{}, rule.Main...)
				also := append([]string{}, rule.Also...)
				return Muscles{Main: main, Also: also}, true
			}
		}
	}
	return Muscles{}, false
}
