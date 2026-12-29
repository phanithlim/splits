package webapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/phanithlim/splits/internal/coros"
)

type connectionOut struct {
	State       coros.State `json:"state"`
	ConnectedAt *time.Time  `json:"connected_at"`
	Server      string      `json:"server"`
}

func (s *server) getConnection(w http.ResponseWriter, r *http.Request, _ string) {
	status, err := s.coros.Status(r.Context())
	if err != nil {
		writeInternal(w, "read connection", err)
		return
	}
	out := connectionOut{State: status.State, Server: s.cfg.CorosURL}
	if status.State != coros.StateDisconnected {
		out.ConnectedAt = &status.ConnectedAt
	}
	writeJSON(w, out)
}

func (s *server) connect(w http.ResponseWriter, r *http.Request, session string) {
	authorizeURL, err := s.coros.BeginConnect(r.Context(), session)
	if err != nil {
		slog.Error("begin COROS login", "error", err)
		writeError(w, http.StatusBadGateway, "coros_failed", "COROS did not answer as expected, try again later")
		return
	}
	writeJSON(w, map[string]string{"authorize_url": authorizeURL})
}

// callback never logs its address, because the query holds the login code.
func (s *server) callback(w http.ResponseWriter, r *http.Request) {
	session, err := s.session(r)
	if err != nil {
		writeInternal(w, "check session", err)
		return
	}
	if session == "" {
		http.Redirect(w, r, "/login", http.StatusSeeOther)
		return
	}

	query := r.URL.Query()
	result := "connected"
	if query.Has("error") {
		s.coros.CancelConnect(session, query.Get("state"))
		result = "failed"
		if query.Get("error") == "access_denied" {
			result = "denied"
		}
	} else {
		err := s.coros.FinishConnect(r.Context(), session, query.Get("state"), query.Get("code"))
		if errors.Is(err, coros.ErrLoginExpired) {
			result = "expired"
		} else if err != nil {
			slog.Error("finish COROS login", "error", err)
			result = "failed"
		} else {
			// Continues the saved history after connecting again.
			s.service.Wake()
		}
	}
	http.Redirect(w, r, "/settings?result="+result, http.StatusSeeOther)
}

type disconnectRequest struct {
	DeleteData bool `json:"delete_data"`
}

// disconnect reports revoked=false when COROS did not confirm it.
func (s *server) disconnect(w http.ResponseWriter, r *http.Request, _ string) {
	var request disconnectRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&request); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "say whether to delete the saved data")
		return
	}
	err := s.service.Disconnect(r.Context(), request.DeleteData)
	if err != nil && !errors.Is(err, coros.ErrNotRevoked) {
		writeInternal(w, "disconnect COROS", err)
		return
	}
	writeJSON(w, map[string]bool{"revoked": err == nil})
}
