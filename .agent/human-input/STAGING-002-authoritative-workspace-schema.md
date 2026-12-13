# STAGING-002 - Authoritative Workspace Schema Completion

## Provenance
Human-approved read-only production schema metadata. No production row data or secrets.

## Purpose
This input closes the remaining STAGING-002 replay gaps for the five workspace relations.

## Confirmed foreign-key actions

- `competition_entries.athlete_profile_id` -> `athleten_profile.id`; constraint `competition_entries_athlete_profile_id_fkey`; ON DELETE `CASCADE`; ON UPDATE `NO ACTION`.
- `competition_entries.competition_id` -> `competitions.id`; constraint `competition_entries_competition_id_fkey`; ON DELETE `CASCADE`; ON UPDATE `NO ACTION`.
- `competition_entry_participants.athlete_profile_id` -> `athleten_profile.id`; constraint `competition_entry_participants_athlete_profile_id_fkey`; ON DELETE `RESTRICT`; ON UPDATE `NO ACTION`.
- `competition_entry_participants.entry_id` -> `competition_entries.id`; constraint `competition_entry_participants_entry_id_fkey`; ON DELETE `CASCADE`; ON UPDATE `NO ACTION`.
- `competition_participants.athlete_profile_id` -> `athleten_profile.id`; constraint `competition_participants_athlete_profile_id_fkey`; ON DELETE `CASCADE`; ON UPDATE `NO ACTION`.
- `competition_participants.competition_id` -> `competitions.id`; constraint `competition_participants_competition_id_fkey`; ON DELETE `CASCADE`; ON UPDATE `NO ACTION`.
- `competition_result_participants.athlete_profile_id` -> `athleten_profile.id`; constraint `competition_result_participants_athlete_profile_id_fkey`; ON DELETE `CASCADE`; ON UPDATE `NO ACTION`.
- `competition_result_participants.result_id` -> `competition_results.id`; constraint `competition_result_participants_result_id_fkey`; ON DELETE `CASCADE`; ON UPDATE `NO ACTION`.
- `competition_results.athlete_profile_id` -> `athleten_profile.id`; constraint `competition_results_athlete_profile_id_fkey`; ON DELETE `SET NULL`; ON UPDATE `NO ACTION`.
- `competition_results.competition_id` -> `competitions.id`; constraint `competition_results_competition_id_fkey`; ON DELETE `SET NULL`; ON UPDATE `NO ACTION`.
- `competition_results.entry_id` -> `competition_entries.id`; constraint `competition_results_entry_id_fkey`; ON DELETE `SET NULL`; ON UPDATE `NO ACTION`.
- `competition_results.sport_id` -> `sports.id`; constraint `competition_results_sport_id_fkey`; ON DELETE `SET NULL`; ON UPDATE `NO ACTION`.

## Confirmed CHECK constraints visible in supplied metadata

- `competition_results` / `competition_results_result_type_check`: `CHECK (result_type = ANY (ARRAY['individual'::text, 'relay'::text, 'team'::text, 'match'::text, 'ranking'::text, 'summary'::text]))`
- `competition_results` / `competition_results_status_check`: `CHECK (status = ANY (ARRAY['vorlaeufig'::text, 'bestaetigt'::text, 'veroeffentlicht'::text, 'korrigiert'::text]))`
- `competition_results` / `competition_results_summary_competition_check`: `CHECK (result_type <> 'summary'::text OR competition_id IS NOT NULL)`

## Previously human-confirmed column details required by blocker

- `competition_entry_participants.id`: uuid NOT NULL, default `gen_random_uuid()`
- `competition_entry_participants.entry_id`: uuid NOT NULL
- `competition_entry_participants.athlete_profile_id`: uuid NOT NULL
- `competition_entry_participants.participant_role`: text NULL, no default
- `competition_entry_participants.position`: integer/int4 NULL, no default
- `competition_entry_participants.is_reserve`: boolean NOT NULL, default false
- `competition_entry_participants.created_by`: uuid NULL, default `auth.uid()`
- `competition_entry_participants.created_at`: timestamptz NOT NULL, default `now()`

## Previously human-confirmed RLS policy contract for competition_entry_participants

- RLS enabled.
- SELECT: authenticated, `slzb_user_active()`.
- INSERT WITH CHECK: active user, `created_by = auth.uid()`, role in trainer/mitarbeiter/schueler/redaktion/oea/admin.
- UPDATE USING/WITH CHECK: active user and owner OR redaktion/oea/admin.
- DELETE USING: active user and owner OR redaktion/oea/admin.

## Safety
Use only as schema metadata. Do not derive or copy production row data. Do not execute remote mutations solely because this file exists.
