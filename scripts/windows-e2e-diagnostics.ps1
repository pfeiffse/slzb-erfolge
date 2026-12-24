# Windows PowerShell 5.1 compatible start script.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
Set-Location ..

Write-Host "SLZB Windows E2E diagnostics"
Write-Host "Repository: $((Get-Location).Path)"

$head = (& git.exe rev-parse HEAD 2>$null)
$branch = (& git.exe branch --show-current 2>$null)
Write-Host "Branch: $branch"
Write-Host "HEAD: $head"

& git.exe merge-base --is-ancestor "32f5eb359694454182607da7d24364f1c8eb13fd" "$head" 2>$null
$basisStatus = $LASTEXITCODE
if ($basisStatus -ne 0) {
    Write-Error "STOP: HEAD $head does not contain basis commit 32f5eb359694454182607da7d24364f1c8eb13fd"
    exit 2
}

if (-not (Test-Path ".\node_modules\@playwright\test")) {
    Write-Host "Installing existing locked dependencies..."
    & npm.cmd ci
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host "Checking Chromium..."
& npx.cmd playwright install chromium
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Running diagnostics..."
& npm.cmd run diagnose:windows-e2e
$exitCode = $LASTEXITCODE

Write-Host ""
Write-Host "Report: .\.diagnostics\windows-e2e\diagnostics-report.md"
Write-Host "Summary: .\.diagnostics\windows-e2e\diagnostics-summary.json"
exit $exitCode
