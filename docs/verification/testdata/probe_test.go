// Standalone P03 standard library observations, not an application package.
package probe

import (
	"bytes"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"
	_ "time/tzdata"
	"unicode/utf8"
)

func TestJSON(t *testing.T) {
	for _, s := range []string{
		"{\"z\":9007199254740993,\"a\":1e+30,\"z\":-0,\"n\":1.00,\"s\":\"\\u4E2D\\/文\"}",
		"null", "true", "-0", "\"\\uD800\"", "1.00", "[1,2]",
	} {
		var a, b bytes.Buffer
		if !json.Valid([]byte(s)) || json.Indent(&a, []byte(s), "", "  ") != nil ||
			json.Compact(&b, a.Bytes()) != nil || b.String() != s {
			t.Fatal("round trip mismatch")
		}
	}
	bad := []byte{'"', 0xff, '"'}
	t.Log("Invalid bytes: utf8.Valid, json.Valid", utf8.Valid(bad), json.Valid(bad))
	var b bytes.Buffer
	err := json.Compact(&b, []byte("{\"中\":1,}"))
	var syntax *json.SyntaxError
	if !errors.As(err, &syntax) {
		t.Fatal("missing syntax error")
	}
	t.Log("compact syntax byte offset", syntax.Offset)
	for _, v := range []string{"{\"中\":1,}", "true false", "[1", "1e9999", "{\"n\":1,\"n\":2}"} {
		var raw json.RawMessage
		err = json.Unmarshal([]byte(v), &raw)
		if errors.As(err, &syntax) {
			t.Log("raw syntax byte offset", v, syntax.Offset)
		} else if err != nil || string(raw) != v {
			t.Fatal("raw mismatch")
		} else {
			t.Log("raw preserved", v)
		}
	}
	for _, d := range []int{10000, 10001} {
		t.Log("valid depth", d, json.Valid([]byte(strings.Repeat("[", d)+strings.Repeat("]", d))))
	}
	src := []byte(strings.Repeat("[", 1500) + "0" + strings.Repeat("]", 1500))
	b.Reset()
	if err := json.Indent(&b, src, "", "  "); err != nil {
		t.Fatal(err)
	}
	t.Log("indent bytes in/out, buffer capacity", len(src), b.Len(), b.Cap())
	for _, n := range []int{4<<20 - 1, 4 << 20, 4<<20 + 1} {
		v := []byte("\"" + strings.Repeat("x", n-2) + "\"")
		t.Log("input bytes, valid", n, json.Valid(v))
	}
}

func TestClock(t *testing.T) {
	for _, v := range []int64{-1, 0, 1123, -62135596800000, 253402300799999} {
		x := time.UnixMilli(v).UTC()
		t.Log(v, x.Format(time.RFC3339Nano), x.Unix())
		if x.UnixMilli() != v {
			t.Fatal("ms mismatch")
		}
	}
	ny, err := time.LoadLocation("America/New_York")
	if err != nil {
		t.Fatal(err)
	}
	t.Log("Date gap", time.Date(2024, 3, 10, 2, 30, 0, 0, ny))
	t.Log("Date fold", time.Date(2024, 11, 3, 1, 30, 0, 0, ny))
	for _, v := range []int64{1730611800, 1730615400} {
		x := time.Unix(v, 0).In(ny)
		_, sec := x.Zone()
		t.Log("two instants", v, x.Format(time.RFC3339), sec)
	}
	for _, v := range []string{"2025-02-29", "0000-01-01", "9999-12-31"} {
		_, err := time.Parse("2006-01-02", v)
		t.Log(v, "accepted", err == nil)
	}
}
