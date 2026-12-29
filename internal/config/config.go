// Package config reads and checks the settings from the environment.
package config

import (
	"encoding/base64"
	"fmt"
	"net/netip"
	"net/url"
	"regexp"
	"slices"
	"time"
	_ "time/tzdata" // The server may have no time zone files.
)

const (
	examplePassword   = "change-me"
	minPasswordLength = 12
	tokenKeyBytes     = 32
	minSyncKeyLength  = 32
)

var gitHubName = regexp.MustCompile(`^[A-Za-z0-9-]{1,39}$`)

var corosServers = []string{
	"https://mcpus.coros.com/mcp",
	"https://mcpeu.coros.com/mcp",
	"https://mcpcn.coros.com/mcp",
}

type Config struct {
	DatabaseURL   string
	AppURL        *url.URL
	ListenAddr    string
	AdminPassword string
	TokenKey      []byte
	CorosURL      string
	// PortfolioOrigin is the only site whose pages may read the public stats.
	PortfolioOrigin string
	// GitHubUser is empty when the portfolio shows no GitHub calendar.
	GitHubUser string
	// SyncKey is empty when Splits reads COROS by its own clock. With a key, only a timer outside starts it.
	SyncKey string
	// TimeZone decides when a day starts and which start times are shown.
	TimeZone *time.Location
}

// Load names the bad setting in its error, never the secret value.
func Load(getenv func(string) string) (Config, error) {
	cfg := Config{
		DatabaseURL:     getenv("DATABASE_URL"),
		ListenAddr:      getenv("LISTEN_ADDR"),
		AdminPassword:   getenv("ADMIN_PASSWORD"),
		CorosURL:        getenv("COROS_MCP_URL"),
		PortfolioOrigin: getenv("PORTFOLIO_ORIGIN"),
		GitHubUser:      getenv("GITHUB_USER"),
		SyncKey:         getenv("SYNC_KEY"),
	}
	if cfg.DatabaseURL == "" {
		return Config{}, fmt.Errorf("DATABASE_URL is missing")
	}
	if cfg.ListenAddr == "" {
		return Config{}, fmt.Errorf("LISTEN_ADDR is missing")
	}
	if cfg.AdminPassword == "" || cfg.AdminPassword == examplePassword {
		return Config{}, fmt.Errorf("ADMIN_PASSWORD is not set: choose your own in .env")
	}
	if len(cfg.AdminPassword) < minPasswordLength {
		return Config{}, fmt.Errorf("ADMIN_PASSWORD needs at least %d characters", minPasswordLength)
	}

	tokenKey, err := base64.StdEncoding.DecodeString(getenv("TOKEN_KEY"))
	if err != nil || len(tokenKey) != tokenKeyBytes {
		return Config{}, fmt.Errorf("TOKEN_KEY must be %d random bytes: make one with openssl rand -base64 %d", tokenKeyBytes, tokenKeyBytes)
	}
	cfg.TokenKey = tokenKey

	appURL, err := parseSite("APP_URL", getenv("APP_URL"))
	if err != nil {
		return Config{}, err
	}
	cfg.AppURL = appURL
	// Empty is allowed: then no other site can read the public stats.
	if cfg.PortfolioOrigin != "" {
		if _, err := parseSite("PORTFOLIO_ORIGIN", cfg.PortfolioOrigin); err != nil {
			return Config{}, err
		}
	}

	if cfg.SyncKey != "" && len(cfg.SyncKey) < minSyncKeyLength {
		return Config{}, fmt.Errorf("SYNC_KEY needs at least %d characters: make one with openssl rand -hex 32", minSyncKeyLength)
	}
	if cfg.GitHubUser != "" && !gitHubName.MatchString(cfg.GitHubUser) {
		return Config{}, fmt.Errorf("GITHUB_USER must be only the name, like octocat")
	}
	if err := checkCorosURL(cfg.CorosURL); err != nil {
		return Config{}, err
	}

	zone, err := parseTimeZone(getenv("TIME_ZONE"))
	if err != nil {
		return Config{}, err
	}
	cfg.TimeZone = zone
	return cfg, nil
}

func parseSite(name, value string) (*url.URL, error) {
	site, err := url.Parse(value)
	if err != nil || site.Host == "" {
		return nil, fmt.Errorf("%s must be a full address, like https://hub.example.com", name)
	}
	if site.Path != "" || site.RawQuery != "" {
		return nil, fmt.Errorf("%s must have nothing after the host", name)
	}
	// Plain http would send the login cookie unprotected.
	if site.Scheme != "https" && !(site.Scheme == "http" && IsLoopback(site)) {
		return nil, fmt.Errorf("%s must use https, except on this computer", name)
	}
	return site, nil
}

func parseTimeZone(name string) (*time.Location, error) {
	zone, err := time.LoadLocation(name)
	// Go reads an empty name as UTC, and Local as the zone of the server.
	if err != nil || name == "" || name == "Local" {
		return nil, fmt.Errorf("TIME_ZONE must be a name like Europe/Paris or Asia/Tokyo")
	}
	return zone, nil
}

func checkCorosURL(value string) error {
	if slices.Contains(corosServers, value) {
		return nil
	}
	// Tests run a made-up COROS server on this computer.
	corosURL, err := url.Parse(value)
	if err == nil && IsLoopback(corosURL) {
		return nil
	}
	return fmt.Errorf("COROS_MCP_URL must be one of %v", corosServers)
}

// IsLoopback reports whether the address points at this computer.
func IsLoopback(address *url.URL) bool {
	if address.Hostname() == "localhost" {
		return true
	}
	ip, err := netip.ParseAddr(address.Hostname())
	return err == nil && ip.IsLoopback()
}
