param(
    [switch]$AllowNetwork,
    [switch]$PrepareWails
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'env.ps1') -SkipWailsCheck -SkipToolchainCheck

if (-not $AllowNetwork) {
    throw 'bootstrap.ps1 prepares dependencies and may access approved registries. Re-run with -AllowNetwork after authorization.'
}

$env:GOPROXY = 'https://proxy.golang.org,direct'
$env:GOTOOLCHAIN = $DevBoxToolchainVersion

$goVersion = (& $DevBoxGo version 2>&1 | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $goVersion -notmatch [regex]::Escape($DevBoxToolchainVersion)) {
    throw "Unable to prepare Go $DevBoxToolchainVersion`: $goVersion"
}

if (-not (Test-Path -LiteralPath (Join-Path $DevBoxFrontend 'package-lock.json') -PathType Leaf)) {
    throw 'frontend/package-lock.json is missing.'
}

Push-Location $DevBoxRoot
try {
    & $DevBoxGo mod download
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    if ($PrepareWails) {
        & $DevBoxGo install 'github.com/wailsapp/wails/v2/cmd/wails@v2.17.3'
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }

    if (-not (Test-Path -LiteralPath $DevBoxWails -PathType Leaf)) {
        throw "Project-local Wails CLI is missing at $DevBoxWails. Re-run with -PrepareWails or prepare it from approved Wails v2.17.3 source."
    }

    & npm ci --no-audit --no-fund --prefix $DevBoxFrontend
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
finally {
    Pop-Location
}
