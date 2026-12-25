# OUTPUT-006B.7c.1g Font-Rendering and Windows Acceptance

## Status

- Status: `BLOCKED`
- Branch: `agent/OUTPUT-006B7c1g-font-rendering-fix`
- Base commit: `151a5ee916439996b3915f417dbf78db8adb3700`
- Windows acceptance: not run; this environment has no Windows runner.

No production renderer, layout, image, reference fixture, database, or privacy/
result-validation behavior was changed. The only code change records font
diagnostics next to the pixel-test images; it does not alter test expectations.

## Finding

The pixel test directly calls `ladeMontserrat()` before rendering the 1080 x 1350
athlete canvas. In `slzb-v3/poster.js`, that loader requests bold italic and bold
Montserrat with `document.fonts.load()`, but catches and discards load errors.
It does not await `document.fonts.ready`.

The standalone page used by this test, `slzb-v3/sports-broadcast.html`, has no
stylesheet link for `fonts/montserrat.css`; neither that page nor
`slzb-v3/style.css` registers a Montserrat `@font-face`. The local WOFF2 files
and their CSS do exist in the repository, but the broadcast-render path does not
load them. Thus the canvas requests family names but can fall back to platform
fonts without reporting a font-load failure. The fixture was added in commit
`562ff5aaf867e95a49e4e7f74309d0c1279b35ef`; its generating OS, browser build,
and font environment are not recorded.

The listed poster labels are drawn with Canvas `fillText()`, so CSS font
metrics do not control their glyph layout. The broadcast document's body
fallback (`Segoe UI, Arial, sans-serif`) is separate from the explicit Canvas
font requests. The checked-in Montserrat CSS defines 400, 700, 800, and 900
normal faces plus 700 italic; the renderer also requests 800/900 italic, which
would rely on browser weight synthesis from the available italic face.

This confirms a code-level source of platform-dependent font selection. On this
Linux runner, Fontconfig resolves `Arial` to Liberation Sans, while `Montserrat`
has no installed match. The pixel test confirms the resulting Linux canvas
matches the stored fixture exactly. A Windows run is still required to establish
whether this fallback difference accounts for all of the reported 49,047 pixels;
the Windows pixels and browser/font diagnostics were not available here. No
renderer/font-loading correction is made until that measurement is available,
because forcing the checked-in WOFF2 fonts could alter the known-good baseline
and cannot be validated cross-platform in this environment.

## Canvas text requests

The affected 1080 x 1350 portrait uses Canvas text, not CSS text:

| Text | Canvas request |
|---|---|
| `SCHWIMMEN` | `800 35px Montserrat, Arial, sans-serif` |
| `LANDESKADER` | `800 23px Montserrat, Arial, sans-serif` |
| `SYNTHETIC` / `ATHLETE` | `800 italic 97px Montserrat, Arial, sans-serif` |
| School name | `700 28px Montserrat, Arial, sans-serif` |
| `#SLZBerlin` | `900 italic 45px Montserrat, Arial, sans-serif` |

The test now writes registered FontFace descriptors, linked stylesheets, and
Canvas `measureText()` bounds for these requests into
`pixel-difference-documentation.json`. These measurements identify face-set
state and metric differences; browser APIs do not expose the physical system
font selected for a canvas fallback, so Windows results must be interpreted
alongside the rendered PNGs.

The captured Linux report had `documentFontSetStatus: "loaded"` but no
registered font faces and no stylesheet links. Its Canvas widths were:

| Sample | Width (CSS px) | Ascent / descent (CSS px) |
|---|---:|---:|
| `SCHWIMMEN` | 223.586 | 24 / 0 |
| `LANDESKADER` | 176.341 | 17 / 0 |
| `SYNTHETIC` | 549.698 | 67 / 1 |
| `ATHLETE` | 440.052 | 67 / 0 |
| School name | 550.689 | 20 / 6 |
| `#SLZBerlin` | 237.546 | 32 / 0 |

## Linux verification

The focused athlete pixel test passed. The full PODIUM E2E suite passed three
consecutive times with `18/18` each. For the last pixel comparison:

| Metric | Linux result | Reported Windows result |
|---|---:|---:|
| Image dimensions | 1080 x 1350 | 1080 x 1350 |
| Renderer vs. stored reference | 0 differing pixels | 49,047 |
| Reused PNG vs. renderer | 0 differing pixels | 0 |
| PNG source matches renderer | `true` | `true` |
| Difference bounds | none | not available |

The latest Linux `actual` and `reference` PNGs were inspected side by side and
are visually identical. The generated difference PNG is fully transparent;
its report has `bounds: null`. This does not establish Windows acceptance.

## PowerShell 5.1 Windows acceptance

Run from a clean Windows checkout with Node.js 20 or newer. Keep the generated
artifacts from the targeted test if it fails; do not replace the reference PNG.

```powershell
$ErrorActionPreference = 'Stop'
Set-Location 'C:\Path\To\slzb-erfolge'
git fetch origin
git switch --track -c agent/OUTPUT-006B7c1g-font-rendering-fix origin/agent/OUTPUT-006B7c1g-font-rendering-fix
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

npm.cmd ci
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npx.cmd playwright install chromium
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

npx.cmd playwright test tests/e2e/output-layout-polish.spec.mjs --project=podium-workspace --grep 'full, split, and reel stages reuse the original athlete PNG without overlays'
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

for ($run = 1; $run -le 3; $run++) {
    Write-Host "PODIUM E2E run $run/3"
    npm.cmd run test:e2e:podium
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

$report = Get-ChildItem -Path test-results -Recurse -Filter 'pixel-difference-documentation.json' |
    Sort-Object LastWriteTime |
    Select-Object -Last 1
if ($null -eq $report) { throw 'Pixel comparison report was not generated.' }
Get-Content -Path $report.FullName -Raw
$artifactDirectory = Split-Path -Parent $report.FullName
Invoke-Item (Join-Path $artifactDirectory 'pixel-reference-athlete-1080x1350.png')
Invoke-Item (Join-Path $artifactDirectory 'pixel-actual-athlete-1080x1350.png')
Invoke-Item (Join-Path $artifactDirectory 'pixel-difference-athlete-1080x1350.png')
```

Acceptance requires three `18/18` runs, `sourceMatches: true`, no unresolved
renderer/reference pixel differences, and visual inspection of the three PNGs.
Compare the Windows `fontDiagnostics` entries with the Linux report above.

## Risks and scope

- The cause of the supplied Windows count is not fully attributed until the
  Windows run captures its report and images.
- The reference's original font environment is undocumented.
- No font files were added; the existing local font files and their licensing
  were not changed.
- Linux passing results do not establish Windows behavior. Status remains
  `BLOCKED`, not `READY_FOR_WINDOWS_ACCEPTANCE`.
