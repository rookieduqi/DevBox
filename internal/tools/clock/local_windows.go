package clock

import (
	"errors"
	"strings"
	"time"

	"golang.org/x/sys/windows/registry"
)

// Windows time.Local can project the current year's rules into the past.
// Resolve only the OS-selected key, never a location supplied by the WebView.
func SystemLocation() *time.Location {
	key, err := registry.OpenKey(registry.LOCAL_MACHINE, `SYSTEM\CurrentControlSet\Control\TimeZoneInformation`, registry.QUERY_VALUE)
	if err != nil {
		return nil
	}
	defer key.Close()
	name, _, err := key.GetStringValue("TimeZoneKeyName")
	if err != nil {
		return nil
	}
	disabled, _, err := key.GetIntegerValue("DynamicDaylightTimeDisabled")
	if (err != nil && !errors.Is(err, registry.ErrNotExist)) || disabled != 0 {
		return nil
	}
	return windowsLocation(strings.TrimRight(name, "\x00"))
}

func windowsLocation(name string) *time.Location {
	id, ok := windowsZones[name]
	if !ok {
		return nil
	}
	loc, err := time.LoadLocation(id)
	if err != nil {
		return nil
	}
	return loc
}
