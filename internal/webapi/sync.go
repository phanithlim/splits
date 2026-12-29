package webapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"

	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/service"
)

// getSync answers at once. With wait=true it first waits a moment for a running sync.
func (s *server) getSync(w http.ResponseWriter, r *http.Request, _ string) {
	if r.URL.Query().Get("wait") == "true" {
		s.service.WaitForSync(r.Context())
	}
	status, err := s.service.SyncStatus(r.Context())
	if err != nil {
		writeInternal(w, "read sync status", err)
		return
	}
	writeJSON(w, status)
}

// startSync answers at once. The page then asks getSync until it is done.
func (s *server) startSync(w http.ResponseWriter, r *http.Request, _ string) {
	err := s.service.RequestSync(r.Context())
	if errors.Is(err, service.ErrTooSoon) {
		writeError(w, http.StatusTooManyRequests, "too_soon", err.Error())
		return
	}
	if errors.Is(err, coros.ErrNotConnected) {
		writeError(w, http.StatusConflict, "not_connected", err.Error())
		return
	}
	if errors.Is(err, coros.ErrReconnectNeeded) {
		writeError(w, http.StatusConflict, "reconnect_needed", err.Error())
		return
	}
	if err != nil {
		writeInternal(w, "start sync", err)
		return
	}
	w.WriteHeader(http.StatusAccepted)
}

type autoRoutesRequest struct {
	Allowed bool `json:"allowed"`
}

func (s *server) setAutoRoutes(w http.ResponseWriter, r *http.Request, _ string) {
	var request autoRoutesRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&request); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "say whether Splits may read new routes")
		return
	}
	if err := s.service.SetAutoRoutes(r.Context(), request.Allowed); err != nil {
		writeInternal(w, "save auto routes", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// syncByTimer has no login, only SYNC_KEY. It answers after the sync, so the server stays awake for it.
func (s *server) syncByTimer(w http.ResponseWriter, r *http.Request) {
	if s.cfg.SyncKey == "" {
		s.unknownAPI(w, r)
		return
	}
	key := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if !isSameSecret(key, s.cfg.SyncKey) {
		writeError(w, http.StatusUnauthorized, "wrong_key", "send SYNC_KEY as a bearer token")
		return
	}
	if err := s.service.SyncNow(r.Context()); err != nil {
		slog.Error("sync COROS by timer", "error", err)
		writeError(w, http.StatusBadGateway, "sync_failed", "COROS could not be read, see the server log")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
