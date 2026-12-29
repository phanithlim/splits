package config

import (
	"strings"
	"testing"
)

func validSettings() map[string]string {
	return map[string]string{
		"DATABASE_URL":   "postgres://user:pass@127.0.0.1:5440/splits",
		"APP_URL":        "http://127.0.0.1:8080",
		"LISTEN_ADDR":    "127.0.0.1:8080",
		"ADMIN_PASSWORD": "a-long-password",
		"TOKEN_KEY":      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
		"COROS_MCP_URL":  "https://mcpus.coros.com/mcp",
		"TIME_ZONE":      "Europe/Paris",
	}
}

func load(settings map[string]string) (Config, error) {
	return Load(func(name string) string {
		return settings[name]
	})
}

func TestLoadAcceptsValidSettings(t *testing.T) {
	cfg, err := load(validSettings())
	if err != nil {
		t.Fatal(err)
	}
	if len(cfg.TokenKey) != 32 {
		t.Errorf("token key has %d bytes, want 32", len(cfg.TokenKey))
	}
	if cfg.AppURL.Host != "127.0.0.1:8080" {
		t.Errorf("app host = %q", cfg.AppURL.Host)
	}
}

func TestLoadNamesTheMissingSetting(t *testing.T) {
	for name := range validSettings() {
		settings := validSettings()
		delete(settings, name)
		_, err := load(settings)
		if err == nil {
			t.Errorf("%s missing: no error", name)
			continue
		}
		if !strings.Contains(err.Error(), name) {
			t.Errorf("%s missing: error %q does not name it", name, err)
		}
	}
}

func TestLoadRejectsBadValues(t *testing.T) {
	tests := []struct {
		name  string
		value string
	}{
		{"ADMIN_PASSWORD", "change-me"},
		{"ADMIN_PASSWORD", "short"},
		{"TOKEN_KEY", "change-me"},
		{"TOKEN_KEY", "c2hvcnQ="},
		{"COROS_MCP_URL", "https://example.com/mcp"},
		{"COROS_MCP_URL", "http://mcpus.coros.com/mcp"},
		{"COROS_MCP_URL", "https://mcp.coros.com/mcp"},
		{"APP_URL", "https://example.com/hub"},
		{"APP_URL", "http://example.com"},
		{"APP_URL", "example.com"},
		{"PORTFOLIO_ORIGIN", "https://example.com/"},
		{"PORTFOLIO_ORIGIN", "*"},
		{"GITHUB_USER", "https://github.com/octocat"},
		{"SYNC_KEY", "too-short"},
		{"TIME_ZONE", "change-me"},
		{"TIME_ZONE", "Local"},
	}
	for _, test := range tests {
		settings := validSettings()
		settings[test.name] = test.value
		_, err := load(settings)
		if err == nil {
			t.Errorf("%s=%q: no error", test.name, test.value)
			continue
		}
		if !strings.Contains(err.Error(), test.name) {
			t.Errorf("%s=%q: error %q does not name it", test.name, test.value, err)
		}
	}
}

func TestLoadDoesNotPrintSecrets(t *testing.T) {
	settings := validSettings()
	settings["ADMIN_PASSWORD"] = "tiny-pass"
	_, err := load(settings)
	if err == nil {
		t.Fatal("no error")
	}
	if strings.Contains(err.Error(), "tiny-pass") {
		t.Error("the error contains the password")
	}
}

func TestLoadAcceptsLocalCorosForTests(t *testing.T) {
	settings := validSettings()
	settings["COROS_MCP_URL"] = "http://127.0.0.1:9999/mcp"
	_, err := load(settings)
	if err != nil {
		t.Fatal(err)
	}
}
