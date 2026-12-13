# PROD-003 Release Blocker Fix

## Basis and scope

- Baseline: `main` at `ae5456848578866cb65b8f2c245379d517848b3d`.
- Branch: `agent/PROD-003-release-blocker-fix`.
- PROD-002 was not merged. Its reviewed workspace/start-management, test, and E2E changes were selectively adopted.
- No production or staging mutation was performed. Database changes are only in the versioned migration `supabase/migrations/20261213130000_prod003_release_blockers.sql`.

## Blocker disposition

| Blocker | Status | Disposition |
|---|---|---|
| B-01 | FIXED | Workspace dashboard exposes real controls for participants, starts, and result entry. Authenticated E2E helpers click those controls; these paths do not call `window.competitionWorkspaceOpen()`. |
| B-02 | TEMPORARILY_RESTRICTED | The non-atomic start import is disabled in the UI and both direct write/open handlers fail closed. No existing atomic import path was found. The PROD-002 guard on creating starts and changing participant assignments remains; existing start editing and the rest of the workspace remain available. |
| B-03 | FIXED | Anonymous table-wide achievement access is revoked and replaced with the published-widget columns, including fields required by public widgets and the splitscreen. Internal draft, consent, and duplicate-note columns are not granted. The existing published-row RLS policy remains in effect. |
| B-04 | FIXED | Both permissive and duplicate athlete-profile policies are replaced. Every SELECT/INSERT/UPDATE/DELETE policy requires `slzb_user_active()` and retains owner/editor/admin rules. |
| B-05 | FIXED | Participant INSERT/UPDATE/DELETE checks active status and authorization against the parent `competition_entries` row; parent creators and editorial/OEA/admin roles retain access. |
| B-06 | FIXED | Campaign deletion is a single parent-row DELETE. Existing `ON DELETE CASCADE` foreign keys remove candidates and votes in that same database transaction. Other voting operations remain enabled. |
| B-07 | FIXED | The inspected login path uses `signInWithPassword` with the email field. `email_for_username(text)` is revoked from PUBLIC, anon, and authenticated roles; no username lookup is used by the app. |
| B-08 | HUMAN_ACTION_REQUIRED | Campaign/candidate public reads remain limited to active/finished campaigns; vote INSERT checks active status, start/end bounds, and candidate/campaign ownership. Anonymous vote reads and realtime subscriptions are limited to `campaign_id` and `candidate_id`; the standalone and app voting pages no longer query `voter_token`. A client can still submit a different token to bypass the existing per-device uniqueness rule. Enforcing a person-level one-vote guarantee would require a verified voter identity or equivalent server-issued credential, which is not present and would expand the explicitly constrained voting architecture. Human decision is required on accepting the existing per-device model for V1. |
| B-09 | HUMAN_ACTION_REQUIRED | The Edge Function now validates the JWT, an active permitted role, ownership of the submitted achievement, and its submitted status; message values come from the authorized database row. No Supabase function-deployment workflow is configured in this repository. A human must deploy this code through the approved Supabase process; no deployment or production invocation was made. |
| B-10 | FIXED | Athletenvorstellung generation remains available. Local draft saves report success only after a successful write/readback; saved workspace presentations report success only after Supabase confirms the inserted row. Failures are surfaced. |

## Voting product decision

`VOTING_V1_CORE_FEATURE: YES`

`slzb-product-owner` confirmation, explicitly provided in the user request: “Sportler-des-Monats-Wahl bleibt Bestandteil von SLZB Erfolge 1.0.” Voting is a required V1 core feature and remains usable in production. Campaign/candidate management, activation, public voting, and result display remain available. Only the unsafe multi-request deletion sequence was replaced.

## Reviews and release gate

- `slzb-developer`: implementation completed on this branch.
- `slzb-reviewer`: independent static review found two regressions (the standalone vote page still read `voter_token`, and the splitscreen needs `report_type`); both were corrected. The client-supplied token limitation above remains for human decision.
- `slzb-ux-reviewer`: workspace paths use visible controls. Start creation remains disabled as part of the explicitly adopted PROD-002 non-atomic-write guard; verify that this temporary restriction is acceptable for the core starts workflow during staging retest.
- `slzb-product-owner`: the V1 voting requirement is explicitly confirmed in the user request above.
- `slzb-release-manager`: no staging or production changes were made. After human review, apply the migration to staging and retest RLS/permissions, the authenticated workspace click paths, email login, start-import denial, atomic campaign deletion, public voting/results, and athlete-presentation saves. Separately deploy `notify-new-meldung` using the authorized Supabase procedure.

## Verification

- `node scripts/dev/verify.mjs` — passed; includes syntax checks, 51 repository/self-tests, and the 97-resource smoke check.
- `node --test scripts/dev/start-management-safety.test.mjs scripts/dev/workspace-dashboard.test.mjs scripts/dev/prod003-release-blockers.test.mjs` — passed, 29 tests.
- `npm run test:e2e -- --project public-smoke` — passed.
- `npm run test:e2e -- --project staging-authenticated` — 7 tests skipped because staging URL/ref, human approval, and credentials were not configured. Authenticated staging E2E and database-policy behavior therefore remain for the controlled staging retest.
- No staging migration, production migration, Edge Function deployment, or production request was performed.

**Release gate: HUMAN_ACTION_REQUIRED.** Resolve the anonymous-vote identity decision, apply and verify the migration in staging after review, and deploy the Edge Function through the authorized process before release retest.
