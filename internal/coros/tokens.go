package coros

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"golang.org/x/oauth2"

	"github.com/phanithlim/splits/internal/store"
	"github.com/phanithlim/splits/internal/store/db"
)

// refreshEarly renews before expiry, so a long call does not fail halfway.
const refreshEarly = 5 * time.Minute

type tokenPair struct {
	Access    string    `json:"access"`
	Refresh   string    `json:"refresh"`
	ExpiresAt time.Time `json:"expires_at"`
}

// accessToken returns a working token, renewing it when it is about to expire.
func (c *Client) accessToken(ctx context.Context) (string, error) {
	c.tokenMu.Lock()
	defer c.tokenMu.Unlock()

	conn, tokens, err := c.loadTokens(ctx)
	if err != nil {
		return "", err
	}
	if tokens.ExpiresAt.IsZero() || tokens.ExpiresAt.After(c.now().Add(refreshEarly)) {
		return tokens.Access, nil
	}
	return c.refresh(ctx, conn, tokens)
}

// replaceRejected renews a token COROS refused before its expiry.
func (c *Client) replaceRejected(ctx context.Context, rejected string) error {
	c.tokenMu.Lock()
	defer c.tokenMu.Unlock()

	conn, tokens, err := c.loadTokens(ctx)
	if err != nil {
		return err
	}
	// Another call already renewed it.
	if tokens.Access != rejected {
		return nil
	}
	_, err = c.refresh(ctx, conn, tokens)
	return err
}

func (c *Client) loadTokens(ctx context.Context) (db.Connection, tokenPair, error) {
	conn, err := c.store.GetConnection(ctx)
	if errors.Is(err, store.ErrNotFound) {
		return db.Connection{}, tokenPair{}, ErrNotConnected
	}
	if err != nil {
		return db.Connection{}, tokenPair{}, err
	}
	tokens, err := c.readTokens(conn)
	return conn, tokens, err
}

// refresh swaps both tokens. The caller holds tokenMu.
func (c *Client) refresh(ctx context.Context, conn db.Connection, old tokenPair) (string, error) {
	// COROS ends the old refresh token at once, so the new one must be saved.
	ctx = context.WithoutCancel(ctx)
	oauth := c.oauthConfig(conn.ClientID, conn.TokenURL)
	fresh, err := oauth.TokenSource(c.withHTTP(ctx), &oauth2.Token{RefreshToken: old.Refresh}).Token()

	var refused *oauth2.RetrieveError
	if errors.As(err, &refused) && (refused.ErrorCode == "invalid_grant" || refused.ErrorCode == "invalid_client") {
		if err := c.store.MarkNeedsReconnect(ctx); err != nil {
			return "", err
		}
		return "", ErrReconnectNeeded
	}
	if err != nil {
		return "", fmt.Errorf("renew COROS login: %w", withoutBody(err))
	}

	sealed, err := c.sealTokens(fresh)
	if err != nil {
		return "", err
	}
	if err := c.store.SaveTokens(ctx, sealed); err != nil {
		return "", fmt.Errorf("save renewed COROS login: %w", err)
	}
	return fresh.AccessToken, nil
}

func (c *Client) oauthConfig(clientID, tokenURL string) oauth2.Config {
	return oauth2.Config{
		ClientID:    clientID,
		RedirectURL: c.cfg.CallbackURL,
		Scopes:      scopes,
		Endpoint: oauth2.Endpoint{
			TokenURL:  tokenURL,
			AuthStyle: oauth2.AuthStyleInParams,
		},
	}
}

func (c *Client) withHTTP(ctx context.Context) context.Context {
	return context.WithValue(ctx, oauth2.HTTPClient, c.http)
}

func (c *Client) sealTokens(token *oauth2.Token) ([]byte, error) {
	plain, err := json.Marshal(tokenPair{
		Access:    token.AccessToken,
		Refresh:   token.RefreshToken,
		ExpiresAt: token.Expiry,
	})
	if err != nil {
		return nil, err
	}
	return c.sealer.Seal(nil, nil, plain, nil), nil
}

// readTokens gives ErrReconnectNeeded when the saved login cannot be used.
func (c *Client) readTokens(conn db.Connection) (tokenPair, error) {
	// Tokens for one region must never go to another.
	if conn.NeedsReconnect || conn.ServerURL != c.cfg.ServerURL {
		return tokenPair{}, ErrReconnectNeeded
	}
	plain, err := c.sealer.Open(nil, nil, conn.SealedTokens, nil)
	if err != nil {
		return tokenPair{}, ErrReconnectNeeded
	}
	var tokens tokenPair
	if err := json.Unmarshal(plain, &tokens); err != nil {
		return tokenPair{}, ErrReconnectNeeded
	}
	return tokens, nil
}

// withoutBody drops the raw reply, which could end up in a log.
func withoutBody(err error) error {
	var refused *oauth2.RetrieveError
	if errors.As(err, &refused) {
		return fmt.Errorf("COROS answered %s %s", refused.Response.Status, refused.ErrorCode)
	}
	return err
}
