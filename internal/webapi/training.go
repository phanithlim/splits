package webapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"strconv"
	"strings"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/service"
)

func (s *server) getOverview(w http.ResponseWriter, r *http.Request, _ string) {
	overview, err := s.service.Overview(r.Context())
	if err != nil {
		writeInternal(w, "read overview", err)
		return
	}
	writeJSON(w, overview)
}

func (s *server) getYearReview(w http.ResponseWriter, r *http.Request, _ string) {
	year, err := readNumber(r.URL.Query(), "year", 0)
	if err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	review, err := s.service.YearReview(r.Context(), year)
	if errors.Is(err, service.ErrNoYear) {
		writeError(w, http.StatusNotFound, "not_found", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "read year review", err)
		return
	}
	writeJSON(w, review)
}

// getRecap has routes in it, so like all training data it needs a login.
func (s *server) getRecap(w http.ResponseWriter, r *http.Request, _ string) {
	query := r.URL.Query()
	filter := service.RecapFilter{From: query.Get("from"), Until: query.Get("until")}
	if query.Has("ids") {
		filter.IDs = strings.Split(query.Get("ids"), ",")
	}
	recap, err := s.service.Recap(r.Context(), filter)
	if errors.Is(err, service.ErrBadFilter) {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "read recap", err)
		return
	}
	writeJSON(w, recap)
}

func (s *server) listActivities(w http.ResponseWriter, r *http.Request, _ string) {
	query := r.URL.Query()
	filter := service.ActivityFilter{Sport: query.Get("sport")}
	var err error
	filter.Year, err = readNumber(query, "year", 0)
	if err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	filter.Month, err = readNumber(query, "month", 0)
	if err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	filter.Page, err = readNumber(query, "page", 1)
	if err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}

	page, err := s.service.Activities(r.Context(), filter)
	if errors.Is(err, service.ErrBadFilter) {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "list activities", err)
		return
	}
	writeJSON(w, page)
}

// readNumber gives the fallback when the address does not have this number.
func readNumber(query url.Values, name string, fallback int) (int, error) {
	if !query.Has(name) {
		return fallback, nil
	}
	number, err := strconv.Atoi(query.Get(name))
	if err != nil {
		return 0, fmt.Errorf("%s must be a number", name)
	}
	return number, nil
}

func (s *server) getActivity(w http.ResponseWriter, r *http.Request, _ string) {
	activity, err := s.service.Activity(r.Context(), r.PathValue("id"))
	if errors.Is(err, service.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "read activity", err)
		return
	}
	writeJSON(w, activity)
}

// readTrack downloads the original file, so it runs only when I ask for it.
func (s *server) readTrack(w http.ResponseWriter, r *http.Request, _ string) {
	track, err := s.service.ReadTrack(r.Context(), r.PathValue("id"))
	if errors.Is(err, service.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", err.Error())
		return
	}
	if errors.Is(err, coros.ErrNotConnected) || errors.Is(err, coros.ErrReconnectNeeded) {
		writeError(w, http.StatusConflict, "not_connected", "Connect COROS in Settings first.")
		return
	}
	if err != nil {
		slog.Error("read activity file", "error", err)
		writeError(w, http.StatusBadGateway, "no_file",
			"COROS did not give the file. It allows a limited number of files per day, so try again tomorrow.")
		return
	}
	writeJSON(w, track)
}

func (s *server) getRivals(w http.ResponseWriter, r *http.Request, _ string) {
	rivals, err := s.service.Rivals(r.Context(), r.PathValue("id"))
	if errors.Is(err, service.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "read rivals", err)
		return
	}
	writeJSON(w, rivals)
}

func (s *server) getProfile(w http.ResponseWriter, r *http.Request, _ string) {
	profile, err := s.service.Profile(r.Context())
	if err != nil {
		writeInternal(w, "read profile", err)
		return
	}
	writeJSON(w, profile)
}

func (s *server) saveProfile(w http.ResponseWriter, r *http.Request, _ string) {
	var profile service.Profile
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&profile); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "this is not a profile")
		return
	}
	err := s.service.SaveProfile(r.Context(), profile)
	if errors.Is(err, service.ErrBadProfile) {
		writeError(w, http.StatusBadRequest, "bad_request", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "save profile", err)
		return
	}
	writeJSON(w, profile)
}

// publicStats is the only training data served without a login.
func (s *server) publicStats(w http.ResponseWriter, r *http.Request) {
	if s.cfg.PortfolioOrigin != "" {
		w.Header().Set("Access-Control-Allow-Origin", s.cfg.PortfolioOrigin)
	}
	stats, err := s.service.PublicStats(r.Context())
	if errors.Is(err, service.ErrNotReady) {
		writeError(w, http.StatusServiceUnavailable, "not_ready", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "read public stats", err)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "public, max-age=900")
	if err := json.NewEncoder(w).Encode(stats); err != nil {
		slog.Error("write response", "error", err)
	}
}
