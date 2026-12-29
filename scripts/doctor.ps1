$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'env.ps1')

Push-Location $DevBoxRoot
try {
    $goVersion = (& $DevBoxGo version 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0 -or $goVersion -notmatch 'go1\.26\.12') {
        throw "Expected Go 1.26.12 selected by GOTOOLCHAIN, got: $goVersion"
    }
    $goVersion
    $wailsVersion = (& $DevBoxWails version | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if ($wailsVersion -notmatch '2\.17\.3') {
        throw "Unexpected Wails CLI version. Expected v2.17.3, got: $wailsVersion"
    }
    "Wails CLI: $wailsVersion"
    $nodeVersion = (node --version 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { throw "Node.js unavailable: $nodeVersion" }
    $npmVersion = (npm --version 2>&1 | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { throw "npm unavailable: $npmVersion" }
    $nodeVersion
    $npmVersion
    if (-not (Test-Path -LiteralPath (Join-Path $DevBoxRoot 'frontend\package-lock.json') -PathType Leaf)) {
        throw 'frontend/package-lock.json is missing.'
    }
    $webview = Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}' -ErrorAction SilentlyContinue
    if ($null -eq $webview -or [string]::IsNullOrWhiteSpace($webview.pv)) {
        throw 'WebView2 Runtime is not installed.'
    }
    "WebView2 Runtime: $($webview.pv)"
}
finally {
    Pop-Location
}
