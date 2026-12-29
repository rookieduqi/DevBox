// Offline sizing experiment only. Print counts, never a payload or callback ID.
package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"text/template"

	"DevBox/internal/jsonjob"
	"DevBox/internal/tools/jsonfmt"
)

func main() {
	for _, c := range []struct{ name, unit string }{
		{"long", "x"}, {"multi", " "}, {"escaped", `<>&\"\\\n\t中😀`}, {"html", "<"}, {"output", "a"},
	} {
		body := strings.Repeat(c.unit, (jsonfmt.Limit-2)/len(c.unit))
		text := `"` + body + strings.Repeat("a", jsonfmt.Limit-2-len(body)) + `"`
		op := "minify"
		if c.name == "multi" {
			text = "0" + strings.Repeat(" ", 126) + "\n" + strings.Repeat(strings.Repeat(" ", 127)+"\n", 32767)
		}
		if c.name == "output" {
			text = `["` + strings.Repeat("a", jsonfmt.Limit-8) + `"]`
			op = "format"
		}
		request := jsonjob.Request{ToolID: "json", RequestID: strings.Repeat("a", 32), Generation: 100, Payload: jsonfmt.Payload{Operation: op, Indent: 2, Text: text}}
		result, err := jsonfmt.Execute(context.Background(), request.Payload)
		if err != nil {
			panic(err.Code)
		}
		var buf bytes.Buffer
		enc := json.NewEncoder(&buf)
		enc.SetEscapeHTML(false)
		if err := enc.Encode(struct {
			Name       string            `json:"name"`
			Args       []jsonjob.Request `json:"args"`
			CallbackID string            `json:"callbackID"`
		}{"main.App.StartJson", []jsonjob.Request{request}, "main.App.StartJson-1234567890"}); err != nil {
			panic(err)
		}
		// Encoder's trailing LF exactly offsets the 1-byte call prefix.
		done := jsonjob.Completion{Receipt: jsonjob.Receipt{RequestID: request.RequestID, ToolID: "json", Generation: 100, OperationID: strings.Repeat("x", 26), Status: "succeeded"}, Result: result}
		data, marshalErr := json.Marshal(struct {
			Name string               `json:"name"`
			Data []jsonjob.Completion `json:"data"`
		}{"devbox:json-completed", []jsonjob.Completion{done}})
		if marshalErr != nil {
			panic(marshalErr)
		}
		js := len(template.JSEscapeString(string(data))) + len("window.wails.EventsNotify('');")
		fmt.Printf("%s input=%d output=%d requestApprox=%d eventApprox=%d escapedScriptApprox=%d\n", c.name, result.InputBytes, result.OutputBytes, buf.Len(), len(data), js)
	}
}
