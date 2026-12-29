package settings

import (
	"os"
	"path/filepath"
	"slices"
	"sync"
	"testing"
)

func TestFavoritePersistence(t *testing.T) {
	dir := t.TempDir()
	s := openTest(t, dir)
	if _, err := s.SetFavorite("unknown", true); err != ErrInvalid {
		t.Fatal("invalid ID accepted")
	}
	for _, id := range []string{"json", "json", "timestamp"} {
		if _, err := s.SetFavorite(id, true); err != nil {
			t.Fatal(err)
		}
	}
	expectSaved(t, s.Save(map[string]any{"theme": "dark"}), "dark", false, "")
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	s = openTest(t, dir)
	ids, err := s.Favorites()
	if err != nil || !slices.Equal(ids, []string{"json", "timestamp"}) {
		t.Fatal(ids, err)
	}
	for range 2 {
		ids, err = s.SetFavorite("json", false)
		if err != nil || !slices.Equal(ids, []string{"timestamp"}) {
			t.Fatal(ids, err)
		}
	}
	expectSaved(t, s.Get(), "dark", false, "")
	putTest(t, filepath.Join(dir, "config.json"), "{")
	ids, err = s.Favorites()
	if err != nil || !slices.Equal(ids, []string{"json", "timestamp"}) {
		t.Fatal("backup", ids, err)
	}
}

func TestFavoriteWriteFailureAndConcurrentPreferences(t *testing.T) {
	dir := t.TempDir()
	s := openTest(t, dir)
	var wg sync.WaitGroup
	wg.Go(func() {
		if _, err := s.SetFavorite("json", true); err != nil {
			t.Error(err)
		}
	})
	wg.Go(func() {
		if s.Save(map[string]any{"sidebarCollapsed": true}).Error != nil {
			t.Error("settings write")
		}
	})
	wg.Wait()
	expectSaved(t, s.Get(), "light", true, "")
	backup := filepath.Join(dir, "config.json.bak")
	if err := os.Remove(backup); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(backup, 0700); err != nil {
		t.Fatal(err)
	}
	if ids, err := s.SetFavorite("timestamp", true); ids != nil || err != ErrUnavailable {
		t.Fatal("write error", ids, err)
	}
	ids, err := s.Favorites()
	if err != nil || !slices.Equal(ids, []string{"json"}) {
		t.Fatal("old config", ids, err)
	}
}
