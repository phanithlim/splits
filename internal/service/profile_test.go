package service

import (
	"errors"
	"testing"
)

func newProfile(birthYear int32, sex string) Profile {
	return Profile{BirthYear: &birthYear, Sex: &sex}
}

func TestProfileIsSavedAndDeleted(t *testing.T) {
	s, _ := newTestService(t)
	if err := s.SaveProfile(t.Context(), newProfile(1995, "female")); err != nil {
		t.Fatal(err)
	}
	if err := s.SaveProfile(t.Context(), newProfile(1996, "male")); err != nil {
		t.Fatal(err)
	}
	saved, err := s.Profile(t.Context())
	if err != nil || *saved.BirthYear != 1996 || *saved.Sex != "male" {
		t.Errorf("profile = %+v, err = %v", saved, err)
	}
	view, err := s.Overview(t.Context())
	if err != nil || view.VO2MaxLimits == nil || view.VO2MaxLimits[0] != 40.5 {
		t.Errorf("limits = %v, err = %v", view.VO2MaxLimits, err)
	}

	if err := s.SaveProfile(t.Context(), Profile{}); err != nil {
		t.Fatal(err)
	}
	saved, err = s.Profile(t.Context())
	if err != nil || saved.BirthYear != nil || saved.Sex != nil {
		t.Errorf("after deleting: profile = %+v, err = %v", saved, err)
	}
}

func TestBadProfileIsRefused(t *testing.T) {
	s, _ := newTestService(t)
	year := int32(1995)
	sex := "male"
	bad := []Profile{
		{BirthYear: &year}, {Sex: &sex}, newProfile(1899, "male"), newProfile(2027, "male"), newProfile(1995, "other"),
	}
	for _, profile := range bad {
		if err := s.SaveProfile(t.Context(), profile); !errors.Is(err, ErrBadProfile) {
			t.Errorf("%+v: err = %v", profile, err)
		}
	}
}

func TestRatingLimits(t *testing.T) {
	tests := []struct {
		age  int32
		sex  string
		fair float64
	}{
		{20, "male", 41.7}, {29, "male", 41.7}, {30, "male", 40.5}, {79, "male", 29.4},
		{20, "female", 36.1}, {45, "female", 33}, {79, "female", 25.9},
	}
	for _, test := range tests {
		limits := ratingLimits(newProfile(2026-test.age, test.sex), 2026)
		if limits == nil || limits[0] != test.fair {
			t.Errorf("%s of %d: limits = %v, want fair from %v", test.sex, test.age, limits, test.fair)
		}
	}
	for _, profile := range []Profile{{}, newProfile(2026-19, "male"), newProfile(2026-80, "male")} {
		if ratingLimits(profile, 2026) != nil {
			t.Error("a rating was made up for an age that the table leaves out")
		}
	}
}
