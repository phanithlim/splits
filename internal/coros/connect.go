package coros

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/modelcontextprotocol/go-sdk/oauthex"
	"golang.org/x/oauth2"

	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
)

const (
	appName       = "Splits"
	loginLifetime = 10 * time.Minute
)

var scopes = []string{"openid", "mcp.tools", "offline_access"}

// pendingLogin waits in memory while the person is on the COROS page.
type pendingLogin struct {
	sessionID string
	state     string
	verifier  string
	revokeURL string
	oauth     oauth2.Config
	startedAt time.Time
}

// BeginConnect returns the COROS page to open. It replaces any earlier try.
func (c *Client) BeginConnect(ctx context.Context, sessionID string) (string, error) {
	addresses, err := c.discover(ctx)
	if err != nil {
		return "", fmt.Errorf("find COROS login: %w", err)
	}
	// COROS returns the same client ID when name and callback match.
	client, err := oauthex.RegisterClient(ctx, addresses.register, &oauthex.ClientRegistrationMetadata{
		ClientName:              appName,
		RedirectURIs:            []string{c.cfg.CallbackURL},
		GrantTypes:              []string{"authorization_code", "refresh_token"},
		ResponseTypes:           []string{"code"},
		TokenEndpointAuthMethod: "none",
		Scope:                   strings.Join(scopes, " "),
	}, c.http)
	if err != nil {
		return "", fmt.Errorf("register with COROS: %w", err)
	}

	login := &pendingLogin{
		sessionID: sessionID,
		state:     rand.Text(),
		verifier:  oauth2.GenerateVerifier(),
		revokeURL: addresses.revoke,
		oauth:     c.oauthConfig(client.ClientID, addresses.token),
		startedAt: c.now(),
	}
	login.oauth.Endpoint.AuthURL = addresses.authorize

	c.pendingMu.Lock()
	c.pending = login
	c.pendingMu.Unlock()

	return login.oauth.AuthCodeURL(login.state,
		oauth2.S256ChallengeOption(login.verifier),
		oauth2.SetAuthURLParam("resource", c.cfg.ServerURL)), nil
}

// FinishConnect trades the code COROS sent back for tokens and saves them.
func (c *Client) FinishConnect(ctx context.Context, sessionID, state, code string) error {
	login := c.takePending(sessionID, state)
	if login == nil {
		return ErrLoginExpired
	}
	// A closed browser tab must not lose tokens COROS already gave out.
	ctx = context.WithoutCancel(ctx)
	token, err := login.oauth.Exchange(c.withHTTP(ctx), code,
		oauth2.VerifierOption(login.verifier),
		oauth2.SetAuthURLParam("resource", c.cfg.ServerURL))
	if err != nil {
		return fmt.Errorf("finish COROS login: %w", withoutBody(err))
	}

	c.tokenMu.Lock()
	defer c.tokenMu.Unlock()
	sealed, err := c.sealTokens(token)
	if err != nil {
		return err
	}
	return c.store.SaveConnection(ctx, db.SaveConnectionParams{
		ServerURL:    c.cfg.ServerURL,
		ClientID:     login.oauth.ClientID,
		TokenURL:     login.oauth.Endpoint.TokenURL,
		RevokeURL:    login.revokeURL,
		SealedTokens: sealed,
		ConnectedAt:  c.now(),
	})
}

// CancelConnect forgets a login the person refused on the COROS page.
func (c *Client) CancelConnect(sessionID, state string) {
	c.takePending(sessionID, state)
}

// takePending returns the login once, and only to the session that began it.
func (c *Client) takePending(sessionID, state string) *pendingLogin {
	c.pendingMu.Lock()
	defer c.pendingMu.Unlock()
	login := c.pending
	if login == nil || login.sessionID != sessionID || login.state != state {
		return nil
	}
	c.pending = nil
	if c.now().Sub(login.startedAt) > loginLifetime {
		return nil
	}
	return login
}

// Disconnect always deletes the tokens here, even if COROS cannot be reached.
func (c *Client) Disconnect(ctx context.Context) error {
	c.tokenMu.Lock()
	defer c.tokenMu.Unlock()

	conn, err := c.store.GetConnection(ctx)
	if errors.Is(err, store.ErrNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	revokeErr := c.revoke(ctx, conn)
	if err := c.store.DeleteConnection(ctx); err != nil {
		return err
	}
	if revokeErr != nil {
		return ErrNotRevoked
	}
	return nil
}

func (c *Client) revoke(ctx context.Context, conn db.Connection) error {
	tokens, err := c.readTokens(conn)
	if err != nil {
		return err
	}
	form := url.Values{
		"token":           {tokens.Refresh},
		"token_type_hint": {"refresh_token"},
		"client_id":       {conn.ClientID},
	}
	request, err := http.NewRequestWithContext(ctx, http.MethodPost, conn.RevokeURL, strings.NewReader(form.Encode()))
	if err != nil {
		return err
	}
	request.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	response, err := c.http.Do(request)
	if err != nil {
		return err
	}
	defer response.Body.Close()
	if response.StatusCode != http.StatusOK {
		return fmt.Errorf("revoke: status %d", response.StatusCode)
	}
	return nil
}
