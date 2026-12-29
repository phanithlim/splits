package webapi

import (
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/phanithlim/splits/internal/coros/corostest"
)

func TestTrainingNeedsLogin(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	checkStatus(t, app.get("/api/v1/overview"), http.StatusUnauthorized)
	checkStatus(t, app.get("/api/v1/year-review"), http.StatusUnauthorized)
	checkStatus(t, app.get("/api/v1/activities"), http.StatusUnauthorized)
	checkStatus(t, app.get("/api/v1/recap"), http.StatusUnauthorized)
	checkStatus(t, app.get("/api/v1/activities/1"), http.StatusUnauthorized)
	checkStatus(t, app.get("/api/v1/sync"), http.StatusUnauthorized)
	checkStatus(t, app.post("/api/v1/sync", ""), http.StatusUnauthorized)
	checkStatus(t, app.post("/api/v1/activities/1/track", ""), http.StatusUnauthorized)
	checkStatus(t, app.get("/api/v1/activities/1/rivals"), http.StatusUnauthorized)
	checkStatus(t, app.get("/api/v1/profile"), http.StatusUnauthorized)
	checkStatus(t, app.post("/api/v1/profile", `{}`), http.StatusUnauthorized)
}

func TestProfile(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	app.signIn()
	if readBody(t, app.get("/api/v1/profile"))["birth_year"] != nil {
		t.Error("the profile is not empty at first")
	}
	checkStatus(t, app.post("/api/v1/profile", `{"birth_year":1995,"sex":"male"}`), http.StatusOK)
	saved := readBody(t, app.get("/api/v1/profile"))
	if saved["birth_year"] != 1995.0 || saved["sex"] != "male" {
		t.Errorf("profile = %v", saved)
	}
	checkStatus(t, app.post("/api/v1/profile", `{"birth_year":1995}`), http.StatusBadRequest)
	checkStatus(t, app.post("/api/v1/profile", `not json`), http.StatusBadRequest)
}

func TestImportAndRead(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	app.signIn()
	checkStatus(t, app.post("/api/v1/sync", ""), http.StatusConflict)
	checkStatus(t, app.get("/api/public/stats"), http.StatusServiceUnavailable)

	app.fake.SetRecords([]corostest.Record{
		{ID: "2", Day: "2025-06-02", SportCode: corostest.RunCode, Km: 10, Minutes: 60},
		{ID: "1", Day: "2025-06-01", SportCode: corostest.StrengthCode, Minutes: 45},
	})
	app.connect()
	checkStatus(t, app.post("/api/v1/sync", ""), http.StatusAccepted)
	if readBody(t, app.get("/api/v1/sync"))["running"] != true {
		t.Error("the sync is not shown as running right after it was asked for")
	}
	if err := app.service.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}
	checkStatus(t, app.post("/api/v1/sync", ""), http.StatusTooManyRequests)

	status := readBody(t, app.get("/api/v1/sync"))
	if status["running"] != false || status["import_done"] != true || status["activities"] != 2.0 {
		t.Errorf("status = %v", status)
	}
	checkStatus(t, app.get("/api/v1/overview"), http.StatusOK)
	page := readBody(t, app.get("/api/v1/activities?sport=Outdoor+Run&year=2025&page=1"))
	if page["total"] != 1.0 {
		t.Errorf("page = %v", page)
	}
	checkStatus(t, app.get("/api/v1/year-review?year=2025"), http.StatusOK)
	checkStatus(t, app.get("/api/v1/year-review?year=2020"), http.StatusNotFound)
	checkStatus(t, app.get("/api/v1/year-review?year=x"), http.StatusBadRequest)
	checkStatus(t, app.get("/api/v1/activities?page=0"), http.StatusBadRequest)
	page = readBody(t, app.get("/api/v1/activities?year=2025&month=6"))
	if page["total"] != 2.0 {
		t.Errorf("page = %v", page)
	}
	checkStatus(t, app.get("/api/v1/activities?year=x"), http.StatusBadRequest)
	checkStatus(t, app.get("/api/v1/recap"), http.StatusOK)
	checkStatus(t, app.get("/api/v1/recap?ids="), http.StatusBadRequest)
	checkStatus(t, app.get("/api/v1/recap?from=2025-06-01"), http.StatusBadRequest)
	recap := readBody(t, app.get("/api/v1/recap?ids=1,2"))
	if len(recap["activities"].([]any)) != 2 {
		t.Errorf("recap = %v", recap)
	}
	checkStatus(t, app.get("/api/v1/activities?month=x"), http.StatusBadRequest)
	checkStatus(t, app.get("/api/v1/activities?month=12"), http.StatusBadRequest)
	checkStatus(t, app.get("/api/v1/activities?page=x"), http.StatusBadRequest)
	checkStatus(t, app.get("/api/v1/activities/9"), http.StatusNotFound)

	response := app.get("/api/v1/activities/2")
	checkStatus(t, response, http.StatusOK)
	body, err := io.ReadAll(response.Body)
	if err != nil {
		t.Fatal(err)
	}
	checkStatus(t, app.post("/api/v1/activities/9/track", ""), http.StatusNotFound)
	checkStatus(t, app.post("/api/v1/activities/2/track", ""), http.StatusBadGateway)
	app.fake.SetFile(t, []corostest.FilePoint{{Metres: 0, Lat: 1, Lng: 2}, {Metres: 3, Lat: 1, Lng: 2}})
	checkStatus(t, app.post("/api/v1/activities/2/track", ""), http.StatusOK)
	checkStatus(t, app.get("/api/v1/activities/2/rivals"), http.StatusOK)
	checkStatus(t, app.get("/api/v1/activities/9/rivals"), http.StatusNotFound)
	if !strings.Contains(string(body), `"laps":[{`) || strings.Contains(string(body), "Secret Place") {
		t.Errorf("activity = %s", body)
	}
}

func TestPublicStatsIsOpenToThePortfolioOnly(t *testing.T) {
	app := newTestApp(t, "http://127.0.0.1:8080")
	app.signIn()
	app.connect()
	checkStatus(t, app.post("/api/v1/sync", ""), http.StatusAccepted)
	if err := app.service.Sync(t.Context()); err != nil {
		t.Fatal(err)
	}

	// No cookie, and asked from somewhere else.
	request := httptest.NewRequest(http.MethodGet, "http://127.0.0.1:8080/api/public/stats", nil)
	request.Header.Set("Origin", "https://attacker.example")
	recorder := httptest.NewRecorder()
	app.handler.ServeHTTP(recorder, request)
	response := recorder.Result()
	checkStatus(t, response, http.StatusOK)
	if response.Header.Get("Access-Control-Allow-Origin") != testPortfolio {
		t.Errorf("allowed origin = %q", response.Header.Get("Access-Control-Allow-Origin"))
	}
	if response.Header.Get("Cache-Control") != "public, max-age=900" {
		t.Errorf("cache = %q", response.Header.Get("Cache-Control"))
	}
}
