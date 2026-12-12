# STAGING-001 – Authoritative Production Schema Metadata – Phase 2

## Provenance and safety

Human-approved structural metadata obtained read-only from the production Supabase instance for STAGING-001.

This file contains schema metadata, constraints, RLS/policy metadata, enum metadata, routine definitions/grants, trigger metadata and index metadata. It contains NO production row data, passwords, JWTs, API keys or other secrets.

## Evidence supplied by human

### 01_COLUMNS

Confirmed production columns for the minimum authenticated E2E scope:

- `competitions`: `id text NOT NULL` default `WB-` + random UUID prefix; `name text NOT NULL`; optional `organizer`, `location`, `starts_on`, `ends_on`, `level`, `sport_id`, `created_by`, source metadata and `imported_at`.
- `sports`: `id text NOT NULL`, `name text NOT NULL`, `code text NOT NULL`, optional `category`, `active boolean NOT NULL default true`, `disciplines text[] NOT NULL default {}`.
- `profiles`: `user_id uuid NOT NULL`, `username text NOT NULL`, `display_name text NOT NULL`, `role app_role NOT NULL default trainer`, `active boolean NOT NULL default true`, `created_at timestamptz NOT NULL default now()`.
- `athleten_profile`: UUID PK plus name fields, sport/class/squad fields, optional image/storage fields, active/broadcast fields, birth year, club, `external_ids jsonb NOT NULL default {}`, `name_aliases text[] NOT NULL default {}`.
- `competition_entry_participants`: UUID id; `entry_id uuid NOT NULL`; `athlete_profile_id uuid NOT NULL`; optional participant role/position; `is_reserve boolean NOT NULL default false`; `created_by uuid default auth.uid()`; `created_at timestamptz NOT NULL default now()`.
- `achievements`: UUID id, `achievement_no text NOT NULL`, report/title/sport/discipline/competition/event/result fields, `status achievement_status NOT NULL default Entwurf`, reporter fields, consent/article/draft/duplicate/version/deletion fields, optional `profil_id` and `result_id`.
- `achievement_participants`: UUID id; `achievement_id uuid NOT NULL`; optional `student_id text`; `participant_role text NOT NULL default Athlet`; `consent_status text NOT NULL default Nicht geprüft`; optional `created_at` default now().

Full field-level source was supplied in the Human-approved SQL output. No production table rows were read.

### 02_CONSTRAINTS

Production-confirmed constraints relevant to staging:

- `competitions`: PK `(id)`; FK `created_by -> auth.users(id)`; FK `sport_id -> sports(id)`.
- `sports`: PK `(id)`; UNIQUE `(code)`; UNIQUE `(name)`.
- `profiles`: PK `(user_id)`; FK `user_id -> auth.users(id) ON DELETE CASCADE`; UNIQUE `(username)`.
- `athleten_profile`: PK `(id)`; FK `erstellt_von -> auth.users(id)`; CHECK birth_year null or 1900..2100.
- `competition_entry_participants`: PK `(id)`; FK `entry_id -> competition_entries(id) ON DELETE CASCADE`; FK `athlete_profile_id -> athleten_profile(id) ON DELETE RESTRICT`; UNIQUE `(entry_id, athlete_profile_id)`.
- `competition_participants`: production-confirmed UNIQUE `(competition_id, athlete_profile_id)`.
- `competition_result_participants`: production-confirmed UNIQUE `(result_id, athlete_profile_id)`; result/profile FKs and position check confirmed.
- `competition_entries`: production constraints confirm stable competition/profile FKs, `created_by -> auth.users(id)`, status/entry/source checks.
- `competition_results`: production constraints confirm competition/entry/profile/sport/auth FKs and result/status/placement/medal/event checks.
- `achievements`: PK `(id)`; UNIQUE `(achievement_no)`; FKs to `competitions`, `auth.users` reporter/deleted_by, `athleten_profile`, `competition_results`, `sports`; placement check.
- `achievement_participants`: PK `(id)`; FK `achievement_id -> achievements(id) ON DELETE CASCADE`; FK `student_id -> students(id)`; UNIQUE `(achievement_id, student_id)`.

The earlier ambiguity caused by information_schema joins is resolved for the two workspace candidates: the production index/constraint evidence confirms the composite UNIQUE definitions above.

### 03_RLS_STATUS

RLS is enabled (`rowsecurity = true`) on all queried minimum-scope tables:

- `achievement_participants`
- `achievements`
- `athleten_profile`
- `competition_entry_participants`
- `competitions`
- `profiles`
- `sports`

