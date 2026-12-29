// Package githubtest is a made-up GitHub for tests.
package githubtest

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"
)

// Page writes a calendar as GitHub does. Counts are by date, like 2026-01-05.
func Page(year int, counts map[string]int) string {
	total := 0
	squares := 0
	var page strings.Builder
	for day := time.Date(year, 1, 1, 0, 0, 0, 0, time.UTC); day.Year() == year; day = day.AddDate(0, 0, 1) {
		date := day.Format(time.DateOnly)
		count := counts[date]
		total += count
		squares++
		text := "No contributions"
		if count == 1 {
			text = "1 contribution"
		} else if count > 1 {
			text = fmt.Sprintf("%d contributions", count)
		}
		fmt.Fprintf(&page, `<td tabindex="0" data-date="%s" id="contribution-day-component-%d" data-level="1"></td>
<tool-tip id="tooltip-%d" for="contribution-day-component-%d" class="sr-only">%s on some day.</tool-tip>`,
			date, squares, squares, squares, text)
	}
	return fmt.Sprintf("<h2>\n  %d\n  contributions\n    in %d\n</h2>%s", total, year, page.String())
}

// New answers with these counts. Reads counts the requests per year.
func New(t *testing.T, counts map[string]int) (address string, reads map[string]int) {
	t.Helper()
	reads = map[string]int{}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		from := r.URL.Query().Get("from")
		reads[from[:4]]++
		year, err := strconv.Atoi(from[:4])
		if err != nil {
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		fmt.Fprint(w, Page(year, counts))
	}))
	t.Cleanup(server.Close)
	return server.URL, reads
}
