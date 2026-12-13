param([string]$OutputDirectory = 'release')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
$destination = (New-Item -ItemType Directory -Force -Path $OutputDirectory).FullName
& ./windows/build.ps1
$stage = Join-Path ([IO.Path]::GetTempPath()) ([IO.Path]::GetRandomFileName())
New-Item -ItemType Directory -Path $stage | Out-Null
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$tool = Join-Path $stage 'Package.exe'
$cabinet = Join-Path $stage 'app.cab'
$package = Join-Path $stage 'Nexus-Notes-Setup-x64.msi'
try {
    & $compiler /nologo /target:exe /platform:x64 /reference:Microsoft.CSharp.dll "/out:$tool" windows\Package.cs
    if ($LASTEXITCODE -ne 0) { throw 'Cannot compile MSI packager' }
    Copy-Item -LiteralPath 'Nexus Notes.exe' -Destination (Join-Path $stage 'NexusExe')
    Push-Location $stage
    try {
        & makecab.exe /D CompressionType=MSZIP NexusExe app.cab | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Cannot create cabinet' }
    } finally { Pop-Location }
    & $tool $package $cabinet
    if ($LASTEXITCODE -ne 0) { throw 'Cannot create MSI' }
    Copy-Item -LiteralPath $package -Destination $destination
    $checksum = (Get-FileHash -LiteralPath $package -Algorithm SHA256).Hash.ToLowerInvariant()
    "$checksum  Nexus-Notes-Setup-x64.msi" | Set-Content -Encoding ASCII (Join-Path $destination 'SHA256SUMS.txt')
} finally {
    foreach ($file in @('NexusExe','app.cab','Package.exe','Nexus-Notes-Setup-x64.msi')) {
        [IO.File]::Delete((Join-Path $stage $file))
    }
    [IO.Directory]::Delete($stage)
}
