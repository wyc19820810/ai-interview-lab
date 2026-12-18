[CmdletBinding()]
param(
    [string]$Source = '',
    [string]$Output = ''
)

$ErrorActionPreference = 'Stop'

if (-not $Source) {
    $Source = Join-Path $PSScriptRoot '..\public\brand\intergauge-logo.jpg'
}
if (-not $Output) {
    $Output = Join-Path $PSScriptRoot 'app-icon.ico'
}

$Source = [System.IO.Path]::GetFullPath($Source)
$Output = [System.IO.Path]::GetFullPath($Output)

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

$tempExe = Join-Path $env:TEMP ('AiInterviewIconBuilder_' + [guid]::NewGuid().ToString('N') + '.exe')

try {
    & $csc /nologo /target:exe /platform:anycpu /codepage:65001 ('/reference:System.Drawing.dll') ('/out:' + $tempExe) (Join-Path $PSScriptRoot 'IconBuilder.cs')
    if ($LASTEXITCODE -ne 0) {
        throw 'IconBuilder compilation failed.'
    }

    & $tempExe $Source $Output
    if ($LASTEXITCODE -ne 0) {
        throw 'Icon generation failed.'
    }

    if (-not (Test-Path -LiteralPath $Output)) {
        throw 'Icon output was not created.'
    }

    Write-Output ('Created icon: ' + $Output)
}
finally {
    Remove-Item -LiteralPath $tempExe -Force -ErrorAction SilentlyContinue
}
