package github

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/github/githubtest"
)

func TestYear(t *testing.T) {
	address, _ := githubtest.New(t, map[string]int{"2026-01-01": 1, "2026-03-05": 1200})
	days, err := NewAt(address, "someone").Year(t.Context(), 2026)
	if err != nil {
		t.Fatal(err)
	}
	if len(days) != 365 || days[0].Contributions != 1 || days[1].Contributions != 0 {
		t.Errorf("%d days, first = %+v", len(days), days[0])
	}
	if days[63].Day.Format(time.DateOnly) != "2026-03-05" || days[63].Contributions != 1200 {
		t.Errorf("5 March = %+v", days[63])
	}
}

func TestParseCalendarRefusesWhatItCannotRead(t *testing.T) {
	page := githubtest.Page(2026, map[string]int{"2026-01-05": 3})
	broken := map[string]string{
		"another page":  "<html>Not found</html>",
		"another year":  strings.Replace(page, "in 2026", "in 2025", 1),
		"another total": strings.Replace(page, "  3\n", "  4\n", 1),
		"no numbers":    strings.ReplaceAll(page, "<tool-tip", "<span"),
	}
	broken["no numbers"] = strings.ReplaceAll(broken["no numbers"], "for=", "about=")
	for name, text := range broken {
		if _, err := parseCalendar(text, 2026); !errors.Is(err, ErrLayout) {
			t.Errorf("%s: err = %v, want ErrLayout", name, err)
		}
	}
}
