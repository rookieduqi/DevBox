// Package catalog validates the embedded tool metadata used by Wails and cataloggen.
package catalog

import (
	"bytes"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

//go:embed catalog.json
var source []byte

type ToolDescriptor struct {
	ID           string   `json:"id"`
	Name         string   `json:"name"`
	EnglishAlias string   `json:"englishAlias"`
	Category     string   `json:"category"`
	CategoryName string   `json:"categoryName"`
	Icon         string   `json:"icon"`
	Keywords     []string `json:"keywords"`
	Route        string   `json:"route"`
	Since        string   `json:"since"`
	Enabled      bool     `json:"enabled"`
	Implemented  bool     `json:"implemented"`
	SupportsM1   bool     `json:"supportsM1"`
	Description  string   `json:"description"`
}

// Load builds a fresh snapshot on each call, including nested keyword slices.
func Load() ([]ToolDescriptor, error) { return Parse(source) }

// Approval for internal validation does not change the original M1 subset.
var approvedSince = map[string]string{
	"json": "M1", "timestamp": "M1",
	"encoding": "V0.1", "hash": "V0.1", "regex": "V0.1", "diff": "V0.1",
}

var (
	identifier = regexp.MustCompile(`^[a-z][a-z0-9]*(-[a-z0-9]+)*$`)
	alias      = regexp.MustCompile(`^[A-Za-z][A-Za-z0-9 .+_-]*$`)
)

func label(s string) bool {
	return s != "" && strings.TrimSpace(s) == s && !strings.ContainsRune(s, utf8.RuneError) &&
		strings.IndexFunc(s, unicode.IsControl) < 0
}

// An object must have every specified key exactly once with the exact spelling.
// Struct decoding alone would accept duplicate keys, case variants and null booleans.
func object(data []byte, fields map[string]any) error {
	d := json.NewDecoder(bytes.NewReader(data))
	if t, err := d.Token(); err != nil || t != json.Delim('{') {
		return errors.New("expected object")
	}
	for d.More() {
		token, err := d.Token()
		if err != nil {
			return err
		}
		name, ok := token.(string)
		dst := fields[name]
		if !ok || dst == nil {
			return errors.New("unexpected or duplicate field")
		}
		delete(fields, name)
		var raw json.RawMessage
		if err := d.Decode(&raw); err != nil {
			return err
		}
		if bytes.Equal(raw, []byte("null")) || json.Unmarshal(raw, dst) != nil {
			return fmt.Errorf("invalid type for %s", name)
		}
	}
	if len(fields) != 0 {
		return errors.New("missing required field")
	}
	_, err := d.Token()
	return err
}

func Parse(data []byte) ([]ToolDescriptor, error) {
	if !utf8.Valid(data) || !json.Valid(data) {
		return nil, errors.New("invalid catalog JSON")
	}
	var categories, rows []json.RawMessage
	if err := object(data, map[string]any{"categories": &categories, "tools": &rows}); err != nil {
		return nil, err
	}
	names := make(map[string]string)
	for i, row := range categories {
		var id, name string
		if err := object(row, map[string]any{"id": &id, "name": &name}); err != nil {
			return nil, fmt.Errorf("category %d: %w", i, err)
		}
		if !identifier.MatchString(id) || !label(name) || names[id] != "" {
			return nil, fmt.Errorf("invalid or duplicate category %d", i)
		}
		names[id] = name
	}

	tools := make([]ToolDescriptor, len(rows))
	seen := make(map[string]bool)
	for i, row := range rows {
		t := &tools[i]
		if err := object(row, map[string]any{
			"id": &t.ID, "name": &t.Name, "englishAlias": &t.EnglishAlias,
			"category": &t.Category, "icon": &t.Icon, "keywords": &t.Keywords,
			"route": &t.Route, "since": &t.Since, "enabled": &t.Enabled,
			"implemented": &t.Implemented, "description": &t.Description,
		}); err != nil {
			return nil, fmt.Errorf("tool %d: %w", i, err)
		}
		// The route is the exact internal ID, so unique IDs imply unique routes.
		if !identifier.MatchString(t.ID) || t.ID == "home" || seen[t.ID] || t.Route != t.ID {
			return nil, fmt.Errorf("invalid or duplicate ID/route at tool %d", i)
		}
		seen[t.ID] = true
		t.CategoryName = names[t.Category]
		if !label(t.Name) || !label(t.Description) || !label(t.EnglishAlias) ||
			!alias.MatchString(t.EnglishAlias) || t.CategoryName == "" || len(t.Keywords) == 0 {
			return nil, fmt.Errorf("invalid metadata at tool %d", i)
		}
		for _, word := range t.Keywords {
			if !label(word) {
				return nil, fmt.Errorf("invalid keyword at tool %d", i)
			}
		}
		switch t.Icon {
		case "braces", "clock-3", "binary", "fingerprint", "regex", "diff":
		default:
			return nil, fmt.Errorf("unknown icon at tool %d", i)
		}
		switch t.Since {
		case "M1", "V0.1", "V0.2", "V0.3", "V1.0":
		default:
			return nil, fmt.Errorf("unknown version at tool %d", i)
		}
		t.SupportsM1 = t.Since == "M1"
		if _, approved := approvedSince[t.ID]; approved {
			if !t.Ready() {
				return nil, fmt.Errorf("invalid approved tool at index %d", i)
			}
		} else if t.Enabled || t.SupportsM1 {
			return nil, fmt.Errorf("outside approved scope at tool %d", i)
		}
	}
	for id := range approvedSince {
		if !seen[id] {
			return nil, errors.New("incomplete approved catalog")
		}
	}
	return tools, nil
}

// Ready covers metadata only. An operation also needs a registered implementation.
func (t ToolDescriptor) Ready() bool {
	since, approved := approvedSince[t.ID]
	return approved && t.Since == since && t.SupportsM1 == (since == "M1") &&
		t.Route == t.ID && t.Enabled && t.Implemented
}
