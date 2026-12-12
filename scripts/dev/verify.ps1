$ErrorActionPreference = "Stop"

Write-Host ""
Write-Host "SLZB Agent Verify"
Write-Host "================="

$root =
    Resolve-Path (
        Join-Path $PSScriptRoot "..\.."
    )

Set-Location $root

Write-Host ""
Write-Host "[1/4] Git-Status" -ForegroundColor Cyan

git status --short


Write-Host ""
Write-Host "[2/4] JavaScript-Syntax" -ForegroundColor Cyan

$changed =
    @(
        git diff --name-only HEAD
        git diff --cached --name-only
    ) |
    Where-Object {
        $_ -match '\.js$'
    } |
    Sort-Object -Unique

foreach($js in $changed){

    if(
        Test-Path -LiteralPath $js
    ){
        Write-Host "CHECK $js"

        node --check $js

        if(
            $LASTEXITCODE -ne 0
        ){
            throw "JavaScript-Syntaxfehler: $js"
        }
    }
}

if(
    $changed.Count -eq 0
){
    Write-Host "Keine geänderten JS-Dateien."
}


Write-Host ""
Write-Host "[3/4] Git Diff Check" -ForegroundColor Cyan

git diff --check

if(
    $LASTEXITCODE -ne 0
){
    throw "git diff --check fehlgeschlagen."
}


Write-Host ""
Write-Host "[4/5] Task-Graph Selftest" -ForegroundColor Cyan

node --test ".\scripts\agent\task-graph.test.mjs"

if(
    $LASTEXITCODE -ne 0
){
    throw "Task-Graph Selftest fehlgeschlagen."
}


Write-Host ""
Write-Host "[5/5] Smoke-Test" -ForegroundColor Cyan

powershell.exe `
    -NoProfile `
    -ExecutionPolicy Bypass `
    -File ".\scripts\audit\smoke-test.ps1"

if(
    $LASTEXITCODE -ne 0
){
    throw "Smoke-Test fehlgeschlagen."
}


Write-Host ""
Write-Host "==============================" -ForegroundColor Green
Write-Host "ALLE PFLICHTPRUEFUNGEN BESTANDEN" -ForegroundColor Green
Write-Host "==============================" -ForegroundColor Green
