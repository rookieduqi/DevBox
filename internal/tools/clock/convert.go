// Package clock converts exact integer Unix values and civil times.
package clock

import (
	"fmt"
	"regexp"
	"strconv"
	"time"
	_ "time/tzdata" // Offline IANA rules when the platform has no zoneinfo files.
)

const (
	ToDate  = "timestampToDateTime"
	ToStamp = "dateTimeToTimestamp"
	layout  = "2006-01-02 15:04:05"
)

type Zone struct {
	Kind          string `json:"kind"`
	OffsetMinutes *int   `json:"offsetMinutes,omitempty"`
}
type Payload struct {
	Direction      string `json:"direction"`
	Unit           string `json:"unit"`
	Zone           Zone   `json:"zone"`
	Timestamp      string `json:"timestamp,omitempty"`
	DateTime       string `json:"dateTime,omitempty"`
	Disambiguation string `json:"disambiguation,omitempty"`
}
type Request struct {
	RequestID  string  `json:"requestId"`
	Generation int64   `json:"generation"`
	ToolID     string  `json:"toolId"`
	Payload    Payload `json:"payload"`
}
type ZoneInfo struct {
	Kind          string `json:"kind"`
	Name          string `json:"name"`
	OffsetSeconds int    `json:"offsetSeconds"`
	OffsetLabel   string `json:"offsetLabel"`
}
type Result struct {
	Direction     string   `json:"direction"`
	Unit          string   `json:"unit"`
	Timestamp     string   `json:"timestamp"`
	DateTime      string   `json:"dateTime"`
	Zone          ZoneInfo `json:"zone"`
	PrecisionLost bool     `json:"precisionLost"`
}
type Candidate struct {
	Disambiguation string `json:"disambiguation"`
	Timestamp      string `json:"timestamp"`
	OffsetSeconds  int    `json:"offsetSeconds"`
	OffsetLabel    string `json:"offsetLabel"`
}
type Problem struct {
	Code       string      `json:"code"`
	Message    string      `json:"message"`
	Retryable  bool        `json:"retryable"`
	Candidates []Candidate `json:"candidates,omitempty"`
}
type Response struct {
	RequestID  string   `json:"requestId"`
	Generation int64    `json:"generation"`
	ToolID     string   `json:"toolId"`
	Status     string   `json:"status"`
	Value      *Result  `json:"value"`
	Error      *Problem `json:"error"`
}

var (
	validID = regexp.MustCompile("^[A-Za-z0-9_-]{1,64}$")
	integer = regexp.MustCompile("^[+-]?[0-9]+$")
	civil   = regexp.MustCompile(`^[0-9]{4}-[0-9]{2}-[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{3})?$`)
)

func failure(code string) *Problem {
	messages := map[string]string{
		"UNAVAILABLE":                "Tool unavailable",
		"INVALID_REQUEST":            "Invalid request",
		"TIMESTAMP_INVALID_UNIT":     "Choose seconds or milliseconds",
		"TIMESTAMP_INVALID_INTEGER":  "Expected a decimal integer",
		"TIMESTAMP_INVALID_DATE":     "Invalid calendar date or time",
		"TIMESTAMP_INVALID_ZONE":     "Invalid UTC offset or zone",
		"TIMESTAMP_RANGE":            "Calendar year outside 0001-9999",
		"TIMESTAMP_LOCAL_GAP":        "This wall time does not exist",
		"TIMESTAMP_LOCAL_AMBIGUOUS":  "Choose a specific occurrence",
		"TIMESTAMP_ZONE_UNAVAILABLE": "Local time zone rules unavailable",
		"PRECISION_LOSS":             "Use milliseconds to retain precision",
	}
	return &Problem{Code: code, Message: messages[code]}
}

func Execute(r Request, ready bool, local *time.Location) Response {
	response := Response{Status: "rejected"}
	if !ready {
		response.Error = failure("UNAVAILABLE")
		return response
	}
	if !validID.MatchString(r.RequestID) || r.Generation < 1 || r.Generation > 1<<53-1 || r.ToolID != "timestamp" {
		response.Error = failure("INVALID_REQUEST")
		return response
	}
	response.RequestID, response.Generation, response.ToolID = r.RequestID, r.Generation, r.ToolID
	response.Value, response.Error = Convert(r.Payload, local)
	response.Status = "succeeded"
	if response.Error != nil {
		response.Status = "failed"
	}
	return response
}

func offsetLabel(seconds int) string {
	if seconds == 0 {
		return "UTC"
	}
	sign := "+"
	if seconds < 0 {
		sign = "-"
		seconds = -seconds
	}
	label := fmt.Sprintf("UTC%s%02d:%02d", sign, seconds/3600, seconds/60%60)
	if seconds%60 != 0 {
		label += fmt.Sprintf(":%02d", seconds%60)
	}
	return label
}

func location(zone Zone, local *time.Location) (*time.Location, *Problem) {
	if zone.Kind == "fixed" {
		if zone.OffsetMinutes != nil && *zone.OffsetMinutes >= -720 && *zone.OffsetMinutes <= 840 {
			seconds := *zone.OffsetMinutes * 60
			return time.FixedZone(offsetLabel(seconds), seconds), nil
		}
	} else if zone.OffsetMinutes == nil {
		switch zone.Kind {
		case "utc":
			return time.UTC, nil
		case "system":
			if local == nil {
				return nil, failure("TIMESTAMP_ZONE_UNAVAILABLE")
			}
			return local, nil
		}
	}
	return nil, failure("TIMESTAMP_INVALID_ZONE")
}

