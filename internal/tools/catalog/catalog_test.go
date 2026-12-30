package catalog

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"
)

func TestEmbeddedCatalog(t *testing.T) {
	tools, err := Load()
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"json", "timestamp", "encoding", "hash", "regex", "diff"}
	if len(tools) != len(want) {
		t.Fatalf("catalog size %d, want %d", len(tools), len(want))
	}
	for i, id := range want {
		tool := tools[i]
		m1 := id == "json" || id == "timestamp"
		since := "V0.1"
		if m1 {
			since = "M1"
		}
		if tool.ID != id || tool.SupportsM1 != m1 || tool.Since != since ||
			!tool.Enabled || !tool.Implemented || !tool.Ready() || tool.CategoryName == "" {
			t.Fatalf("wrong state for %s", id)
		}
		for _, change := range []func(*ToolDescriptor){
			func(x *ToolDescriptor) { x.ID, x.Route = "future", "future" },
			func(x *ToolDescriptor) { x.Route = "home" },
			func(x *ToolDescriptor) { x.Since = "V0.2" },
			func(x *ToolDescriptor) { x.Enabled = false },
			func(x *ToolDescriptor) { x.Implemented = false },
			func(x *ToolDescriptor) { x.SupportsM1 = !x.SupportsM1 },
		} {
			invalid := tool
			change(&invalid)
			if invalid.Ready() {
				t.Fatal("invalid metadata admitted")
			}
		}
	}
}

func TestInvalidCatalog(t *testing.T) {
	for _, tc := range []struct{ name, old, replacement string }{
		{"truncated", `"categories"`, `[`},
		{"root type", `"categories": [`, `"categories": null, "other": [`},
		{"wrong object", `"tools": [`, `"tools": [false,`},
		{"unknown", `"tools":`, `"unknown":true,"tools":`},
		{"duplicate root", `"tools":`, `"tools":[],"tools":`},
		{"duplicate key", `"enabled": true`, `"enabled":false,"en\u0061bled":true`},
		{"case variant", `"enabled"`, `"Enabled"`},
		{"null boolean", `"implemented": true`, `"implemented": null`},
		{"wrong type", `"enabled": true`, `"enabled":"true"`},
		{"missing boolean", `"implemented": true,`, ""},
		{"unknown field", `"implemented": true`, `"implemented":false,"supportsM1":true`},
		{"no name", `"JSON 工具"`, `"  "`},
		{"bad alias", `"JSON Formatter"`, `"中文"`},
		{"bad UTF16", `"JSON 工具"`, `"\ud800"`},
		{"wrong keyword type", `"格式化"`, "7"},
		{"empty keywords", `["JSON", "格式化", "压缩", "校验"]`, "[]"},
		{"null keyword", `"格式化"`, "null"},
		{"empty keyword", `"格式化"`, `""`},
		{"unknown category", `"category": "data"`, `"category":"unlisted"`},
		{"duplicate category", `"id": "time"`, `"id":"data"`},
		{"invalid category", `"id": "time"`, `"id":"Bad ID"`},
		{"category fields", `"id": "time"`, `"id":"time","url":""`},
		{"bad icon", `"braces"`, `"other"`},
		{"unknown version", `"M1"`, `"beta"`},
		{"M1 tool relabelled", `"M1"`, `"V0.1"`},
		{"later tool claiming M1", `"V0.1"`, `"M1"`},
		{"unapproved version", `"V0.1"`, `"V0.2"`},
		{"unimplemented required tool", `"implemented": true`, `"implemented":false`},
		{"disabled required tool", `"enabled": true`, `"enabled":false`},
		{"duplicate route", `"route": "timestamp"`, `"route":"json"`},
	} {
		t.Run(tc.name, func(t *testing.T) {
			raw := strings.Replace(string(source), tc.old, tc.replacement, 1)
			if raw == string(source) {
				t.Fatal("fixture did not change")
			}
			reject(t, []byte(raw))
		})
	}
	for _, bad := range []string{"", "JSON", "bad--id", "home", "../json", "/json", "json/", "json?x", "json#x", "//example.invalid", "https://example.invalid", "file:///a", "%2e%2e", "a\\b", "json\n", "constructor", "future"} {
		// Replace both ID and route so matching unsafe values cannot bypass the guard.
		reject(t, bytes.ReplaceAll(source, []byte(`"json"`), []byte(`"`+bad+`"`)))
	}
	reject(t, bytes.ReplaceAll(source, []byte(`"timestamp"`), []byte(`"json"`)))
	reject(t, append(bytes.Clone(source), '1'))
	reject(t, bytes.Replace(source, []byte("JSON"), []byte{0xff}, 1))
	reject(t, []byte(`{"categories":[],"tools":[]}`))
}

func reject(t *testing.T, data []byte) {
	t.Helper()
	if got, err := Parse(data); err == nil || got != nil {
		t.Fatal("expected error with no partial results")
	}
}

func TestControlledCategoryExtension(t *testing.T) {
	data := strings.Replace(string(source), `"categories": [`, `"categories": [{"id":"sample-group","name":"测试分类"},`, 1)
	data = strings.Replace(data, `"category": "data"`, `"category":"sample-group"`, 1)
	tools, err := Parse([]byte(data))
	if err != nil || tools[0].CategoryName != "测试分类" || tools[0].ID != "json" || !tools[0].Ready() {
		t.Fatal("controlled category extension failed", err)
	}
}

func TestAllApprovedToolsRequired(t *testing.T) {
	var root struct {
		Categories json.RawMessage   `json:"categories"`
		Tools      []json.RawMessage `json:"tools"`
	}
	if err := json.Unmarshal(source, &root); err != nil {
		t.Fatal(err)
	}
	for i := range root.Tools {
		row := root
		row.Tools = append(root.Tools[:i:i], root.Tools[i+1:]...)
		data, err := json.Marshal(row)
		if err != nil {
			t.Fatal(err)
		}
		reject(t, data)
	}
}

func TestFutureScopeCannotExpandApprovedTools(t *testing.T) {
	extra := `{"id":"next","route":"next","name":"测试","englishAlias":"Test","keywords":["test"],
    "description":"测试","category":"data","icon":"braces","enabled":false,"since":"V0.1","implemented":true}`
	add := func(row string) []byte {
		return []byte(strings.Replace(string(source), `"tools": [`, `"tools": [`+row+",", 1))
	}
	tools, err := Parse(add(extra))
	if err != nil || tools[0].Ready() || tools[0].SupportsM1 {
		t.Fatal("disabled future metadata", err)
	}
	reject(t, add(strings.Replace(extra, "false", "true", 1)))
	reject(t, add(strings.Replace(extra, "V0.1", "M1", 1)))
	reject(t, add(strings.Replace(strings.Replace(extra, "V0.1", "M1", 1), "false", "true", 1)))
	reject(t, add(strings.ReplaceAll(extra, `"next"`, `"../next"`)))
}
