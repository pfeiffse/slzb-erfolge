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
        EndMarker   = "// WOCHENVORSCHAU – Poster + Modal"
        Message     = "Refactor: Video-Integration aus app2.js auslagern"
    },
    @{
        Name        = "Wochenvorschau"
        Target      = "slzb-v3/features/output/wochenvorschau.js"
        StartMarker = "// WOCHENVORSCHAU – Poster + Modal"
        EndMarker   = "async function exportiereChronikCSVAktuell()"
        Message     = "Refactor: Wochenvorschau aus app2.js auslagern"
    }
)

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " SLZB REFACTOR BATCH" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

foreach ($m in $modules) {

    Write-Host ""
    Write-Host "########################################" -ForegroundColor Cyan
    Write-Host " $($m.Name)" -ForegroundColor Cyan
    Write-Host "########################################" -ForegroundColor Cyan

    $args = @{
        Name        = $m.Name
        Target      = $m.Target
        StartMarker = $m.StartMarker
        EndMarker   = $m.EndMarker
    }

    if ($Commit) {
        $args.Commit = $true
        $args.Message = $m.Message
    }

    & $runner @args

    if ($LASTEXITCODE -ne 0) {
        throw "Batch abgebrochen bei: $($m.Name)"
    }

    if (-not $Commit) {
        Write-Host ""
        Write-Host "Batch stoppt nach erstem Modul ohne -Commit." -ForegroundColor Yellow
        Write-Host "Browser-Test durchführen und danach committen."
        break
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host " BATCH ABGESCHLOSSEN" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
