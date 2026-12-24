param(
    [Parameter(Mandatory)][string]$Pack,
    [Parameter(Mandatory)][string]$Scratch
)

$ErrorActionPreference = 'Stop'
$packDir = (Resolve-Path -LiteralPath $Pack).Path
$scratchDir = (New-Item -ItemType Directory -Force -Path $Scratch).FullName
$env:MW_STAGE_DIR = Join-Path $scratchDir 'stage'
$env:CARGO_TARGET_DIR = Join-Path $scratchDir 'cargo-target'
$env:MW_WEB_OUT_DIR = Join-Path $scratchDir 'desktop-dist'
$env:MW_GNU_LINK_SPECS = $null

Push-Location (Join-Path $PSScriptRoot '..')
try {
    node scripts/stage-pack.mjs $packDir desktop
    if ($LASTEXITCODE -ne 0) { throw 'Desktop pack staging failed' }

    $hostLine = rustc -vV | Where-Object { $_ -match '^host:' }
    if ($LASTEXITCODE -ne 0) { throw 'rustc version check failed' }
    if ($hostLine -eq 'host: x86_64-pc-windows-gnu') {
        $gcc = (Get-Command gcc.exe -CommandType Application | Select-Object -First 1).Source
        $specs = (& $gcc -dumpspecs) -join "`n"
        if ($LASTEXITCODE -ne 0) { throw 'GCC specs check failed' }
        $inject = '%{!shared:%:if-exists(default-manifest.o%s)}'
        $endfile = [regex]::Match($specs, '(?m)^\*endfile:\n([^\n]+)').Groups[1].Value
        if ($endfile.Contains($inject)) {
            $env:MW_GNU_LINK_SPECS = Join-Path $scratchDir 'tauri-link.specs'
            Set-Content -LiteralPath $env:MW_GNU_LINK_SPECS -Encoding ascii -Value (
                "*endfile:`n" + $endfile.Replace($inject, '') + "`n"
            )
        }
    }

    # The null values remove the development resource paths from the Tauri merge patch.
    $resources = @{ 'resources/pack' = $null; 'resources/replay' = $null; 'resources/g3' = $null; 'resources/research' = $null }
    $resources[(Join-Path $env:MW_STAGE_DIR 'desktop/pack')] = 'pack'
    $resources[(Join-Path $env:MW_STAGE_DIR 'desktop/replay')] = 'replay'
    $resources[(Join-Path $env:MW_STAGE_DIR 'desktop/g3')] = 'g3'
    $researchDir = Join-Path $env:MW_STAGE_DIR 'desktop/research'
    if (Test-Path -LiteralPath $researchDir -PathType Container) { $resources[$researchDir] = 'research' }
    $config = Join-Path $scratchDir 'tauri-build.json'
    @{
        build = @{ frontendDist = $env:MW_WEB_OUT_DIR }
        bundle = @{ resources = $resources }
    } | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $config

    npm.cmd run tauri -- build --ci --config $config
    if ($LASTEXITCODE -ne 0) { throw 'Tauri NSIS build failed' }
} finally {
    Pop-Location
}
