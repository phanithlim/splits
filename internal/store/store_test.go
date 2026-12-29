package store_test

import (
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
	"github.com/phanithlim/splits/internal/store/storetest"
)

func TestOpenTwiceAppliesMigrationsOnce(t *testing.T) {
	databaseURL := storetest.URL(t)
	for range 2 {
		st, err := store.Open(t.Context(), databaseURL)
		if err != nil {
			t.Fatal(err)
		}
		st.Close()
	}
}

func TestOpenErrorHidesThePassword(t *testing.T) {
	_, err := store.Open(t.Context(), "postgres://someone:very-secret@127.0.0.1:1/nowhere")
	if err == nil {
		t.Fatal("no error")
	}
	if strings.Contains(err.Error(), "very-secret") {
		t.Error("the error contains the password")
	}
	if !strings.Contains(err.Error(), "nowhere") {
		t.Errorf("error %q does not name the database", err)
	}
}

func TestSessions(t *testing.T) {
	st := storetest.New(t)
	live := []byte("live")
	old := []byte("old")

	if err := st.AddSession(t.Context(), db.AddSessionParams{TokenHash: live, ExpiresAt: time.Now().Add(time.Hour)}); err != nil {
		t.Fatal(err)
	}
	if err := st.AddSession(t.Context(), db.AddSessionParams{TokenHash: old, ExpiresAt: time.Now().Add(-time.Hour)}); err != nil {
		t.Fatal(err)
	}

	checkSession(t, st, live, true)
	checkSession(t, st, old, false)
	checkSession(t, st, []byte("unknown"), false)

	if err := st.DeleteSession(t.Context(), live); err != nil {
		t.Fatal(err)
	}
	checkSession(t, st, live, false)
}

func checkSession(t *testing.T, st *store.Store, hash []byte, want bool) {
	t.Helper()
	valid, err := st.SessionValid(t.Context(), hash)
	if err != nil {
		t.Fatal(err)
	}
	if valid != want {
		t.Errorf("session %q valid = %v, want %v", hash, valid, want)
	}
}

func TestConnection(t *testing.T) {
	st := storetest.New(t)

	_, err := st.GetConnection(t.Context())
	if !errors.Is(err, store.ErrNotFound) {
		t.Fatalf("empty database: err = %v, want ErrNotFound", err)
	}

	conn := db.SaveConnectionParams{
		ServerURL:    "https://example.test/mcp",
		ClientID:     "client",
		TokenURL:     "https://example.test/token",
		RevokeURL:    "https://example.test/revoke",
		SealedTokens: []byte("sealed"),
		ConnectedAt:  time.Now().UTC().Truncate(time.Second),
	}
	if err := st.SaveConnection(t.Context(), conn); err != nil {
		t.Fatal(err)
	}
	if err := st.MarkNeedsReconnect(t.Context()); err != nil {
		t.Fatal(err)
	}
	saved, err := st.GetConnection(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if !saved.NeedsReconnect {
		t.Error("needs_reconnect was not saved")
	}

	// Connecting again replaces the one row and clears the flag.
	conn.ClientID = "client-2"
	if err := st.SaveConnection(t.Context(), conn); err != nil {
		t.Fatal(err)
	}
	saved, err = st.GetConnection(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if saved.ClientID != "client-2" || saved.NeedsReconnect {
		t.Errorf("saved = %+v", saved)
	}
	if !saved.ConnectedAt.Equal(conn.ConnectedAt) {
		t.Errorf("connected at %v, want %v", saved.ConnectedAt, conn.ConnectedAt)
	}

	if err := st.DeleteConnection(t.Context()); err != nil {
		t.Fatal(err)
	}
	_, err = st.GetConnection(t.Context())
	if !errors.Is(err, store.ErrNotFound) {
		t.Fatalf("after delete: err = %v, want ErrNotFound", err)
	}
}
