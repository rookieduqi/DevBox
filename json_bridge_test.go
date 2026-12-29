package main

import (
	"DevBox/internal/jsonjob"
	"DevBox/internal/tools/jsonfmt"
	"testing"
)

func TestJSONGateAndBridge(t *testing.T) {
	app := NewApp()
	request := jsonjob.Request{ToolID: "json", Generation: 1, RequestID: "request", Payload: jsonfmt.Payload{Text: "null", Operation: "validate", Indent: 2}}
	ch := make(chan jsonjob.Completion, 1)
	app.jobs = jsonjob.New(func(c jsonjob.Completion) { ch <- c })
	defer app.shutdown(t.Context())
	if app.StartJson(request).Error.Code != "UNAVAILABLE" || app.CancelJson(jsonjob.Lookup{}).Error.Code != "UNAVAILABLE" || app.GetJsonStatus(jsonjob.Lookup{}).Error.Code != "UNAVAILABLE" {
		t.Fatal("guard")
	}
	app.jsonReady = true
	r := app.StartJson(request)
	if r.Status != "accepted" {
		t.Fatal("start")
	}
	c := <-ch
	k := jsonjob.Lookup{ToolID: r.ToolID, RequestID: r.RequestID, Generation: r.Generation, OperationID: r.OperationID}
	if c.Status != "succeeded" || c.Result.Text != nil || app.GetJsonStatus(k).Status != "succeeded" || app.CancelJson(k).Status != "succeeded" {
		t.Fatal("result")
	}
}
