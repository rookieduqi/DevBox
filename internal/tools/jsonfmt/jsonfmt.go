// Package jsonfmt transforms layout only. It never decodes JSON numbers or keys.
package jsonfmt

import (
	"context"
	"encoding/json"
	"strings"
	"unicode/utf8"
)

const (
	Limit    = 4 << 20
	MaxDepth = 256
)

type Payload struct {
	Operation string `json:"operation"`
	Text      string `json:"text"`
	Indent    int    `json:"indent"`
}

type Result struct {
	Operation   string  `json:"operation"`
	Valid       bool    `json:"valid"`
	Text        *string `json:"text"`
	InputBytes  int     `json:"inputBytes"`
	OutputBytes int     `json:"outputBytes"`
	Changed     bool    `json:"changed"`
}

type Size struct {
	ActualBytes int `json:"actualBytes"`
	LimitBytes  int `json:"limitBytes"`
}

type Problem struct {
	Code        string `json:"code"`
	Message     string `json:"message"`
	Retryable   bool   `json:"retryable"`
	OffsetBytes *int   `json:"offsetBytes,omitempty"`
	Line        int    `json:"line,omitempty"`
	ColumnBytes int    `json:"columnBytes,omitempty"`
	Details     *Size  `json:"details,omitempty"`
}

func Failure(code, message string) *Problem {
	return &Problem{Code: code, Message: message, Retryable: code == "TIMEOUT" || code == "CANCELLED" || code == "BUSY" || code == "JSON_INTERNAL"}
}

func (p Payload) Check() *Problem {
	switch p.Operation {
	case "format", "minify", "validate":
	default:
		return Failure("UNSUPPORTED_OPERATION", "Unsupported operation")
	}
	if p.Indent != 2 {
		return Failure("INVALID_REQUEST", "Expected two-space indentation")
	}
	if len(p.Text) > Limit {
		return tooLarge("INPUT_LIMIT", len(p.Text))
	}
	return nil
}

func tooLarge(code string, size int) *Problem {
	e := Failure(code, "UTF-8 size exceeds 4 MiB")
	e.Details = &Size{size, Limit}
	return e
}

func at(code, message, src string, offset int) *Problem {
	e := Failure(code, message)
	e.OffsetBytes = &offset
	e.Line, e.ColumnBytes = 1, 1
	for i := 0; i < offset; i++ {
		switch src[i] {
		case '\r', '\n':
			if src[i] == '\r' && i+1 < offset && src[i+1] == '\n' {
				i++
			}
			e.Line++
			e.ColumnBytes = 1
		default:
			e.ColumnBytes++
		}
	}
	return e
}

func Interrupted(ctx context.Context) *Problem {
	switch ctx.Err() {
	case context.Canceled:
		return Failure("CANCELLED", "Cancelled")
	case context.DeadlineExceeded:
		return Failure("TIMEOUT", "Operation timed out")
	}
	return nil
}

func Execute(ctx context.Context, p Payload) (*Result, *Problem) {
	if e := p.Check(); e != nil {
		return nil, e
	}
	if e := Interrupted(ctx); e != nil {
		return nil, e
	}
	src := p.Text
	if !utf8.ValidString(src) {
		return nil, Failure("JSON_INVALID_UTF8", "Invalid UTF-8")
	}
	if strings.Trim(src, " \r\n\t") == "" {
		return nil, Failure("JSON_EMPTY", "Expected JSON text")
	}
	// First pass only counts. Depth and cancellation are checked even for invalid inputs.
	size, problem := layout(ctx, src, p.Operation == "format", nil)
	if problem != nil {
		return nil, problem
	}
	var raw json.RawMessage
	if err := json.Unmarshal([]byte(src), &raw); err != nil {
		syntax, ok := err.(*json.SyntaxError)
		if !ok {
			return nil, Failure("JSON_INTERNAL", "Validation failed")
		}
		offset := int(syntax.Offset) - 1
		if strings.HasPrefix(syntax.Error(), "unexpected end") {
			offset = len(src)
		}
		return nil, at("JSON_SYNTAX", "Invalid JSON syntax", src, offset)
	}
	if e := Interrupted(ctx); e != nil {
		return nil, e
	}
	res := &Result{Operation: p.Operation, Valid: true, InputBytes: len(src)}
	if p.Operation == "validate" {
		return res, nil
	}
	if size > Limit {
		return nil, tooLarge("OUTPUT_LIMIT", size)
	}
	var out strings.Builder
	out.Grow(size)
	if _, e := layout(ctx, src, p.Operation == "format", &out); e != nil {
		return nil, e
	}
	text := out.String()
	res.Text = &text
	res.OutputBytes = len(text)
	res.Changed = text != src
	return res, nil
}

var indentation = "\n" + strings.Repeat(" ", MaxDepth*2)

// Only the four RFC whitespace bytes outside strings are disposable.
// A nonempty container indents its first child and outdents its closing token.
func layout(ctx context.Context, src string, pretty bool, out *strings.Builder) (int, *Problem) {
	depth, count := 0, 0
	var prev byte
	quoted, escaped := false, false
	for i := 0; i < len(src); i++ {
		if i%4096 == 0 {
			if e := Interrupted(ctx); e != nil {
				return 0, e
			}
		}
		c := src[i]
		if quoted {
			if escaped {
				escaped = false
			} else if c == '\\' {
				escaped = true
			} else if c == '"' {
				quoted = false
			}
		} else {
			if c == ' ' || c == '\t' || c == '\r' || c == '\n' {
				continue
			}
			closing := c == ']' || c == '}'
			if closing && depth > 0 {
				depth--
			}
			if pretty {
				opening := prev == '[' || prev == '{'
				if opening != closing || prev == ',' {
					n := 1 + depth*2
					count += n
					if out != nil {
						out.WriteString(indentation[:n])
					}
				} else if prev == ':' {
					count++
					if out != nil {
						out.WriteByte(' ')
					}
				}
			}
			if c == '[' || c == '{' {
				depth++
				if depth > MaxDepth {
					return 0, at("JSON_DEPTH_LIMIT", "Maximum nesting depth is 256", src, i)
				}
			}
			quoted = c == '"'
			prev = c
		}
		count++
		if out != nil {
			out.WriteByte(c)
		}
	}
	return count, nil
}
