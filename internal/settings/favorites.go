package settings

import (
	"errors"
	"slices"
)

var (
	ErrUnavailable = errors.New("PERSISTENCE_UNAVAILABLE")
	ErrInvalid     = errors.New("INVALID_REQUEST")
)

func (s *Store) Favorites() ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	cfg, _, err := s.load()
	if err != nil {
		return nil, ErrUnavailable
	}
	return cfg.Favorites, nil
}

func (s *Store) SetFavorite(id string, favorite bool) ([]string, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.known[id] {
		return nil, ErrInvalid
	}
	cfg, _, err := s.load()
	if err != nil {
		return nil, ErrUnavailable
	}
	index := slices.Index(cfg.Favorites, id)
	if (index >= 0) == favorite {
		return cfg.Favorites, nil
	}
	next := cfg
	next.Favorites = slices.Clone(cfg.Favorites)
	if favorite {
		next.Favorites = append(next.Favorites, id)
	} else {
		next.Favorites = slices.Delete(next.Favorites, index, index+1)
	}
	if err := s.write(cfg, next); err != nil {
		return nil, ErrUnavailable
	}
	return next.Favorites, nil
}
