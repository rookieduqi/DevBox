$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'env.ps1')
$env:WAILS_DEV_ALLOWED_HOSTS = 'wails.localhost'
$env:GOPROXY = 'off'
Assert-FrontendDependencies

Push-Location $DevBoxRoot
try {
    & $DevBoxWails dev
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }
}
finally {
    Pop-Location
}
