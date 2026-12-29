// Package corostest is a made-up COROS server for tests.
package corostest

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const unlimited = -1

type Server struct {
	http *httptest.Server

	mu            sync.Mutex
	challenge     string
	code          string
	access        string
	refresh       string
	expiresIn     int
	tokenStatus   int
	revokeStatus  int
	otherHost     string
	callsLeft     int
	delay         time.Duration
	refreshCalls  int
	revokedTokens []string
	toolCalls     []string
	records       []Record
	fitness       map[string]string
	file          []byte
}

func New(t *testing.T) *Server {
	t.Helper()
	s := &Server{expiresIn: 3600, callsLeft: unlimited, fitness: defaultFitness()}

	tools := mcp.NewServer(&mcp.Implementation{Name: "fake-coros", Version: "1"}, nil)
	schema := json.RawMessage(`{"type":"object"}`)
	tools.AddTool(&mcp.Tool{Name: "querySportRecords", InputSchema: schema}, s.tool(s.answerRecords))
	tools.AddTool(&mcp.Tool{Name: "queryActivitySummary", InputSchema: schema}, s.tool(answerSummary))
	tools.AddTool(&mcp.Tool{Name: "queryActivityLapData", InputSchema: schema}, s.tool(answerLaps))
	tools.AddTool(&mcp.Tool{Name: "queryEvoLab", InputSchema: schema}, s.tool(s.answerFitness))
	tools.AddTool(&mcp.Tool{Name: "queryPersonalRecords", InputSchema: schema}, s.tool(answerBests))
	tools.AddTool(&mcp.Tool{Name: "downloadActivityFitFiles", InputSchema: schema}, s.answerFile)
	tools.AddTool(&mcp.Tool{Name: "createSingleWorkout", InputSchema: schema}, s.tool(answerSummary))
	mcpHandler := mcp.NewStreamableHTTPHandler(func(*http.Request) *mcp.Server {
		return tools
	}, &mcp.StreamableHTTPOptions{Stateless: true})

	mux := http.NewServeMux()
	mux.HandleFunc("GET /.well-known/oauth-protected-resource/mcp", s.resourceMetadata)
	mux.HandleFunc("GET /.well-known/oauth-authorization-server", s.serverMetadata)
	mux.HandleFunc("POST /connect/register", s.register)
	mux.HandleFunc("GET /oauth2/authorize", s.authorize)
	mux.HandleFunc("POST /oauth2/token", s.token)
	mux.HandleFunc("POST /oauth2/revoke", s.revoke)
	mux.HandleFunc("/mcp", func(w http.ResponseWriter, r *http.Request) {
		s.mu.Lock()
		allowed := s.access != "" && r.Header.Get("Authorization") == "Bearer "+s.access
		s.mu.Unlock()
		if !allowed {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		mcpHandler.ServeHTTP(w, r)
	})
	s.http = httptest.NewServer(mux)
	t.Cleanup(s.http.Close)
	return s
}

func (s *Server) URL() string {
	return s.http.URL + "/mcp"
}

// Approve plays the person pressing Allow on the COROS page.
func (s *Server) Approve(t *testing.T, authorizeURL string) (state, code string) {
	t.Helper()
	address, err := url.Parse(authorizeURL)
	if err != nil {
		t.Fatal(err)
	}
	query := address.Query()
	want := map[string]string{
		"response_type":         "code",
		"client_id":             "client-1",
		"code_challenge_method": "S256",
		"resource":              s.URL(),
		"scope":                 "openid mcp.tools offline_access",
	}
	for name, value := range want {
		if query.Get(name) != value {
			t.Errorf("authorize %s = %q, want %q", name, query.Get(name), value)
		}
	}
	return query.Get("state"), s.allow(query)
}

func (s *Server) allow(query url.Values) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.challenge = query.Get("code_challenge")
	s.code = rand.Text()
	return s.code
}

// authorize lets a real browser through at once, with no page.
func (s *Server) authorize(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	back := url.Values{"state": {query.Get("state")}, "code": {s.allow(query)}}
	http.Redirect(w, r, query.Get("redirect_uri")+"?"+back.Encode(), http.StatusFound)
}

