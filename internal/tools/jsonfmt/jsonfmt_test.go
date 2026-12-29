package jsonfmt

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/json"
	"strings"
	"testing"
)

const sample = ` { "z": 123456789012345678901234567890, "a":[1e9999,-0,1e+30,1.00, true,{},[ ]], "z": "中😀 \\ \" \/ \uD800 \u003c <>&" } `

func check(t *testing.T, s string) {
	t.Helper()
	var compact, pretty bytes.Buffer
	valid := json.Valid([]byte(s))
	if valid {
		if json.Compact(&compact, []byte(s)) != nil || json.Indent(&pretty, bytes.TrimRight([]byte(s), " \r\n\t"), "", "  ") != nil {
			t.Fatal("reference")
		}
	}
	for _, op := range []string{"validate", "format", "minify"} {
		p := Payload{op, s, 2}
		r, e := Execute(context.Background(), p)
		if !valid {
			if r != nil || e == nil {
				t.Fatal("invalid accepted")
			}
			continue
		}
		if e != nil || r == nil || r.Operation != op || !r.Valid || r.InputBytes != len(s) {
			t.Fatalf("%s: %v", op, e)
		}
		if op == "validate" {
			if r.Text != nil || r.OutputBytes != 0 || r.Changed {
				t.Fatal("validate returned text")
			}
			continue
		}
		want := compact.String()
		if op == "format" {
			want = pretty.String()
		}
		if r.Text == nil || *r.Text != want || r.OutputBytes != len(want) || r.Changed != (s != want) {
			t.Fatal(op, "layout or token mismatch")
		}
		p.Text = want
		again, err := Execute(context.Background(), p)
		if err != nil || again.Changed || *again.Text != want {
			t.Fatal("not idempotent")
		}
	}
}

func TestTokens(t *testing.T) {
	for _, s := range []string{sample, "\r\nfalse\t", "true", "null", "-0", "1e9999", `"x\n\r\uDFFF"`, `[{"a" : " [ ] , : ", "a":null}]`, "0 0", "undefined", "//", "[1,]", "01", "NaN", "'test'", "\ufeffnull", "{unquoted:1}"} {
		check(t, s)
	}
}
func TestErrors(t *testing.T) {
	for _, c := range []struct {
		s, code           string
		offset, line, col int
	}{
		{"", "JSON_EMPTY", -1, 0, 0}, {" \t\r\n", "JSON_EMPTY", -1, 0, 0}, {"\xff", "JSON_INVALID_UTF8", -1, 0, 0},
		{"[\r\n\"中😀\",?]", "JSON_SYNTAX", 13, 2, 11}, {"[\r1,\n?", "JSON_SYNTAX", 5, 3, 1}, {"[\r", "JSON_SYNTAX", 2, 2, 1},
		{"\"中", "JSON_SYNTAX", 4, 1, 5}, {"?secret", "JSON_SYNTAX", 0, 1, 1}, {"\u00a0", "JSON_SYNTAX", 0, 1, 1},
		{strings.Repeat("[", 257), "JSON_DEPTH_LIMIT", 256, 1, 257},
	} {
		r, e := Execute(context.Background(), Payload{"format", c.s, 2})
		if r != nil || e == nil || e.Code != c.code || strings.Contains(e.Message, "secret") || e.Line != c.line || e.ColumnBytes != c.col || (c.offset >= 0 && (e.OffsetBytes == nil || *e.OffsetBytes != c.offset)) {
			t.Errorf("%s: %+v", c.code, e)
		}
	}
	for _, p := range []Payload{{"foo", "", 2}, {"format", "{}", 4}} {
		if _, e := Execute(context.Background(), p); e == nil {
			t.Fatal("request accepted")
		}
	}
}
func TestLimits(t *testing.T) {
	nested := func(s string) string { return strings.Repeat("[", 256) + s + strings.Repeat("]", 256) }
	check(t, nested("0"))
	for _, c := range []struct {
		s, code string
		size    int
	}{
		{`"` + strings.Repeat("😀", Limit/4-1) + `ab"`, "", Limit},
		{strings.Repeat("x", Limit+1), "INPUT_LIMIT", Limit + 1},
		{`["` + strings.Repeat("x", Limit-8) + `"]`, "", Limit},
		{`["` + strings.Repeat("x", Limit-7) + `"]`, "OUTPUT_LIMIT", Limit + 1},
		{nested(strings.Repeat("1,", 100000) + "0"), "OUTPUT_LIMIT", 0},
	} {
		r, e := Execute(context.Background(), Payload{"format", c.s, 2})
		if c.code == "" {
			if e != nil || len(*r.Text) != c.size {
				t.Fatal(e)
			}
			continue
		}
		if r != nil || e == nil || e.Code != c.code || e.Details.LimitBytes != Limit || e.Details.ActualBytes <= Limit || (c.size != 0 && e.Details.ActualBytes != c.size) {
			t.Fatal(c.code, e)
		}
	}
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if r, e := Execute(ctx, Payload{"format", sample, 2}); r != nil || e.Code != "CANCELLED" {
		t.Fatal(e)
	}
}
func TestParallel(t *testing.T) {
	for range 16 {
		t.Run("worker", func(t *testing.T) { t.Parallel(); check(t, sample) })
	}
}

func FuzzJSON(f *testing.F) {
	for _, s := range []string{sample, "null", "1.00", "{}", "[", " \t", `{"x":1,"x":2}`} {
		f.Add(s)
	}
	f.Fuzz(func(t *testing.T, s string) {
		if len(s) > 4096 {
			return
		}
		// encoding/json accepts malformed UTF-8 and deeper inputs than this tool.
		if !json.Valid([]byte(s)) {
			check(t, s)
			return
		}
		if _, e := Execute(context.Background(), Payload{"validate", s, 2}); e != nil && (e.Code == "JSON_DEPTH_LIMIT" || e.Code == "JSON_INVALID_UTF8") {
			return
		}
		check(t, s)
	})
}

func TestPRDRoundTrip(t *testing.T) {
	const s = `{"z":9007199254740993,"a":1e+30,"z":-0,"n":1.00,"s":"\u4E2D\/文"}`
	first, err := Execute(t.Context(), Payload{"format", s, 2})
	if err != nil {
		t.Fatal(err.Code)
	}
	second, err := Execute(t.Context(), Payload{"minify", *first.Text, 2})
	if err != nil || *second.Text != s {
		t.Fatal("round trip")
	}
	for _, text := range []string{s, *first.Text, *second.Text} {
		t.Logf("bytes=%d sha256=%x", len(text), sha256.Sum256([]byte(text)))
	}
}
