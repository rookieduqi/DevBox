package main

import "testing"

func TestGetToolCatalogReturnsIndependentSnapshots(t *testing.T) {
	app := NewApp()
	first, err := app.GetToolCatalog()
	if err != nil || len(first) != 6 || len(first[0].Keywords) == 0 {
		t.Fatal("expected catalog tools with keywords", err)
	}
	original := first[0].Keywords[0]
	first[0].Keywords[0] = "changed"
	first[0].Implemented = false
	first[0].ID = "changed"
	second, err := app.GetToolCatalog()
	if err != nil || len(second) != len(first) || second[0].ID != "json" ||
		!second[0].Implemented || second[0].Keywords[0] != original {
		t.Fatal("catalog leaked mutable state", err)
	}
}

func TestAppGreet(t *testing.T) {
	app := NewApp()
	tests := []struct {
		name string
		arg  string
		want string
	}{
		{name: "normal", arg: "T002", want: "DevBox bridge ready: T002"},
		{name: "empty", arg: "", want: "DevBox bridge ready: "},
		{name: "chinese", arg: "开发", want: "DevBox bridge ready: 开发"},
		{name: "unicode", arg: "café", want: "DevBox bridge ready: café"},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := app.Greet(tt.arg); got != tt.want {
				t.Fatalf("Greet(%q) = %q, want %q", tt.arg, got, tt.want)
			}
		})
	}
}
