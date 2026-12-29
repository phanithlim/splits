package webapi

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

const testSyncKey = "0123456789abcdef0123456789abcdef"

func (a *testApp) callTimer(key string) *http.Response {
	a.t.Helper()
	request := httptest.NewRequest(http.MethodPost, "http://127.0.0.1:8080/api/v1/sync/timer", nil)
	if key != "" {
		request.Header.Set("Authorization", "Bearer "+key)
	}
	recorder := httptest.NewRecorder()
	a.handler.ServeHTTP(recorder, request)
	return recorder.Result()
}

func TestTimerNeedsItsKey(t *testing.T) {
	// Without SYNC_KEY the address does not exist, also not for an empty key.
	app := newTestApp(t, "http://127.0.0.1:8080")
	checkStatus(t, app.callTimer(""), http.StatusNotFound)
	checkStatus(t, app.callTimer(testSyncKey), http.StatusNotFound)

	app = newTimerApp(t)
	checkStatus(t, app.callTimer(""), http.StatusUnauthorized)
	checkStatus(t, app.callTimer("wrong"), http.StatusUnauthorized)
	// Before the import there is nothing to read, which is fine.
	checkStatus(t, app.callTimer(testSyncKey), http.StatusNoContent)
}

func TestTimerAnswersAfterTheSync(t *testing.T) {
	app := newTimerApp(t)
	app.signIn()
	app.connect()
	app.fake.SetRecords([]corostest.Record{{ID: "1", Day: "2025-06-02", SportCode: corostest.RunCode, Km: 10, Minutes: 60}})
	checkStatus(t, app.post("/api/v1/sync", ""), http.StatusAccepted)
	checkStatus(t, app.callTimer(testSyncKey), http.StatusNoContent)
	status := readBody(t, app.get("/api/v1/sync?wait=true"))
	if status["running"] != false || status["activities"] != 1.0 {
		t.Errorf("status = %v", status)
	}

	app.fake.SetFitness("overview", "Welcome to the new COROS!")
	response := app.callTimer(testSyncKey)
	checkStatus(t, response, http.StatusBadGateway)
	if body := readBody(t, response); strings.Contains(body["error"].(map[string]any)["message"].(string), "Welcome") {
		t.Errorf("the answer of COROS is in the error: %v", body)
	}
}

func TestAutoRoutes(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	checkStatus(t, app.post("/api/v1/sync/auto-routes", `{"allowed":true}`), http.StatusUnauthorized)
	app.signIn()
	if readBody(t, app.get("/api/v1/sync"))["auto_routes"] != false {
		t.Error("new routes are allowed at first")
	}
	checkStatus(t, app.post("/api/v1/sync/auto-routes", `{"allowed":true}`), http.StatusNoContent)
	if readBody(t, app.get("/api/v1/sync"))["auto_routes"] != true {
		t.Error("the choice was not saved")
	}
	checkStatus(t, app.post("/api/v1/sync/auto-routes", `not json`), http.StatusBadRequest)
}
