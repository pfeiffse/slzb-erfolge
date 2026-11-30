$Root = (Get-Location).Path
$SourceRoot = Join-Path $Root "slzb-v3"
$Output = Join-Path $Root "docs\audit\function-audit.csv"

$Files = Get-ChildItem $SourceRoot -File -Filter "*.js"

$Results = @()

foreach ($file in $Files) {

    $lines = Get-Content $file.FullName

    for ($i = 0; $i -lt $lines.Count; $i++) {

        $line = $lines[$i]

        # Klassische Funktionsdeklarationen
        if ($line -match '^\s*(async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(') {

            $Results += [PSCustomObject]@{
                File       = $file.Name
                Line       = $i + 1
                Function   = $Matches[2]
                Async      = [bool]$Matches[1]
                Type       = "function"
            }

            continue
        }

        # const/let NAME = function(...)
        if ($line -match '^\s*(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(async\s+)?function') {

            $Results += [PSCustomObject]@{
                File       = $file.Name
                Line       = $i + 1
                Function   = $Matches[2]
                Async      = [bool]$Matches[3]
                Type       = "function-expression"
            }

            continue
        }

        # const/let NAME = (...) =>
        if ($line -match '^\s*(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(async\s+)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>') {

            $Results += [PSCustomObject]@{
                File       = $file.Name
                Line       = $i + 1
                Function   = $Matches[2]
                Async      = [bool]$Matches[3]
                Type       = "arrow"
            }
        }
    }
}

$Results |
    Sort-Object File,Line |
    Export-Csv $Output -NoTypeInformation -Encoding UTF8

Write-Host ""
Write-Host "Funktionsaudit abgeschlossen." -ForegroundColor Green
Write-Host ""
Write-Host "Funktionen insgesamt: $($Results.Count)"
Write-Host ""

$Results |
    Group-Object File |
    Sort-Object Count -Descending |
    Select-Object Name,Count |
    Format-Table -AutoSize

Write-Host ""
Write-Host "Ergebnis:"
Write-Host $Output