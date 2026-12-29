param(
    [switch]$Race
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'env.ps1')
$env:GOPROXY = 'off'
Assert-FrontendDependencies

Push-Location $DevBoxRoot
try {
    & $DevBoxGo test -count=1 ./...
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    if ($Race) {
        & $DevBoxGo test -race -count=1 ./...
        if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    }
    npm run test:unit --prefix (Join-Path $DevBoxRoot 'frontend')
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
finally {
    Pop-Location
}
