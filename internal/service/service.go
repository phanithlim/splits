// Package service keeps the saved training data fresh and prepares it.
package service

import (
	"errors"
	"sync"
	"time"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/github"
	"github.com/phanithlim/splits/internal/store"
)

var (
	ErrNotFound  = errors.New("this activity is not saved in Splits")
	ErrTooSoon   = errors.New("COROS was read a moment ago, try again in a few minutes")
	ErrNotReady  = errors.New("the first import has not finished")
	ErrBadFilter = errors.New("this filter does not exist")
	ErrNoYear    = errors.New("there are no activities in this year")
)

type Service struct {
	store *store.Store
	coros *coros.Client
	// github is nil when no GitHub user is set.
	github *github.Client
	// zone decides when a day starts. COROS sends the day of an activity itself.
	zone *time.Location
	now  func() time.Time
	wake chan struct{}

	// syncing is held while COROS is read or saved data is deleted.
	syncing sync.Mutex

	// mu guards the fields below.
	mu       sync.Mutex
	busy     bool
	stopSync func()
	lastTry  time.Time
	// lastGitHub is when the calendar was last asked for.
	lastGitHub time.Time
}

func New(st *store.Store, client *coros.Client, gh *github.Client, zone *time.Location) *Service {
	return &Service{
		store:  st,
		coros:  client,
		github: gh,
		zone:   zone,
		now:    time.Now,
		wake:   make(chan struct{}, 1),
	}
}

func (s *Service) today() time.Time {
	return s.dateOf(s.now())
}

// dateOf gives midnight UTC of the local date, as the database gives dates.
func (s *Service) dateOf(moment time.Time) time.Time {
	local := moment.In(s.zone)
	return time.Date(local.Year(), local.Month(), local.Day(), 0, 0, 0, 0, time.UTC)
}

func weekStart(day time.Time) time.Time {
	sinceMonday := (int(day.Weekday()) + 6) % 7
	return day.AddDate(0, 0, -sinceMonday)
}
