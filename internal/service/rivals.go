package service

import (
	"context"
	"errors"
	"math"

	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
)

const (
	// 5.0 and 5.4 km are the same race, 5 and 10 km are not.
	lengthDiffers = 0.1
	// Two GPS lines of the same street are never equal, so the map is cut in squares.
	squareM      = 50
	sameRoute    = 0.7
	mostRivals   = 60
	metresPerLat = 111_000
)

// Rivals are my other activities on the same route, newest first.
type Rivals struct {
	Activity Activity   `json:"activity"`
	Rivals   []Activity `json:"rivals"`
}

func (s *Service) Rivals(ctx context.Context, id string) (Rivals, error) {
	row, err := s.store.GetActivity(ctx, id)
	if errors.Is(err, store.ErrNotFound) {
		return Rivals{}, ErrNotFound
	}
	if err != nil {
		return Rivals{}, err
	}
	out := Rivals{Activity: s.toActivity(row), Rivals: []Activity{}}
	if row.DistanceM == nil {
		return out, nil
	}
	length := float64(*row.DistanceM)
	others, err := s.store.ListRivals(ctx, db.ListRivalsParams{
		SportCode: row.SportCode,
		ID:        row.ID,
		ShortestM: int32(length * (1 - lengthDiffers)),
		LongestM:  int32(length * (1 + lengthDiffers)),
		RowLimit:  mostRivals,
	})
	if err != nil {
		return Rivals{}, err
	}
	ids := []string{row.ID}
	for _, other := range others {
		ids = append(ids, other.ID)
	}
	places, err := s.store.ListRoutes(ctx, ids)
	if err != nil {
		return Rivals{}, err
	}
	routes := map[string][]db.ListRoutesRow{}
	for _, place := range places {
		routes[place.ActivityID] = append(routes[place.ActivityID], place)
	}
	for _, other := range others {
		if isSameRoute(routes[row.ID], routes[other.ID]) {
			out.Rivals = append(out.Rivals, s.toActivity(other))
		}
	}
	return out, nil
}

// isSameRoute asks both ways, because a short route can lie inside a long one.
func isSameRoute(one, other []db.ListRoutesRow) bool {
	return shareNear(one, other) >= sameRoute && shareNear(other, one) >= sameRoute
}

type square struct {
	x int
	y int
}

func squareOf(place db.ListRoutesRow) square {
	perLng := metresPerLat * math.Cos(place.Lat*math.Pi/180)
	return square{
		x: int(math.Floor(place.Lng * perLng / squareM)),
		y: int(math.Floor(place.Lat * metresPerLat / squareM)),
	}
}

// shareNear is how much of a route has the other one in the same square or beside it.
func shareNear(route, other []db.ListRoutesRow) float64 {
	if len(route) == 0 {
		return 0
	}
	near := map[square]bool{}
	for _, place := range other {
		middle := squareOf(place)
		for x := middle.x - 1; x <= middle.x+1; x++ {
			for y := middle.y - 1; y <= middle.y+1; y++ {
				near[square{x: x, y: y}] = true
			}
		}
	}
	count := 0
	for _, place := range route {
		if near[squareOf(place)] {
			count++
		}
	}
	return float64(count) / float64(len(route))
}
