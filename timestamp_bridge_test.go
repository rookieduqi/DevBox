package main

import (
	"DevBox/internal/tools/clock"
	"testing"
	"time"
)

func TestTimestampFacade(t *testing.T) {
	app := NewApp()
	req := clock.Request{RequestID: "bridge_1", Generation: 1, ToolID: "timestamp", Payload: clock.Payload{
		Direction: clock.ToDate, Unit: "ms", Timestamp: "-1", Zone: clock.Zone{Kind: "system"},
	}}
	if app.ExecuteTimestamp(req).Error.Code != "UNAVAILABLE" {
		t.Fatal("readiness guard")
	}
	app.timestampReady = true
	if app.ExecuteTimestamp(req).Error.Code != "TIMESTAMP_ZONE_UNAVAILABLE" {
		t.Fatal("no fallback")
	}
	app.local = time.UTC
	r := app.ExecuteTimestamp(req)
	if r.Status != "succeeded" || r.Value.DateTime != "1969-12-31 23:59:59.999" {
		t.Fatal("negative millisecond")
	}
	req.ToolID = "json"
	if app.ExecuteTimestamp(req).Status != "rejected" {
		t.Fatal("cross-tool request")
	}
}
