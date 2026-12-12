# STAGING-001 – Authoritative Production Schema Metadata – Phase 3

## Provenance and safety

Human-approved, read-only structural metadata obtained from the production Supabase instance. No production row data, credentials, JWTs, API keys, passwords or secrets are contained in this file.

## achievement_status enum – PRODUCTION_SCHEMA_CONFIRMED

Ordered labels:

1. Entwurf
2. Unvollständig
3. Eingereicht
4. Rückfrage an Melder
5. Datenprüfung
6. Dublettenverdacht
7. Einwilligungsprüfung
8. Redaktion
9. Freigabe Öffentlichkeitsarbeit
10. Teilweise freigegeben
11. Freigegeben
12. Veröffentlicht
13. Archiviert
14. Wegen Einwilligung gesperrt
15. Widerrufen
16. Zur Löschung vorgemerkt
17. Gelöscht/Anonymisiert

## Achievement permission helpers – PRODUCTION_SCHEMA_CONFIRMED

### slzb_can_edit_achievement(target_id uuid)

- Returns: boolean
- Owner: postgres
- Volatility: STABLE
- SECURITY DEFINER: yes
- search_path: public
- Behavior confirmed from production definition:
  - target achievement must exist and `deleted_at IS NULL`
  - `slzb_user_active()` must be true
  - reporter may edit when `reporter_id = auth.uid()`, role is trainer/mitarbeiter/schueler, and status is one of Entwurf, Unvollständig, Eingereicht, Rückfrage an Melder
  - redaktion/oea/datenschutz/admin may edit through the elevated-role path

### slzb_can_view_achievement(target_id uuid)

- Returns: boolean
- Owner: postgres
- Volatility: STABLE
- SECURITY DEFINER: yes
- search_path: public
- Behavior confirmed from production definition:
  - target achievement must exist
  - `slzb_user_active()` must be true
  - reporter may view own achievement
  - redaktion/oea/datenschutz/admin may view through elevated-role path
  - deleted achievements require admin role

## Achievement helper EXECUTE grants – PRODUCTION_SCHEMA_CONFIRMED

Both `slzb_can_edit_achievement` and `slzb_can_view_achievement` have EXECUTE grants for:

- anon
- authenticated
- postgres (grantable)
- service_role

Browser E2E must use only a normal authenticated staging identity. Service-role credentials must never be exposed to browser tests or storageState.

## Sequences – PRODUCTION_SCHEMA_CONFIRMED

Both sequences exist independently in production:

### public.achievement_no_seq
- bigint
- start 1
- increment 1
- minimum 1
- maximum 9223372036854775807
- cycle NO

### public.erfolg_seq
- bigint
- start 1
- increment 1
- minimum 1
- maximum 9223372036854775807
- cycle NO

## Sequence discrepancy – PRESERVE, DO NOT NORMALIZE

Production contains both sequence names.

- The confirmed `achievements.achievement_no` column default references `achievement_no_seq`.
- The confirmed `next_achievement_no()` routine references `erfolg_seq`.

This is therefore a real production structural divergence, not a metadata error. STAGING-001 must reproduce both sequences if both application paths remain reachable. No migration or normalization is authorized by this metadata document.

## E2E implications

The remaining blockers identified in Phase 2 are now materially resolved:

- achievement_status labels are confirmed.
- achievement view/edit helper definitions are confirmed.
- helper EXECUTE grants are confirmed.
- both achievement-number sequences are confirmed to exist.

Together with Phase 1 and Phase 2 metadata, a `trainer` staging test account remains the least-privilege candidate for the six minimum authenticated Workspace E2E flows. The account must have an explicit active `profiles` row because the targeted trigger metadata did not confirm automatic profile provisioning.

The active E2E-05 path may use achievement participants with `student_id = NULL`; no synthetic `students` row should be introduced solely for the minimal E2E suite unless later implementation evidence proves it necessary.

## Human decisions for implementation

Before any infrastructure mutation, Human approval is still required for:

1. the exact separate Supabase project/environment to designate as staging;
2. creation/provisioning of the dedicated staging Auth user;
3. creation of its explicit `profiles` row with role `trainer` and `active = true`;
4. storage of staging-only credentials in local/CI secret storage;
5. any privileged staging fixture reset mechanism;
6. enabling CI/merge gates.

No production data may be copied into staging. Fixtures must remain synthetic and idempotent.
