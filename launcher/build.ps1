[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$cscCandidates = @(
    (Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'),
    (Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe')
)
$csc = $null
foreach ($candidate in $cscCandidates) {
    if (Test-Path -LiteralPath $candidate) {
        $csc = $candidate
        break
    }
}
if (-not $csc) {
    throw 'csc.exe (.NET Framework 4.8) was not found.'
}

$icon = Join-Path $PSScriptRoot 'app-icon.ico'
$manifest = Join-Path $PSScriptRoot 'app.manifest'
$source = Join-Path $PSScriptRoot 'AiInterviewLauncher.cs'
$logo = Join-Path $root 'public\brand\intergauge-logo.jpg'

if (-not (Test-Path -LiteralPath $logo)) {
    throw 'public/brand/intergauge-logo.jpg was not found.'
}

& (Join-Path $PSScriptRoot 'make-icon.ps1')
if ($LASTEXITCODE -ne 0) {
    throw 'Icon generation failed.'
}

$exeName = 'AI' +
    [char]0x6A21 + [char]0x62DF + [char]0x9762 + [char]0x8BD5 +
    [char]0x542F + [char]0x52A8 + [char]0x5668 + '.exe'
$output = Join-Path $root $exeName
$tempExe = Join-Path $env:TEMP ('AiInterviewLauncher_' + [guid]::NewGuid().ToString('N') + '.exe')

try {
    $arguments = @(
        '/nologo',
        '/target:winexe',
        '/platform:anycpu',
        '/optimize+',
        '/codepage:65001',
        ('/win32icon:' + $icon),
        ('/win32manifest:' + $manifest),
        ('/resource:' + $logo + ',InterGaugeLogo.jpg'),
        '/reference:System.dll',
        '/reference:System.Core.dll',
        '/reference:System.Drawing.dll',
        '/reference:System.Windows.Forms.dll',
        ('/out:' + $tempExe),
        $source
    )

    & $csc @arguments
    if ($LASTEXITCODE -ne 0) {
        throw 'Launcher compilation failed.'
    }

    Copy-Item -LiteralPath $tempExe -Destination $output -Force
    Write-Output ('Built launcher: ' + $output)
}
finally {
    Remove-Item -LiteralPath $tempExe -Force -ErrorAction SilentlyContinue
}