Previously supplied Phase-1 evidence also confirms RLS on `competition_entries`, `competition_participants`, `competition_results`, and `competition_result_participants`.

### 04_POLICIES

Production policy evidence confirms:

- `competitions`: authenticated SELECT allowed; INSERT requires active user, `created_by = auth.uid()` and role in trainer/mitarbeiter/redaktion/oea/admin; UPDATE owner or redaktion/oea/admin; DELETE admin.
- `competition_entry_participants`: authenticated SELECT requires active user; INSERT requires active user, `created_by = auth.uid()` and role in trainer/mitarbeiter/schueler/redaktion/oea/admin; UPDATE/DELETE owner or redaktion/oea/admin.
- `athleten_profile`: authenticated insert is tied to `erstellt_von = auth.uid()`; authenticated read/update/delete policies exist, with elevated redaktion/oea/admin or admin paths; a broadcast read policy also exists for suitably released active profiles.
- `profiles`: self-or-admin SELECT; admin-only INSERT/UPDATE; admin DELETE other users.
- `sports`: authenticated SELECT policy `true`.
- `achievements`: authenticated INSERT requires active user, `reporter_id = auth.uid()`, non-deleted row and role in trainer/mitarbeiter/schueler/redaktion/oea/admin; SELECT/UPDATE allow own reports or elevated editorial/privacy/admin roles; DELETE admin only; public widget read only for released/published non-deleted rows.
- `achievement_participants`: authenticated operations are guarded by `slzb_can_view_achievement` / `slzb_can_edit_achievement`; an anonymous widget read policy exists for released/published parent achievements.

This means achievement E2E additionally depends on the definitions/grants of `slzb_can_view_achievement` and `slzb_can_edit_achievement`, which were referenced by the confirmed policies but were not included in the requested function-metadata bundle.

### 05_TABLE_GRANTS

The supplied production grants show the queried tables have grants for expected Supabase roles (`anon`, `authenticated`, `service_role`, plus owner `postgres`) with RLS still providing row-level enforcement. In particular, authenticated has the table privileges needed by the tested CRUD paths, subject to RLS. No service-role credential is to be exposed to Playwright/browser tests.

### 06_APP_ROLE

Production-confirmed enum labels, in order:

1. `trainer`
2. `redaktion`
3. `oea`
4. `datenschutz`
5. `admin`
6. `mitarbeiter`
7. `schueler`

### 07_FUNCTIONS

Production-confirmed relevant routines:

#### `current_user_role()`
- returns `app_role`
- owner `postgres`
- STABLE, SECURITY DEFINER
- `search_path=public`
- returns role from `profiles` where `user_id=auth.uid()` and profile is active.

#### `slzb_has_role(allowed app_role[])`
- returns boolean
- owner `postgres`
- STABLE, SECURITY DEFINER
- `search_path=public`
- checks `current_user_role() = ANY(allowed)`.

#### `slzb_user_active()`
- returns boolean
- owner `postgres`
- STABLE, SECURITY DEFINER
- `search_path=public`
- checks for an active `profiles` row with `user_id = auth.uid()`.

#### `create_competition_result_with_participants(p_result jsonb, p_participants jsonb default [])`
- returns jsonb
- owner `postgres`
- not SECURITY DEFINER
- `search_path=public`
- inserts `competition_results` with `created_by = auth.uid()` and then inserts linked `competition_result_participants`; therefore normal RLS remains material to the E2E path.

#### `next_achievement_no()`
- returns text
- owner `postgres`
- not SECURITY DEFINER
- generates `ERF-` number using sequence `erfolg_seq`.

#### Important sequence discrepancy
The production column metadata for `achievements.achievement_no` reports a default using `achievement_no_seq`, while `next_achievement_no()` uses `erfolg_seq`. This is a confirmed structural discrepancy and MUST NOT be silently normalized. Before a deterministic staging seed relies on either path, the implementation plan must decide which application path is actually invoked and ensure the required production-equivalent sequence(s) exist in staging.

### 08_ROUTINE_GRANTS

Production metadata confirms EXECUTE grants for the queried routines. Notable observations:

- `create_competition_result_with_participants`: EXECUTE includes `authenticated` (also anon/service_role/postgres in supplied metadata).
- `current_user_role`: EXECUTE includes PUBLIC/authenticated and other standard roles.
- `next_achievement_no`: EXECUTE includes PUBLIC/authenticated and other standard roles.
- `slzb_has_role`: EXECUTE includes authenticated and standard Supabase roles.
- `slzb_user_active`: EXECUTE includes authenticated and standard Supabase roles.

