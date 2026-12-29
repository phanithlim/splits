package webapi

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/config"
	"github.com/phanithlim/splits/internal/coros"
	"github.com/phanithlim/splits/internal/coros/corostest"
	"github.com/phanithlim/splits/internal/service"
	"github.com/phanithlim/splits/internal/store/storetest"
)

const (
	testPassword  = "a-long-password"
	testPortfolio = "https://portfolio.example"
)

type testApp struct {
	t       *testing.T
	handler http.Handler
	service *service.Service
	fake    *corostest.Server
	cookie  *http.Cookie
}

func newTestApp(t *testing.T, appAddress string) *testApp {
	t.Helper()
	return newAppWith(t, appAddress, "")
}

func newTimerApp(t *testing.T) *testApp {
	t.Helper()
	return newAppWith(t, "http://127.0.0.1:8080", testSyncKey)
}

func newAppWith(t *testing.T, appAddress, syncKey string) *testApp {
	t.Helper()
	appURL, err := url.Parse(appAddress)
	if err != nil {
		t.Fatal(err)
	}
	fake := corostest.New(t)
	st := storetest.New(t)
	client, err := coros.New(coros.Config{
		ServerURL:   fake.URL(),
		CallbackURL: appAddress + CallbackPath,
		TokenKey:    bytes.Repeat([]byte{1}, 32),
	}, st)
	if err != nil {
		t.Fatal(err)
	}
	zone, err := time.LoadLocation("Asia/Phnom_Penh")
	if err != nil {
		t.Fatal(err)
	}
	svc := service.New(st, client, nil, zone)
	cfg := config.Config{
		AppURL:          appURL,
		AdminPassword:   testPassword,
		CorosURL:        fake.URL(),
		PortfolioOrigin: testPortfolio,
		SyncKey:         syncKey,
	}
	return &testApp{t: t, handler: New(cfg, st, client, svc), service: svc, fake: fake}
}

func (a *testApp) send(request *http.Request) *http.Response {
	a.t.Helper()
	if a.cookie != nil {
		request.AddCookie(a.cookie)
	}
	recorder := httptest.NewRecorder()
	a.handler.ServeHTTP(recorder, request)
	return recorder.Result()
}

func (a *testApp) get(path string) *http.Response {
	a.t.Helper()
	return a.send(httptest.NewRequest(http.MethodGet, "http://127.0.0.1:8080"+path, nil))
}

func (a *testApp) post(path, body string) *http.Response {
	a.t.Helper()
	return a.send(httptest.NewRequest(http.MethodPost, "http://127.0.0.1:8080"+path, strings.NewReader(body)))
}

func (a *testApp) signIn() {
	a.t.Helper()
	response := a.post("/api/v1/login", `{"password":"`+testPassword+`"}`)
	checkStatus(a.t, response, http.StatusNoContent)
	a.cookie = response.Cookies()[0]
}

// connect goes through the whole COROS login and returns the callback used.
func (a *testApp) connect() string {
	a.t.Helper()
	response := a.post("/api/v1/coros/connect", "")
	checkStatus(a.t, response, http.StatusOK)
	state, code := a.fake.Approve(a.t, readBody(a.t, response)["authorize_url"].(string))
	query := url.Values{"state": {state}, "code": {code}}
	callback := CallbackPath + "?" + query.Encode()
	checkRedirect(a.t, a.get(callback), "/settings?result=connected")
	return callback
}

func checkStatus(t *testing.T, response *http.Response, want int) {
	t.Helper()
	if response.StatusCode != want {
		body, _ := io.ReadAll(response.Body)
		t.Fatalf("status = %d, want %d: %s", response.StatusCode, want, body)
	}
}

func readBody(t *testing.T, response *http.Response) map[string]any {
	t.Helper()
	var body map[string]any
	if err := json.NewDecoder(response.Body).Decode(&body); err != nil {
		t.Fatal(err)
	}
	return body
}

func TestLoginAndLogout(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	checkStatus(t, app.get("/healthz"), http.StatusOK)
	checkStatus(t, app.get("/api/v1/connection"), http.StatusUnauthorized)
	checkStatus(t, app.post("/api/v1/login", `{"password":"wrong"}`), http.StatusUnauthorized)
	checkStatus(t, app.post("/api/v1/login", `not json`), http.StatusBadRequest)

	app.signIn()
	if !app.cookie.HttpOnly || app.cookie.SameSite != http.SameSiteLaxMode || app.cookie.Secure {
		t.Errorf("cookie = %+v", app.cookie)
	}
	checkStatus(t, app.get("/api/v1/connection"), http.StatusOK)

	checkStatus(t, app.post("/api/v1/logout", ""), http.StatusNoContent)
	checkStatus(t, app.get("/api/v1/connection"), http.StatusUnauthorized)
}

