package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"time"

	"DevBox/internal/jsonjob"
	"DevBox/internal/settings"
	"DevBox/internal/tools/catalog"
	"DevBox/internal/tools/clock"
	"DevBox/internal/tools/hash"
	"DevBox/internal/tools/jsonfmt"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// App struct
type App struct {
	jobs           *jsonjob.Manager
	jsonReady      bool
	timestampReady bool
	hashReady      bool
	local          *time.Location
	preferences    *settings.Store
	readyTools     map[string]bool
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{}
}

func (a *App) startup(ctx context.Context) {
	tools, err := a.GetToolCatalog()
	if err != nil {
		return
	}
	var ids []string
	a.readyTools = make(map[string]bool, len(tools))
	for _, t := range tools {
		ids = append(ids, t.ID)
		a.readyTools[t.ID] = t.Ready()
		if t.ID == "json" && t.Ready() {
			a.jsonReady = true
		}
		if t.ID == "timestamp" && t.Ready() {
			a.timestampReady = true
			a.local = clock.SystemLocation()
		}
		if t.ID == "hash" && t.Ready() {
			a.hashReady = true
		}
	}
	if dir, err := os.UserConfigDir(); err == nil && filepath.IsAbs(dir) {
		a.preferences = settings.New(filepath.Join(dir, "DevBox"), ids)
	}
	a.jobs = jsonjob.New(func(event jsonjob.Completion) {
		runtime.EventsEmit(ctx, "devbox:json-completed", event)
	})
}

func (a *App) shutdown(context.Context) {
	if a.preferences != nil {
		if err := a.preferences.Close(); err != nil {
			println("PERSISTENCE_UNAVAILABLE")
		}
	}
	if a.jobs != nil {
		a.jobs.Close()
	}
}

func (a *App) GetSettings() settings.Response {
	if a.preferences == nil {
		return settings.Unavailable()
	}
	return a.preferences.Get()
}

func (a *App) GetFavoriteToolIds() ([]string, error) {
	if a.preferences == nil {
		return nil, settings.ErrUnavailable
	}
	return a.preferences.Favorites()
}

func (a *App) SetFavorite(id string, favorite *bool) ([]string, error) {
	if favorite == nil || !a.readyTools[id] {
		return nil, settings.ErrInvalid
	}
	if a.preferences == nil {
		return nil, settings.ErrUnavailable
	}
	return a.preferences.SetFavorite(id, *favorite)
}

func (a *App) SaveSettings(patch map[string]any) settings.Response {
	if a.preferences == nil {
		return settings.Unavailable()
	}
	return a.preferences.Save(patch)
}

func unavailable() jsonjob.Receipt {
	return jsonjob.Receipt{Status: "rejected", Error: jsonfmt.Failure("UNAVAILABLE", "Tool unavailable")}
}

func (a *App) ExecuteTimestamp(req clock.Request) clock.Response {
	return clock.Execute(req, a.timestampReady, a.local)
}

func (a *App) ExecuteHash(req hash.Request) hash.Response {
	return hash.Execute(req, a.hashReady)
}

func (a *App) StartJson(req jsonjob.Request) jsonjob.Receipt {
	if !a.jsonReady || a.jobs == nil {
		return unavailable()
	}
	return a.jobs.Start(req)
}

func (a *App) CancelJson(key jsonjob.Lookup) jsonjob.Receipt {
	if !a.jsonReady || a.jobs == nil {
		return unavailable()
	}
	return a.jobs.Lookup(key, true)
}

func (a *App) GetJsonStatus(key jsonjob.Lookup) jsonjob.Receipt {
	if !a.jsonReady || a.jobs == nil {
		return unavailable()
	}
	return a.jobs.Lookup(key, false)
}

// Greet is the smallest bridge smoke test for T001.
func (a *App) Greet(name string) string {
	return fmt.Sprintf("DevBox bridge ready: %s", name)
}

// GetToolCatalog exposes only validated metadata, never parser details or input.
func (a *App) GetToolCatalog() ([]catalog.ToolDescriptor, error) {
	tools, err := catalog.Load()
	if err != nil {
		return nil, errors.New("CATALOG_UNAVAILABLE")
	}
	return tools, nil
}
