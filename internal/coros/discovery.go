package coros

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"slices"

	"github.com/modelcontextprotocol/go-sdk/auth"
	"github.com/modelcontextprotocol/go-sdk/oauthex"
)

type loginAddresses struct {
	authorize string
	token     string
	register  string
	revoke    string
}

// discover asks COROS where its login addresses are.
func (c *Client) discover(ctx context.Context) (loginAddresses, error) {
	metadataURL := *c.server
	metadataURL.Path = "/.well-known/oauth-protected-resource" + c.server.Path
	resource, err := oauthex.GetProtectedResourceMetadata(ctx, metadataURL.String(), c.cfg.ServerURL, c.http)
	if err != nil {
		return loginAddresses{}, err
	}
	if len(resource.AuthorizationServers) == 0 {
		return loginAddresses{}, errors.New("COROS lists no login server")
	}
	issuer := resource.AuthorizationServers[0]
	if err := c.checkHost(issuer); err != nil {
		return loginAddresses{}, err
	}

	metadata, err := auth.GetAuthServerMetadata(ctx, issuer, c.http)
	if err != nil {
		return loginAddresses{}, err
	}
	if metadata == nil {
		return loginAddresses{}, errors.New("COROS login settings were not found")
	}
	if !slices.Contains(metadata.CodeChallengeMethodsSupported, "S256") {
		return loginAddresses{}, errors.New("COROS login does not offer PKCE S256")
	}

	found := loginAddresses{
		authorize: metadata.AuthorizationEndpoint,
		token:     metadata.TokenEndpoint,
		register:  metadata.RegistrationEndpoint,
		revoke:    metadata.RevocationEndpoint,
	}
	for _, address := range []string{found.authorize, found.token, found.register, found.revoke} {
		if err := c.checkHost(address); err != nil {
			return loginAddresses{}, err
		}
	}
	return found, nil
}

// checkHost keeps logins and tokens on the COROS server we chose.
func (c *Client) checkHost(address string) error {
	parsed, err := url.Parse(address)
	if err != nil {
		return fmt.Errorf("COROS gave a bad login address: %w", err)
	}
	if parsed.Scheme != c.server.Scheme || parsed.Host != c.server.Host {
		return fmt.Errorf("COROS login points to another server: %q", parsed.Host)
	}
	return nil
}
