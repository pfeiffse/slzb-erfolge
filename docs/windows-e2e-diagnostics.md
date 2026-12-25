# Windows E2E diagnostics

Run this from any location with PowerShell 5.1:

```powershell
cd C:\Users\User\Downloads\slzb-output006b-7c1b-review
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\windows-e2e-diagnostics.ps1
```

For a direct full-suite run after dependencies and Chromium are installed:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run test:e2e:podium
npm.cmd run diagnose:windows-e2e
```

The script does not change PowerShell execution policy and does not require administrator rights.
It verifies the basis commit `df0e63aa8dc0cea67306dff4d07510a28b123e55`, uses the lockfile,
checks Chromium, starts the existing local E2E server, runs the complete PODIUM project suite,
and runs each of the ten known targeted cases separately.

Artifacts are written to `.diagnostics/windows-e2e/`, which is ignored by Git:

- `diagnostics-summary.json`
- `diagnostics-report.md`
- `01-social-reel-a3.log.txt` through `10-sports-story-overflow.log.txt`
- `playwright/<case-id>/` traces and screenshots
- `probe/probe.trace.zip`
- `probe/probe.png`

The script records browser console messages, `pageerror`, failed requests, HTTP 4xx/5xx responses,
loaded resources, implementation function availability, PODIUM scene data, logo image state,
fixture SHA-256 hashes, browser/OS/Node/Playwright versions, and test durations.

It never changes application code, uses only the local E2E server, and does not publish or export
any production data. On failure it still writes the JSON and Markdown reports.
