param(
    [switch]$Commit
)

$ErrorActionPreference = "Stop"

$runner = ".\scripts\refactor\refactor-module.ps1"

if (-not (Test-Path $runner)) {
    throw "refactor-module.ps1 fehlt."
}

$modules = @(
    @{
        Name        = "Dubletten"
        Target      = "slzb-v3/features/editorial/duplicates.js"
        StartMarker = "async function zeigeDublettenModal(erfolgId)"
        EndMarker   = "// VIDEO-INTEGRATION (YouTube / Vimeo)"
        Message     = "Refactor: Dublettenpruefung aus app2.js auslagern"
    },
    @{
        Name        = "Video"
        Target      = "slzb-v3/features/media/video.js"
        StartMarker = "// VIDEO-INTEGRATION (YouTube / Vimeo)"
        EndMarker   = "function wvAusgeblendetZuruecksetzen()"
        Message     = "Refactor: Video-Integration aus app2.js auslagern"
    },
    @{
        Name        = "Wochenvorschau"
        Target      = "slzb-v3/features/output/wochenvorschau.js"
        StartMarker = "function wvAusgeblendetZuruecksetzen()"
        EndMarker   = "async function exportiereChronikCSVAktuell()"
        Message     = "Refactor: Wochenvorschau aus app2.js auslagern"
    }
)

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " SLZB REFACTOR BATCH" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

foreach ($m in $modules) {

    Write-Host ""
    Write-Host "########################################" -ForegroundColor Cyan
    Write-Host " $($m.Name)" -ForegroundColor Cyan
    Write-Host "########################################" -ForegroundColor Cyan

    if (Test-Path $m.Target) {
        Write-Host "[SKIP] Bereits ausgelagert: $($m.Target)" -ForegroundColor DarkGray
        continue
    }

    $invokeArgs = @{
        Name        = $m.Name
        Target      = $m.Target
        StartMarker = $m.StartMarker
        EndMarker   = $m.EndMarker
    }

    if ($Commit) {
        $invokeArgs.Commit = $true
        $invokeArgs.Message = $m.Message
    }

    & $runner @invokeArgs

    if ($LASTEXITCODE -ne 0) {
        throw "Batch abgebrochen bei: $($m.Name)"
    }

    if (-not $Commit) {
        Write-Host ""
        Write-Host "Batch stoppt nach dem ersten neuen Modul." -ForegroundColor Yellow
        Write-Host "Browser-Test durchfuehren und danach committen."
        break
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host " BATCH ABGESCHLOSSEN" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
