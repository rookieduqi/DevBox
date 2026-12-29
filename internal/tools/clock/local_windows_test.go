package clock

import "testing"

func TestWindowsMappings(t *testing.T) {
	if len(windowsZones) != 139 || windowsLocation("unmapped") != nil {
		t.Fatal("mapping guard")
	}
	for key := range windowsZones {
		if windowsLocation(key) == nil {
			t.Fatal("zone unavailable", key)
		}
	}
	loc := windowsLocation("China Standard Time")
	if loc.String() != "Asia/Shanghai" {
		t.Fatal("system key")
	}
	if good(t, to("1990-07-01 12:00:00", "s", system), loc).Zone.OffsetSeconds != 9*3600 {
		t.Fatal("historical summer")
	}
	if good(t, to("2024-07-01 12:00:00", "s", system), loc).Zone.OffsetSeconds != 8*3600 {
		t.Fatal("recent summer")
	}
	if real := SystemLocation(); real != nil {
		t.Log("resolved local zone", real.String())
	} else {
		t.Log("system rules unavailable")
	}
}
