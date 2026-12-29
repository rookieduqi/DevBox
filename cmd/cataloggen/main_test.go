package main

import (
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func TestGenerateAndCheck(t *testing.T) {
	source := filepath.Join("..", "..", "internal", "tools", "catalog", "catalog.json")
	dir := t.TempDir()
	input, output := filepath.Join(dir, "input.json"), filepath.Join(dir, "test.ts")
	data, err := os.ReadFile(source)
	if err != nil {
		t.Fatal(err)
	}
	write := func(data []byte) {
		t.Helper()
		if err := os.WriteFile(input, data, 0600); err != nil {
			t.Fatal(err)
		}
	}
	read := func() []byte {
		t.Helper()
		content, err := os.ReadFile(output)
		if err != nil {
			t.Fatal(err)
		}
		return content
	}
	write(data)
	if run(input, output, true) == nil {
		t.Fatal("missing output accepted")
	}
	if _, err := os.Stat(output); !os.IsNotExist(err) {
		t.Fatal("check created output")
	}
	if err := run(input, output, false); err != nil {
		t.Fatal(err)
	}
	first := read()
	if !bytes.Contains(first, []byte("export const toolCatalog")) {
		t.Fatal("invalid TS")
	}
	if err := run(input, output, false); err != nil || !bytes.Equal(first, read()) {
		t.Fatal("unstable output", err)
	}
	if err := run(input, output, true); err != nil {
		t.Fatal(err)
	}
	write(bytes.Replace(data, []byte("JSON Formatter"), []byte("JSON Format"), 1))
	if run(input, output, true) == nil || !bytes.Equal(read(), first) {
		t.Fatal("stale check accepted or modified output")
	}
	write([]byte("{"))
	for _, check := range []bool{true, false} {
		if run(input, output, check) == nil || !bytes.Equal(read(), first) {
			t.Fatal("invalid source accepted or modified output")
		}
	}
}
