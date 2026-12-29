package jsonjob

import (
	"DevBox/internal/tools/jsonfmt"
	"context"
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func fixture(t *testing.T) (*Manager, chan Completion, Request) {
	t.Helper()
	events := make(chan Completion, 3)
	m := New(func(ev Completion) { events <- ev })
	t.Cleanup(m.Close)
	return m, events, Request{"test_1", 1, "json", jsonfmt.Payload{Text: `"private"`, Indent: 2, Operation: "format"}}
}
func key(r Receipt) Lookup { return Lookup{r.RequestID, r.Generation, r.ToolID, r.OperationID} }
func next(t *testing.T, c chan Completion) Completion {
	t.Helper()
	select {
	case e := <-c:
		return e
	case <-time.After(2 * time.Second):
		t.Fatal("missing terminal")
		return Completion{}
	}
}
func TestCancelBeforeIDAndRetry(t *testing.T) {
	m, c, r := fixture(t)
	stopped, release := make(chan struct{}), make(chan struct{})
	m.execute = func(ctx context.Context, p jsonfmt.Payload) (*jsonfmt.Result, *jsonfmt.Problem) {
		<-ctx.Done()
		close(stopped)
		<-release
		return &jsonfmt.Result{}, nil
	}
	receipt := m.Start(r)
	k := key(receipt)
	if receipt.Status != "accepted" || k.OperationID == "" || m.Start(r).Error.Code != "DUPLICATE_REQUEST" {
		close(release)
		t.Fatal("identity")
	}
	r.RequestID = "other"
	if m.Start(r).Error.Code != "BUSY" {
		close(release)
		t.Fatal("busy")
	}
	bad := k
	bad.OperationID += "x"
	if m.Lookup(bad, true).Error.Code != "RESULT_STALE" {
		close(release)
		t.Fatal("wrong id")
	}
	bad = k
	bad.Generation++
	if m.Lookup(bad, true).Error.Code != "RESULT_STALE" || m.Lookup(k, false).Status != "running" {
		close(release)
		t.Fatal("wrong generation")
	}
	k.OperationID = ""
	first := m.Lookup(k, true)
	<-stopped
	second := m.Lookup(k, true)
	close(release)
	if first.Status != "cancelling" || second.Status != "cancelling" {
		t.Fatal("premature terminal")
	}
	done := next(t, c)
	if done.Result != nil || done.Status != "cancelled" || m.Lookup(k, true).Status != "cancelled" {
		t.Fatal("cancel")
	}
	m.execute = jsonfmt.Execute
	if m.Start(r).Status != "accepted" || next(t, c).Status != "succeeded" {
		t.Fatal("retry")
	}
	m.Close()
	if len(c) != 0 || len(m.jobs) != 0 || m.active != nil {
		t.Fatal("not drained")
	}
}
func TestTerminalSummaryAndExpiry(t *testing.T) {
	m, c, r := fixture(t)
	m.retention = 100 * time.Millisecond
	k := key(m.Start(r))
	done := next(t, c)
	data, err := json.Marshal(m.Lookup(k, true))
	if err != nil || strings.Contains(string(data), "private") || done.Status != "succeeded" || *done.Result.Text != r.Payload.Text || m.Lookup(k, true).Status != "succeeded" {
		t.Fatal("terminal")
	}
	deadline := time.Now().Add(time.Second)
	for m.Lookup(k, false).Status != "rejected" && time.Now().Before(deadline) {
		time.Sleep(time.Millisecond)
	}
	if m.Lookup(k, false).Error.Code != "RESULT_STALE" {
		t.Fatal("retention")
	}
}
func TestValidation(t *testing.T) {
	m, c, r := fixture(t)
	for _, v := range []Request{{"id", 0, "json", r.Payload}, {"id", 1, "timestamp", r.Payload}, {strings.Repeat("a", 65), 1, "json", r.Payload}, {"?", 1, "json", r.Payload}, {"id", 1, "json", jsonfmt.Payload{}}} {
		if m.Start(v).Status != "rejected" {
			t.Fatal("accepted invalid")
		}
	}
	if m.Lookup(Lookup{}, true).Error.Code != "INVALID_REQUEST" {
		t.Fatal("lookup")
	}
	r.Payload.Text = "["
	k := key(m.Start(r))
	if next(t, c).Error.Code != "JSON_SYNTAX" || m.Lookup(k, false).Status != "failed" {
		t.Fatal("syntax")
	}
}
func TestShutdownAndTimeout(t *testing.T) {
	for _, shutdown := range []bool{true, false} {
		m, c, r := fixture(t)
		if !shutdown {
			m.timeout = 5 * time.Millisecond
		}
		m.execute = func(ctx context.Context, p jsonfmt.Payload) (*jsonfmt.Result, *jsonfmt.Problem) {
			<-ctx.Done()
			return nil, jsonfmt.Interrupted(ctx)
		}
		m.Start(r)
		if !shutdown && next(t, c).Status != "timed_out" {
			t.Fatal("timeout")
		}
		m.Close()
		if len(c) != 0 || m.Start(r).Error.Code != "UNAVAILABLE" {
			t.Fatal("shutdown")
		}
	}
}
