# STAGING-002 implementation checkpoint

## Implemented

- Added fail-closed platform-independent Node target validation and selftests
  for URL/ref and direct PostgreSQL host/TLS matching.
- Added an ordered replay manifest and local schema replay checker/bundler
  that consumes only existing migration files. It verifies
  `achievement_no_seq` remains the current `achievements.achievement_no`
  default and `next_achievement_no()` still calls `erfolg_seq`.
- Added fixed `STAGING-002` synthetic fixture manifest, seed/reset SQL, static
  fixture selftest, and a guarded psql runner. Write/reset requires explicit
  human, target, schema, and mutation gates. The runner is not invoked.
- Added trainer account provisioning documentation requiring a dedicated
  staging Auth user and explicit `public.profiles` row
  (`user_id`, `role = trainer`, `active = true`); no profile trigger is
  assumed.
- Added local Playwright staging config injection from environment variables,
  staging-origin network allowlisting, ignored storage state and strict
  `pageerror`/`console.error` checks.
- Added six deterministic workspace E2Es, all gated on target, trainer
  credentials, human approval, schema readiness, and fixture readiness.
- Added manual-dispatch CI preparation with repository safety/public smoke
  first and opt-in authenticated tests afterward. CI does not seed/reset
  fixtures.
- Repair 01 addresses independent review finding HIGH: Playwright now rejects
  service-role/secret keys and permits only structurally valid `role: anon`
  legacy JWTs or `sb_publishable_` keys before browser config injection.
  Dedicated unit tests cover both accepted formats and malformed/privileged
  key cases.

## Blockers

- Requested `docs/technical/STAGING-001_SCHEMA_NEEDS_ANALYSIS.md` is absent.
- Existing repository migration files do not define all metadata-confirmed
  workspace relations; the schema checker identifies five missing relations.
  No new schema was fabricated, so fixture writes and authenticated tests
  remain blocked.
- No staging credentials, Auth user/profile, schema, or fixture readiness are
  available in this local checkout.
- Independent review 01 returned CHANGES_REQUIRED (HIGH); repair 01 is
  implemented and awaits independent re-review. This developer did not review
  its own implementation.

## Not performed

No Supabase CLI link/push, remote SQL, Auth/profile creation, secret/CI-secret
creation, branch-protection change, remote fixture write, Supabase project
mutation, push, PR, or merge.
