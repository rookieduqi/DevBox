package clock

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

var utc = Zone{Kind: "utc"}
var system = Zone{Kind: "system"}

func fixed(min int) Zone { return Zone{Kind: "fixed", OffsetMinutes: &min} }
func from(s, u string, z Zone) Payload {
	return Payload{Direction: ToDate, Unit: u, Zone: z, Timestamp: s}
}
func to(s, u string, z Zone) Payload {
	return Payload{Direction: ToStamp, Unit: u, Zone: z, DateTime: s}
}
func mustZone(t *testing.T, id string) *time.Location {
	t.Helper()
	z, e := time.LoadLocation(id)
	if e != nil {
		t.Fatal(e)
	}
	return z
}
func good(t *testing.T, p Payload, loc *time.Location) *Result {
	t.Helper()
	r, e := Convert(p, loc)
	if e != nil || r == nil || r.PrecisionLost || r.Direction != p.Direction || r.Unit != p.Unit || r.Zone.Kind != p.Zone.Kind || r.Zone.Name == "" {
		t.Fatalf("unexpected result %+v %+v", r, e)
	}
	return r
}
func bad(t *testing.T, p Payload, loc *time.Location, code string) *Problem {
	t.Helper()
	r, e := Convert(p, loc)
	if r != nil || e == nil || e.Code != code || e.Message == "" {
		t.Fatalf("wanted %s, got %+v %+v", code, r, e)
	}
	return e
}

func TestConversion(t *testing.T) {
	for _, c := range []struct {
		stamp, unit, date, label string
		zone                     Zone
	}{
		{"0", "s", "1970-01-01 00:00:00", "UTC", utc},
		{"0", "s", "1970-01-01 08:00:00", "UTC+08:00", fixed(480)},
		{"1000", "ms", "1970-01-01 00:00:01.000", "UTC", utc},
		{"1000", "s", "1970-01-01 00:16:40", "UTC", utc},
		{"1123", "ms", "1970-01-01 08:00:01.123", "UTC+08:00", fixed(480)},
		{"-1", "ms", "1969-12-31 23:59:59.999", "UTC", utc},
		{"-1", "s", "1969-12-31 11:59:59", "UTC-12:00", fixed(-720)},
		{"0", "s", "1970-01-01 14:00:00", "UTC+14:00", fixed(840)},
		{"0", "s", "1970-01-01 05:30:00", "UTC+05:30", fixed(330)},
		{"0", "s", "1969-12-31 23:59:00", "UTC-00:01", fixed(-1)},
		{"-62135596800", "s", "0001-01-01 00:00:00", "UTC", utc},
		{"253402300799999", "ms", "9999-12-31 23:59:59.999", "UTC", utc},
	} {
		r := good(t, from(c.stamp, c.unit, c.zone), nil)
		if r.DateTime != c.date || r.Zone.OffsetLabel != c.label {
			t.Fatal(c, r)
		}
		if good(t, to(c.date, c.unit, c.zone), nil).Timestamp != c.stamp {
			t.Fatal("round trip")
		}
	}
	if good(t, to("2024-02-29 00:00:00.000", "s", utc), nil).Timestamp != "1709164800" {
		t.Fatal("leap day")
	}
	if good(t, from("+0000", "ms", utc), nil).Timestamp != "0" {
		t.Fatal("integer")
	}
}

func TestInputValidation(t *testing.T) {
	for _, s := range []string{"", "0.0", "1e9", " 1", "1\n", "0x01", "１", "+", "--2"} {
		bad(t, from(s, "ms", utc), nil, "TIMESTAMP_INVALID_INTEGER")
	}
	for _, s := range []string{"", "2025-02-29 00:00:00", "2024-02-29T12:00:00", "2000-01-01 00:00:00.12", "2000-01-01 00:00:00.1234", "2024-02-29 24:00:00", "2024-12-31 23:59:60", "2024-1-01 02:00:00", "2024-12-31 00:00:00,123"} {
		bad(t, to(s, "s", utc), nil, "TIMESTAMP_INVALID_DATE")
	}
	for _, s := range []string{"-62135596801", "253402300800", "9223372036854775807", "-9223372036854775808", strings.Repeat("9", 128)} {
		bad(t, from(s, "s", utc), nil, "TIMESTAMP_RANGE")
	}
	for _, s := range []string{"-62135596800001", "253402300800000"} {
		bad(t, from(s, "ms", utc), nil, "TIMESTAMP_RANGE")
	}
	bad(t, to("0000-01-01 00:00:00", "s", utc), nil, "TIMESTAMP_RANGE")
	bad(t, to("1970-01-01 00:00:00.001", "s", utc), nil, "PRECISION_LOSS")
	bad(t, from("0", "", utc), nil, "TIMESTAMP_INVALID_UNIT")
	for _, z := range []Zone{fixed(-721), fixed(841), {Kind: "fixed"}, {Kind: "other"}, {Kind: "system", OffsetMinutes: fixed(8).OffsetMinutes}} {
		bad(t, from("0", "s", z), nil, "TIMESTAMP_INVALID_ZONE")
	}
	bad(t, from("0", "s", system), nil, "TIMESTAMP_ZONE_UNAVAILABLE")
	bad(t, to("2000-01-01 00:00:00", "s", system), nil, "TIMESTAMP_ZONE_UNAVAILABLE")
	p := to("2000-01-01 00:00:00", "s", system)
	for _, choice := range []string{"guess", "earlier", "later"} {
		p.Disambiguation = choice
		bad(t, p, time.UTC, "INVALID_REQUEST")
	}
}

