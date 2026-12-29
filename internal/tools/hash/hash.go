// Package hash provides local text digests and UUID v4 generation.
package hash

import (
	"crypto/md5"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"io"
	"regexp"
	"unicode/utf8"
)

const (
	MD5    = "md5"
	SHA256 = "sha256"
	UUID   = "uuid"
	limit  = 1024 * 1024
)

type Request struct {
	RequestID  string `json:"requestId"`
	Generation int64  `json:"generation"`
	ToolID     string `json:"toolId"`
	Operation  string `json:"operation"`
	Text       string `json:"text,omitempty"`
}

type Result struct {
	Operation string `json:"operation"`
	Algorithm string `json:"algorithm,omitempty"`
	Digest    string `json:"digest,omitempty"`
	UUID      string `json:"uuid,omitempty"`
}

type Problem struct {
	Code      string `json:"code"`
	Message   string `json:"message"`
	Retryable bool   `json:"retryable"`
}

type Response struct {
	RequestID  string   `json:"requestId"`
	Generation int64    `json:"generation"`
	ToolID     string   `json:"toolId"`
	Status     string   `json:"status"`
	Value      *Result  `json:"value"`
	Error      *Problem `json:"error"`
}

var validID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)

func failure(code string) *Problem {
	messages := map[string]string{
		"UNAVAILABLE":             "Tool unavailable",
		"INVALID_REQUEST":         "Invalid request",
		"HASH_INVALID_UTF8":       "Input is not valid UTF-8",
		"INPUT_LIMIT":             "Input exceeds 1 MiB",
		"UUID_RANDOM_UNAVAILABLE": "Secure random source unavailable",
	}
	return &Problem{Code: code, Message: messages[code]}
}

// Execute validates the binding request before calculating a result. UUID uses
// the system secure random source; executeWithReader makes that failure testable.
func Execute(r Request, ready bool) Response {
	return executeWithReader(r, ready, rand.Reader)
}

func executeWithReader(r Request, ready bool, reader io.Reader) Response {
	response := Response{Status: "rejected"}
	if !ready {
		response.Error = failure("UNAVAILABLE")
		return response
	}
	if !validID.MatchString(r.RequestID) || r.Generation < 1 || r.Generation > 1<<53-1 || r.ToolID != "hash" {
		response.Error = failure("INVALID_REQUEST")
		return response
	}
	response.RequestID, response.Generation, response.ToolID = r.RequestID, r.Generation, r.ToolID
	result, problem := calculate(r, reader)
	response.Value, response.Error = result, problem
	response.Status = "succeeded"
	if problem != nil {
		response.Status = "failed"
	}
	return response
}

func calculate(r Request, reader io.Reader) (*Result, *Problem) {
	if r.Operation == UUID {
		if r.Text != "" {
			return nil, failure("INVALID_REQUEST")
		}
		value, err := uuidV4(reader)
		if err != nil {
			return nil, failure("UUID_RANDOM_UNAVAILABLE")
		}
		return &Result{Operation: UUID, UUID: value}, nil
	}
	if r.Operation != MD5 && r.Operation != SHA256 {
		return nil, failure("INVALID_REQUEST")
	}
	if !utf8.ValidString(r.Text) {
		return nil, failure("HASH_INVALID_UTF8")
	}
	text := []byte(r.Text)
	if len(text) > limit {
		return nil, failure("INPUT_LIMIT")
	}
	if r.Operation == MD5 {
		digest := md5.Sum(text)
		return &Result{Operation: MD5, Algorithm: "MD5", Digest: hex.EncodeToString(digest[:])}, nil
	}
	digest := sha256.Sum256(text)
	return &Result{Operation: SHA256, Algorithm: "SHA-256", Digest: hex.EncodeToString(digest[:])}, nil
}

func uuidV4(reader io.Reader) (string, error) {
	var bytes [16]byte
	if _, err := io.ReadFull(reader, bytes[:]); err != nil {
		return "", err
	}
	bytes[6] = (bytes[6] & 0x0f) | 0x40
	bytes[8] = (bytes[8] & 0x3f) | 0x80
	encoded := hex.EncodeToString(bytes[:])
	return encoded[:8] + "-" + encoded[8:12] + "-" + encoded[12:16] + "-" + encoded[16:20] + "-" + encoded[20:], nil
}
