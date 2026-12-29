package webapi

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"log/slog"
	"net/http"
	"sync"
	"time"

	"github.com/phanithlim/splits/internal/store/db"
)

const (
	cookieName        = "splits_session"
	sessionLifetime   = 30 * 24 * time.Hour
	maxBody           = 4 << 10
	maxWrongPasswords = 10
	wrongWindow       = time.Minute
)

// wrongPasswords counts bad tries in the current minute.
type wrongPasswords struct {
	mu      sync.Mutex
	started time.Time
	count   int
}

func (p *wrongPasswords) tooMany() bool {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.count >= maxWrongPasswords && time.Since(p.started) < wrongWindow
}

func (p *wrongPasswords) add() {
	p.mu.Lock()
	defer p.mu.Unlock()
	if time.Since(p.started) >= wrongWindow {
		p.started = time.Now()
		p.count = 0
	}
	p.count++
}

type loginRequest struct {
	Password string `json:"password"`
}

func (s *server) login(w http.ResponseWriter, r *http.Request) {
	var request loginRequest
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBody)).Decode(&request); err != nil {
		writeError(w, http.StatusBadRequest, "bad_request", "send the password as JSON")
		return
	}
	if s.wrongs.tooMany() {
		writeError(w, http.StatusTooManyRequests, "too_many_tries", "Too many wrong passwords. Wait a minute.")
		return
	}
	if !isSameSecret(request.Password, s.cfg.AdminPassword) {
		s.wrongs.add()
		slog.Warn("wrong password")
		writeError(w, http.StatusUnauthorized, "wrong_password", "Wrong password.")
		return
	}

	token := rand.Text()
	hash := sha256.Sum256([]byte(token))
	if err := s.store.DeleteExpiredSessions(r.Context()); err != nil {
		writeInternal(w, "clear old sessions", err)
		return
	}
	err := s.store.AddSession(r.Context(), db.AddSessionParams{
		TokenHash: hash[:],
		ExpiresAt: time.Now().Add(sessionLifetime),
	})
	if err != nil {
		writeInternal(w, "save session", err)
		return
	}
	http.SetCookie(w, s.cookie(token, int(sessionLifetime.Seconds())))
	w.WriteHeader(http.StatusNoContent)
}

// isSameSecret hashes first, so both sides have the same length to compare.
func isSameSecret(given, right string) bool {
	givenHash := sha256.Sum256([]byte(given))
	rightHash := sha256.Sum256([]byte(right))
	return subtle.ConstantTimeCompare(givenHash[:], rightHash[:]) == 1
}

func (s *server) logout(w http.ResponseWriter, r *http.Request, session string) {
	hash, err := hex.DecodeString(session)
	if err != nil {
		writeInternal(w, "read session", err)
		return
	}
	if err := s.store.DeleteSession(r.Context(), hash); err != nil {
		writeInternal(w, "delete session", err)
		return
	}
	http.SetCookie(w, s.cookie("", -1))
	w.WriteHeader(http.StatusNoContent)
}

func (s *server) cookie(value string, maxAge int) *http.Cookie {
	return &http.Cookie{
		Name:     cookieName,
		Value:    value,
		Path:     "/",
		MaxAge:   maxAge,
		HttpOnly: true,
		Secure:   s.cfg.AppURL.Scheme == "https",
		// Strict would drop the login on the way back from COROS.
		SameSite: http.SameSiteLaxMode,
	}
}

// session returns the ID of the signed-in session, or "" when there is none.
func (s *server) session(r *http.Request) (string, error) {
	cookie, err := r.Cookie(cookieName)
	if err != nil {
		return "", nil
	}
	hash := sha256.Sum256([]byte(cookie.Value))
	valid, err := s.store.SessionValid(r.Context(), hash[:])
	if err != nil || !valid {
		return "", err
	}
	return hex.EncodeToString(hash[:]), nil
}

type privateHandler func(w http.ResponseWriter, r *http.Request, session string)

func (s *server) signedIn(next privateHandler) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		session, err := s.session(r)
		if err != nil {
			writeInternal(w, "check session", err)
			return
		}
		if session == "" {
			writeError(w, http.StatusUnauthorized, "not_signed_in", "sign in first")
			return
		}
		next(w, r, session)
	}
}
