package settings

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestWindowsReplacementFailureKeepsPreviousFile(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "config.json")
	s := openTest(t, dir)
	expectSaved(t, s.Save(map[string]any{"theme": "dark"}), "dark", false, "")
	previous := readTest(t, path)
	if err := os.Chmod(path, 0400); err != nil {
		t.Fatal(err)
	}
	defer func() {
		if err := os.Chmod(path, 0600); err != nil {
			t.Error(err)
		}
	}()
	expectFailure(t, s.Save(map[string]any{"theme": "light"}))
	if !bytes.Equal(previous, readTest(t, path)) {
		t.Fatal("data loss")
	}
	files, err := filepath.Glob(filepath.Join(dir, ".preferences-*"))
	if err != nil || len(files) != 0 {
		t.Fatal("temporary file leaked")
	}
}
