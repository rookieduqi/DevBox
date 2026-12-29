$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'env.ps1')
$env:GOPROXY = 'off'
Assert-FrontendDependencies

Push-Location $DevBoxRoot
try {
    # Enumerate only project-owned source roots. This avoids walking toolchains,
    # caches, evidence, dependencies, and reparse points before filtering.
    $goFiles = @(Get-ChildItem -LiteralPath $DevBoxRoot -File -Filter '*.go' -Force)
    foreach ($sourceDirectory in @('internal', 'pkg', 'cmd')) {
        $sourcePath = Join-Path $DevBoxRoot $sourceDirectory
        if (Test-Path -LiteralPath $sourcePath -PathType Container) {
            $goFiles += @(Get-ChildItem -LiteralPath $sourcePath -Recurse -File -Filter '*.go' -Force)
        }
    }
    if ($goFiles.Count -eq 0) {
        throw 'No project-owned Go files were found for gofmt.'
    }
    $formatted = @(& $DevBoxGofmt -l @($goFiles.FullName) 2>&1)
    $gofmtExit = $LASTEXITCODE
    if ($gofmtExit -ne 0) {
        Write-Error "gofmt failed with exit code ${gofmtExit}: $($formatted -join ' ')"
        exit $gofmtExit
    }
    if (-not [string]::IsNullOrWhiteSpace(($formatted -join ''))) {
        Write-Error "gofmt required for: $($formatted -join ', ')"
        exit 1
    }
    & $DevBoxGo run ./cmd/cataloggen -check
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    'Tool catalog is valid and toolCatalog.ts is current.'
    & $DevBoxGo vet ./...
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & $DevBoxGo mod verify
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & npm run typecheck --prefix $DevBoxFrontend
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & npm run build --prefix $DevBoxFrontend
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
finally {
    Pop-Location
}
