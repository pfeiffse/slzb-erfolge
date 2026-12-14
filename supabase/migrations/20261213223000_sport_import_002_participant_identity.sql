-- SPORT-IMPORT-002: resolve and retain explicitly confirmed source identities
-- without modifying athlete profile master data or widening existing RLS.
BEGIN;

CREATE TABLE public.competition_result_participant_identities (
    result_id uuid NOT NULL,
    athlete_profile_id uuid NOT NULL,
    position integer NOT NULL CHECK (position >= 1),
    source_namespace text NOT NULL
        CHECK (source_namespace ~ '^[a-z0-9][a-z0-9_-]{0,49}$'),
    external_participant_id text,
    normalized_source_name text,
    identity_context_key text NOT NULL,
    identity_confirmed boolean NOT NULL DEFAULT false,
    recorded_by uuid NOT NULL REFERENCES auth.users(id),
    confirmed_by uuid REFERENCES auth.users(id),
    recorded_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (result_id, athlete_profile_id),
    FOREIGN KEY (result_id, athlete_profile_id)
        REFERENCES public.competition_result_participants(result_id, athlete_profile_id)
        ON DELETE CASCADE,
    CHECK (
        external_participant_id IS NULL
        OR (
            external_participant_id = btrim(external_participant_id)
            AND length(external_participant_id) BETWEEN 1 AND 200
        )
    ),
    CHECK (
        normalized_source_name IS NULL
        OR (
            normalized_source_name = btrim(normalized_source_name)
            AND length(normalized_source_name) BETWEEN 1 AND 200
        )
    ),
    CHECK (length(identity_context_key) BETWEEN 1 AND 500),
    CHECK (
        (identity_confirmed AND confirmed_by IS NOT NULL
            AND (external_participant_id IS NOT NULL OR normalized_source_name IS NOT NULL))
        OR (NOT identity_confirmed AND confirmed_by IS NULL)
    )
);

CREATE INDEX competition_result_participant_identity_external_idx
    ON public.competition_result_participant_identities (
        source_namespace,
        external_participant_id
    )
    WHERE identity_confirmed AND external_participant_id IS NOT NULL;

CREATE INDEX competition_result_participant_identity_alias_idx
    ON public.competition_result_participant_identities (
        source_namespace,
        normalized_source_name,
        identity_context_key
    )
    WHERE identity_confirmed AND normalized_source_name IS NOT NULL;

ALTER TABLE public.competition_result_participant_identities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.competition_result_participant_identities
    FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.competition_result_participant_identities TO service_role;
