// Standalone TC-013 host. Embedded assets contain only the test component.
package main

import (
	"embed"
	"os"

	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/windows"
)

//go:embed all:dist
var assets embed.FS

func main() {
	profile := os.Getenv("DEVBOX_TEST_PROFILE")
	if profile == "" {
		os.Exit(2)
	}
	if err := wails.Run(&options.App{
		Title:       "TC-013",
		Width:       1280,
		Height:      880,
		AssetServer: &assetserver.Options{Assets: assets},
		Windows:     &windows.Options{WebviewUserDataPath: profile},
	}); err != nil {
		os.Exit(1)
	}
}