func (s *Server) resourceMetadata(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"resource":              s.URL(),
		"authorization_servers": []string{s.http.URL},
	})
}

func (s *Server) serverMetadata(w http.ResponseWriter, _ *http.Request) {
	s.mu.Lock()
	tokenHost := s.http.URL
	if s.otherHost != "" {
		tokenHost = s.otherHost
	}
	s.mu.Unlock()
	writeJSON(w, http.StatusOK, map[string]any{
		"issuer":                           s.http.URL,
		"authorization_endpoint":           s.http.URL + "/oauth2/authorize",
		"token_endpoint":                   tokenHost + "/oauth2/token",
		"registration_endpoint":            s.http.URL + "/connect/register",
		"revocation_endpoint":              s.http.URL + "/oauth2/revoke",
		"response_types_supported":         []string{"code"},
		"code_challenge_methods_supported": []string{"S256"},
	})
}

func (s *Server) register(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusCreated, map[string]any{"client_id": "client-1"})
}

func (s *Server) token(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if r.FormValue("grant_type") == "refresh_token" {
		s.refreshCalls++
	}
	if s.tokenStatus != 0 {
		w.WriteHeader(s.tokenStatus)
		return
	}

	allowed := false
	switch r.FormValue("grant_type") {
	case "authorization_code":
		sum := sha256.Sum256([]byte(r.FormValue("code_verifier")))
		challenge := base64.RawURLEncoding.EncodeToString(sum[:])
		allowed = s.code != "" && r.FormValue("code") == s.code && challenge == s.challenge
		s.code = ""
	case "refresh_token":
		allowed = s.refresh != "" && r.FormValue("refresh_token") == s.refresh
	}
	if !allowed || r.FormValue("client_id") != "client-1" {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": "invalid_grant"})
		return
	}

	s.access = "access-" + rand.Text()
	s.refresh = "refresh-" + rand.Text()
	writeJSON(w, http.StatusOK, map[string]any{
		"access_token":  s.access,
		"refresh_token": s.refresh,
		"token_type":    "Bearer",
		"expires_in":    s.expiresIn,
	})
}

func (s *Server) revoke(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.revokeStatus != 0 {
		w.WriteHeader(s.revokeStatus)
		return
	}
	s.revokedTokens = append(s.revokedTokens, r.FormValue("token"))
}

func writeJSON(w http.ResponseWriter, status int, body map[string]any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

// Tokens returns the pair that works right now.
func (s *Server) Tokens() (access, refresh string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.access, s.refresh
}

// SetExpiresIn sets the lifetime, in seconds, of the next access tokens.
func (s *Server) SetExpiresIn(seconds int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.expiresIn = seconds
}

// SetTokenStatus makes the token address fail with this status; 0 is normal.
func (s *Server) SetTokenStatus(status int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.tokenStatus = status
}

func (s *Server) SetRevokeStatus(status int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.revokeStatus = status
}

// SetOtherHost makes the metadata point the token address elsewhere.
func (s *Server) SetOtherHost(address string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.otherHost = strings.TrimSuffix(address, "/")
}

// BreakAfter makes every tool fail after this many more calls.
func (s *Server) BreakAfter(calls int) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.callsLeft = calls
}

// SetDelay makes every tool answer slowly.
func (s *Server) SetDelay(delay time.Duration) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.delay = delay
}

// Repair ends BreakAfter.
func (s *Server) Repair() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.callsLeft = unlimited
}

// ForgetAccess makes COROS reject the current access token.
func (s *Server) ForgetAccess() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.access = ""
}

// ForgetAll makes COROS reject both tokens, as after a revoke.
func (s *Server) ForgetAll() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.access = ""
	s.refresh = ""
}

func (s *Server) RefreshCalls() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.refreshCalls
}

func (s *Server) RevokedTokens() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.revokedTokens
}

func (s *Server) ToolCalls() []string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.toolCalls
}
