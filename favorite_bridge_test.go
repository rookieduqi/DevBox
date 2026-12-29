package main

import (
	"DevBox/internal/settings"
	"testing"
)

func TestFavoriteBindingsRejectUnavailableToolsAndNullState(t *testing.T) {
	app := NewApp()
	selected := true
	if _, err := app.SetFavorite("json", &selected); err != settings.ErrInvalid {
		t.Fatal("disabled tool")
	}
	app.readyTools = map[string]bool{"json": true}
	if _, err := app.GetFavoriteToolIds(); err != settings.ErrUnavailable {
		t.Fatal("missing store")
	}
	if _, err := app.SetFavorite("json", &selected); err != settings.ErrUnavailable {
		t.Fatal("missing store on write")
	}
	app.preferences = settings.New(t.TempDir(), []string{"json", "timestamp", "diff"})
	t.Cleanup(func() {
		if err := app.preferences.Close(); err != nil {
			t.Error(err)
		}
	})
	for _, id := range []string{"timestamp", "diff", "unknown", "json ", "home", "recent"} {
		if _, err := app.SetFavorite(id, &selected); err != settings.ErrInvalid {
			t.Fatal("invalid or unavailable tool accepted")
		}
	}
	if _, err := app.SetFavorite("json", nil); err != settings.ErrInvalid {
		t.Fatal("null state accepted")
	}
	if ids, err := app.GetFavoriteToolIds(); err != nil || ids == nil || len(ids) != 0 {
		t.Fatal("expected empty list")
	}
	if ids, err := app.SetFavorite("json", &selected); err != nil || len(ids) != 1 || ids[0] != "json" {
		t.Fatal("approved tool failed")
	}
}