REVOKE ALL ON FUNCTION public.import_competition_results_batch(
    text, uuid, jsonb, text, text, boolean
) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.result_import_profile_identity_metadata(
    p_profile_ids uuid[]
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_has_external_ids boolean;
    v_has_name_aliases boolean;
    v_has_birth_year boolean;
    v_has_club boolean;
    v_external_expression text;
    v_alias_expression text;
    v_birth_year_expression text;
    v_club_expression text;
    v_profile record;
    v_profiles jsonb := '[]'::jsonb;
    v_user_id uuid := auth.uid();
BEGIN
    IF v_user_id IS NULL
       OR NOT public.slzb_user_active()
       OR NOT public.slzb_has_role(
            ARRAY[
                'trainer'::public.app_role,
                'mitarbeiter'::public.app_role,
                'schueler'::public.app_role,
                'redaktion'::public.app_role,
                'oea'::public.app_role,
                'admin'::public.app_role
            ]
       ) THEN
        RAISE EXCEPTION 'Keine Berechtigung für den Ergebnisimport.'
            USING ERRCODE = '42501';
    END IF;
    IF p_profile_ids IS NULL OR cardinality(p_profile_ids) > 2000 THEN
        RAISE EXCEPTION 'Die Profilmetadaten-Anfrage ist ungültig.'
            USING ERRCODE = '22023';
    END IF;

    SELECT EXISTS (
               SELECT 1
                 FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'athleten_profile'
                  AND column_name = 'external_ids'
           ),
           EXISTS (
               SELECT 1
                 FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'athleten_profile'
                  AND column_name = 'name_aliases'
           ),
           EXISTS (
               SELECT 1
                 FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'athleten_profile'
                  AND column_name = 'birth_year'
           ),
           EXISTS (
               SELECT 1
                 FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'athleten_profile'
                  AND column_name = 'club'
           )
      INTO v_has_external_ids, v_has_name_aliases, v_has_birth_year, v_has_club;

    v_external_expression := CASE
        WHEN v_has_external_ids THEN 'to_jsonb(external_ids)'
        ELSE 'NULL::jsonb'
    END;
    v_alias_expression := CASE
        WHEN v_has_name_aliases THEN 'to_jsonb(name_aliases)'
        ELSE 'NULL::jsonb'
    END;
    v_birth_year_expression := CASE
        WHEN v_has_birth_year THEN 'to_jsonb(birth_year)'
        ELSE 'NULL::jsonb'
    END;
    v_club_expression := CASE
        WHEN v_has_club THEN 'to_jsonb(club)'
        ELSE 'NULL::jsonb'
    END;

    FOR v_profile IN EXECUTE
        'SELECT id, ' || v_external_expression || ' AS external_ids, ' ||
        v_alias_expression || ' AS name_aliases, ' ||
        v_birth_year_expression || ' AS birth_year, ' ||
        v_club_expression || ' AS club ' ||
        'FROM public.athleten_profile ' ||
        'WHERE aktiv IS TRUE AND id = ANY ($1) ORDER BY id'
        USING p_profile_ids
    LOOP
        v_profiles := v_profiles || jsonb_build_array(
            jsonb_build_object(
                'id', v_profile.id,
                'external_ids', coalesce(v_profile.external_ids, '{}'::jsonb),
                'name_aliases', coalesce(v_profile.name_aliases, '[]'::jsonb),
                'birth_year', v_profile.birth_year,
                'club', v_profile.club
            )
        );
    END LOOP;

    RETURN jsonb_build_object(
        'schema', jsonb_build_object(
            'external_ids', v_has_external_ids,
            'name_aliases', v_has_name_aliases,
            'birth_year', v_has_birth_year,
            'club', v_has_club
        ),
        'profiles', v_profiles
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.result_import_profile_identity_metadata(uuid[])
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.result_import_profile_identity_metadata(uuid[])
    TO authenticated;

CREATE OR REPLACE FUNCTION public.result_import_lookup_participant_identities(
    p_identities jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_identity jsonb;
    v_namespace text;
    v_external_id text;
    v_source_name text;
    v_context_key text;
    v_candidates jsonb;
    v_results jsonb := '[]'::jsonb;
    v_count integer := 0;
BEGIN
    IF v_user_id IS NULL
       OR NOT public.slzb_user_active()
       OR NOT public.slzb_has_role(
            ARRAY[
                'trainer'::public.app_role,
                'mitarbeiter'::public.app_role,
                'schueler'::public.app_role,
                'redaktion'::public.app_role,
                'oea'::public.app_role,
                'admin'::public.app_role
            ]
       ) THEN
        RAISE EXCEPTION 'Keine Berechtigung für den Ergebnisimport.'
            USING ERRCODE = '42501';
    END IF;
    IF p_identities IS NULL OR jsonb_typeof(p_identities) <> 'array'
       OR jsonb_array_length(p_identities) > 2000 THEN
        RAISE EXCEPTION 'Die Identitätsanfrage ist ungültig.'
            USING ERRCODE = '22023';
    END IF;

    FOR v_identity IN SELECT value FROM jsonb_array_elements(p_identities)
    LOOP
        v_count := v_count + 1;
        IF jsonb_typeof(v_identity) <> 'object' THEN
            RAISE EXCEPTION 'Quellidentität % ist ungültig.', v_count
                USING ERRCODE = '22023';
        END IF;

        v_namespace := coalesce(v_identity->>'source_namespace', '');
        v_external_id := NULLIF(btrim(v_identity->>'external_id'), '');
        v_source_name := NULLIF(btrim(v_identity->>'normalized_source_name'), '');
        v_context_key := coalesce(
            NULLIF(v_identity->>'identity_context_key', ''),
            'v1:["","",""]'
        );
        IF v_namespace !~ '^[a-z0-9][a-z0-9_-]{0,49}$'
           OR length(v_external_id) > 200
           OR length(v_source_name) > 200
           OR length(v_context_key) > 500
           OR (v_external_id IS NULL AND v_source_name IS NULL) THEN
            RAISE EXCEPTION 'Quellidentität % überschreitet die Grenzen oder ist unvollständig.', v_count
                USING ERRCODE = '22023';
        END IF;
        IF v_namespace = 'generic_csv' AND v_external_id IS NOT NULL THEN
            RAISE EXCEPTION 'Externe Beteiligten-IDs benötigen einen spezifischen Quell-Namespace; generic_csv ist gesperrt.'
                USING ERRCODE = '22023';
        END IF;

        IF v_external_id IS NOT NULL THEN
            SELECT coalesce(
                jsonb_agg(candidate.profile_id ORDER BY candidate.profile_id),
                '[]'::jsonb
            )
              INTO v_candidates
              FROM (
                  SELECT DISTINCT identity.athlete_profile_id AS profile_id
                    FROM public.competition_result_participant_identities AS identity
                    JOIN public.athleten_profile AS profile
                      ON profile.id = identity.athlete_profile_id
                   WHERE identity.identity_confirmed
                     AND profile.aktiv IS TRUE
                     AND identity.source_namespace = v_namespace
                     AND identity.external_participant_id = v_external_id
              ) AS candidate;
        ELSE
            SELECT coalesce(
                jsonb_agg(candidate.profile_id ORDER BY candidate.profile_id),
                '[]'::jsonb
            )
              INTO v_candidates
              FROM (
                  SELECT DISTINCT identity.athlete_profile_id AS profile_id
                    FROM public.competition_result_participant_identities AS identity
                    JOIN public.athleten_profile AS profile
                      ON profile.id = identity.athlete_profile_id
                   WHERE identity.identity_confirmed
                     AND profile.aktiv IS TRUE
                     AND identity.source_namespace = v_namespace
                     AND identity.normalized_source_name = v_source_name
                     AND identity.identity_context_key = v_context_key
              ) AS candidate;
        END IF;

        v_results := v_results || jsonb_build_array(
            jsonb_build_object(
                'row_number', v_identity->'row_number',
                'participant_index', v_identity->'participant_index',
                'source_namespace', v_namespace,
                'external_id', v_external_id,
                'normalized_source_name', v_source_name,
                'identity_context_key', v_context_key,
                'match_kind', CASE
                    WHEN v_external_id IS NOT NULL THEN 'SOURCE_ID'
                    ELSE 'SOURCE_ALIAS'
                END,
                'candidate_profile_ids', v_candidates
            )
        );
    END LOOP;

    RETURN v_results;
END;
$function$;

REVOKE ALL ON FUNCTION public.result_import_lookup_participant_identities(jsonb)
    FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.result_import_lookup_participant_identities(jsonb)
    TO authenticated;

CREATE OR REPLACE FUNCTION public.import_competition_results_batch_with_identities(
    p_competition_id text,
    p_batch_id uuid,
    p_items jsonb,
    p_mapping_version text,
    p_parser_version text,
    p_dry_run boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
    v_user_id uuid := auth.uid();
    v_response jsonb;
    v_result_item jsonb;
    v_input_item jsonb;
    v_participant jsonb;
    v_identity_payload jsonb;
    v_existing_payload jsonb;
    v_identity_row jsonb;
    v_result_id uuid;
    v_status text;
    v_item_index integer;
    v_position integer;
    v_source_type text;
    v_namespace text;
    v_external_id text;
    v_source_name text;
    v_context_key text;
    v_confirmed boolean;
    v_identity_conflict boolean;
    v_unchanged_delta integer := 0;
    v_conflict_delta integer := 0;
    v_import jsonb;
    v_source_context jsonb;
    v_lock_key text;
BEGIN
    IF v_user_id IS NULL
       OR NOT public.slzb_user_active()
       OR NOT public.slzb_has_role(
            ARRAY[
                'trainer'::public.app_role,
                'mitarbeiter'::public.app_role,
                'schueler'::public.app_role,
                'redaktion'::public.app_role,
                'oea'::public.app_role,
                'admin'::public.app_role
            ]
       ) THEN
        RAISE EXCEPTION 'Keine Berechtigung für den Ergebnisimport.'
            USING ERRCODE = '42501';
    END IF;
    IF p_dry_run IS NULL THEN
        RAISE EXCEPTION 'Der Vorschau-Modus muss ausdrücklich true oder false sein.'
            USING ERRCODE = '22023';
    END IF;
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array'
       OR jsonb_array_length(p_items) > 1000 THEN
        RAISE EXCEPTION 'Der Import muss eine Liste mit höchstens 1000 Zeilen enthalten.'
            USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
        SELECT 1
          FROM jsonb_array_elements(p_items) AS request(item)
         WHERE CASE
             WHEN jsonb_typeof(request.item->'row_number') = 'number'
              AND request.item->>'row_number' ~ '^[1-9][0-9]{0,9}$'
             THEN (request.item->>'row_number')::numeric > 2147483647
             ELSE true
         END
    ) THEN
        RAISE EXCEPTION 'Jede Quellzeile benötigt eine eindeutige positive Zeilennummer.'
            USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
        SELECT request.item->>'row_number'
          FROM jsonb_array_elements(p_items) AS request(item)
         GROUP BY request.item->>'row_number'
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Quellzeilennummern müssen innerhalb des Imports eindeutig sein.'
            USING ERRCODE = '22023';
    END IF;

    FOR v_input_item IN SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        v_source_type := coalesce(v_input_item->>'source_type', '');
        IF v_source_type !~ '^[a-z0-9][a-z0-9_-]{0,49}$' THEN
            RAISE EXCEPTION 'Der Quell-Namespace muss exakt kleingeschrieben sein und darf höchstens 50 Zeichen aus a-z, 0-9, _ oder - enthalten.'
                USING ERRCODE = '22023';
        END IF;
        v_import := coalesce(v_input_item#>'{source_data,_import}', '{}'::jsonb);
        v_source_context := coalesce(v_input_item->'source_data'->'source_context', '{}'::jsonb);

        IF length(coalesce(v_import->>'value_kind', '')) > 80
           OR length(coalesce(v_import->>'source_event_id', '')) > 200
           OR length(coalesce(v_import->>'source_result_id', '')) > 200
           OR length(coalesce(v_import->>'source_team_id', '')) > 200
           OR length(coalesce(v_import->>'entry_id', '')) > 200
           OR length(coalesce(v_import->>'category', '')) > 100
           OR length(coalesce(v_import->>'source_classification', '')) > 100
           OR length(coalesce(v_import#>>'{achievement,label}', '')) > 160
           OR length(coalesce(v_source_context->>'competition', '')) > 300
           OR length(coalesce(v_source_context->>'location', '')) > 200
           OR length(coalesce(v_source_context->>'sport', '')) > 100
           OR length(coalesce(v_source_context->>'season', '')) > 80
           OR length(coalesce(v_source_context->>'event_time', '')) > 40
           OR length(coalesce(v_source_context->>'time_zone', '')) > 80 THEN
            RAISE EXCEPTION 'Ein kanonisches Importfeld überschreitet seine erlaubte Länge.'
                USING ERRCODE = '22023';
        END IF;
        IF v_source_type = 'generic_csv'
           AND (
               coalesce(v_input_item->>'source_external_id', '')
                   !~ '^fingerprint-v1-[0-9a-f]{64}$'
               OR NULLIF(btrim(v_import->>'source_event_id'), '') IS NOT NULL
               OR NULLIF(btrim(v_import->>'source_result_id'), '') IS NOT NULL
               OR EXISTS (
                   SELECT 1
                     FROM jsonb_array_elements(
                         CASE
                             WHEN jsonb_typeof(v_input_item->'participants') = 'array'
                             THEN v_input_item->'participants'
                             ELSE '[]'::jsonb
                         END
                     ) AS participant(value)
                    WHERE NULLIF(btrim(participant.value->>'source_external_id'), '') IS NOT NULL
               )
           ) THEN
            RAISE EXCEPTION 'Externe Ergebnis- oder Beteiligten-IDs benötigen einen spezifischen Quell-Namespace; generic_csv ist für externe IDs gesperrt.'
                USING ERRCODE = '22023';
        END IF;

        IF jsonb_typeof(v_input_item->'participants') = 'array' THEN
            FOR v_participant IN
                SELECT value FROM jsonb_array_elements(v_input_item->'participants')
            LOOP
                v_namespace := coalesce(v_participant->>'source_namespace', '');
                v_external_id := NULLIF(btrim(v_participant->>'source_external_id'), '');
                v_source_name := NULLIF(btrim(v_participant->>'source_name_normalized'), '');
                v_context_key := coalesce(
                    NULLIF(v_participant->>'identity_context_key', ''),
                    'v1:["","",""]'
                );
                v_confirmed := coalesce(
                    (v_participant->>'identity_confirmed')::boolean,
                    false
                );

                IF length(coalesce(v_participant->>'participant_role', '')) > 80
                   OR length(coalesce(v_external_id, '')) > 200
                   OR length(coalesce(v_source_name, '')) > 200
                   OR length(v_context_key) > 500
                   OR ((v_external_id IS NOT NULL OR v_source_name IS NOT NULL)
                       AND (
                           v_namespace !~ '^[a-z0-9][a-z0-9_-]{0,49}$'
                           OR v_namespace <> v_source_type
                       ))
                   OR (v_confirmed AND v_external_id IS NULL AND v_source_name IS NULL)
                   OR (v_confirmed AND v_namespace <> v_source_type) THEN
                    RAISE EXCEPTION 'Eine Beteiligten-Quellidentität überschreitet ihre Grenzen oder ist ungültig.'
                        USING ERRCODE = '22023';
                END IF;
            END LOOP;
        END IF;
    END LOOP;

    IF EXISTS (
        SELECT 1
          FROM (
              SELECT item.value->>'source_type' AS source_namespace,
                     NULLIF(btrim(participant.value->>'source_external_id'), '') AS external_id,
                     (participant.value->>'athlete_profile_id')::uuid AS profile_id
                FROM jsonb_array_elements(p_items) AS item(value)
                CROSS JOIN LATERAL jsonb_array_elements(
                    CASE
                        WHEN jsonb_typeof(item.value->'participants') = 'array'
                        THEN item.value->'participants'
                        ELSE '[]'::jsonb
                    END
                ) AS participant(value)
               WHERE coalesce((item.value->>'selected')::boolean, false)
                 AND coalesce((participant.value->>'identity_confirmed')::boolean, false)
                 AND NULLIF(btrim(participant.value->>'source_external_id'), '') IS NOT NULL
          ) AS confirmed_ids
         GROUP BY source_namespace, external_id
        HAVING count(DISTINCT profile_id) > 1
    ) OR EXISTS (
        SELECT 1
          FROM (
              SELECT item.value->>'source_type' AS source_namespace,
                     NULLIF(btrim(participant.value->>'source_name_normalized'), '') AS source_name,
                     coalesce(
                         NULLIF(participant.value->>'identity_context_key', ''),
                         'v1:["","",""]'
                     ) AS context_key,
                     (participant.value->>'athlete_profile_id')::uuid AS profile_id
                FROM jsonb_array_elements(p_items) AS item(value)
                CROSS JOIN LATERAL jsonb_array_elements(
                    CASE
                        WHEN jsonb_typeof(item.value->'participants') = 'array'
                        THEN item.value->'participants'
                        ELSE '[]'::jsonb
                    END
                ) AS participant(value)
               WHERE coalesce((item.value->>'selected')::boolean, false)
                 AND coalesce((participant.value->>'identity_confirmed')::boolean, false)
                 AND NULLIF(btrim(participant.value->>'source_name_normalized'), '') IS NOT NULL
          ) AS confirmed_aliases
         GROUP BY source_namespace, source_name, context_key
        HAVING count(DISTINCT profile_id) > 1
    ) THEN
        RAISE EXCEPTION 'Eine bestätigte Quellidentität wird innerhalb des Imports mehreren Profilen zugeordnet.'
            USING ERRCODE = '22023';
    END IF;

    FOR v_lock_key IN
        SELECT lock_token
          FROM (
              SELECT DISTINCT jsonb_build_array(
                  'sport-import-participant-identity-v1',
                  item.value->>'source_type',
                  'external',
                  NULLIF(btrim(participant.value->>'source_external_id'), '')
              )::text AS lock_token
                FROM jsonb_array_elements(p_items) AS item(value)
                CROSS JOIN LATERAL jsonb_array_elements(
                    CASE
                        WHEN jsonb_typeof(item.value->'participants') = 'array'
                        THEN item.value->'participants'
                        ELSE '[]'::jsonb
                    END
                ) AS participant(value)
               WHERE coalesce((participant.value->>'identity_confirmed')::boolean, false)
                 AND NULLIF(btrim(participant.value->>'source_external_id'), '') IS NOT NULL
              UNION
              SELECT DISTINCT jsonb_build_array(
                  'sport-import-participant-identity-v1',
                  item.value->>'source_type',
                  'alias',
                  NULLIF(btrim(participant.value->>'source_name_normalized'), ''),
                  coalesce(
                      NULLIF(participant.value->>'identity_context_key', ''),
                      'v1:["","",""]'
                  )
              )::text AS lock_token
                FROM jsonb_array_elements(p_items) AS item(value)
                CROSS JOIN LATERAL jsonb_array_elements(
                    CASE
                        WHEN jsonb_typeof(item.value->'participants') = 'array'
                        THEN item.value->'participants'
                        ELSE '[]'::jsonb
                    END
                ) AS participant(value)
               WHERE coalesce((participant.value->>'identity_confirmed')::boolean, false)
                 AND NULLIF(btrim(participant.value->>'source_name_normalized'), '') IS NOT NULL
          ) AS identity_locks
         ORDER BY lock_token
    LOOP
        PERFORM pg_advisory_xact_lock(hashtextextended(v_lock_key, 0));
    END LOOP;

    v_response := public.import_competition_results_batch(
        p_competition_id,
        p_batch_id,
        p_items,
        p_mapping_version,
        p_parser_version,
        p_dry_run
    );

    FOR v_result_item, v_item_index IN
        SELECT response_item.value, response_item.ordinality::integer - 1
          FROM jsonb_array_elements(v_response->'items')
               WITH ORDINALITY AS response_item(value, ordinality)
    LOOP
        v_status := v_result_item->>'status';
        v_result_id := NULLIF(v_result_item->>'result_id', '')::uuid;
        SELECT input_item.value
          INTO v_input_item
          FROM jsonb_array_elements(p_items) AS input_item(value)
         WHERE input_item.value->>'row_number' = v_result_item->>'row_number'
         LIMIT 1;

        IF v_input_item IS NULL THEN
            RAISE EXCEPTION 'Die Importantwort konnte keiner Quellzeile zugeordnet werden.'
                USING ERRCODE = '22023';
        END IF;

        SELECT coalesce(
            jsonb_agg(
                jsonb_build_object(
                    'athlete_profile_id', participant.value->>'athlete_profile_id',
                    'position', NULLIF(participant.value->>'position', '')::integer,
                    'source_namespace', coalesce(participant.value->>'source_namespace', ''),
                    'external_participant_id', NULLIF(btrim(participant.value->>'source_external_id'), ''),
                    'normalized_source_name', NULLIF(btrim(participant.value->>'source_name_normalized'), ''),
                    'identity_context_key', coalesce(
                        NULLIF(participant.value->>'identity_context_key', ''),
                        'v1:["","",""]'
                    ),
                    'identity_confirmed', coalesce(
                        (participant.value->>'identity_confirmed')::boolean,
                        false
                    )
                )
                ORDER BY
                    NULLIF(participant.value->>'position', '')::integer,
                    participant.value->>'athlete_profile_id'
            ) FILTER (
                WHERE NULLIF(btrim(participant.value->>'source_external_id'), '') IS NOT NULL
                   OR NULLIF(btrim(participant.value->>'source_name_normalized'), '') IS NOT NULL
            ),
            '[]'::jsonb
        )
          INTO v_identity_payload
          FROM jsonb_array_elements(coalesce(v_input_item->'participants', '[]'::jsonb))
               AS participant(value);

        SELECT EXISTS (
                SELECT 1
                  FROM jsonb_array_elements(v_identity_payload) AS source_identity(value)
                 WHERE coalesce((source_identity.value->>'identity_confirmed')::boolean, false)
                   AND EXISTS (
                       SELECT 1
                         FROM public.competition_result_participant_identities AS prior
                        WHERE prior.identity_confirmed
                          AND prior.athlete_profile_id <>
                              (source_identity.value->>'athlete_profile_id')::uuid
                          AND prior.source_namespace =
                              source_identity.value->>'source_namespace'
                          AND (
                              (
                                  NULLIF(
                                      source_identity.value->>'external_participant_id',
                                      ''
                                  ) IS NOT NULL
                                  AND prior.external_participant_id =
                                      source_identity.value->>'external_participant_id'
                              )
                              OR (
                                  NULLIF(
                                      source_identity.value->>'normalized_source_name',
                                      ''
                                  ) IS NOT NULL
                                  AND prior.normalized_source_name =
                                      source_identity.value->>'normalized_source_name'
                                  AND prior.identity_context_key =
                                      source_identity.value->>'identity_context_key'
                              )
                          )
                   )
            )
          INTO v_identity_conflict;

        IF v_status = 'new' AND p_dry_run AND v_identity_conflict THEN
            v_status := 'conflict';
            v_conflict_delta := v_conflict_delta + 1;
            v_response := jsonb_set(
                v_response,
                ARRAY['items', v_item_index::text, 'status'],
                to_jsonb(v_status),
                true
            );
            v_response := jsonb_set(
                v_response,
                ARRAY['items', v_item_index::text, 'message'],
                to_jsonb('Eine bestätigte Quellidentität ist bereits einem anderen Profil zugeordnet.'::text),
                true
            );
        ELSIF v_status = 'inserted' AND v_result_id IS NOT NULL THEN
            IF v_identity_conflict THEN
                RAISE EXCEPTION 'Eine bestätigte Quellidentität ist bereits einem anderen Profil zugeordnet.'
                    USING ERRCODE = '22023';
            END IF;

            FOR v_identity_row IN SELECT value FROM jsonb_array_elements(v_identity_payload)
            LOOP
                INSERT INTO public.competition_result_participant_identities (
                    result_id,
                    athlete_profile_id,
                    position,
                    source_namespace,
                    external_participant_id,
                    normalized_source_name,
                    identity_context_key,
                    identity_confirmed,
                    recorded_by,
                    confirmed_by
                ) VALUES (
                    v_result_id,
                    (v_identity_row->>'athlete_profile_id')::uuid,
                    (v_identity_row->>'position')::integer,
                    v_identity_row->>'source_namespace',
                    NULLIF(v_identity_row->>'external_participant_id', ''),
                    NULLIF(v_identity_row->>'normalized_source_name', ''),
                    v_identity_row->>'identity_context_key',
                    coalesce((v_identity_row->>'identity_confirmed')::boolean, false),
                    v_user_id,
                    CASE
                        WHEN coalesce((v_identity_row->>'identity_confirmed')::boolean, false)
                        THEN v_user_id
                        ELSE NULL
                    END
                );
            END LOOP;
        ELSIF v_status = 'unchanged' AND v_result_id IS NOT NULL THEN
            SELECT coalesce(
                jsonb_agg(
                    jsonb_build_object(
                        'athlete_profile_id', identity.athlete_profile_id,
                        'position', identity.position,
                        'source_namespace', identity.source_namespace,
                        'external_participant_id', identity.external_participant_id,
                        'normalized_source_name', identity.normalized_source_name,
                        'identity_context_key', identity.identity_context_key,
                        'identity_confirmed', identity.identity_confirmed
                    )
                    ORDER BY identity.position, identity.athlete_profile_id
                ),
                '[]'::jsonb
            )
              INTO v_existing_payload
              FROM public.competition_result_participant_identities AS identity
             WHERE identity.result_id = v_result_id;

            IF v_existing_payload IS DISTINCT FROM v_identity_payload THEN
                v_status := 'conflict';
                v_conflict_delta := v_conflict_delta + 1;
                v_unchanged_delta := v_unchanged_delta + 1;
                v_response := jsonb_set(
                    v_response,
                    ARRAY['items', v_item_index::text, 'status'],
                    to_jsonb(v_status),
                    true
                );
                v_response := jsonb_set(
                    v_response,
                    ARRAY['items', v_item_index::text, 'message'],
                    to_jsonb('Gleicher Quellschlüssel mit abweichender Beteiligten-Quellidentität; keine Änderung vorgenommen.'::text),
                    true
                );
            END IF;
        END IF;
    END LOOP;

    IF v_conflict_delta > 0 THEN
        v_response := jsonb_set(
            v_response,
            '{unchanged}',
            to_jsonb(greatest(0, coalesce((v_response->>'unchanged')::integer, 0) - v_unchanged_delta)),
            true
        );
        v_response := jsonb_set(
            v_response,
            '{conflicts}',
            to_jsonb(coalesce((v_response->>'conflicts')::integer, 0) + v_conflict_delta),
            true
        );
        IF NOT p_dry_run THEN
            UPDATE public.competition_result_import_batches AS batch
               SET counts = jsonb_set(
                   jsonb_set(
                       batch.counts,
                       '{unchanged}',
                       to_jsonb(greatest(0, coalesce((batch.counts->>'unchanged')::integer, 0) - v_unchanged_delta)),
                       true
                   ),
                   '{conflicts}',
                   to_jsonb(coalesce((batch.counts->>'conflicts')::integer, 0) + v_conflict_delta),
                   true
               )
             WHERE batch.id = p_batch_id
               AND batch.created_by = v_user_id
               AND batch.competition_id = p_competition_id;
        END IF;
    END IF;

    RETURN v_response;
END;
$function$;

REVOKE ALL ON FUNCTION public.import_competition_results_batch_with_identities(
    text, uuid, jsonb, text, text, boolean
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_competition_results_batch_with_identities(
    text, uuid, jsonb, text, text, boolean
) TO authenticated;

COMMIT;
