// Package webapi serves the pages and the JSON API behind the login.
package webapi

import (
	"encoding/json"
	"log/slog"
	"net/http"

	"github.com/phanithlim/splits/internal/config"
	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/service"
	"github.com/phanithlim/splits/internal/store"
)

// CallbackPath is where COROS sends the browser after its login page.
const CallbackPath = "/api/v1/coros/callback"

type server struct {
	cfg     config.Config
	store   *store.Store
	coros   *coros.Client
	service *service.Service
	wrongs  wrongPasswords
}

func New(cfg config.Config, st *store.Store, client *coros.Client, svc *service.Service) http.Handler {
	s := &server{cfg: cfg, store: st, coros: client, service: svc}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", s.health)
	mux.HandleFunc("GET /api/public/stats", s.publicStats)

	mux.HandleFunc("POST /api/v1/login", s.login)
	mux.HandleFunc("POST /api/v1/logout", s.signedIn(s.logout))

	mux.HandleFunc("GET /api/v1/connection", s.signedIn(s.getConnection))
	mux.HandleFunc("POST /api/v1/coros/connect", s.signedIn(s.connect))
	mux.HandleFunc("POST /api/v1/coros/disconnect", s.signedIn(s.disconnect))
	mux.HandleFunc("GET "+CallbackPath, s.callback)

	mux.HandleFunc("GET /api/v1/overview", s.signedIn(s.getOverview))
	mux.HandleFunc("GET /api/v1/year-review", s.signedIn(s.getYearReview))
	mux.HandleFunc("GET /api/v1/recap", s.signedIn(s.getRecap))
	mux.HandleFunc("GET /api/v1/activities", s.signedIn(s.listActivities))
	mux.HandleFunc("GET /api/v1/activities/{id}", s.signedIn(s.getActivity))
	mux.HandleFunc("POST /api/v1/activities/{id}/track", s.signedIn(s.readTrack))
	mux.HandleFunc("GET /api/v1/activities/{id}/rivals", s.signedIn(s.getRivals))
	mux.HandleFunc("GET /api/v1/profile", s.signedIn(s.getProfile))
	mux.HandleFunc("POST /api/v1/profile", s.signedIn(s.saveProfile))
	mux.HandleFunc("GET /api/v1/sync", s.signedIn(s.getSync))
	mux.HandleFunc("POST /api/v1/sync", s.signedIn(s.startSync))
	mux.HandleFunc("POST /api/v1/sync/auto-routes", s.signedIn(s.setAutoRoutes))
	mux.HandleFunc("POST /api/v1/sync/timer", s.syncByTimer)

	mux.HandleFunc("/api/", s.unknownAPI)
	mux.HandleFunc("/", s.page)
	return http.NewCrossOriginProtection().Handler(mux)
}

func (s *server) health(w http.ResponseWriter, r *http.Request) {
	if err := s.store.Ping(r.Context()); err != nil {
		slog.Error("health check", "error", err)
		writeError(w, http.StatusServiceUnavailable, "unavailable", "the database cannot be reached")
		return
	}
	writeJSON(w, map[string]string{"status": "ok"})
}

func (s *server) unknownAPI(w http.ResponseWriter, _ *http.Request) {
	writeError(w, http.StatusNotFound, "not_found", "this address does not exist")
}

func writeJSON(w http.ResponseWriter, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Error("write response", "error", err)
	}
}

type errorBody struct {
	Message string `json:"message"`
	Type    string `json:"type"`
}

func writeError(w http.ResponseWriter, status int, kind, message string) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	body := map[string]errorBody{"error": {Message: message, Type: kind}}
	if err := json.NewEncoder(w).Encode(body); err != nil {
		slog.Error("write response", "error", err)
	}
}

// writeInternal logs the cause and tells the browser only that it failed.
func writeInternal(w http.ResponseWriter, action string, err error) {
	slog.Error(action, "error", err)
	writeError(w, http.StatusInternalServerError, "internal", "something went wrong, see the server log")
}
