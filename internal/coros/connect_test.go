package coros

import (
	"bytes"
	"errors"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/phanithlim/splits/internal/coros/corostest"
	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/storetest"
)

const testSession = "session-1"

func newTestClient(t *testing.T) (*Client, *corostest.Server, *store.Store) {
	t.Helper()
	fake := corostest.New(t)
	st := storetest.New(t)
	return newClientWithKey(t, fake, st, 1), fake, st
}

func newClientWithKey(t *testing.T, fake *corostest.Server, st *store.Store, key byte) *Client {
	t.Helper()
	client, err := New(Config{
		ServerURL:   fake.URL(),
		CallbackURL: "http://127.0.0.1:8080/api/v1/coros/callback",
		TokenKey:    bytes.Repeat([]byte{key}, 32),
	}, st)
	if err != nil {
		t.Fatal(err)
	}
	return client
}

func connect(t *testing.T, client *Client, fake *corostest.Server) {
	t.Helper()
	authorizeURL, err := client.BeginConnect(t.Context(), testSession)
	if err != nil {
		t.Fatal(err)
	}
	state, code := fake.Approve(t, authorizeURL)
	if err := client.FinishConnect(t.Context(), testSession, state, code); err != nil {
		t.Fatal(err)
	}
}

func checkState(t *testing.T, client *Client, want State) {
	t.Helper()
	status, err := client.Status(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if status.State != want {
		t.Errorf("state = %q, want %q", status.State, want)
	}
}

func TestConnectStoresEncryptedTokens(t *testing.T) {
	client, fake, st := newTestClient(t)
	checkState(t, client, StateDisconnected)

	connect(t, client, fake)
	checkState(t, client, StateConnected)

	saved, err := st.GetConnection(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	access, refresh := fake.Tokens()
	if bytes.Contains(saved.SealedTokens, []byte(access)) || bytes.Contains(saved.SealedTokens, []byte(refresh)) {
		t.Error("the database holds a readable token")
	}
	token, err := client.accessToken(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	if token != access {
		t.Error("the saved access token is not the one COROS gave")
	}
}

func TestFinishConnectRefusesBadLogins(t *testing.T) {
	client, fake, _ := newTestClient(t)

	err := client.FinishConnect(t.Context(), testSession, "", "")
	if !errors.Is(err, ErrLoginExpired) {
		t.Errorf("nothing pending: err = %v", err)
	}

	authorizeURL, err := client.BeginConnect(t.Context(), testSession)
	if err != nil {
		t.Fatal(err)
	}
	state, code := fake.Approve(t, authorizeURL)

	err = client.FinishConnect(t.Context(), testSession, "wrong", code)
	if !errors.Is(err, ErrLoginExpired) {
		t.Errorf("wrong state: err = %v", err)
	}
	err = client.FinishConnect(t.Context(), "session-2", state, code)
	if !errors.Is(err, ErrLoginExpired) {
		t.Errorf("wrong session: err = %v", err)
	}
	if err := client.FinishConnect(t.Context(), testSession, state, code); err != nil {
		t.Fatalf("right login after wrong ones: %v", err)
	}

	// Reloading the callback page must not break the connection.
	err = client.FinishConnect(t.Context(), testSession, state, code)
	if !errors.Is(err, ErrLoginExpired) {
		t.Errorf("reused state: err = %v", err)
	}
	checkState(t, client, StateConnected)
}

func TestFinishConnectRefusesOldLogin(t *testing.T) {
	client, fake, _ := newTestClient(t)
	authorizeURL, err := client.BeginConnect(t.Context(), testSession)
	if err != nil {
		t.Fatal(err)
	}
	state, code := fake.Approve(t, authorizeURL)
	client.now = func() time.Time {
		return time.Now().Add(11 * time.Minute)
	}
	err = client.FinishConnect(t.Context(), testSession, state, code)
	if !errors.Is(err, ErrLoginExpired) {
		t.Errorf("err = %v, want ErrLoginExpired", err)
	}
}

func TestCancelConnectEndsTheLogin(t *testing.T) {
	client, fake, _ := newTestClient(t)
	authorizeURL, err := client.BeginConnect(t.Context(), testSession)
	if err != nil {
		t.Fatal(err)
	}
	state, code := fake.Approve(t, authorizeURL)
	client.CancelConnect(testSession, state)
	err = client.FinishConnect(t.Context(), testSession, state, code)
	if !errors.Is(err, ErrLoginExpired) {
		t.Errorf("err = %v, want ErrLoginExpired", err)
	}
}

func TestBeginConnectRefusesAnotherHost(t *testing.T) {
	client, fake, _ := newTestClient(t)
	// Same scheme as the fake, so only the host differs.
	fake.SetOtherHost("http://127.0.0.1:1")
	_, err := client.BeginConnect(t.Context(), testSession)
	if err == nil || !strings.Contains(err.Error(), "another server") {
		t.Errorf("err = %v, want one naming the other host", err)
	}
}

func TestExpiredTokenRefreshesOnce(t *testing.T) {
	client, fake, _ := newTestClient(t)
	fake.SetExpiresIn(1)
	connect(t, client, fake)
	oldAccess, oldRefresh := fake.Tokens()
	fake.SetExpiresIn(3600)

	var group sync.WaitGroup
	for range 10 {
		group.Go(func() {
			if _, err := client.accessToken(t.Context()); err != nil {
				t.Error(err)
			}
		})
	}
	group.Wait()

	if fake.RefreshCalls() != 1 {
		t.Errorf("refreshed %d times, want 1", fake.RefreshCalls())
	}
	access, refresh := fake.Tokens()
	if access == oldAccess || refresh == oldRefresh {
		t.Fatal("the fake did not replace both tokens")
	}

	// Works only if the new refresh token was saved too.
	fake.ForgetAccess()
	if _, err := client.callTool(t.Context(), toolFitness, map[string]any{"section": "overview"}); err != nil {
		t.Errorf("the saved refresh token does not work: %v", err)
	}
}

func TestRejectedRefreshNeedsReconnect(t *testing.T) {
	client, fake, st := newTestClient(t)
	fake.SetExpiresIn(1)
	connect(t, client, fake)
	fake.ForgetAll()

	_, err := client.accessToken(t.Context())
	if !errors.Is(err, ErrReconnectNeeded) {
		t.Errorf("err = %v, want ErrReconnectNeeded", err)
	}
	checkState(t, client, StateReconnectNeeded)
	if _, err := st.GetConnection(t.Context()); err != nil {
		t.Errorf("the connection row is gone: %v", err)
	}

	fake.SetExpiresIn(3600)
	connect(t, client, fake)
	checkState(t, client, StateConnected)
}

func TestOutageDuringRefreshKeepsTheConnection(t *testing.T) {
	client, fake, _ := newTestClient(t)
	fake.SetExpiresIn(1)
	connect(t, client, fake)

	fake.SetTokenStatus(http.StatusServiceUnavailable)
	_, err := client.accessToken(t.Context())
	if err == nil || errors.Is(err, ErrReconnectNeeded) {
		t.Errorf("err = %v, want a temporary error", err)
	}
	checkState(t, client, StateConnected)

	fake.SetTokenStatus(0)
	if _, err := client.accessToken(t.Context()); err != nil {
		t.Errorf("after the outage: %v", err)
	}
}

func TestChangedKeyNeedsReconnect(t *testing.T) {
	client, fake, st := newTestClient(t)
	connect(t, client, fake)

	other := newClientWithKey(t, fake, st, 2)
	checkState(t, other, StateReconnectNeeded)
	_, err := other.accessToken(t.Context())
	if !errors.Is(err, ErrReconnectNeeded) {
		t.Errorf("err = %v, want ErrReconnectNeeded", err)
	}

	// Putting the old key back must work again.
	checkState(t, client, StateConnected)
}

func TestDisconnect(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	_, refresh := fake.Tokens()

	if err := client.Disconnect(t.Context()); err != nil {
		t.Fatal(err)
	}
	checkState(t, client, StateDisconnected)
	revoked := fake.RevokedTokens()
	if len(revoked) != 1 || revoked[0] != refresh {
		t.Error("the refresh token was not revoked")
	}
	_, err := client.accessToken(t.Context())
	if !errors.Is(err, ErrNotConnected) {
		t.Errorf("err = %v, want ErrNotConnected", err)
	}
}

func TestDisconnectDeletesTokensWhenRevokeFails(t *testing.T) {
	client, fake, _ := newTestClient(t)
	connect(t, client, fake)
	fake.SetRevokeStatus(http.StatusInternalServerError)

	err := client.Disconnect(t.Context())
	if !errors.Is(err, ErrNotRevoked) {
		t.Errorf("err = %v, want ErrNotRevoked", err)
	}
	checkState(t, client, StateDisconnected)
}
