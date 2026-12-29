// Package github reads the public contribution calendar of one GitHub profile.
package github

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const (
	siteURL = "https://github.com"
	timeout = 20 * time.Second
	// The page is about 250 KB.
	maxPage = 4 << 20
)

// ErrLayout means GitHub changed its page.
var ErrLayout = errors.New("the GitHub calendar has a new layout")

type Client struct {
	user string
	site string
	http *http.Client
}

// Day is one square of the calendar.
type Day struct {
	Day           time.Time
	Contributions int32
}

func New(user string) *Client {
	return NewAt(siteURL, user)
}

// NewAt is for tests, which run their own GitHub.
func NewAt(site, user string) *Client {
	return &Client{user: user, site: site, http: &http.Client{Timeout: timeout}}
}

func (c *Client) User() string {
	return c.user
}

// Year reads the page that anyone can see. The official API needs a token, and
// with my own token it would also count work that my profile does not show.
func (c *Client) Year(ctx context.Context, year int) ([]Day, error) {
	address := fmt.Sprintf("%s/users/%s/contributions?from=%d-01-01&to=%d-12-31", c.site, c.user, year, year)
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, address, nil)
	if err != nil {
		return nil, err
	}
	response, err := c.http.Do(request)
	if err != nil {
		return nil, err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GitHub answered %s", response.Status)
	}
	page, err := io.ReadAll(io.LimitReader(response.Body, maxPage))
	if err != nil {
		return nil, err
	}
	return parseCalendar(string(page), year)
}

var (
	totalText = regexp.MustCompile(`([\d,]+)\s+contributions?\s+in (\d{4})`)
	daySquare = regexp.MustCompile(`data-date="(\d{4}-\d\d-\d\d)" id="([\w-]+)"`)
	dayText   = regexp.MustCompile(`for="([\w-]+)"[^>]*>\s*(No|[\d,]+) contributions?`)
)

func parseCalendar(page string, year int) ([]Day, error) {
	total := totalText.FindStringSubmatch(page)
	if total == nil || total[2] != strconv.Itoa(year) {
		return nil, fmt.Errorf("%w: total", ErrLayout)
	}
	counts := map[string]string{}
	for _, match := range dayText.FindAllStringSubmatch(page, -1) {
		counts[match[1]] = match[2]
	}

	var days []Day
	sum := 0
	for _, match := range daySquare.FindAllStringSubmatch(page, -1) {
		day, err := time.Parse(time.DateOnly, match[1])
		if err != nil {
			return nil, fmt.Errorf("%w: date", ErrLayout)
		}
		count, err := readCount(counts[match[2]])
		if err != nil {
			return nil, err
		}
		sum += count
		days = append(days, Day{Day: day, Contributions: int32(count)})
	}
	// GitHub writes the total too, so a square we missed cannot go unseen.
	want, err := readCount(total[1])
	if err != nil {
		return nil, err
	}
	if sum != want {
		return nil, fmt.Errorf("%w: the days add up to %d, not %d", ErrLayout, sum, want)
	}
	return days, nil
}

func readCount(text string) (int, error) {
	if text == "No" {
		return 0, nil
	}
	count, err := strconv.Atoi(strings.ReplaceAll(text, ",", ""))
	if err != nil {
		return 0, fmt.Errorf("%w: number", ErrLayout)
	}
	return count, nil
}
