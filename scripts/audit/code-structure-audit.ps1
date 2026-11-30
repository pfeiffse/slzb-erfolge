$ErrorActionPreference = "Stop"

$Root       = (Get-Location).Path
$SourceRoot = Join-Path $Root "slzb-v3"
$Output     = Join-Path $Root "docs\audit\code-structure-audit.csv"
$Duplicates = Join-Path $Root "docs\audit\duplicate-functions.csv"

$Files = Get-ChildItem -Path $SourceRoot -File |
    Where-Object {
        $_.Extension -in @(".js", ".html")
    }

$Results = New-Object System.Collections.Generic.List[object]

foreach ($file in $Files) {

    $lines = Get-Content -LiteralPath $file.FullName

    for ($i = 0; $i -lt $lines.Count; $i++) {

        $line = $lines[$i]
        $found = $false
        $name = $null
        $type = $null
        $async = $false
        $owner = $null

        # function name(...)
        if ($line -match '^\s*(async\s+)?function\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*\(') {
            $name  = $Matches[2]
            $type  = "function"
            $async = [bool]$Matches[1]
            $found = $true
        }

        # const name = function(...)
        elseif ($line -match '^\s*(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(async\s+)?function') {
            $name  = $Matches[2]
            $type  = "function-expression"
            $async = [bool]$Matches[3]
            $found = $true
        }

        # const name = (...) =>
        elseif ($line -match '^\s*(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(async\s+)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>') {
            $name  = $Matches[2]
            $type  = "arrow"
            $async = [bool]$Matches[3]
            $found = $true
        }

        # Object.method = function(...)
        elseif ($line -match '^\s*([A-Za-z_$][A-Za-z0-9_$.]*)\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(async\s+)?function') {
            $owner = $Matches[1]
            $name  = $Matches[2]
            $type  = "object-function"
            $async = [bool]$Matches[3]
            $found = $true
        }

        # Object.method = (...) =>
        elseif ($line -match '^\s*([A-Za-z_$][A-Za-z0-9_$.]*)\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(async\s+)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>') {
            $owner = $Matches[1]
            $name  = $Matches[2]
            $type  = "object-arrow"
            $async = [bool]$Matches[3]
            $found = $true
        }

        # Objektmethode: async method(...) {
        elseif ($line -match '^\s*(async\s+)?([A-Za-z_$][A-Za-z0-9_$]*)\s*\([^;]*\)\s*\{') {
            $candidate = $Matches[2]

            if ($candidate -notin @(
                "if", "for", "while", "switch",
                "catch", "function"
            )) {
                $name  = $candidate
                $type  = "method-candidate"
                $async = [bool]$Matches[1]
                $found = $true
            }
        }

        if ($found) {
            $Results.Add(
                [PSCustomObject]@{
                    File     = $file.Name
                    Line     = $i + 1
                    Name     = $name
                    Owner    = $owner
                    FullName = if ($owner) {
                        "$owner.$name"
                    } else {
                        $name
                    }
                    Async    = $async
                    Type     = $type
                    Source   = $line.Trim()
                }
            )
        }
    }
}

$Results |
    Sort-Object File, Line |
    Export-Csv `
        -LiteralPath $Output `
        -NoTypeInformation `
        -Encoding UTF8

$DuplicateResults = $Results |
    Where-Object {
        [string]::IsNullOrWhiteSpace($_.Owner)
    } |
    Group-Object Name |
    Where-Object Count -gt 1 |
    ForEach-Object {
        foreach ($entry in $_.Group) {
            [PSCustomObject]@{
                Name       = $_.Name
                Count      = $_.Count
                File       = $entry.File
                Line       = $entry.Line
                Type       = $entry.Type
                Definition = $entry.Source
            }
        }
    }

$DuplicateResults |
    Sort-Object Name, File, Line |
    Export-Csv `
        -LiteralPath $Duplicates `
        -NoTypeInformation `
        -Encoding UTF8

Write-Host ""
Write-Host "Code-Struktur-Audit abgeschlossen." -ForegroundColor Green
Write-Host ""
Write-Host "Erkannte Definitionen: $($Results.Count)"
Write-Host "Doppelte globale Namen: $(($DuplicateResults | Group-Object Name).Count)"
Write-Host ""

$Results |
    Group-Object File |
    Sort-Object Count -Descending |
    Select-Object Name, Count |
    Format-Table -AutoSize

Write-Host ""
Write-Host "Ausgaben:"
Write-Host $Output
Write-Host $Duplicates