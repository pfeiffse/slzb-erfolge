$ErrorActionPreference = "Stop"

$Root = (Get-Location).Path
$OutputCsv = Join-Path $Root "repository-audit.csv"
$OutputMd  = Join-Path $Root "repository-audit.md"

$ExcludeDirs = @(
    ".git",
    "node_modules",
    ".cache",
    "dist",
    "build",
    ".temp",
    ".branches",
    "snippets",
    "archive"
)

function Get-Area {
    param([string]$RelativePath)

    if ($RelativePath -like "slzb-v3\*" -or
        $RelativePath -like "slzb-v3/*") {
        return "PRODUKTIV"
    }

    if ($RelativePath -like "supabase\*" -or
        $RelativePath -like "supabase/*") {
        return "INFRASTRUKTUR"
    }

    if ($RelativePath -like "docs\*" -or
        $RelativePath -like "docs/*") {
        return "DOKUMENTATION"
    }

    if ($RelativePath -like "scripts\*" -or
        $RelativePath -like "scripts/*") {
        return "WERKZEUGE"
    }

    if ($RelativePath -in @(
        ".gitignore",
        "_config.yml",
        "404.html",
        "index.html",
        "README.md"
    )) {
        return "REPOSITORY-ROOT"
    }

    return "ROOT-UNGEKLAERT"
}
function Get-Category {
    param([string]$Extension)

    switch ($Extension.ToLower()) {
        ".js"   { return "JavaScript" }
        ".html" { return "HTML" }
        ".css"  { return "CSS" }
        ".sql"  { return "SQL" }
        ".ts"   { return "TypeScript" }
        ".json" { return "JSON" }
        ".md"   { return "Dokumentation" }
        ".docx" { return "Dokumentation" }
        ".ps1"  { return "Script" }
        ".bat"  { return "Script" }
        ".csv"  { return "Daten" }
        ".png"  { return "Bild" }
        ".jpg"  { return "Bild" }
        ".jpeg" { return "Bild" }
        ".svg"  { return "Bild" }
        ".woff2"{ return "Font" }
        default { return "Sonstiges" }
    }
}

$Files = Get-ChildItem -Path $Root -Recurse -File -Force |
    Where-Object {

        $relative = $_.FullName.Substring($Root.Length).TrimStart('\','/')
        $parts = $relative -split '[\\/]'

        foreach ($dir in $ExcludeDirs) {
            if ($parts -contains $dir) {
                return $false
            }
        }

        return $true
    }
$Results = foreach ($file in $Files) {

    $relative = $file.FullName.Substring($Root.Length + 1)

    $hash = (Get-FileHash `
        -LiteralPath $file.FullName `
        -Algorithm SHA256).Hash

    [PSCustomObject]@{
        Path       = $relative
        Name       = $file.Name
        Extension  = $file.Extension.ToLower()
        Category   = Get-Category $file.Extension
        Area       = Get-Area $relative
        SizeBytes  = $file.Length
        SizeKB     = [math]::Round($file.Length / 1KB, 2)
        SHA256     = $hash
        Modified   = $file.LastWriteTime
    }
}

# Anzahl identischer Hashes
$HashGroups = $Results |
    Group-Object SHA256

$DuplicateMap = @{}

foreach ($group in $HashGroups) {
    $DuplicateMap[$group.Name] = $group.Count
}

$Final = foreach ($item in $Results) {

    [PSCustomObject]@{
        Path           = $item.Path
        Name           = $item.Name
        Extension      = $item.Extension
        Category       = $item.Category
        Area           = $item.Area
        SizeBytes      = $item.SizeBytes
        SizeKB         = $item.SizeKB
        DuplicateCount = $DuplicateMap[$item.SHA256]
        SHA256         = $item.SHA256
        Modified       = $item.Modified
    }
}

$Final |
    Sort-Object Area, Path |
    Export-Csv `
        -LiteralPath $OutputCsv `
        -NoTypeInformation `
        -Encoding UTF8


# ------------------------------------------------------------
# Markdown-Bericht
# ------------------------------------------------------------

$sb = New-Object System.Text.StringBuilder

[void]$sb.AppendLine("# SLZB Repository Audit")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("Erstellt: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Gesamtübersicht")
[void]$sb.AppendLine("")
[void]$sb.AppendLine("- Dateien insgesamt: $($Final.Count)")
[void]$sb.AppendLine("")

$Areas = $Final |
    Group-Object Area |
    Sort-Object Name

[void]$sb.AppendLine("### Bereiche")
[void]$sb.AppendLine("")

foreach ($area in $Areas) {
    [void]$sb.AppendLine(
        "- $($area.Name): $($area.Count) Dateien"
    )
}

[void]$sb.AppendLine("")
[void]$sb.AppendLine("## Identische Dateien")
[void]$sb.AppendLine("")

$DuplicateGroups = $HashGroups |
    Where-Object Count -gt 1 |
    Sort-Object Count -Descending

foreach ($group in $DuplicateGroups) {

    [void]$sb.AppendLine(
        "### $($group.Count)x identisch"
    )

    foreach ($entry in $group.Group) {
        [void]$sb.AppendLine(
            "- ``$($entry.Path)``"
        )
    }

    [void]$sb.AppendLine("")
}

[void]$sb.AppendLine("## Dateien nach Bereich")
[void]$sb.AppendLine("")

foreach ($area in $Areas) {

    [void]$sb.AppendLine(
        "### $($area.Name)"
    )

    [void]$sb.AppendLine("")

    foreach ($file in ($area.Group | Sort-Object Path)) {

        [void]$sb.AppendLine(
            "- ``$($file.Path)`` - $($file.SizeKB) KB - $($file.Category)"
        )
    }

    [void]$sb.AppendLine("")
}

[System.IO.File]::WriteAllText(
    $OutputMd,
    $sb.ToString(),
    [System.Text.UTF8Encoding]::new($false)
)

Write-Host ""
Write-Host "Audit abgeschlossen." -ForegroundColor Green
Write-Host ""
Write-Host "CSV: $OutputCsv"
Write-Host "MD : $OutputMd"
Write-Host ""
Write-Host "Dateien: $($Final.Count)"
Write-Host "Identische Dateigruppen: $($DuplicateGroups.Count)"
