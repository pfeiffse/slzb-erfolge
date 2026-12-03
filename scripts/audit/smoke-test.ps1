$ErrorActionPreference = "Stop"

$Root = (Get-Location).Path
$AppRoot = Join-Path $Root "slzb-v3"
$IndexPath = Join-Path $AppRoot "index.html"

$Errors = New-Object System.Collections.Generic.List[string]
$Ok = New-Object System.Collections.Generic.List[string]

function Test-AppFile {
    param(
        [string]$RelativePath,
        [string]$Type
    )

    if ([string]::IsNullOrWhiteSpace($RelativePath)) {
        return
    }

    # Querystring wie ?v=20261125 entfernen
    $cleanPath = ($RelativePath -split '\?')[0]

    # Nur lokale Ressourcen prüfen
    if (
        $cleanPath -match '^https?://' -or
        $cleanPath -match '^//' -or
        $cleanPath -match '^data:'
    ) {
        return
    }

    $cleanPath = $cleanPath.TrimStart('/')

    $fullPath = Join-Path $AppRoot $cleanPath

    if (Test-Path -LiteralPath $fullPath) {
        $Ok.Add("$Type : $cleanPath")
    }
    else {
        $Errors.Add("$Type FEHLT: $cleanPath")
    }
}

if (-not (Test-Path $IndexPath)) {
    throw "slzb-v3/index.html wurde nicht gefunden."
}

$html = Get-Content -LiteralPath $IndexPath -Raw

# Script src
[regex]::Matches(
    $html,
    '<script[^>]+src=["'']([^"'']+)["'']',
    [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
) | ForEach-Object {
    Test-AppFile $_.Groups[1].Value "SCRIPT"
}

# Stylesheets / Icons / Manifest
[regex]::Matches(
    $html,
    '<link[^>]+href=["'']([^"'']+)["'']',
    [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
) | ForEach-Object {
    Test-AppFile $_.Groups[1].Value "LINK"
}

Write-Host ""
Write-Host "SLZB-v3 Smoke-Test" -ForegroundColor Cyan
Write-Host "==================" -ForegroundColor Cyan
Write-Host ""

foreach ($entry in $Ok) {
    Write-Host "[OK] $entry" -ForegroundColor Green
}

Write-Host ""

if ($Errors.Count -gt 0) {

    foreach ($entry in $Errors) {
        Write-Host "[FEHLER] $entry" -ForegroundColor Red
    }

    Write-Host ""
    Write-Host "$($Errors.Count) Fehler gefunden." -ForegroundColor Red
    exit 1
}

Write-Host "Alle referenzierten lokalen Ressourcen vorhanden." -ForegroundColor Green
Write-Host ""
Write-Host "Geprueft: $($Ok.Count) Ressourcen"
exit 0