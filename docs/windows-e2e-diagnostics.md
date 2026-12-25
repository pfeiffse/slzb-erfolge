# Windows E2E diagnostics

Run this from any location with PowerShell 5.1:

```powershell
cd C:\Pfad\Zum\Checkout\slzb-erfolge
git fetch origin
git switch --track -c agent/OUTPUT-006B7c1f-final-pixel-validation origin/agent/OUTPUT-006B7c1f-final-pixel-validation
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows-e2e-diagnostics.ps1
```

For three consecutive complete PODIUM-suite runs and the detailed diagnostics:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
1..3 | ForEach-Object {
    Write-Host "PODIUM E2E run $_ of 3"
    npm.cmd run test:e2e:podium
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
npm.cmd run diagnose:windows-e2e
```

The script does not change PowerShell execution policy and does not require administrator rights.
It verifies the basis commit `8a7db47defc95da6528a08823abeea3fce012391`, uses the lockfile,
checks Chromium, starts the existing local E2E server, runs the complete PODIUM project suite,
and runs each of the ten known targeted cases separately.

Artifacts are written to `.diagnostics/windows-e2e/`, which is ignored by Git:

- `diagnostics-summary.json`
- `diagnostics-report.md`
- `01-social-reel-a3.log.txt` through `10-sports-story-overflow.log.txt`
- `playwright/<case-id>/` traces and screenshots
- `probe/probe.trace.zip`
- `probe/probe.png`
- the pixel test's `pixel-actual-athlete-1080x1350.png`,
  `pixel-reference-athlete-1080x1350.png`,
  `pixel-difference-athlete-1080x1350.png`, and
  `pixel-difference-documentation.json` under its Playwright output directory

The script records browser console messages, `pageerror`, failed requests, HTTP 4xx/5xx responses,
loaded resources, implementation function availability, PODIUM scene data, logo image state,
fixture SHA-256 hashes, browser/OS/Node/Playwright versions, and test durations.

The pixel test writes the current decoded output, reference, difference image, and JSON metrics
before asserting equality, so failed Windows pixel comparisons retain visual evidence. It never
changes application code, uses only the local E2E server, and does not publish or export any
production data. On failure it still writes the JSON and Markdown reports.
