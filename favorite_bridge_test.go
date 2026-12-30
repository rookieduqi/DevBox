package main

import (
	"DevBox/internal/settings"
	"slices"
	"testing"
)

func TestApprovedToolFavoritesAfterRestart(t *testing.T) {
	dir := t.TempDir()
	for _, key := range []string{"AppData", "XDG_CONFIG_HOME", "HOME"} {
		t.Setenv(key, dir)
	}
	want := []string{"json", "timestamp", "encoding", "hash", "regex", "diff"}
	t.Run("save", func(t *testing.T) {
		app := NewApp()
		app.startup(t.Context())
		defer app.shutdown(t.Context())
		selected := true
		for i, id := range want {
			ids, err := app.SetFavorite(id, &selected)
			if err != nil || !slices.Equal(ids, want[:i+1]) {
				t.Fatalf("save favorite %s: %v, %v", id, ids, err)
			}
		}
		if _, err := app.SetFavorite("future", &selected); err != settings.ErrInvalid {
			t.Fatal("unexpected tool accepted")
		}
	})
	app := NewApp()
	app.startup(t.Context())
	defer app.shutdown(t.Context())
	if ids, err := app.GetFavoriteToolIds(); err != nil || !slices.Equal(ids, want) {
		t.Fatalf("reload favorites: %v, %v", ids, err)
	}
}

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
