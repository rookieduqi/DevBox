# DevBox

DevBox is a local-first desktop application built with Wails v2, Go, Vue 3 and TypeScript. The current build provides JSON formatting, minification and validation through a shared CodeMirror 6 editor, plus bidirectional Unix timestamp conversion.

## Prerequisites

- Windows WebView2 Runtime
- Project-local Wails CLI v2.17.3
- Go 1.26.12 toolchain (the repository uses Go's toolchain selection without changing the system Go)
- Node.js 24 LTS and npm

The current development machine is Windows 10 Enterprise LTSC. Windows 11 and macOS 14+ remain separate target-platform validation environments.

## Commands

Use the project-local scripts from the repository root in PowerShell. Dependency preparation is explicit; the daily commands do not install packages:

```powershell
& .\scripts\doctor.ps1
& .\scripts\bootstrap.ps1 -AllowNetwork
# Only when the project-local Wails CLI is missing, after approval:
# & .\scripts\bootstrap.ps1 -AllowNetwork -PrepareWails
& .\scripts\dev.ps1
& .\scripts\check.ps1
& .\scripts\test.ps1
& .\scripts\build.ps1
& .\scripts\verify.ps1
```

The scripts resolve the prepared project-local Go 1.26.12 binary and caches without changing global environment variables. The production build invokes `wails build -webview2 error`; a missing WebView2 runtime is an explicit environment error and never triggers a download. The production executable is written to `build/bin/DevBox.exe`.

`scripts/bootstrap.ps1 -AllowNetwork` is the only dependency preparation entry point. It selects Go 1.26.12, runs `go mod download`, verifies Wails v2.17.3 (or installs it to `.tools/bin` with the explicit `-PrepareWails` switch), and runs `npm ci --no-audit --no-fund` against the committed `frontend/package-lock.json`. Wails v2 skips frontend installation because `frontend:install` is empty in `wails.json`; ordinary dev/check/test/build commands fail clearly when `node_modules` is absent instead of accessing the network.

`scripts/env.ps1` resolves exact Go/gofmt binaries under `.tools/gomodcache`, sets process-local caches and uses `GOTOOLCHAIN=local` for daily commands. Daily scripts set `GOPROXY=off`; only the explicit bootstrap command may use approved registries. `scripts/check.ps1` checks only project-owned Go files in the root, `internal/`, `pkg/` and `cmd/` without walking toolchains, dependencies, evidence or build output, then checks catalog consistency and runs `go vet`, `go mod verify`, frontend typecheck and frontend build. `scripts/test.ps1 -Race` is optional and reports the local race-detector result. `scripts/verify.ps1` runs doctor, check, test and production build in sequence and returns the first failure code.

## T005 catalog and navigation

[The source catalog](internal/tools/catalog/catalog.json) supplies the Go embed and the generated TypeScript snapshot. Run these commands from the repository root in a dedicated PowerShell session with dependencies already prepared.

```powershell
. .\scripts\env.ps1
$env:GOPROXY = 'off'
& $DevBoxGo run ./cmd/cataloggen -check
# Only after editing the catalog, refresh the snapshot explicitly.
& $DevBoxGo run ./cmd/cataloggen
# Only after Go binding changes, regenerate the Wails bindings.
& $DevBoxWails generate module -nocolour
```

The read-only check validates the catalog and fails on a missing or stale snapshot. The normal check script never regenerates it. The current M1 scope contains only `json` and `timestamp`. Both tools have static pages and `implemented=true` after T009. Catalog readiness alone cannot grant business access. The shell validates the local Wails response against the snapshot before showing any entry. If validation fails, it stays on Home and displays an error.

Routes are internal IDs held in memory. Restarting opens Home. External deep links and browser navigation are unsupported. [TC-005 results](evidence/20261223-win10-t005/TC-005/steps.md) include the routing tests with synthetic pages and separate production EXE checks.

## Timestamp conversion

Select seconds or milliseconds explicitly. The default is the system time zone resolved at launch. UTC, UTC+08:00 and signed offsets from -12:00 to +14:00 are available. Enter an integer or a date such as `1970-01-01 08:00:01.123`. With UTC+08:00 and milliseconds selected, that date converts to `1123`. Nonexistent local times fail. For a repeated wall time, select one of the two offsets to finish. Restart after a system time zone change.

Windows uses a read-only zone key lookup and an offline mapping from the locked Go SDK. When rules are unavailable, choose an explicit offset or UTC. See [TC-009](evidence/20261223-win10-t009/TC-009/steps.md) for the platform assumptions and tests.

## Theme and sidebar preferences

Use the header button to switch between light and dark without leaving the current tool. Open Settings from the sidebar or press Ctrl+, to change the theme and desktop sidebar preference. Like other page changes, entering Settings clears the previous tool's input and result. Narrow windows use a temporary drawer.

The app stores these preferences in `DevBox/config.json` under the user configuration directory. Only one instance can write at a time. If a write fails, the current window stays usable and offers a retry. A corrupt primary file falls back to the last valid backup, then to light mode with an expanded sidebar. See [TC-004 evidence](evidence/20261224-win10-t004/TC-004/steps.md).

## Tool search and collections

Press Ctrl+K (Cmd+K on macOS keyboards) or use the search button. Search by tool name, English alias or keyword. Arrow keys select a match, Enter opens it and Escape returns focus. Star a tool on Home or in the toolbar. Favorites persist locally. Recent lists tools opened in the current window, most recent first. Clear the list on Home, Recent or Settings. See the [TC-006 report](evidence/20261225-win10-t006/TC-006/steps.md).

## Text comparison (T013)

The line comparison component uses a local Worker and two editable CodeMirror panes. The production catalog keeps T010 through T013 disabled pending owner review. Only JSON and timestamp conversion are available as tools. See the [TC-013 verification report](evidence/20261229-win10-t013/TC-013/steps.md) for separate Chrome, WebView2 and production checks.

## Interface review

Run `build/bin/DevBox.exe`. Home and the sidebar each offer JSON and timestamp conversion. Open JSON and paste text. Use Ctrl+Enter to format with two spaces, or select minify or validate. Each side has a 4 MiB UTF-8 limit. Depth is limited to 256. Validation returns a verdict only. Clear or leave the page to discard its text. Collapse the sidebar with Ctrl+B, narrow the window to a client width of 760 px or less, then open the drawer. The labels should be readable. Tab and Shift+Tab stay inside the drawer. Esc, the backdrop, Home and the close button each restore focus to the header button. Widen the window to recover the previous desktop preference.

The [review checklist](HANDOFF.md), [TC-003 evidence](evidence/20261223-win10-t003-final/TC-003/steps.md), [TC-005 evidence](evidence/20261223-win10-t005/TC-005/steps.md), and [TC-007 evidence](evidence/20261223-win10-t007/TC-007/steps.md) distinguish native WebView2 results from browser and jsdom tests. The [long-content fixture](tests/fixtures/t003-scroll.js) runs only in a disposable browser page. The owner conditionally accepted T003 with its manual checks deferred to G01, accepted T005 after review, and authorized the combined T007 fixes and T008 implementation. See [editor retests](evidence/20261223-win10-t008/TC-007/steps.md) and [JSON results](evidence/20261223-win10-t008/TC-008/steps.md). The owner subsequently authorized T009. T007, T008 and T009 await acceptance. T004 was implemented ahead of the combined owner review. G01 remains open. T006 subsequently reached owner review. The current tools are JSON and timestamp conversion.

## Common Issues

- `wails` not found: run the authorized project bootstrap that installs v2.17.3 into `.tools/bin`; do not add it to system PATH.
- Go version mismatch: invoke the scripts so Go selects the project toolchain declared in `go.mod`.
- `wails.localhost` rejected in dev mode: use `scripts/dev.ps1`, which sets the exact local host allow-list.
- WebView2 missing: install the approved WebView2 Runtime through the environment owner; DevBox reports the error and does not download it.
