param(
    [Parameter(Mandatory=$true)]
    [string]$Message
)

$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " SLZB REFACTOR COMMIT" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# ------------------------------------------------------------
# 1. Branch prüfen
# ------------------------------------------------------------

$branch = (git branch --show-current).Trim()

if ($branch -ne "refactor/slzb-v3-modularisierung") {
    throw "Falscher Branch: $branch"
}

# ------------------------------------------------------------
# 2. Änderungen vorhanden?
# ------------------------------------------------------------

$status = git status --porcelain

if (-not $status) {
    throw "Keine Änderungen zum Committen vorhanden."
}

Write-Host "Änderungen:" -ForegroundColor Yellow
git status --short

# ------------------------------------------------------------
# 3. Alle geänderten JS-Dateien Syntax prüfen
# ------------------------------------------------------------

Write-Host ""
Write-Host "JavaScript-Syntaxprüfung..." -ForegroundColor Yellow

$changedFiles = @(
    git status --porcelain |
    ForEach-Object {
        $_.Substring(3).Trim()
    }
)

$jsFiles = @(
    $changedFiles |
    Where-Object {
        $_ -like "*.js" -and
        (Test-Path $_)
    }
)

foreach ($file in $jsFiles) {

    Write-Host "  node --check $file"

    node --check $file

    if ($LASTEXITCODE -ne 0) {
        throw "Syntaxfehler in $file"
    }
}

Write-Host "[OK] JavaScript-Syntax" -ForegroundColor Green

# ------------------------------------------------------------
# 4. Smoke-Test
# ------------------------------------------------------------

Write-Host ""
Write-Host "Smoke-Test..." -ForegroundColor Yellow

& ".\scripts\audit\smoke-test.ps1"

if ($LASTEXITCODE -ne 0) {
    throw "Smoke-Test fehlgeschlagen."
}

Write-Host "[OK] Smoke-Test" -ForegroundColor Green

# ------------------------------------------------------------
# 5. Diff prüfen
# ------------------------------------------------------------

Write-Host ""
Write-Host "Git diff --check..." -ForegroundColor Yellow

git diff --check

if ($LASTEXITCODE -ne 0) {
    throw "git diff --check meldet Probleme."
}

Write-Host "[OK] Git-Diff" -ForegroundColor Green

# ------------------------------------------------------------
# 6. Diff-Statistik anzeigen
# ------------------------------------------------------------

Write-Host ""
Write-Host "Diff-Statistik:" -ForegroundColor Yellow

git diff --stat

# ------------------------------------------------------------
# 7. Alles stagen
# ------------------------------------------------------------

git add --all

if ($LASTEXITCODE -ne 0) {
    throw "git add fehlgeschlagen."
}

# ------------------------------------------------------------
# 8. Commit
# ------------------------------------------------------------

Write-Host ""
Write-Host "Commit: $Message" -ForegroundColor Yellow

git commit -m $Message

if ($LASTEXITCODE -ne 0) {
    throw "git commit fehlgeschlagen."
}

# ------------------------------------------------------------
# 9. Push
# ------------------------------------------------------------

Write-Host ""
Write-Host "Push..." -ForegroundColor Yellow

git push

if ($LASTEXITCODE -ne 0) {
    throw "git push fehlgeschlagen."
}

# ------------------------------------------------------------
# 10. Endstatus
# ------------------------------------------------------------

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host " COMMIT + PUSH ERFOLGREICH" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

git status