func TestZoneIntervals(t *testing.T) {
	for _, c := range []struct {
		id, gap, fold, first, last string
		seconds                    int64
	}{
		{"America/New_York", "2024-03-10 02:30:00", "2024-11-03 01:30:00", "UTC-04:00", "UTC-05:00", 3600},
		{"Australia/Lord_Howe", "2024-10-06 02:15:00", "2024-04-07 01:45:00", "UTC+11:00", "UTC+10:30", 1800},
	} {
		loc := mustZone(t, c.id)
		bad(t, to(c.gap, "s", system), loc, "TIMESTAMP_LOCAL_GAP")
		p := to(c.fold, "s", system)
		a := bad(t, p, loc, "TIMESTAMP_LOCAL_AMBIGUOUS").Candidates
		if len(a) != 2 || a[0].OffsetLabel != c.first || a[1].OffsetLabel != c.last || int64(a[0].OffsetSeconds-a[1].OffsetSeconds) != c.seconds {
			t.Fatal(a)
		}
		if c.id == "America/New_York" && (a[0].Timestamp != "1730611800" || a[1].Timestamp != "1730615400") {
			t.Fatal(a)
		}
		for i, choice := range []string{"earlier", "later"} {
			p.Disambiguation = choice
			r := good(t, p, loc)
			if r.Timestamp != a[i].Timestamp || r.Zone.OffsetSeconds != a[i].OffsetSeconds || r.Zone.Name != c.id {
				t.Fatal(r)
			}
			if back := good(t, from(r.Timestamp, "s", system), loc); back.DateTime != c.fold || back.Zone != r.Zone {
				t.Fatal(back)
			}
			t.Logf("%s %s %s offset=%d %s", c.id, choice, r.Timestamp, r.Zone.OffsetSeconds, r.Zone.OffsetLabel)
		}
	}
	bad(t, to("2011-12-30 12:00:00", "s", system), mustZone(t, "Pacific/Apia"), "TIMESTAMP_LOCAL_GAP")
	loc := mustZone(t, "America/New_York")
	for _, s := range []string{"2024-03-10 02:00:00.000", "2024-03-10 02:59:59.999"} {
		bad(t, to(s, "ms", system), loc, "TIMESTAMP_LOCAL_GAP")
	}
	for _, s := range []string{"2024-03-10 01:59:59.999", "2024-03-10 03:00:00.000", "2024-11-03 02:00:00.000"} {
		good(t, to(s, "ms", system), loc)
	}
}
func TestHistoricalAndCalendarEdges(t *testing.T) {
	paris := mustZone(t, "Europe/Paris")
	r := good(t, to("1900-01-01 00:00:00", "s", system), paris)
	if r.Zone.OffsetSeconds != 561 || r.Zone.OffsetLabel != "UTC+00:09:21" {
		t.Fatal(r.Zone)
	}
	if offsetLabel(-561) != "UTC-00:09:21" {
		t.Fatal("negative seconds")
	}
	t.Logf("Paris 1900 offset=%d %s", r.Zone.OffsetSeconds, r.Zone.OffsetLabel)
	for _, loc := range []*time.Location{paris, mustZone(t, "America/New_York"), time.FixedZone("East", 14*3600), time.FixedZone("West", -12*3600)} {
		for _, s := range []string{"0001-01-01 00:00:00.000", "9999-12-31 23:59:59.999", "2400-12-31 23:59:59.999"} {
			r := good(t, to(s, "ms", system), loc)
			if good(t, from(r.Timestamp, "ms", system), loc).DateTime != s {
				t.Fatal("edge")
			}
		}
	}
}
func TestEnvelope(t *testing.T) {
	req := Request{"req_1", 3, "timestamp", from("0", "s", utc)}
	for _, invalid := range []Request{{"bad/id", 1, "timestamp", req.Payload}, {"req", 1, "json", req.Payload}, {"ok", 0, "timestamp", req.Payload}} {
		if Execute(invalid, true, nil).Status != "rejected" {
			t.Fatal("invalid identity")
		}
	}
	if Execute(req, false, nil).Error.Code != "UNAVAILABLE" {
		t.Fatal("guard")
	}
	ok := Execute(req, true, nil)
	if ok.Status != "succeeded" || ok.Generation != 3 || ok.RequestID != req.RequestID || ok.Value.Timestamp != "0" || ok.Error != nil {
		t.Fatal(ok)
	}
	req.Payload.Timestamp = "private_value"
	fail := Execute(req, true, nil)
	data, err := json.Marshal(fail)
	if err != nil || fail.Value != nil || fail.Status != "failed" || strings.Contains(string(data), "private_value") {
		t.Fatal("failure")
	}
}
