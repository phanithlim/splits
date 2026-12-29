package service

import (
	"context"
	"fmt"
	"log/slog"

	"github.com/phanithlim/splits/internal/store/db"
)

// PublicGitHub is what anyone can already see on the GitHub profile.
type PublicGitHub struct {
	User  string       `json:"user"`
	Years []GitHubYear `json:"years"`
}

// GitHubYear has one number per day in Days, from 1 January until today.
type GitHubYear struct {
	Year          int     `json:"year"`
	Contributions int     `json:"contributions"`
	ActiveDays    int     `json:"active_days"`
	LongestStreak int     `json:"longest_streak"`
	Days          []int32 `json:"days"`
}

// keepGitHubFresh does nothing until the last reading is a few hours old.
func (s *Service) keepGitHubFresh(ctx context.Context) {
	if s.github == nil {
		return
	}
	s.mu.Lock()
	isFresh := s.now().Sub(s.lastGitHub) < syncEvery
	if !isFresh {
		s.lastGitHub = s.now()
	}
	s.mu.Unlock()
	if isFresh {
		return
	}
	if err := s.readGitHub(ctx); err != nil {
		// The saved calendar stays, and the next reading is in a few hours.
		slog.Error("read GitHub", "error", err)
	}
}

// readGitHub goes back year by year, until a year without contributions.
func (s *Service) readGitHub(ctx context.Context) error {
	saved, err := s.store.ListGitHubDays(ctx)
	if err != nil {
		return err
	}
	isSaved := map[int]bool{}
	for _, day := range saved {
		isSaved[day.Day.Year()] = true
	}
	thisYear := s.today().Year()
	for year := thisYear; year >= firstYear; year-- {
		// Only the last two years still change, for work that arrives late.
		if year < thisYear-1 && isSaved[year] {
			continue
		}
		total, err := s.readGitHubYear(ctx, year)
		if err != nil {
			return fmt.Errorf("calendar of %d: %w", year, err)
		}
		if total == 0 && year < thisYear {
			return nil
		}
	}
	return nil
}

func (s *Service) readGitHubYear(ctx context.Context, year int) (total int32, err error) {
	days, err := s.github.Year(ctx, year)
	if err != nil {
		return 0, err
	}
	for _, day := range days {
		total += day.Contributions
	}
	if total == 0 {
		return 0, nil
	}
	return total, s.store.InTx(ctx, func(q *db.Queries) error {
		for _, day := range days {
			if err := q.SaveGitHubDay(ctx, db.SaveGitHubDayParams(day)); err != nil {
				return err
			}
		}
		return nil
	})
}

// publicGitHub gives the newest year first, and nil when nothing was read.
func (s *Service) publicGitHub(ctx context.Context) (*PublicGitHub, error) {
	if s.github == nil {
		return nil, nil
	}
	days, err := s.store.ListGitHubDays(ctx)
	if err != nil || len(days) == 0 {
		return nil, err
	}
	out := &PublicGitHub{User: s.github.User()}
	today := s.today()
	streak := 0
	for _, day := range days {
		if day.Day.After(today) {
			break
		}
		if len(out.Years) == 0 || out.Years[0].Year != day.Day.Year() {
			out.Years = append([]GitHubYear{{Year: day.Day.Year()}}, out.Years...)
			streak = 0
		}
		year := &out.Years[0]
		year.Days = append(year.Days, day.Contributions)
		if day.Contributions == 0 {
			streak = 0
			continue
		}
		streak++
		year.Contributions += int(day.Contributions)
		year.ActiveDays++
		year.LongestStreak = max(year.LongestStreak, streak)
	}
	return out, nil
}
