param(
    [switch]$SkipWailsCheck,
    [switch]$SkipToolchainCheck
)

$DevBoxRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$DevBoxFrontend = Join-Path $DevBoxRoot 'frontend'
$DevBoxNodeModules = Join-Path $DevBoxFrontend 'node_modules'
$env:GOPATH = Join-Path $DevBoxRoot '.tools\gopath'
$env:GOMODCACHE = Join-Path $DevBoxRoot '.tools\gomodcache'
$env:GOCACHE = Join-Path $DevBoxRoot '.tools\gocache'
$env:GOBIN = Join-Path $DevBoxRoot '.tools\bin'
$DevBoxToolchainVersion = 'go1.26.12'
$DevBoxGoOS = if ($IsWindows -or $env:OS -eq 'Windows_NT') { 'windows' } elseif ($IsMacOS) { 'darwin' } else { 'linux' }
$DevBoxArchitecture = switch ([System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()) {
    'X64' { 'amd64' }
    'Arm64' { 'arm64' }
    default { throw "Unsupported host architecture: $([System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture)" }
}
$DevBoxToolchainRoot = Join-Path $env:GOMODCACHE "golang.org\toolchain@v0.0.1-$DevBoxToolchainVersion.$DevBoxGoOS-$DevBoxArchitecture"
$DevBoxGoExecutable = if ($DevBoxGoOS -eq 'windows') { 'go.exe' } else { 'go' }
$DevBoxGofmtExecutable = if ($DevBoxGoOS -eq 'windows') { 'gofmt.exe' } else { 'gofmt' }
$DevBoxGo = Join-Path $DevBoxToolchainRoot "bin\$DevBoxGoExecutable"
$DevBoxGofmt = Join-Path $DevBoxToolchainRoot "bin\$DevBoxGofmtExecutable"
$DevBoxWails = Join-Path $env:GOBIN 'wails.exe'

if (-not $SkipToolchainCheck -and -not (Test-Path -LiteralPath $DevBoxGo -PathType Leaf)) {
    throw "Project-local Go $DevBoxToolchainVersion is not prepared at $DevBoxGo. Run scripts\bootstrap.ps1 -AllowNetwork."
}
if (-not $SkipToolchainCheck -and -not (Test-Path -LiteralPath $DevBoxGofmt -PathType Leaf)) {
    throw "Project-local gofmt $DevBoxToolchainVersion is missing at $DevBoxGofmt. Run scripts\bootstrap.ps1 -AllowNetwork."
}
if (-not $SkipWailsCheck -and -not (Test-Path -LiteralPath $DevBoxWails -PathType Leaf)) {
    throw "Project-local Wails CLI not found: $DevBoxWails"
}

if (Test-Path -LiteralPath $DevBoxToolchainRoot -PathType Container) {
    $env:PATH = "$(Split-Path -Parent $DevBoxGo);$env:GOBIN;$env:PATH"
    $env:GOTOOLCHAIN = 'local'
} elseif ($SkipToolchainCheck) {
    $env:GOTOOLCHAIN = $DevBoxToolchainVersion
}

function Assert-FrontendDependencies {
    if (-not (Test-Path -LiteralPath $DevBoxNodeModules -PathType Container)) {
        throw "Frontend dependencies are missing. Run scripts\bootstrap.ps1 first; ordinary commands never run npm install."
    }
}
