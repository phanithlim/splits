// Package coros reads training data from the official COROS MCP server.
package coros

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"sync"
	"time"

	"github.com/phanithlim/splits/internal/store"
)

const requestTimeout = 60 * time.Second

var (
	ErrNotConnected    = errors.New("COROS is not connected")
	ErrReconnectNeeded = errors.New("the COROS login no longer works, connect again")
	ErrLoginExpired    = errors.New("this COROS login has expired, start again")
	ErrNotRevoked      = errors.New("disconnected here, but COROS did not confirm it")
)

type Config struct {
	ServerURL   string
	CallbackURL string
	TokenKey    []byte
}

type Client struct {
	cfg    Config
	server *url.URL
	store  *store.Store
	sealer cipher.AEAD
	http   *http.Client
	now    func() time.Time

	pendingMu sync.Mutex
	pending   *pendingLogin

	// tokenMu lets only one refresh run at a time.
	tokenMu sync.Mutex
}

func New(cfg Config, st *store.Store) (*Client, error) {
	server, err := url.Parse(cfg.ServerURL)
	if err != nil {
		return nil, fmt.Errorf("COROS address: %w", err)
	}
	block, err := aes.NewCipher(cfg.TokenKey)
	if err != nil {
		return nil, fmt.Errorf("token key: %w", err)
	}
	sealer, err := cipher.NewGCMWithRandomNonce(block)
	if err != nil {
		return nil, fmt.Errorf("token key: %w", err)
	}
	return &Client{
		cfg:    cfg,
		server: server,
		store:  st,
		sealer: sealer,
		http: &http.Client{
			Timeout: requestTimeout,
			// A redirect could carry tokens to another place.
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
		now: time.Now,
	}, nil
}

type State string

const (
	StateDisconnected    State = "disconnected"
	StateConnected       State = "connected"
	StateReconnectNeeded State = "reconnect_needed"
)

type Status struct {
	State       State
	ConnectedAt time.Time
}

// Status reads only the database. It does not call COROS.
func (c *Client) Status(ctx context.Context) (Status, error) {
	conn, err := c.store.GetConnection(ctx)
	if errors.Is(err, store.ErrNotFound) {
		return Status{State: StateDisconnected}, nil
	}
	if err != nil {
		return Status{}, err
	}
	status := Status{State: StateConnected, ConnectedAt: conn.ConnectedAt}
	if _, err := c.readTokens(conn); err != nil {
		status.State = StateReconnectNeeded
	}
	return status, nil
}
