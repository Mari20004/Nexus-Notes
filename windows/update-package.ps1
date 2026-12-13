param(
    [Parameter(Mandatory=$true)][string]$BaseMsi,
    [string]$Target = 'Nexus Notes.exe',
    [string]$OutputDirectory = 'release'
)
$ErrorActionPreference = 'Stop'
$basePath = (Resolve-Path -LiteralPath $BaseMsi).Path
$targetPath = (Resolve-Path -LiteralPath $Target).Path
$outputPath = (New-Item -ItemType Directory -Force -Path $OutputDirectory).FullName
$stage = Join-Path ([IO.Path]::GetTempPath()) ('nexus-patch-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $stage | Out-Null
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$tool = Join-Path $stage 'BuildDelta.exe'
$cabinet = Join-Path $stage 'app.cab'
$source = Join-Path $stage 'NexusExe'
$delta = Join-Path $stage 'patch.bin'
$hashes = Join-Path $stage 'hashes.txt'
Push-Location -LiteralPath $PSScriptRoot
try {
    & $compiler /nologo /target:exe /platform:x64 /optimize+ "/out:$tool" BuildDelta.cs Delta.cs
    if ($LASTEXITCODE -ne 0) { throw 'Cannot compile delta packager' }
    & $tool cabinet $basePath $cabinet
    if ($LASTEXITCODE -ne 0) { throw 'Cannot extract cabinet from base MSI' }
    & expand.exe $cabinet $source | Out-Null
    if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $source)) { throw 'Cannot extract base executable' }
    $baseVersion = [Reflection.AssemblyName]::GetAssemblyName($source).Version
    $targetVersion = [Reflection.AssemblyName]::GetAssemblyName($targetPath).Version
    if ($baseVersion -ge $targetVersion) { throw 'Update target must be newer than the base executable' }
    & $tool $source $targetPath $stage
    if ($LASTEXITCODE -ne 0) { throw 'Cannot create or verify delta' }
    $output = Join-Path $outputPath ('Nexus-Notes-Update-from-'+$baseVersion.ToString(3)+'-x64.exe')
    & $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /win32icon:Nexus.ico /reference:System.Windows.Forms.dll "/resource:$delta,delta" "/resource:$hashes,hashes" "/out:$output" Updater.cs Delta.cs
    if ($LASTEXITCODE -ne 0) { throw 'Cannot build updater' }
    if ((Get-Item -LiteralPath $output).Length -ge (Get-Item -LiteralPath $targetPath).Length) {
        [IO.File]::Delete($output)
        throw 'Updater must be smaller than the full executable'
    }
    Get-Item -LiteralPath $output
} finally {
    Pop-Location
    foreach ($path in @($tool,$cabinet,$source,$delta,$hashes)) { [IO.File]::Delete($path) }
    [IO.Directory]::Delete($stage)
}
