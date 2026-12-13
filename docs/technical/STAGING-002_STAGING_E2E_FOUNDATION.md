# STAGING-002 – Staging E2E foundation

**Current status: `READY_FOR_STAGING_HUMAN_PROVISIONING`**

## Safety boundary

This task adds repository-side staging tooling only. No Supabase CLI link or
push, remote SQL, Auth user, profile, secret, CI secret, branch protection,
fixture write, or project mutation was performed. No production rows or IDs
are used. The approved target is hard-coded into the fail-closed checker:

- URL: `https://mvowwpuitmtnvqvbknhm.supabase.co`
- project ref: `mvowwpuitmtnvqvbknhm`

The checker rejects all other hosts, refs, protocols, URL paths, query strings,
and fragments. Fixture application also needs a second exact database-host
match, explicit human authorization, schema-readiness approval, and separate
write/reset gates. Browser code uses only a staging anon key; no service-role
credential is accepted or stored in Playwright state.

## Schema replay status

`supabase/staging/replay-manifest.json` lists the repository's migration
definitions in order and all five versioned Human-approved STAGING-001/002
schema evidence files. `node scripts/staging/schema-replay.mjs --check`
verifies that these evidence files are present, that all required workspace
relations are in the replay chain, and that the dump retains both independently confirmed
achievement sequences and their distinct existing use:

- `achievements.achievement_no` still defaults through
  `public.achievement_no_seq`.
- `next_achievement_no()` still calls `nextval('erfolg_seq')`.

No achievement sequence/default/function was changed. The approved
STAGING-001/002 evidence now supplies the exact schema contract for the five
previously missing workspace relations. Migration
`20261201090000_workspace_schema_replay.sql` reproduces their columns,
constraints, foreign-key actions, RLS enablement and confirmed policies.
The replay checker tracks the evidence paths as inputs instead of treating
their absence from SQL migration files as missing production metadata.
It pins the complete workspace migration SHA-256 over canonical SQL text:
CRLF and CR line endings are normalized to LF before hashing, while SQL
content, spacing, comments and ordering remain significant. Readiness therefore
fails on any schema-contract drift independent of the checkout's line endings.
Schema replay is locally ready; staging E2E and fixture writes still require
their separate target, human-approval, account and fixture-readiness gates.

The optional `--bundle` mode writes only existing migration source text to
stdout. It does not invoke Supabase or connect to a database. Do not pipe this
output into a remote SQL executor.

## Synthetic fixtures and reset

The fixed fixture manifest and SQL live in `supabase/staging/`. All IDs are
dedicated `STAGING-002` synthetic identifiers. Competition/sport markers,
`source_data.fixture_marker`, and fixed UUIDs are checked before the seed can
upsert. Reset is restricted to fixed IDs and marker-qualified parent rows; it
contains no broad table deletes.

Safe, local-only checks:

```sh
node scripts/staging/target.mjs --self-test
node scripts/staging/schema-replay.mjs --check
node scripts/staging/fixtures.mjs --check
```

The seed/reset runner remains fail-closed unless a human separately sets all
required target, approval, schema, and write/reset environment gates. The local
schema replay is ready, but these human gates were not set. Direct database
URLs must use TLS and the exact `db.mvowwpuitmtnvqvbknhm.supabase.co` host.
Neither seed nor reset was executed for this task. The runner is not called by
CI.

## Staging trainer account provisioning (manual, human-gated)

Do not use a production account. After a human approves staging provisioning:

1. In the approved staging Supabase project only, create a dedicated
   email/password Auth user through the Dashboard.
2. Record that new staging Auth user's UUID from the staging Dashboard.
3. Explicitly create its `public.profiles` row. Do not assume an Auth trigger
   creates this row; the approved metadata confirms no such trigger.
4. Verify the inserted row is the dedicated user with `role = 'trainer'` and
   `active = true`. Trainer is the least-privilege role for the requested
   roundtrip flows.
5. Store staging-only login material in approved local/CI secret storage.
   Never put it in files, browser logs, or `storageState`.

Example SQL template for an authorized staging operator only; replace both
placeholders with the newly created staging account values. This task did not
execute it:

```sql
INSERT INTO public.profiles (user_id, username, display_name, role, active)
VALUES (
  '<STAGING_AUTH_USER_UUID>'::uuid,
  '<DEDICATED_STAGING_USERNAME>',
  'Staging E2E trainer',
  'trainer'::public.app_role,
  true
);
```

## Browser configuration and gates

Playwright intercepts only the app's local `config.js` and supplies
`STAGING_SUPABASE_URL` plus `STAGING_SUPABASE_ANON_KEY` from the process
environment. The committed app configuration is not rewritten or used as a
staging fallback. Requests are allowed only to the local E2E server and the
validated staging origin; all other origins are blocked. Authenticated tests
fail on any `pageerror` or unexpected `console.error`.
Tracing is disabled for authentication/setup and authenticated E2Es so failed
login traces cannot persist credential request payloads.

Before returning gates or injecting the key, Playwright accepts only a
structurally valid legacy JWT whose parsed payload has exactly `role: anon`,
or the `sb_publishable_` public-key format. Service-role JWTs, secret-key
prefixes, malformed JWTs, and missing/unrecognized roles are rejected without
logging the supplied key.

The following environment variable names are used; values remain outside Git:

- `STAGING_SUPABASE_URL`
- `STAGING_SUPABASE_REF`
- `STAGING_SUPABASE_ANON_KEY`
- `STAGING_E2E_EMAIL`
- `STAGING_E2E_PASSWORD`
- `STAGING_E2E_APPROVED=1` (human authorization)
- `STAGING_SCHEMA_READY=1` (human-confirmed approved schema replay)
- `STAGING_FIXTURES_READY=1` (human-confirmed synthetic fixture readiness)
- `STAGING_DATABASE_URL` (fixture utility only; never browser/CI)
- `STAGING_FIXTURE_WRITE=I_UNDERSTAND_STAGING_MUTATION`
- `STAGING_FIXTURE_RESET=I_APPROVE_STAGING_RESET` (reset only)

Authentication setup saves only Playwright's local-app auth state to
`.auth/staging-state.json`, which is gitignored. Browser state contains no
service-role key. With absent credentials/human gates, setup and all six
authenticated flows report SKIP/BLOCKED; they never fall back to production.

The six flows are: event → workspace; workspace → participants → back;
workspace → starts → back; workspace → result entry → back; workspace →
message form → back; workspace → broadcast → back.

## CI preparation

`.github/workflows/staging-e2e.yml` is workflow-dispatch only. It runs
repository safety/schema/fixture checks and the public smoke first. The
authenticated staging job is opt-in via a boolean dispatch input and uses
secret names only. It does not seed/reset fixtures or run migrations. Do not
enable this job until the approved schema is provisioned in the designated
staging project, the dedicated staging trainer/profile and fixtures are
provisioned, and CI secret/environment gates are approved.

## Approved schema evidence

The replay manifest records the three STAGING-001 inputs and both
STAGING-002 inputs as the authoritative structural evidence. The generated
workspace migration is schema-only and does not authorize or perform any
Supabase remote mutation.
