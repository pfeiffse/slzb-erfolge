# OUTPUT-006B.7c – Final Output QA

## Git

- Repository: `pfeiffse/slzb-erfolge`
- Basisbranch: `agent/OUTPUT-006B7b2-relay-reserve-label`
- Expected and verified base commit: `338517479c63f84db0c16b90dd6aed8a0ee1ec74`
- Target branch: `agent/OUTPUT-006B7c-final-output-qa`
- QA checkpoint commit: `1a3c66d769c7e54e04e941893421627e4c794886`
- Remote SHA verified after checkpoint push: `1a3c66d769c7e54e04e941893421627e4c794886`
- Working tree after checkpoint push: clean. Screenshots and temporary artifacts are excluded.

## Canonical types, formats, and status

The repository has five Sports Story types (`single-result`, `athlete-selected-results`, `selected-event-results`, `team-result`, `relay-result`) plus the separate Broadcast Studio athlete-introduction flow. The 30 rows below retain the requested six canonical labels. Team and relay A3/Social are disabled in the production selector; the athlete-introduction selector offers Full, Split, Reel, and Social, but no A3 path.

Format dimensions: Monitor Full 1920×1080; Monitor Split 1080×1215; Reel 1080×1920; A3 landscape 420×297 mm (the existing A3 canvas is 1587×1123); Social 4:5 1080×1350. `BLOCKED` means the exact matrix row did not receive the required end-to-end preview/export, media, crop, and visual verification; it is not a pass inferred from unit tests.

| Story type | Format | Status | Existing renderer / path | Evidence and limitation |
|---|---|---|---|---|
| Athletenvorstellung | Monitor Full | BLOCKED | Broadcast Studio original athlete renderer; shared dynamic scene controller | Focused dynamic-output tests passed; this exact row's browser preview/export and visual parity remain incomplete. |
| Athletenvorstellung | Monitor Split | BLOCKED | Broadcast Studio original athlete renderer; shared dynamic scene controller | Crop and dynamic-output tests passed; exact row not fully browser-verified. |
| Athletenvorstellung | Reel | BLOCKED | Broadcast Studio original athlete renderer; shared dynamic scene controller | No complete row-specific browser/export and visual verification. |
| Athletenvorstellung | A3 quer | UNSUPPORTED | No A3 option in the athlete-introduction flow | Verified against the existing format selector; no support added. |
| Athletenvorstellung | Social 4:5 | BLOCKED | Broadcast Studio Social/original athlete output | Social renderer and privacy gate are exercised by focused tests; exact athlete-introduction export row not fully verified. |
| Einzelergebnis | Monitor Full | BLOCKED | Sports Story shared dynamic scene path | Canonical-ID/result tests and representative dynamic exports passed; exact row incomplete. |
| Einzelergebnis | Monitor Split | BLOCKED | Sports Story shared dynamic scene path | Focused output and crop coverage passed; exact preview/export parity incomplete. |
| Einzelergebnis | Reel | BLOCKED | Sports Story shared dynamic scene path | Representative Reel coverage passed; exact row incomplete. |
| Einzelergebnis | A3 quer | BLOCKED | `zeichneA3Vollbild()` | A3 renderer, data association, and visual samples tested; exact row lacks complete export/browser evidence. |
| Einzelergebnis | Social 4:5 | BLOCKED | `zeichneSocialFormat()` | Social renderer and data association tested; exact row lacks complete export/browser evidence. |
| Athleten-Ergebnisse | Monitor Full | BLOCKED | Sports Story shared dynamic scene path | Multi-result identity/order tests passed; exact row incomplete. |
| Athleten-Ergebnisse | Monitor Split | BLOCKED | Sports Story shared dynamic scene path | Multi-result and crop coverage passed; exact row incomplete. |
| Athleten-Ergebnisse | Reel | BLOCKED | Sports Story shared dynamic scene path | No complete row-specific preview/export and visual evidence. |
| Athleten-Ergebnisse | A3 quer | BLOCKED | `zeichneA3Vollbild()` | A3 multi-result and pagination tests passed; exact row incomplete. |
| Athleten-Ergebnisse | Social 4:5 | BLOCKED | `zeichneSocialFormat()` | Original Social renderer covered; exact row incomplete. |
| Event-Ergebnisse | Monitor Full | BLOCKED | Sports Story shared dynamic scene path | Stable-ID/order/deduplication tests passed, including compact five-scene reference; exact browser parity remains incomplete. |
| Event-Ergebnisse | Monitor Split | BLOCKED | Sports Story shared dynamic scene path | Focused selected-event tests passed; exact row incomplete. |
| Event-Ergebnisse | Reel | BLOCKED | Sports Story shared dynamic scene path | No complete row-specific browser/export evidence. |
| Event-Ergebnisse | A3 quer | BLOCKED | `zeichneA3Vollbild()` | A3 result renderer tests passed; exact multi-person event row incomplete. |
| Event-Ergebnisse | Social 4:5 | BLOCKED | `zeichneSocialFormat()` | Social renderer tests passed; exact multi-person event row incomplete. |
| Mannschaftsergebnis | Monitor Full | BLOCKED | Shared Broadcast Studio team scenes | Stored member order, canonical IDs, long-name wrapping, and approved-media tests passed; full E2E/visual row incomplete. |
| Mannschaftsergebnis | Monitor Split | BLOCKED | Shared Broadcast Studio team scenes | Focused responsive/layout tests passed; exact E2E/export row incomplete. |
| Mannschaftsergebnis | Reel | BLOCKED | Shared Broadcast Studio team scenes | Exact E2E/export and visual row incomplete. |
| Mannschaftsergebnis | A3 quer | UNSUPPORTED | Disabled for `team-result` | Explicit production selector restriction verified; no renderer or support added. |
| Mannschaftsergebnis | Social 4:5 | UNSUPPORTED | Disabled for `team-result` | Explicit production selector restriction verified; no renderer or support added. |
| Staffelergebnis | Monitor Full | BLOCKED | Shared Broadcast Studio team scenes | Reserve and member-order tests passed; exact E2E/export/visual row incomplete. |
| Staffelergebnis | Monitor Split | BLOCKED | Shared Broadcast Studio team scenes | Reserve-label regression tests passed; exact E2E/export/visual row incomplete. |
| Staffelergebnis | Reel | BLOCKED | Shared Broadcast Studio team scenes | Exact E2E/export/visual row incomplete. |
| Staffelergebnis | A3 quer | UNSUPPORTED | Disabled for `relay-result` | Explicit production selector restriction verified; no renderer or support added. |
| Staffelergebnis | Social 4:5 | UNSUPPORTED | Disabled for `relay-result` | Explicit production selector restriction verified; no renderer or support added. |

