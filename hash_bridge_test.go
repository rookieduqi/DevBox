package main

import (
	"DevBox/internal/tools/hash"
	"testing"
)

func TestHashFacade(t *testing.T) {
	app := NewApp()
	request := hash.Request{RequestID: "hash_1", Generation: 1, ToolID: "hash", Operation: hash.MD5, Text: "abc"}
	if app.ExecuteHash(request).Error.Code != "UNAVAILABLE" {
		t.Fatal("readiness guard")
	}
	app.startup(t.Context())
	defer app.shutdown(t.Context())
	response := app.ExecuteHash(request)
	if response.Status != "succeeded" || response.Value.Digest != "900150983cd24fb0d6963f7d28e17f72" {
		t.Fatal("digest bridge")
	}
	request.Operation = hash.UUID
	request.Text = ""
	response = app.ExecuteHash(request)
	if response.Status != "succeeded" || len(response.Value.UUID) != 36 {
		t.Fatal("uuid bridge")
	}
}
