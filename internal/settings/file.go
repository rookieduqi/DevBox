package settings

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"time"
)

const maxBytes = 16 * 1024

type config struct {
	Preferences
	Favorites []string
	primary   fileState
}

type fileState int

const (
	missing fileState = iota
	valid
	damaged
)

func validTheme(theme string) bool { return theme == "light" || theme == "dark" }

// The standard struct decoder alone accepts case-insensitive keys, duplicates
// and null scalars. Require exact keys at both levels.
func object(data []byte, fields map[string]any) bool {
	dec := json.NewDecoder(bytes.NewReader(data))
	first, err := dec.Token()
	if err != nil || first != json.Delim('{') {
		return false
	}
	for dec.More() {
		key, err := dec.Token()
		name, ok := key.(string)
		if err != nil || !ok || fields[name] == nil {
			return false
		}
		var raw json.RawMessage
		if dec.Decode(&raw) != nil || string(raw) == "null" || json.Unmarshal(raw, fields[name]) != nil {
			return false
		}
		delete(fields, name)
	}
	end, err := dec.Token()
	return err == nil && end == json.Delim('}') && dec.Decode(new(any)) == io.EOF
}

func (s *Store) read(path string) (config, fileState, error) {
	info, err := os.Lstat(path)
	if errors.Is(err, os.ErrNotExist) {
		return config{}, missing, nil
	}
	if err != nil {
		return config{}, missing, err
	}
	if !info.Mode().IsRegular() {
		return config{}, missing, os.ErrInvalid
	}
	f, err := os.Open(path)
	if err != nil {
		return config{}, missing, err
	}
	data, err := io.ReadAll(io.LimitReader(f, maxBytes+1))
	if err = errors.Join(err, f.Close()); err != nil {
		return config{}, missing, err
	}
	var cfg config
	var version int
	var nested json.RawMessage
	if len(data) > maxBytes || !object(data, map[string]any{
		"schemaVersion": &version, "theme": &cfg.Theme, "settings": &nested, "favoriteToolIds": &cfg.Favorites,
	}) || version != 1 || !validTheme(cfg.Theme) || cfg.Favorites == nil ||
		!object(nested, map[string]any{"sidebarCollapsed": &cfg.SidebarCollapsed}) {
		return config{}, damaged, nil
	}
	seen := make(map[string]bool)
	for _, id := range cfg.Favorites {
		if !s.known[id] || seen[id] {
			return config{}, damaged, nil
		}
		seen[id] = true
	}
	return cfg, valid, nil
}

func (s *Store) load() (config, string, error) {
	if err := s.acquire(); err != nil {
		return config{}, "", err
	}
	path := filepath.Join(s.dir, "config.json")
	current, primary, err := s.read(path)
	if err != nil {
		return config{}, "", err
	}
	if primary == valid {
		current.primary = primary
		return current, "", nil
	}
	backup, state, err := s.read(path + ".bak")
	if err != nil {
		return config{}, "", err
	}
	if state == valid {
		backup.primary = primary
		return backup, "backup", nil
	}
	recovery := ""
	if primary == damaged || state == damaged {
		recovery = "defaults"
	}
	return config{Preferences: Preferences{Theme: "light"}, Favorites: []string{}, primary: primary}, recovery, nil
}

func (s *Store) write(prev, next config) error {
	path := filepath.Join(s.dir, "config.json")
	switch prev.primary {
	case valid:
		// Only a fresh encoding of the validated previous state may enter .bak.
		if err := atomicWrite(path+".bak", prev); err != nil {
			return err
		}
	case damaged:
		// Leave a bad file untouched until the user explicitly changes a setting.
		// Retain its original inode without copying untrusted bytes into a backup.
		if err := os.Link(path, path+".invalid-"+strconv.FormatInt(time.Now().UnixNano(), 10)); err != nil {
			return err
		}
	}
	return atomicWrite(path, next)
}

func atomicWrite(path string, cfg config) (err error) {
	data, err := json.Marshal(map[string]any{
		"schemaVersion": 1, "theme": cfg.Theme,
		"settings":        map[string]bool{"sidebarCollapsed": cfg.SidebarCollapsed},
		"favoriteToolIds": cfg.Favorites,
	})
	if err != nil {
		return err
	}
	f, err := os.CreateTemp(filepath.Dir(path), ".preferences-*")
	if err != nil {
		return err
	}
	defer func() {
		if err != nil {
			err = errors.Join(err, os.Remove(f.Name()))
		}
	}()
	if _, err = f.Write(data); err == nil {
		err = f.Sync()
	}
	if err = errors.Join(err, f.Close()); err != nil {
		return err
	}
	return replace(f.Name(), path)
}
