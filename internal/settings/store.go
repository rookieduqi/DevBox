// Package settings stores only explicit workspace preferences. Tool data never
// crosses this interface. The file lock belongs to the application instance.
package settings

import (
	"errors"
	"os"
	"path/filepath"
	"sync"
)

type Preferences struct {
	Theme            string `json:"theme"`
	SidebarCollapsed bool   `json:"sidebarCollapsed"`
}

type Failure struct {
	Code      string `json:"code"`
	Message   string `json:"message"`
	Retryable bool   `json:"retryable"`
}

type Response struct {
	Status   string       `json:"status"`
	Value    *Preferences `json:"value"`
	Error    *Failure     `json:"error"`
	Recovery string       `json:"recovery"`
}

type Store struct {
	mu     sync.Mutex
	dir    string
	lock   *os.File
	closed bool
	known  map[string]bool
}

func New(dir string, toolIDs []string) *Store {
	s := &Store{dir: dir, known: make(map[string]bool)}
	for _, id := range toolIDs {
		s.known[id] = true
	}
	return s
}

func (s *Store) Close() error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.closed = true
	if s.lock == nil {
		return nil
	}
	err := s.lock.Close()
	s.lock = nil
	return err
}

func (s *Store) acquire() error {
	if s.closed || !filepath.IsAbs(s.dir) {
		return os.ErrInvalid
	}
	if s.lock != nil {
		return nil
	}
	if err := os.MkdirAll(s.dir, 0700); err != nil {
		return err
	}
	f, err := os.OpenFile(filepath.Join(s.dir, "config.lock"), os.O_RDWR|os.O_CREATE, 0600)
	if err != nil {
		return err
	}
	if err = lockFile(f); err != nil {
		return errors.Join(err, f.Close())
	}
	s.lock = f
	return nil
}

func Unavailable() Response {
	return Response{Status: "failed", Error: &Failure{"PERSISTENCE_UNAVAILABLE", "Local preferences unavailable", true}}
}

func (s *Store) Get() Response {
	s.mu.Lock()
	defer s.mu.Unlock()
	cfg, recovery, err := s.load()
	if err != nil {
		return Unavailable()
	}
	return Response{Status: "succeeded", Value: &cfg.Preferences, Recovery: recovery}
}

// A map preserves unknown keys through Wails decoding so they can be rejected.
// Only the two validated primitive fields ever reach a file.
func (s *Store) Save(patch map[string]any) Response {
	theme, hasTheme := patch["theme"]
	collapsed, hasCollapsed := patch["sidebarCollapsed"]
	t, okTheme := theme.(string)
	c, okCollapsed := collapsed.(bool)
	unknown := false
	for k := range patch {
		if k != "theme" && k != "sidebarCollapsed" {
			unknown = true
			break
		}
	}
	if unknown || len(patch) == 0 || (hasTheme && (!okTheme || !validTheme(t))) || (hasCollapsed && !okCollapsed) {
		return Response{Status: "rejected", Error: &Failure{"INVALID_REQUEST", "Invalid preferences", false}}
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	cfg, _, err := s.load()
	if err != nil {
		return Unavailable()
	}
	prev := cfg
	if hasTheme {
		cfg.Theme = t
	}
	if hasCollapsed {
		cfg.SidebarCollapsed = c
	}
	if err = s.write(prev, cfg); err != nil {
		return Unavailable()
	}
	return Response{Status: "succeeded", Value: &cfg.Preferences}
}
