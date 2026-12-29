param([switch]$Preview,[switch]$NewYork)
$ErrorActionPreference='Stop'
. "$PSScriptRoot\..\..\scripts\env.ps1"
$env:GOPROXY='off'
$root="$DevBoxRoot\.tools\t006"
$src="$env:GOMODCACHE\github.com\wailsapp\wails\v2@v2.17.3\internal\frontend\desktop\windows\frontend.go"
$module="$env:GOMODCACHE\github.com\wailsapp\wails\v2@v2.17.3"
$hostCopy="$root\testhost"
if (!(Test-Path "$hostCopy\wails.go")){
 New-Item -ItemType Directory -Force -Path $hostCopy | Out-Null
 foreach($item in 'internal','pkg','go.mod','go.sum','LICENSE','wails.go'){Copy-Item -Recurse -Force -LiteralPath "$module\$item" -Destination $hostCopy}
}
$overlay="$root\diagnostic.go"
# Test-only, read-only Go overlays. The production build never loads them.
$needle='chromium.Embed(f.mainWindow.Handle())'
$content=Get-Content -LiteralPath $src -Raw -Encoding utf8
if(!$content.Contains($needle)) {throw 'Unexpected host version'}
$insert=@'
chromium.DataPath = os.Getenv("DEVBOX_TEST_PROFILE")
chromium.AdditionalBrowserArgs = append(chromium.AdditionalBrowserArgs, "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", "--disable-background-networking")
'@
if(!$content.Contains('"os"')) { $content=$content.Replace('import (',"import (`n `"os`"") }
$content.Replace($needle,$insert+"`n"+$needle) | Set-Content -LiteralPath $overlay -Encoding utf8NoBOM
$copyFile="$hostCopy\internal\frontend\desktop\windows\frontend.go"
$files=@{$copyFile=$overlay}
if ($Preview){Set-Location "$root\preview"}else{Set-Location $DevBoxRoot}
if ($NewYork) {
 # Inject only the local zone for a controlled DST test, never edit the OS or project sources.
 $original=(Resolve-Path 'internal/tools/clock/local_windows.go').Path
 $fixture="$root\ny_windows.go"
 $source=Get-Content -Raw -LiteralPath $original
 if (!$source.Contains('func SystemLocation()')) { throw 'Unknown resolver' }
 $source.Replace('func SystemLocation()', 'func systemDefault()') + @'
func SystemLocation() *time.Location {
 return windowsLocation("Eastern Standard Time")
}
'@ | Set-Content -LiteralPath $fixture -Encoding utf8NoBOM
 $files[$original]=$fixture
}
@{Replace=$files} | ConvertTo-Json | Set-Content "$root\diagnostic.json" -Encoding utf8NoBOM
Copy-Item go.mod "$root\diagnostic.mod" -Force
Copy-Item go.sum "$root\diagnostic.sum" -Force
& $DevBoxGo mod edit "-modfile=$root\diagnostic.mod" "-replace=github.com/wailsapp/wails/v2=$hostCopy"
if ($LASTEXITCODE){exit $LASTEXITCODE}
& $DevBoxGo build "-modfile=$root\diagnostic.mod" -overlay "$root\diagnostic.json" -tags 'desktop,production' -ldflags '-s -w -H windowsgui' -o "$root\WebViewTest.exe" .
exit $LASTEXITCODE
