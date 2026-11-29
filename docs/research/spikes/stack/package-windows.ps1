param(
    [Parameter(Mandatory)]
    [ValidateSet("tauri", "slint", "electron")]
    [string]$Candidate,
    [string]$Nsis = (Join-Path $env:LOCALAPPDATA "tauri\NSIS\makensis.exe")
)

$ErrorActionPreference = "Stop"
$spikeRoot = $PSScriptRoot
$out = Join-Path $spikeRoot "out"
$payload = Join-Path $out "payload\$Candidate"
$installers = Join-Path $out "installers"
$installed = Join-Path $out "installed\$Candidate"
$installer = Join-Path $installers "$Candidate.exe"
$appName = "MW $Candidate Spike"
$exeName = "mw-$Candidate-spike.exe"
if (Test-Path -LiteralPath $installed) {
    throw "Choose a fresh output directory before reinstalling this spike."
}
New-Item -Path $installers -ItemType Directory -Force | Out-Null

if ($Candidate -eq "tauri") {
    $nsisOut = Join-Path $spikeRoot "tauri\src-tauri\target\release\bundle\nsis"
    $bundles = @(Get-ChildItem -LiteralPath $nsisOut -Filter "*-setup.exe" -File)
    if ($bundles.Count -ne 1) { throw "Expected one Tauri bundle." }
    Copy-Item -LiteralPath $bundles[0].FullName -Destination $installer
} else {
    New-Item -Path $payload -ItemType Directory -Force | Out-Null
    if ($Candidate -eq "slint") {
        Copy-Item -LiteralPath (Join-Path $spikeRoot "slint\target\release\$exeName") -Destination $payload
    } else {
        $electron = Join-Path $spikeRoot "electron"
        Get-ChildItem -LiteralPath (Join-Path $electron "node_modules\electron\dist") |
            Copy-Item -Destination $payload -Recurse
        Rename-Item -LiteralPath (Join-Path $payload "electron.exe") -NewName $exeName
        $app = Join-Path $payload "resources\app"
        New-Item -Path $app -ItemType Directory -Force | Out-Null
        Copy-Item -LiteralPath (Join-Path $electron "main.cjs"), (Join-Path $electron "package.json") -Destination $app
        Copy-Item -LiteralPath (Join-Path $spikeRoot "web") -Destination $app -Recurse
    }
    # Delete only files explicitly packaged, even when /D was supplied.
    $commands = foreach ($file in Get-ChildItem -LiteralPath $payload -File -Recurse) {
        'Delete "$INSTDIR\' + [IO.Path]::GetRelativePath($payload, $file.FullName) + '"'
    }
    $commands += foreach ($folder in Get-ChildItem -LiteralPath $payload -Directory -Recurse | Sort-Object { -$_.FullName.Length }) {
        'RMDir "$INSTDIR\' + [IO.Path]::GetRelativePath($payload, $folder.FullName) + '"'
    }
    $deleteList = Join-Path $out "uninstall-$Candidate.nsh"
    $commands | Set-Content -LiteralPath $deleteList -Encoding utf8
    & $Nsis "/V2" "/DAPPNAME=$appName" "/DOUTFILE=$installer" "/DPAYLOAD=$payload" "/DDELETELIST=$deleteList" (Join-Path $spikeRoot "installer.nsi")
    if ($LASTEXITCODE -ne 0) { throw "makensis exited $LASTEXITCODE." }
}

# NSIS requires the unquoted /D parameter to be last, including when it contains spaces.
$process = Start-Process -FilePath $installer -ArgumentList "/S /D=$installed" -Wait -PassThru -WindowStyle Hidden
if ($process.ExitCode -ne 0 -or -not (Test-Path -LiteralPath (Join-Path $installed $exeName))) {
    throw "Installation failed. Exit code $($process.ExitCode)."
}
