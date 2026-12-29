package corostest

import (
	"bytes"
	"context"
	"math"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/muktihari/fit/encoder"
	"github.com/muktihari/fit/profile/filedef"
	"github.com/muktihari/fit/profile/mesgdef"
	"github.com/muktihari/fit/profile/typedef"
)

// FilePoint is one second of a made-up activity file.
type FilePoint struct {
	Metres   float64
	Lat, Lng float64
	Altitude float64
	HR       uint8
}

// SetFile sets the points of every activity file. Nil means COROS gives no file.
func (s *Server) SetFile(t *testing.T, points []FilePoint) {
	t.Helper()
	var file []byte
	if points != nil {
		file = MakeFile(t, points)
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.file = file
}

// MakeFile leaves out the position of a point at 0, 0, as an indoor run does.
func MakeFile(t *testing.T, points []FilePoint) []byte {
	t.Helper()
	start := time.Date(2026, 1, 12, 23, 0, 0, 0, time.UTC)
	activity := filedef.NewActivity()
	activity.FileId = *mesgdef.NewFileId(nil).SetType(typedef.FileActivity).SetTimeCreated(start)
	for second, point := range points {
		record := mesgdef.NewRecord(nil).
			SetTimestamp(start.Add(time.Duration(second) * time.Second)).
			SetDistance(uint32(math.Round(point.Metres * 100))).
			SetEnhancedAltitudeScaled(point.Altitude).
			SetHeartRate(point.HR)
		if point.Lat != 0 || point.Lng != 0 {
			record.SetPositionLatDegrees(point.Lat).SetPositionLongDegrees(point.Lng)
		}
		activity.Records = append(activity.Records, record)
	}
	fit := activity.ToFIT(nil)
	var file bytes.Buffer
	if err := encoder.New(&file).Encode(&fit); err != nil {
		t.Fatal(err)
	}
	return file.Bytes()
}

func (s *Server) answerFile(_ context.Context, request *mcp.CallToolRequest) (*mcp.CallToolResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.toolCalls = append(s.toolCalls, request.Params.Name)
	content := []mcp.Content{&mcp.TextContent{Text: "Returned raw FIT file(s)."}}
	if s.file != nil {
		content = append(content, &mcp.EmbeddedResource{Resource: &mcp.ResourceContents{
			URI:      "coros://activity.fit",
			MIMEType: "application/octet-stream",
			Blob:     s.file,
		}})
	}
	return &mcp.CallToolResult{Content: content}, nil
}
