package settings

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

func openTest(t *testing.T, dir string) *Store {
	t.Helper()
	s := New(dir, []string{"json", "timestamp"})
	t.Cleanup(func() {
		if err := s.Close(); err != nil {
			t.Error(err)
		}
	})
	return s
}

func readTest(t *testing.T, path string) []byte {
	t.Helper()
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func putTest(t *testing.T, path, data string) {
	t.Helper()
	if err := os.WriteFile(path, []byte(data), 0600); err != nil {
		t.Fatal(err)
	}
}

func expectSaved(t *testing.T, r Response, theme string, collapsed bool, recovery string) {
	t.Helper()
	if r.Status != "succeeded" || r.Error != nil || r.Value == nil || *r.Value != (Preferences{theme, collapsed}) || r.Recovery != recovery {
		t.Fatalf("unexpected response %v %v %v %q", r.Status, r.Error, r.Value, r.Recovery)
	}
}

func expectFailure(t *testing.T, r Response) {
	t.Helper()
	if r.Status != "failed" || r.Value != nil || r.Error == nil || !r.Error.Retryable || r.Error.Code != "PERSISTENCE_UNAVAILABLE" {
		t.Fatal("expected persistence error")
	}
}

func TestRestartRecoveryAndBackup(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "config.json")
	s := openTest(t, dir)
	expectSaved(t, s.Get(), "light", false, "")
	if _, err := os.Stat(path); !os.IsNotExist(err) {
		t.Fatal("read created config")
	}
	expectSaved(t, s.Save(map[string]any{"theme": "dark"}), "dark", false, "")
	first := readTest(t, path)
	expectSaved(t, s.Save(map[string]any{"sidebarCollapsed": true}), "dark", true, "")
	if !bytes.Equal(first, readTest(t, path+".bak")) {
		t.Fatal("missing previous config")
	}
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	expectFailure(t, s.Get())
	s = openTest(t, dir)
	expectSaved(t, s.Get(), "dark", true, "")
	putTest(t, filepath.Join(dir, ".preferences-interrupted"), "{")
	expectSaved(t, s.Get(), "dark", true, "")
	putTest(t, path, "{")
	expectSaved(t, s.Get(), "dark", false, "backup")
	if string(readTest(t, path)) != "{" {
		t.Fatal("modified broken file on read")
	}
	expectSaved(t, s.Save(map[string]any{"sidebarCollapsed": true}), "dark", true, "")
	if !bytes.Equal(first, readTest(t, path+".bak")) {
		t.Fatal("bad primary leaked to backup")
	}
	kept, err := filepath.Glob(path + ".invalid-*")
	if err != nil || len(kept) != 1 || string(readTest(t, kept[0])) != "{" {
		t.Fatal("bad file not retained")
	}
	if err = os.Remove(path); err != nil {
		t.Fatal(err)
	}
	expectSaved(t, s.Get(), "dark", false, "backup")
	putTest(t, path+".bak", "truncated")
	expectSaved(t, s.Get(), "light", false, "defaults")
}

func TestStrictConfig(t *testing.T) {
	dir := t.TempDir()
	s := openTest(t, dir)
	path := filepath.Join(dir, "config.json")
	const sample = `{"schemaVersion":1,"theme":"dark","settings":{},"favoriteToolIds":["json"]}`
	for _, bad := range []string{
		sample + "[]", strings.Repeat(" ", maxBytes) + sample, "null",
		strings.Replace(sample, "1", "2", 1),
		strings.Replace(sample, "theme", "Theme", 1),
		strings.Replace(sample, "dark", "dark\\n", 1),
		strings.Replace(sample, "{}", `{"input":"x"}`, 1),
		strings.Replace(sample, "{}", `{"sidebarCollapsed":null}`, 1),
		strings.Replace(sample, "{}", `{"sidebarCollapsed":1}`, 1),
		strings.Replace(sample, "{}", `{"sidebarCollapsed":true,"sidebarCollapsed":false}`, 1),
		strings.Replace(sample, `"theme"`, `"theme":"light","theme"`, 1),
		strings.Replace(sample, `"json"`, `"json","json"`, 1),
		strings.Replace(sample, `"json"`, `"unknown"`, 1),
		strings.Replace(sample, `["json"]`, "null", 1),
	} {
		putTest(t, path, bad)
		expectSaved(t, s.Get(), "light", false, "defaults")
	}
	putTest(t, path, sample)
	expectSaved(t, s.Get(), "dark", false, "")
	expectSaved(t, s.Save(map[string]any{"sidebarCollapsed": true}), "dark", true, "")
	if !bytes.Contains(readTest(t, path), []byte(`"favoriteToolIds":["json"]`)) {
		t.Fatal("did not preserve allowed IDs")
	}
}

