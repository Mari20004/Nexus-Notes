param([string]$OutputName = 'Nexus Notes.exe')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path $PSScriptRoot -Parent)
node scripts/build.mjs
if ($LASTEXITCODE -ne 0) { throw 'Web build failed' }
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = Join-Path ([IO.Path]::GetTempPath()) ([IO.Path]::GetRandomFileName())
try {
    [IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $PWD 'dist'), $archive)
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    & $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /win32icon:windows\Nexus.ico /reference:System.IO.Compression.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/resource:$archive,site" /resource:windows\WebView2Loader.dll,loader "/out:$OutputName" windows\Nexus.cs
    if ($LASTEXITCODE -ne 0) { throw 'Windows build failed' }
} finally {
    [IO.File]::Delete($archive)
}
