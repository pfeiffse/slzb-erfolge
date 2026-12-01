param(
    [Parameter(Mandatory=$true)]
    [string]$Name,

    [Parameter(Mandatory=$true)]
    [string]$Target,

    [Parameter(Mandatory=$true)]
    [string]$StartMarker,

    [Parameter(Mandatory=$true)]
    [string]$EndMarker,

    [string]$Source = "slzb-v3/app2.js",

    [string]$Index = "slzb-v3/index.html",

    [string]$BeforeScript = "app2.js?v=202611271516",

    [switch]$DryRun
)

$ErrorActionPreference = "Stop"

function Stop-Refactor {
    param([string]$Message)
    throw "REFACTOR ABBRUCH: $Message"
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " SLZB SAFE MODULE EXTRACTOR" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Modul:  $Name"
Write-Host "Quelle: $Source"
Write-Host "Ziel:   $Target"
Write-Host ""

# ============================================================
# 1. Repository pruefen
# ============================================================

$branch = (git branch --show-current).Trim()

if ($branch -ne "refactor/slzb-v3-modularisierung") {
    Stop-Refactor "Falscher Branch: $branch"
}

$gitStatus = git status --porcelain

if ($gitStatus) {
    git status --short
    Stop-Refactor "Working Tree ist nicht sauber."
}

# ============================================================
# 2. Dateien pruefen
# ============================================================

if (-not (Test-Path $Source)) {
    Stop-Refactor "Quelldatei fehlt: $Source"
}

if (-not (Test-Path $Index)) {
    Stop-Refactor "index.html fehlt: $Index"
}

if (Test-Path $Target) {
    Stop-Refactor "Zieldatei existiert bereits: $Target"
}

$sourcePath = (Resolve-Path $Source).Path
$indexPath  = (Resolve-Path $Index).Path

$content = [System.IO.File]::ReadAllText($sourcePath)
$content = $content.Replace("`r`n", "`n")

# ============================================================
# 3. Marker exakt suchen
# ============================================================

$startMarkerIndex = $content.IndexOf(
    $StartMarker,
    [System.StringComparison]::Ordinal
)

$endMarkerIndex = $content.IndexOf(
    $EndMarker,
    [System.StringComparison]::Ordinal
)

if ($startMarkerIndex -lt 0) {
    Stop-Refactor "StartMarker nicht gefunden: $StartMarker"
}

if ($endMarkerIndex -lt 0) {
    Stop-Refactor "EndMarker nicht gefunden: $EndMarker"
}

# Zweites Vorkommen erkennen
$secondStart = $content.IndexOf(
    $StartMarker,
    $startMarkerIndex + $StartMarker.Length,
    [System.StringComparison]::Ordinal
)

$secondEnd = $content.IndexOf(
    $EndMarker,
    $endMarkerIndex + $EndMarker.Length,
    [System.StringComparison]::Ordinal
)

if ($secondStart -ge 0) {
    Stop-Refactor "StartMarker ist nicht eindeutig."
}

if ($secondEnd -ge 0) {
    Stop-Refactor "EndMarker ist nicht eindeutig."
}

if ($endMarkerIndex -le $startMarkerIndex) {
    Stop-Refactor "EndMarker liegt vor StartMarker."
}

# ============================================================
# 4. Ganze Startzeile bestimmen
# ============================================================

$startIndex = $content.LastIndexOf("`n", $startMarkerIndex)

if ($startIndex -lt 0) {
    $startIndex = 0
}
else {
    $startIndex = $startIndex + 1
}

# Eine dekorative Kommentarzeile direkt davor mitnehmen
if ($startIndex -gt 1) {

    $previousEnd = $startIndex - 2
    $previousStart = $content.LastIndexOf("`n", $previousEnd)

    if ($previousStart -lt 0) {
        $previousStart = 0
    }
    else {
        $previousStart = $previousStart + 1
    }

    $previousLine = $content.Substring(
        $previousStart,
        $previousEnd - $previousStart + 1
    ).Trim()

    if ($previousLine.StartsWith("//")) {
        $startIndex = $previousStart
    }
}

# ============================================================
# 5. Endgrenze bestimmen
#
# Der EndMarker selbst bleibt im Source.
# Eine dekorative Kommentarzeile unmittelbar davor bleibt
# ebenfalls beim nachfolgenden Modul.
# ============================================================

$endLineStart = $content.LastIndexOf("`n", $endMarkerIndex)

if ($endLineStart -lt 0) {
    $endLineStart = 0
}
else {
    $endLineStart = $endLineStart + 1
}

$endIndex = $endLineStart

if ($endLineStart -gt 1) {

    $previousEnd = $endLineStart - 2
    $previousStart = $content.LastIndexOf("`n", $previousEnd)

    if ($previousStart -lt 0) {
        $previousStart = 0
    }
    else {
        $previousStart = $previousStart + 1
    }

    $previousLine = $content.Substring(
        $previousStart,
        $previousEnd - $previousStart + 1
    ).Trim()

    if ($previousLine.StartsWith("//")) {
        $endIndex = $previousStart
    }
}

if ($endIndex -le $startIndex) {
    Stop-Refactor "Ermittelte Grenzen sind ungueltig."
}

# ============================================================
# 6. Modulblock bilden
# ============================================================

$moduleContent = $content.Substring(
    $startIndex,
    $endIndex - $startIndex
).Trim()

if (-not $moduleContent.Contains($StartMarker)) {
    Stop-Refactor "StartMarker fehlt im extrahierten Block."
}

if ($moduleContent.Contains($EndMarker)) {
    Stop-Refactor "EndMarker wurde versehentlich mit extrahiert."
}

$moduleLines = ($moduleContent -split "`n").Count

Write-Host "[OK] Grenzen eindeutig" -ForegroundColor Green
Write-Host "     $moduleLines Zeilen Kandidatenblock"

# ============================================================
# 7. Dry Run
# ============================================================

if ($DryRun) {

    Write-Host ""
    Write-Host "=== BLOCK-ANFANG ===" -ForegroundColor Yellow

    $moduleContent -split "`n" |
        Select-Object -First 10

    Write-Host ""
    Write-Host "=== BLOCK-ENDE ===" -ForegroundColor Yellow

    $moduleContent -split "`n" |
        Select-Object -Last 10

    Write-Host ""
    Write-Host "DRY RUN OK - keine Datei veraendert." -ForegroundColor Green

    exit 0
}

# ============================================================
# 8. Originale fuer Rollback sichern
# ============================================================

$originalSource = [System.IO.File]::ReadAllText($sourcePath)
$originalIndex  = [System.IO.File]::ReadAllText($indexPath)

$targetDirectory = Split-Path $Target -Parent

if ($targetDirectory) {
    New-Item -ItemType Directory -Force -Path $targetDirectory | Out-Null
}

$targetPath = Join-Path (Get-Location) $Target

try {

    # ========================================================
    # 9. Neue Moduldatei schreiben
    # ========================================================

    $header = @"
// ============================================================
// SLZB-Erfolge v3 - $Name
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================

"@

    [System.IO.File]::WriteAllText(
        $targetPath,
        $header + $moduleContent + "`n",
        [System.Text.UTF8Encoding]::new($false)
    )

    # ========================================================
    # 10. Source verkleinern
    # ========================================================

    $before = $content.Substring(0, $startIndex).TrimEnd()
    $after  = $content.Substring($endIndex).TrimStart()

    $newSource = (
        $before +
        "`n`n" +
        $after
    ).TrimEnd() + "`n"

    [System.IO.File]::WriteAllText(
        $sourcePath,
        $newSource,
        [System.Text.UTF8Encoding]::new($false)
    )

    # ========================================================
    # 11. Script-Tag erzeugen
    # ========================================================

    $webTarget = $Target.Replace("\","/")

    if ($webTarget.StartsWith("slzb-v3/")) {
        $webTarget = $webTarget.Substring(8)
    }

    $scriptTag = '<script src="' + $webTarget + '?v=20261130"></script>'
    $beforeTag = '<script src="' + $BeforeScript + '"></script>'

    # ========================================================
    # 12. index.html bearbeiten
    # ========================================================

    $indexContent = [System.IO.File]::ReadAllText($indexPath)
    $indexContent = $indexContent.Replace("`r`n","`n")

    $indexLines = @(
        $indexContent -split "`n" |
        Where-Object {
            $_.Trim() -ne $scriptTag
        }
    )

    $insertIndex = -1

    for ($i = 0; $i -lt $indexLines.Count; $i++) {

        if ($indexLines[$i].Trim() -eq $beforeTag) {
            $insertIndex = $i
            break
        }
    }

    if ($insertIndex -lt 0) {
        Stop-Refactor "BeforeScript nicht gefunden: $BeforeScript"
    }

    $newIndex = New-Object System.Collections.Generic.List[string]

    for ($i = 0; $i -lt $indexLines.Count; $i++) {

        if ($i -eq $insertIndex) {
            $newIndex.Add($scriptTag)
        }

        $newIndex.Add($indexLines[$i])
    }

    [System.IO.File]::WriteAllText(
        $indexPath,
        ($newIndex -join "`n"),
        [System.Text.UTF8Encoding]::new($false)
    )

    # ========================================================
    # 13. JavaScript-Syntax
    # ========================================================

    node --check $Target

    if ($LASTEXITCODE -ne 0) {
        Stop-Refactor "Syntaxfehler in $Target"
    }

    node --check $Source

    if ($LASTEXITCODE -ne 0) {
        Stop-Refactor "Syntaxfehler in $Source"
    }

    Write-Host "[OK] JavaScript-Syntax" -ForegroundColor Green

    # ========================================================
    # 14. Smoke-Test
    # ========================================================

    & ".\scripts\audit\smoke-test.ps1"

    if ($LASTEXITCODE -ne 0) {
        Stop-Refactor "Smoke-Test fehlgeschlagen."
    }

    Write-Host "[OK] Smoke-Test" -ForegroundColor Green

    # ========================================================
    # 15. Git Diff Check
    # ========================================================

    git diff --check

    if ($LASTEXITCODE -ne 0) {
        Stop-Refactor "git diff --check meldet Probleme."
    }

    Write-Host "[OK] git diff --check" -ForegroundColor Green

    # ========================================================
    # 16. Ergebnis
    # ========================================================

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host " REFACTOR OK" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green

    Write-Host ""
    Write-Host "Modul:       $Name"
    Write-Host "Ausgelagert: $moduleLines Zeilen"
    Write-Host "Ziel:        $Target"

    Write-Host ""
    Write-Host "Git-Status:" -ForegroundColor Yellow
    git status --short

    Write-Host ""
    Write-Host "Diff:" -ForegroundColor Yellow
    git diff --stat
}
catch {

    Write-Host ""
    Write-Host "FEHLER - Rollback wird ausgefuehrt." -ForegroundColor Red

    [System.IO.File]::WriteAllText(
        $sourcePath,
        $originalSource
    )

    [System.IO.File]::WriteAllText(
        $indexPath,
        $originalIndex
    )

    if (Test-Path $targetPath) {
        Remove-Item $targetPath -Force
    }

    throw
}
