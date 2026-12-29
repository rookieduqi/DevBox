param([Parameter(Mandatory)][string]$Run)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\..\..\scripts\env.ps1"
$env:GOPROXY = 'off'
$env:GOTELEMETRY = 'off'
$Run = (Resolve-Path -LiteralPath $Run).Path
if ((Split-Path $Run -Parent) -ne "$DevBoxRoot\.tools\t013" -or
    (Split-Path $Run -Leaf) -notmatch '^webview-[a-zA-Z0-9]+$') { throw 'Expected TC-013 test directory' }
$env:TEMP = $Run
$env:TMP = $Run
Copy-Item -LiteralPath "$PSScriptRoot\testdata\host.go" -Destination "$Run\host.go"
Set-Location -LiteralPath $DevBoxRoot
# The loader clears WEBVIEW2_* at startup. Instrument a disposable copy of the pinned host.
$module = "$env:GOMODCACHE\github.com\wailsapp\wails\v2@v2.17.3"
$copy = "$Run\wails"
New-Item -ItemType Directory -Path $copy | Out-Null
foreach ($item in 'internal','pkg','go.mod','go.sum','LICENSE','wails.go') {
    Copy-Item -Recurse -LiteralPath "$module\$item" -Destination $copy
}
$source = "$copy\internal\frontend\desktop\windows\frontend.go"
$code = Get-Content -Raw -LiteralPath $source -Encoding utf8
$point = 'chromium.Embed(f.mainWindow.Handle())'
if (!$code.Contains($point)) { throw 'Unexpected Wails version' }
$argsLine = 'chromium.AdditionalBrowserArgs = append(chromium.AdditionalBrowserArgs, "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", "--disable-background-networking")'
$code.Replace($point, $argsLine + [Environment]::NewLine + $point) | Set-Content "$Run\diagnostic.go" -Encoding utf8NoBOM
@{Replace=@{$source="$Run\diagnostic.go"}} | ConvertTo-Json | Set-Content "$Run\overlay.json" -Encoding utf8NoBOM
Copy-Item go.mod "$Run\test.mod"
Copy-Item go.sum "$Run\test.sum"
& $DevBoxGo mod edit "-modfile=$Run\test.mod" "-replace=github.com/wailsapp/wails/v2=$copy"
if ($LASTEXITCODE) { exit $LASTEXITCODE }
& $DevBoxGo build "-modfile=$Run\test.mod" -overlay "$Run\overlay.json" -tags 'desktop,wv2runtime.error,production' -ldflags '-s -w -H windowsgui' -o "$Run\DiffTest.exe" "$Run\host.go"
exit $LASTEXITCODE