func TestRejectUnknownAndNoBody(t *testing.T) {
	dir := t.TempDir()
	s := openTest(t, dir)
	expectSaved(t, s.Save(map[string]any{"theme": "dark", "sidebarCollapsed": true}), "dark", true, "")
	marker := "synthetic-" + filepath.Base(dir)
	for _, patch := range []map[string]any{
		nil, {}, {"theme": nil}, {"theme": true}, {"theme": []string{"light"}}, {"theme": "dark\n"}, {"sidebarCollapsed": marker}, {"theme": marker},
		{"theme": "light", "body": marker}, {"favoriteToolIds": []string{"json"}}, {"settings": map[string]any{"input": marker}}, {"Theme": "light"},
	} {
		r := s.Save(patch)
		b, err := json.Marshal(r)
		if err != nil || r.Status != "rejected" || r.Error == nil || r.Error.Code != "INVALID_REQUEST" || r.Value != nil || bytes.Contains(b, []byte(marker)) {
			t.Fatal("invalid request handling")
		}
	}
	expectSaved(t, s.Get(), "dark", true, "")
	expectSaved(t, s.Save(map[string]any{"theme": "light"}), "light", true, "")
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	files, err := os.ReadDir(dir)
	if err != nil || len(files) != 3 {
		t.Fatal("unexpected files")
	}
	for _, f := range files {
		if bytes.Contains(readTest(t, filepath.Join(dir, f.Name())), []byte(marker)) {
			t.Fatal("marker on disk")
		}
	}
}

func TestLockAndConcurrentPatches(t *testing.T) {
	dir := t.TempDir()
	s := openTest(t, dir)
	other := openTest(t, dir)
	expectSaved(t, s.Get(), "light", false, "")
	expectFailure(t, other.Get())
	expectFailure(t, other.Save(map[string]any{"theme": "light"}))
	var wg sync.WaitGroup
	for i := range 20 {
		wg.Go(func() {
			patch := map[string]any{"theme": "dark"}
			if i%2 == 0 {
				patch = map[string]any{"sidebarCollapsed": true}
			}
			if s.Save(patch).Status != "succeeded" {
				t.Error("save failed")
			}
		})
	}
	wg.Wait()
	expectSaved(t, s.Get(), "dark", true, "")
	if err := s.Close(); err != nil {
		t.Fatal(err)
	}
	expectSaved(t, other.Get(), "dark", true, "")
}

func TestUnavailableAndFailedBackupPreservePrimary(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "config.json")
	s := openTest(t, dir)
	expectSaved(t, s.Save(map[string]any{"theme": "dark"}), "dark", false, "")
	previous := readTest(t, path)
	if err := os.Mkdir(path+".bak", 0700); err != nil {
		t.Fatal(err)
	}
	expectFailure(t, s.Save(map[string]any{"theme": "light"}))
	if !bytes.Equal(readTest(t, path), previous) {
		t.Fatal("changed primary after failure")
	}
	files, err := filepath.Glob(filepath.Join(dir, ".preferences-*"))
	if err != nil || len(files) != 0 {
		t.Fatal("temporary file leaked")
	}
	blocked := openTest(t, path)
	expectFailure(t, blocked.Get())
	expectFailure(t, blocked.Save(map[string]any{"theme": "dark"}))
}
