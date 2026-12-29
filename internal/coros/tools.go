package coros

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"slices"
	"strings"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"golang.org/x/oauth2"
)

const (
	toolRecords = "querySportRecords"
	toolSummary = "queryActivitySummary"
	toolLaps    = "queryActivityLapData"
	toolFitness = "queryEvoLab"
	toolBests   = "queryPersonalRecords"
	toolFile    = "downloadActivityFitFiles"
)

// COROS has no read-only login, so this list is what blocks writes.
var readTools = []string{toolRecords, toolSummary, toolLaps, toolFitness, toolBests, toolFile}

// ErrRefused means COROS answered, but did not want to do it.
var ErrRefused = errors.New("COROS refused")

// callTool returns the text of an answer.
func (c *Client) callTool(ctx context.Context, name string, args map[string]any) (string, error) {
	result, err := c.call(ctx, name, args)
	if err != nil {
		return "", err
	}
	return unquote(textOf(result)), nil
}

func (c *Client) call(ctx context.Context, name string, args map[string]any) (*mcp.CallToolResult, error) {
	if !slices.Contains(readTools, name) {
		return nil, fmt.Errorf("COROS tool %q is not on the read-only list", name)
	}
	session, err := c.openSession(ctx)
	if err != nil {
		return nil, err
	}
	defer session.Close()

	result, err := session.CallTool(ctx, &mcp.CallToolParams{Name: name, Arguments: args})
	if err != nil {
		return nil, fmt.Errorf("COROS %s: %w", name, err)
	}
	if result.IsError {
		return nil, fmt.Errorf("%w %s: %s", ErrRefused, name, textOf(result))
	}
	return result, nil
}

func textOf(result *mcp.CallToolResult) string {
	var text strings.Builder
	for _, content := range result.Content {
		part, isText := content.(*mcp.TextContent)
		if isText {
			text.WriteString(part.Text)
		}
	}
	return text.String()
}

// unquote opens the JSON string COROS wraps around most of its text.
func unquote(text string) string {
	var inside string
	if err := json.Unmarshal([]byte(text), &inside); err != nil {
		return text
	}
	return inside
}

func (c *Client) openSession(ctx context.Context) (*mcp.ClientSession, error) {
	// Checked first, so a missing login never reaches COROS.
	if _, err := c.accessToken(ctx); err != nil {
		return nil, err
	}
	client := mcp.NewClient(&mcp.Implementation{Name: appName, Version: "1"}, nil)
	session, err := client.Connect(ctx, &mcp.StreamableClientTransport{
		Endpoint:             c.cfg.ServerURL,
		HTTPClient:           c.http,
		MaxRetries:           -1,
		DisableStandaloneSSE: true,
		OAuthHandler:         savedLogin{client: c},
	}, nil)
	if err != nil {
		return nil, fmt.Errorf("open COROS: %w", err)
	}
	return session, nil
}

// savedLogin adds our token to MCP requests. It never opens a login page.
type savedLogin struct {
	client *Client
}

func (l savedLogin) TokenSource(ctx context.Context) (oauth2.TokenSource, error) {
	token, err := l.client.accessToken(ctx)
	if err != nil {
		return nil, err
	}
	return oauth2.StaticTokenSource(&oauth2.Token{AccessToken: token}), nil
}

// Authorize runs when COROS refuses a request. Returning nil means try again.
func (l savedLogin) Authorize(ctx context.Context, request *http.Request, response *http.Response) error {
	response.Body.Close()
	if response.StatusCode == http.StatusForbidden {
		return errors.New("COROS refused this request")
	}
	rejected := strings.TrimPrefix(request.Header.Get("Authorization"), "Bearer ")
	return l.client.replaceRejected(ctx, rejected)
}