func Convert(p Payload, local *time.Location) (*Result, *Problem) {
	if p.Unit != "s" && p.Unit != "ms" {
		return nil, failure("TIMESTAMP_INVALID_UNIT")
	}
	if p.Disambiguation != "" && ((p.Disambiguation != "earlier" && p.Disambiguation != "later") || p.Direction != ToStamp || p.Zone.Kind != "system") {
		return nil, failure("INVALID_REQUEST")
	}
	loc, problem := location(p.Zone, local)
	if problem != nil {
		return nil, problem
	}
	var instant time.Time
	switch p.Direction {
	case ToDate:
		if p.DateTime != "" {
			return nil, failure("INVALID_REQUEST")
		}
		if !integer.MatchString(p.Timestamp) {
			return nil, failure("TIMESTAMP_INVALID_INTEGER")
		}
		n, err := strconv.ParseInt(p.Timestamp, 10, 64)
		if err != nil {
			return nil, failure("TIMESTAMP_RANGE")
		}
		sec := n
		if p.Unit == "ms" {
			sec = n / 1000
		}
		// Allow UTC instants just outside the displayed calendar at the two edges.
		if sec < -62135596800-86400 || sec >= 253402300800+86400 {
			return nil, failure("TIMESTAMP_RANGE")
		}
		if p.Unit == "ms" {
			instant = time.UnixMilli(n)
		} else {
			instant = time.Unix(n, 0)
		}
		instant = instant.In(loc)
		if instant.Year() < 1 || instant.Year() > 9999 {
			return nil, failure("TIMESTAMP_RANGE")
		}
	case ToStamp:
		if p.Timestamp != "" {
			return nil, failure("INVALID_REQUEST")
		}
		if !civil.MatchString(p.DateTime) {
			return nil, failure("TIMESTAMP_INVALID_DATE")
		}
		wall, err := time.Parse(layout, p.DateTime)
		if err != nil {
			return nil, failure("TIMESTAMP_INVALID_DATE")
		}
		if wall.Year() == 0 {
			return nil, failure("TIMESTAMP_RANGE")
		}
		if p.Unit == "s" && wall.Nanosecond() != 0 {
			return nil, failure("PRECISION_LOSS")
		}
		instant, problem = resolve(wall, loc, p)
		if problem != nil {
			return nil, problem
		}
	default:
		return nil, failure("INVALID_REQUEST")
	}
	abbrev, seconds := instant.Zone()
	name := loc.String()
	if name == "Local" {
		name = abbrev
	}
	format := layout
	if p.Unit == "ms" {
		format += ".000"
	}
	return &Result{Direction: p.Direction, Unit: p.Unit, Timestamp: stamp(instant, p.Unit), DateTime: instant.Format(format),
		Zone: ZoneInfo{Kind: p.Zone.Kind, Name: name, OffsetSeconds: seconds, OffsetLabel: offsetLabel(seconds)}}, nil
}

func stamp(t time.Time, unit string) string {
	if unit == "ms" {
		return strconv.FormatInt(t.UnixMilli(), 10)
	}
	return strconv.FormatInt(t.Unix(), 10)
}

// wall holds the requested calendar fields in UTC, not a chosen instant.
// Every IANA UTC offset fits inside +/-24 h. Walk every zone interval in that
// window (including date-line jumps) instead of guessing a pre/post offset.
func resolve(wall time.Time, loc *time.Location, p Payload) (time.Time, *Problem) {
	end := wall.Add(24 * time.Hour)
	var matches []time.Time
	for cursor := wall.Add(-24 * time.Hour).In(loc); !cursor.After(end); {
		_, offset := cursor.Zone()
		_, until := cursor.ZoneBounds()
		t := wall.Add(-time.Duration(offset) * time.Second).In(loc)
		if !t.Before(cursor) && (until.IsZero() || t.Before(until)) {
			y, m, d := t.Date()
			h, min, s := t.Clock()
			if time.Date(y, m, d, h, min, s, t.Nanosecond(), time.UTC).Equal(wall) {
				matches = append(matches, t)
			}
		}
		if until.IsZero() {
			break
		}
		if !until.After(cursor) {
			return time.Time{}, failure("TIMESTAMP_ZONE_UNAVAILABLE")
		}
		cursor = until
	}
	switch len(matches) {
	case 0:
		return time.Time{}, failure("TIMESTAMP_LOCAL_GAP")
	case 1:
		if p.Disambiguation != "" {
			return time.Time{}, failure("INVALID_REQUEST")
		}
		return matches[0], nil
	case 2:
		problem := failure("TIMESTAMP_LOCAL_AMBIGUOUS")
		for i, choice := range []string{"earlier", "later"} {
			t := matches[i]
			if p.Disambiguation == choice {
				return t, nil
			}
			_, offset := t.Zone()
			problem.Candidates = append(problem.Candidates, Candidate{choice, stamp(t, p.Unit), offset, offsetLabel(offset)})
		}
		return time.Time{}, problem
	default:
		return time.Time{}, failure("TIMESTAMP_ZONE_UNAVAILABLE")
	}
}