func TestCookieIsSecureOverHTTPS(t *testing.T) {
	app := newTestApp(t, "https://hub.example.com")
	app.signIn()
	if !app.cookie.Secure {
		t.Error("cookie is not Secure")
	}
}

func TestTooManyWrongPasswords(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	for range maxWrongPasswords {
		checkStatus(t, app.post("/api/v1/login", `{"password":"wrong"}`), http.StatusUnauthorized)
	}
	checkStatus(t, app.post("/api/v1/login", `{"password":"`+testPassword+`"}`), http.StatusTooManyRequests)
}

func TestCrossSitePostIsRefused(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	app.signIn()
	request := httptest.NewRequest(http.MethodPost, "http://127.0.0.1:8080/api/v1/coros/disconnect", nil)
	request.Header.Set("Origin", "https://attacker.example")
	request.Header.Set("Sec-Fetch-Site", "cross-site")
	checkStatus(t, app.send(request), http.StatusForbidden)
}

func TestPages(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")

	// The cookie and the COROS callback need the same host.
	request := httptest.NewRequest(http.MethodGet, "http://localhost:8080/settings", nil)
	response := app.send(request)
	checkStatus(t, response, http.StatusFound)
	if response.Header.Get("Location") != "http://127.0.0.1:8080/settings" {
		t.Errorf("redirected to %q", response.Header.Get("Location"))
	}

	response = app.get("/api/v1/nothing")
	checkStatus(t, response, http.StatusNotFound)
	if readBody(t, response)["error"] == nil {
		t.Error("unknown API path did not return a JSON error")
	}
}

func TestConnectAndDisconnect(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	app.signIn()
	checkState(t, app, "disconnected")
	callback := app.connect()
	checkState(t, app, "connected")

	// Going back to the callback page must not break anything.
	checkRedirect(t, app.get(callback), "/settings?result=expired")
	checkState(t, app, "connected")

	checkStatus(t, app.post("/api/v1/coros/disconnect", ""), http.StatusBadRequest)
	checkState(t, app, "connected")
	checkStatus(t, app.post("/api/v1/coros/disconnect", `{"delete_data":false}`), http.StatusOK)
	checkState(t, app, "disconnected")
}

func TestDeniedConnectGoesBackToSettings(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	app.signIn()
	checkStatus(t, app.post("/api/v1/coros/connect", ""), http.StatusOK)
	checkRedirect(t, app.get(CallbackPath+"?error=access_denied&state=x"), "/settings?result=denied")
	checkState(t, app, "disconnected")
}

func TestCallbackWithoutLoginGoesToLogin(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	checkRedirect(t, app.get(CallbackPath+"?code=a&state=b"), "/login")
}

func TestLostLoginAsksToReconnect(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	app.signIn()
	app.connect()
	app.fake.ForgetAll()
	checkStatus(t, app.post("/api/v1/sync", ""), http.StatusAccepted)
	if err := app.service.Sync(t.Context()); err == nil {
		t.Error("the sync gave no error")
	}
	checkState(t, app, "reconnect_needed")
}

func checkState(t *testing.T, app *testApp, want string) {
	t.Helper()
	response := app.get("/api/v1/connection")
	checkStatus(t, response, http.StatusOK)
	body, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	access, refresh := app.fake.Tokens()
	if access != "" && (bytes.Contains(body, []byte(access)) || bytes.Contains(body, []byte(refresh))) {
		t.Error("the response holds a token")
	}
	if !bytes.Contains(body, []byte(app.fake.URL())) {
		t.Errorf("body = %s does not name the COROS server", body)
	}
	if !bytes.Contains(body, []byte(`"state":"`+want+`"`)) {
		t.Errorf("body = %s, want state %q", body, want)
	}
}

func checkRedirect(t *testing.T, response *http.Response, want string) {
	t.Helper()
	checkStatus(t, response, http.StatusSeeOther)
	if response.Header.Get("Location") != want {
		t.Errorf("redirected to %q, want %q", response.Header.Get("Location"), want)
	}
}
