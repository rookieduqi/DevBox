$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'env.ps1')
$env:GOPROXY = 'off'
Assert-FrontendDependencies

Push-Location $DevBoxRoot
try {
    & $DevBoxWails build -webview2 error
    if ($LASTEXITCODE -ne 0) {
        exit $LASTEXITCODE
    }
}
finally {
    Pop-Location
}
