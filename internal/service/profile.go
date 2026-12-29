package service

import (
	"context"
	"errors"

	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
)

const (
	sexMale   = "male"
	sexFemale = "female"

	oldestBirthYear = 1900
)

var ErrBadProfile = errors.New("give a birth year and choose male or female, or leave both empty")

// Profile is what I enter myself. Both are nil until then.
type Profile struct {
	BirthYear *int32  `json:"birth_year"`
	Sex       *string `json:"sex"`
}

func (s *Service) Profile(ctx context.Context) (Profile, error) {
	row, err := s.store.GetProfile(ctx)
	if errors.Is(err, store.ErrNotFound) {
		return Profile{}, nil
	}
	if err != nil {
		return Profile{}, err
	}
	return Profile{BirthYear: &row.BirthYear, Sex: &row.Sex}, nil
}

// SaveProfile deletes the saved profile when both fields are empty.
func (s *Service) SaveProfile(ctx context.Context, profile Profile) error {
	if profile.BirthYear == nil && profile.Sex == nil {
		return s.store.DeleteProfile(ctx)
	}
	if profile.BirthYear == nil || profile.Sex == nil {
		return ErrBadProfile
	}
	year := *profile.BirthYear
	if year < oldestBirthYear || int(year) > s.today().Year() {
		return ErrBadProfile
	}
	if *profile.Sex != sexMale && *profile.Sex != sexFemale {
		return ErrBadProfile
	}
	return s.store.SaveProfile(ctx, db.SaveProfileParams{BirthYear: year, Sex: *profile.Sex})
}

// Limits are the lowest VO2 max for Fair, Good, Excellent and Superior.
type Limits [4]float64

// VO2 max ratings of The Cooper Institute, as printed in the Garmin manuals.
// One row per ten years of age, from 20-29 to 70-79.
var vo2MaxLimits = map[string][]Limits{
	sexMale: {
		{41.7, 45.4, 51.1, 55.4},
		{40.5, 44, 48.3, 54},
		{38.5, 42.4, 46.4, 52.5},
		{35.6, 39.2, 43.4, 48.9},
		{32.3, 35.5, 39.5, 45.7},
		{29.4, 32.3, 36.7, 42.1},
	},
	sexFemale: {
		{36.1, 39.5, 43.9, 49.6},
		{34.4, 37.8, 42.4, 47.4},
		{33, 36.3, 39.7, 45.3},
		{30.1, 33, 36.7, 41.1},
		{27.5, 30, 33, 37.8},
		{25.9, 28.1, 30.9, 36.7},
	},
}

// ratingLimits is nil without a profile, and for ages the table leaves out.
func ratingLimits(profile Profile, year int) *Limits {
	if profile.BirthYear == nil || profile.Sex == nil {
		return nil
	}
	age := year - int(*profile.BirthYear)
	if age < 20 || age > 79 {
		return nil
	}
	return &vo2MaxLimits[*profile.Sex][age/10-2]
}
