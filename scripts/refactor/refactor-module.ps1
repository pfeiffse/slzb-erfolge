param(
    [Parameter(Mandatory=$true)]
    [string]$Name,

    [Parameter(Mandatory=$true)]
    [string]$Target,

    [Parameter(Mandatory=$true)]
    [string]$StartMarker,

    [Parameter(Mandatory=$true)]
    [string]$EndMarker,

    [string]$Message,

    [switch]$Commit
)

$ErrorActionPreference = "Stop"

$extractor = ".\scripts\refactor\extract-module.ps1"
$committer = ".\scripts\refactor\commit-refactor.ps1"

if (-not (Test-Path $extractor)) {
    throw "extract-module.ps1 fehlt."
}

if (-not (Test-Path $committer)) {
    throw "commit-refactor.ps1 fehlt."
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " SLZB ONE-STEP REFACTOR" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Modul: $Name"
Write-Host "Ziel:  $Target"
Write-Host ""

# ============================================================
# 1. Ausgangszustand
# ============================================================

$branch = (git branch --show-current).Trim()

if ($branch -ne "refactor/slzb-v3-modularisierung") {
    throw "Falscher Branch: $branch"
}

if (git status --porcelain) {
    git status --short
    throw "Working Tree ist vor dem Refactoring nicht sauber."
}

# ============================================================
# 2. DRY RUN
# ============================================================

Write-Host ""
Write-Host "=== 1/4 DRY RUN ===" -ForegroundColor Yellow

& $extractor `
    -Name $Name `
    -Target $Target `
    -StartMarker $StartMarker `
    -EndMarker $EndMarker `
    -DryRun

if ($LASTEXITCODE -ne 0) {
    throw "Dry Run fehlgeschlagen."
}

if (git status --porcelain) {
    throw "Dry Run hat unerwartet Dateien verändert."
}

Write-Host "[OK] Dry Run" -ForegroundColor Green

# ============================================================
# 3. ECHTE EXTRAKTION
#
# extract-module.ps1 führt bereits aus:
# - JavaScript-Syntax
# - Smoke-Test
# - git diff --check
# - Rollback bei Fehler
# ============================================================

Write-Host ""
Write-Host "=== 2/4 EXTRAKTION ===" -ForegroundColor Yellow

& $extractor `
    -Name $Name `
    -Target $Target `
    -StartMarker $StartMarker `
    -EndMarker $EndMarker

if ($LASTEXITCODE -ne 0) {
    throw "Extraktion fehlgeschlagen."
}

if (-not (Test-Path $Target)) {
    throw "Zieldatei wurde nicht erzeugt."
}

Write-Host "[OK] Extraktion" -ForegroundColor Green

# ============================================================
# 4. Ergebnis anzeigen
# ============================================================

Write-Host ""
Write-Host "=== 3/4 ERGEBNIS ===" -ForegroundColor Yellow

Write-Host ""
Write-Host "Funktionen im neuen Modul:" -ForegroundColor Cyan

Select-String `
    -Path $Target `
    -Pattern '^(async )?function [A-Za-z_$][A-Za-z0-9_$]*\s*\(' |
    Select-Object LineNumber,Line |
    Format-Table -AutoSize

Write-Host "Git-Status:" -ForegroundColor Cyan
git status --short

Write-Host ""
Write-Host "Diff:" -ForegroundColor Cyan
git diff --stat

# ============================================================
# 5. Optional Commit + Push
# ============================================================

if ($Commit) {

    if (-not $Message) {
        $Message = "Refactor: $Name aus app2.js auslagern"
    }

    Write-Host ""
    Write-Host "=== 4/4 COMMIT + PUSH ===" -ForegroundColor Yellow

    & $committer -Message $Message

    if ($LASTEXITCODE -ne 0) {
        throw "Commit/Push fehlgeschlagen."
    }

    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host " REFACTOR VOLLSTAENDIG ABGESCHLOSSEN" -ForegroundColor Green
    Write-Host "========================================" -ForegroundColor Green
}
else {

    Write-Host ""
    Write-Host "=== 4/4 BROWSERTEST ===" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Automatische Tests sind erfolgreich."
    Write-Host "Bitte jetzt den relevanten Funktionsbereich im Browser testen."
    Write-Host ""
    Write-Host "Danach committen mit:" -ForegroundColor Cyan
    Write-Host ""
    Write-Host ".\scripts\refactor\commit-refactor.ps1 -Message `"Refactor: $Name aus app2.js auslagern`""
}
