# STAGING-002 - Authoritative Workspace Schema Completion (Final)

## Provenance

Human-approved read-only metadata from the production Supabase schema. Contains no production rows, credentials, JWTs, passwords, API keys, or secrets.

## Purpose

This file explicitly closes the schema-replay metadata gaps reported for the five workspace relations:

- competition_entries
- competition_participants
- competition_entry_participants
- competition_results
- competition_result_participants

The definitions below must be used exactly. Do not infer different values from frontend code.

## competition_entries CHECK constraints

### competition_entries_status_check
`CHECK (status = ANY (ARRAY['geplant'::text, 'bestaetigt'::text, 'gestartet'::text, 'beendet'::text, 'nicht_gestartet'::text, 'abgemeldet'::text]))`

### competition_entries_entry_type_check
`CHECK (entry_type = ANY (ARRAY['individual'::text, 'relay'::text, 'team'::text, 'pair'::text, 'double'::text, 'boat'::text, 'other'::text]))`

### competition_entries_source_type_check
`CHECK (source_type = ANY (ARRAY['manual'::text, 'generic_text'::text, 'generic_csv'::text, 'lenex'::text, 'speedskatingnews'::text, 'website'::text, 'api'::text, 'other'::text]))`

## competition_results CHECK constraints

### competition_results_result_type_check
`CHECK (result_type = ANY (ARRAY['individual'::text, 'relay'::text, 'team'::text, 'match'::text, 'ranking'::text, 'summary'::text]))`

### competition_results_status_check
`CHECK (status = ANY (ARRAY['vorlaeufig'::text, 'bestaetigt'::text, 'veroeffentlicht'::text, 'korrigiert'::text]))`

### competition_results_placement_check
`CHECK (placement IS NULL OR placement >= 1)`

### competition_results_medal_check
`CHECK (medal IS NULL OR medal = ANY (ARRAY['Gold'::text, 'Silber'::text, 'Bronze'::text, 'keine'::text))`

### competition_results_event_reference_check
`CHECK (competition_id IS NOT NULL OR NULLIF(TRIM(BOTH FROM competition_name), ''::text) IS NOT NULL)`

### competition_results_individual_athlete_check
`CHECK (result_type <> 'individual'::text OR athlete_profile_id IS NOT NULL)`

### competition_results_summary_competition_check
`CHECK (result_type <> 'summary'::text OR competition_id IS NOT NULL)`

## competition_result_participants CHECK constraint

### competition_result_participants_position_check
`CHECK (position IS NULL OR position >= 1)`

## competition_entry_participants column contract

- `id`: uuid, NOT NULL, default `gen_random_uuid()`
- `entry_id`: uuid, NOT NULL
- `athlete_profile_id`: uuid, NOT NULL
- `participant_role`: text, NULL, no default
- `position`: integer/int4, NULL, no default
- `is_reserve`: boolean, NOT NULL, default false
- `created_by`: uuid, NULL, default `auth.uid()`
- `created_at`: timestamptz, NOT NULL, default `now()`
- UNIQUE `(entry_id, athlete_profile_id)`

## Foreign-key actions

All confirmed ON UPDATE actions below are `NO ACTION`.

- `competition_entries.athlete_profile_id -> athleten_profile.id`: ON DELETE CASCADE; ON UPDATE NO ACTION
- `competition_entries.competition_id -> competitions.id`: ON DELETE CASCADE; ON UPDATE NO ACTION
- `competition_entry_participants.athlete_profile_id -> athleten_profile.id`: ON DELETE RESTRICT; ON UPDATE NO ACTION
- `competition_entry_participants.entry_id -> competition_entries.id`: ON DELETE CASCADE; ON UPDATE NO ACTION
- `competition_participants.athlete_profile_id -> athleten_profile.id`: ON DELETE CASCADE; ON UPDATE NO ACTION
- `competition_participants.competition_id -> competitions.id`: ON DELETE CASCADE; ON UPDATE NO ACTION
- `competition_result_participants.athlete_profile_id -> athleten_profile.id`: ON DELETE CASCADE; ON UPDATE NO ACTION
- `competition_result_participants.result_id -> competition_results.id`: ON DELETE CASCADE; ON UPDATE NO ACTION
- `competition_results.athlete_profile_id -> athleten_profile.id`: ON DELETE SET NULL; ON UPDATE NO ACTION
- `competition_results.competition_id -> competitions.id`: ON DELETE SET NULL; ON UPDATE NO ACTION
- `competition_results.entry_id -> competition_entries.id`: ON DELETE SET NULL; ON UPDATE NO ACTION
- `competition_results.sport_id -> sports.id`: ON DELETE SET NULL; ON UPDATE NO ACTION

Additionally, previously Human-confirmed constraints establish `created_by -> auth.users(id)` for competition_entries, competition_participants, and competition_results.

## RLS contract for competition_entry_participants

RLS is enabled.

- SELECT for authenticated: `slzb_user_active()`
- INSERT WITH CHECK: `slzb_user_active() AND created_by = auth.uid() AND slzb_has_role(ARRAY['trainer'::app_role, 'mitarbeiter'::app_role, 'schueler'::app_role, 'redaktion'::app_role, 'oea'::app_role, 'admin'::app_role])`
- UPDATE USING/WITH CHECK: `slzb_user_active() AND (created_by = auth.uid() OR slzb_has_role(ARRAY['redaktion'::app_role, 'oea'::app_role, 'admin'::app_role]))`
- DELETE USING: `slzb_user_active() AND (created_by = auth.uid() OR slzb_has_role(ARRAY['redaktion'::app_role, 'oea'::app_role, 'admin'::app_role]))`

The RLS contracts for competition_entries, competition_participants, competition_results, and competition_result_participants are already Human-confirmed in the earlier STAGING-001 inputs.

## Replay rule

If the STAGING-002 replay checker still reports these five workspace relations as missing after ingesting this file and the prior STAGING-001 Human inputs, treat that as a replay/checker implementation defect, not as authorization to request or infer more production schema metadata.

## Safety

This file authorizes no remote mutation. It is schema evidence only. Remote staging provisioning remains a separate Human Gate.
