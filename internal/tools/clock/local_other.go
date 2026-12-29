//go:build !windows

package clock

import "time"

// An unconfigured time.Local can fall back to UTC. Require a resolved
// system location or let the user explicitly choose UTC/fixed offset.
func SystemLocation() *time.Location {
	if time.Local == nil || time.Local.String() == "UTC" {
		return nil
	}
	return time.Local
}