The Staging browser/E2E account must use only the normal authenticated client path. No service-role key belongs in browser storageState or frontend configuration.

### 09_TRIGGERS

The targeted trigger query returned an empty array. No queried `profiles` / `athleten_profile` / `auth.users` provisioning trigger is confirmed by this evidence.

Therefore STAGING-001 must not assume automatic creation of a `profiles` row after creating an Auth user. Account provisioning must be designed explicitly and confirmed before staging implementation.

### 10_INDEXES

Production-confirmed relevant indexes include:

- `competition_participants`: UNIQUE `(competition_id, athlete_profile_id)` plus competition/profile lookup indexes.
- `competition_result_participants`: UNIQUE `(result_id, athlete_profile_id)`.
- `competition_entry_participants`: UNIQUE `(entry_id, athlete_profile_id)` plus entry/profile indexes.
- `achievement_participants`: UNIQUE `(achievement_id, student_id)`.
- `achievements`: UNIQUE `(achievement_no)`, PK, and indexes on deleted_at, profil_id and result_id.
- `athleten_profile`: PK plus name/sport indexes.
- `competitions`: PK.
- `profiles`: PK `(user_id)`, UNIQUE `(username)`, plus case-insensitive unique `lower(username)` index.
- `sports`: PK plus UNIQUE `(code)` and `(name)`.

## Updated staging dependency conclusions

For the six authenticated Workspace E2E flows, production structure is now confirmed for the major tables and core role helpers. Remaining explicit dependencies before provisioning are narrower:

1. Definitions and EXECUTE grants for `slzb_can_view_achievement(...)` and `slzb_can_edit_achievement(...)`, because confirmed achievement-participant policies call them.
2. Exact `achievement_status` enum labels, because achievement schema/policies reference this enum.
3. Required sequence definitions for `achievement_no_seq` and `erfolg_seq`, because confirmed production metadata references both names.
4. Whether a separate `students` fixture/table contract is required for E2E-05, because `achievement_participants.student_id` references `students(id)` while the modern workspace also uses athlete profiles. This must be resolved from the actual active form path, not guessed.
5. Explicit staging account/profile provisioning procedure, because targeted trigger metadata returned no auto-provisioning trigger.

Storage/media and import RPC remain outside the minimum six-flow scope unless separately approved.

## Minimum E2E role recommendation

`trainer` remains the recommended minimum role for the dedicated staging E2E account, subject to confirmation of the two achievement permission helper functions.

Reasoning from production-confirmed policies:
- trainer can create competitions, entries, entry participants, competition participants and results when active and when ownership fields equal `auth.uid()` as required.
- result participants can be written for results owned by the same authenticated user.
- trainer can insert its own achievement because the achievement insert policy explicitly includes trainer and requires `reporter_id = auth.uid()`.
- elevated roles redaktion/oea/admin provide broader update/delete powers that the six roundtrip tests do not need and therefore are not least privilege.
- deterministic cleanup of result fixtures cannot rely on trainer deleting `competition_results`, because confirmed DELETE policy requires redaktion/oea/admin. Cleanup should be a staging-only privileged reset step outside the browser E2E identity.

## Synthetic fixture plan

No production IDs or content are to be copied. Planned staging-only fixture set:

- one synthetic competition, generated in staging using staging-compatible required fields;
- one synthetic sport;
- four synthetic athlete profiles, no production names/images/storage paths;
- four competition participants;
- six entries distributed across the four profiles;
- matching `competition_entry_participants` only where the tested start type requires them;
- three synthetic results plus linked result participants;
- one synthetic existing achievement and, for E2E-05, one newly created synthetic achievement if the active form contract is confirmed;
- one dedicated staging Auth user plus one active `profiles` row with role `trainer`;
- no images and no media bucket dependencies in the minimum suite.

All staging fixture generation must be idempotent and hard-guarded against production project identifiers before any write is permitted.

## E2E safety requirements

- E2E authentication must target staging only.
- credentials stay outside Git, supplied through local/CI secret environment variables.
- Playwright may persist a staging-only `storageState`; it must be gitignored.
- `pageerror` fails tests.
- unexpected browser `console.error` fails tests; any allowlist must be explicit and justified.
- browser tests never receive a service-role credential.
- privileged fixture reset, if later implemented, runs only in a controlled staging setup/teardown process and fails closed when the project identity is not the approved staging project.

## Human decisions still required

Before provisioning STAGING-001, confirm the five remaining structural points listed above. No database/Auth/RLS/Storage/Secret/CI change is authorized by this document.
