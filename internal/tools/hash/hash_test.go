package hash

import (
	"bytes"
	"strings"
	"testing"
)

func request(operation, text string) Request {
	return Request{RequestID: "request_1", Generation: 1, ToolID: "hash", Operation: operation, Text: text}
}

func TestDigestVectorsAndExactInput(t *testing.T) {
	md5Result, problem := calculate(request(MD5, "abc"), bytes.NewReader(nil))
	if problem != nil || md5Result.Algorithm != "MD5" || md5Result.Digest != "900150983cd24fb0d6963f7d28e17f72" {
		t.Fatalf("unexpected md5 result: %#v %#v", md5Result, problem)
	}
	shaResult, problem := calculate(request(SHA256, "abc"), bytes.NewReader(nil))
	if problem != nil || shaResult.Algorithm != "SHA-256" || shaResult.Digest != "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" {
		t.Fatalf("unexpected sha result: %#v %#v", shaResult, problem)
	}
	empty, problem := calculate(request(MD5, ""), bytes.NewReader(nil))
	if problem != nil || empty.Digest != "d41d8cd98f00b204e9800998ecf8427e" {
		t.Fatalf("unexpected empty digest: %#v %#v", empty, problem)
	}
	withSpace, _ := calculate(request(SHA256, "abc "), bytes.NewReader(nil))
	withNewline, _ := calculate(request(SHA256, "abc\n"), bytes.NewReader(nil))
	if withSpace.Digest == shaResult.Digest || withNewline.Digest == shaResult.Digest || withSpace.Digest == withNewline.Digest {
		t.Fatal("digest silently changed or trimmed input")
	}
}

func TestDigestValidation(t *testing.T) {
	if _, problem := calculate(request("unknown", "abc"), bytes.NewReader(nil)); problem == nil || problem.Code != "INVALID_REQUEST" {
		t.Fatal("unknown operation accepted")
	}
	if _, problem := calculate(request(MD5, strings.Repeat("a", limit+1)), bytes.NewReader(nil)); problem == nil || problem.Code != "INPUT_LIMIT" {
		t.Fatal("oversized input accepted")
	}
	if _, problem := calculate(request(MD5, string([]byte{0xff})), bytes.NewReader(nil)); problem == nil || problem.Code != "HASH_INVALID_UTF8" {
		t.Fatal("invalid UTF-8 accepted")
	}
}

func TestUUIDV4BitsAndRandomFailure(t *testing.T) {
	raw := bytes.Repeat([]byte{0xff}, 16)
	result, problem := calculate(request(UUID, ""), bytes.NewReader(raw))
	if problem != nil || result.UUID != "ffffffff-ffff-4fff-bfff-ffffffffffff" {
		t.Fatalf("unexpected uuid: %#v %#v", result, problem)
	}
	if _, problem := calculate(request(UUID, ""), bytes.NewReader([]byte{1})); problem == nil || problem.Code != "UUID_RANDOM_UNAVAILABLE" {
		t.Fatal("random failure not reported")
	}
	if _, problem := calculate(request(UUID, "input"), bytes.NewReader(raw)); problem == nil || problem.Code != "INVALID_REQUEST" {
		t.Fatal("uuid accepted text input")
	}
}

func TestExecuteReadinessAndIdentity(t *testing.T) {
	if response := Execute(request(MD5, "abc"), false); response.Status != "rejected" || response.Error.Code != "UNAVAILABLE" {
		t.Fatal("readiness guard failed")
	}
	bad := request(MD5, "abc")
	bad.ToolID = "json"
	if response := Execute(bad, true); response.Status != "rejected" || response.Error.Code != "INVALID_REQUEST" {
		t.Fatal("identity guard failed")
	}
}