## PODIUM and compact event results

- PODIUM: canonical placement, participant, media, and partial-podium validation tests passed. Focused tests cover the original scene controller, reduced motion, crops, and exports. Full preview/standalone browser parity and the complete visual check remain blocked by stale E2E DOM assumptions; no product defect was confirmed.
- Compact event results: unit/browser fixture tests confirm stable result IDs, saved order, athlete deduplication, and the five-scene reference composition. The current E2E path still has an incomplete synthetic initialization for the legacy athlete output route.
- Team/relay: only isolated synthetic fixtures were exercised. No productive team/relay data was used.

## Baseline E2E failures

- The unchanged expected base produced 9 PASS / 9 FAIL after Chromium was installed. Failures were already present before edits and included the missing Social renderer in a test context, stale/null preview DOM assumptions, incomplete `Auth.canDo` mocks, and a missing `broadcastErgebnisPresentationBauen` script.
- After test-harness corrections, the latest complete `npm run test:e2e:podium` run produced 11 PASS / 7 FAIL. Remaining failures:
  - The event-preview test's legacy `mode=athlete` fixture does not produce `#original-athlete-output`.
  - The PODIUM reel test expects six `.scene[data-phase]` nodes, while the current shared broadcast path renders the active scene into a single node.
  - The PODIUM standalone and three workspace viewport tests expect a `.screen` element in the dynamic broadcast iframe.
  - The overflow test submits a relay result through the `single-result` story type and is correctly rejected as not an individual result.
- These failures are test initialization / obsolete DOM assumptions or an invalid synthetic fixture; no product defect was confirmed. The affected matrix rows stay `BLOCKED`.
- Test assertions were not weakened to manufacture passing results. The suite is not green.

## Changes and verification

- `tests/e2e/output-layout-polish.spec.mjs`: corrected relative base URLs, missing renderer/privacy fixtures, Social canvas ID, monitor-sized athlete-output stub, dynamic-preview assertions, and canonical manifest fixture setup.
- `tests/e2e/podium-workspace.spec.mjs`: corrected current iframe titles, app-relative bases, `Auth.canDo`, selected-event scene expectations, large-manifest fixture size, and missing scripts/mocks.
- No product code, schemas, database objects, consent logic, or output support was changed.
- Passed: `node --test tests/output/*.mjs` (97/97); `node scripts/audit/smoke-test.mjs`; `node scripts/dev/verify.mjs` (51 workspace self-tests); `npm run test:e2e:public` (1/1); syntax checks for changed JavaScript; `git diff --check`.
- Visual samples were inspected from ignored `test-results/` and `/tmp` artifacts for A3, Social, long team names, reserve/active relay members, and dynamic event results. No screenshots are committed. No measured pixel-baseline comparison was performed.
- The repository's required PowerShell wrappers were not run on Linux; their Node equivalents were run. No secret-scanning or coordinated review/CodeQL tool was available in this session.

## Media, crops, standalone, and remaining limits

- Focused tests passed for stable profile/result IDs, channel-approved profile and result media, blocked/missing media, duplicate names, crop normalization/format isolation, reserve markers, manifest source/origin/ID validation, and offline standalone behavior in representative workflows.
- These results do not establish privacy, crop, offline, preview/export, or pixel parity for all supported matrix rows.
- No real production team/relay records were tested; no productive Supabase writes were made. Browser E2E, comprehensive visual review, baseline screenshot comparison, several exact matrix rows, and PODIUM standalone parity remain open.

## Final status

`OUTPUT_006B7C_INCOMPLETE` — this QA does not establish the full 30-row matrix, complete browser/visual parity, or all release criteria. It is not a production approval.
