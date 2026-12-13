-- SPORT-IMPORT-002: batch audit and an authenticated, atomic result importer.
-- Apply only after the repository's normal human-controlled migration gate.
BEGIN;

CREATE TABLE IF NOT EXISTS public.competition_result_import_batches (
    id uuid PRIMARY KEY,
    competition_id text NOT NULL
        REFERENCES public.competitions(id) ON DELETE CASCADE,
    created_by uuid NOT NULL
        REFERENCES auth.users(id),
    source_type text NOT NULL,
    parser_version text NOT NULL,
    mapping_version text NOT NULL,
    counts jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT competition_result_import_batches_source_type_check
        CHECK (source_type ~ '^[a-z0-9][a-z0-9_-]{0,49}$')
);

ALTER TABLE public.competition_result_import_batches ENABLE ROW LEVEL SECURITY;

CREATE UNIQUE INDEX IF NOT EXISTS competition_results_sport_import_002_source_key
    ON public.competition_results (competition_id, source_type, source_external_id)
    WHERE source_data ? 'sport_import_002'
      AND source_type IS NOT NULL
      AND source_external_id IS NOT NULL;

CREATE POLICY competition_result_import_batches_select
    ON public.competition_result_import_batches
    FOR SELECT TO authenticated
    USING (
        public.slzb_user_active()
        AND (
            created_by = auth.uid()
            OR public.slzb_has_role(
                ARRAY[
                    'redaktion'::public.app_role,
                    'oea'::public.app_role,
                    'admin'::public.app_role
                ]
            )
        )
    );

REVOKE ALL ON TABLE public.competition_result_import_batches
    FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.competition_result_import_batches TO authenticated;
GRANT ALL ON TABLE public.competition_result_import_batches TO service_role;

CREATE OR REPLACE FUNCTION public.import_competition_results_batch(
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
    v_competition_name text;
    v_location text;
    v_sport_id text;
    v_item jsonb;
    v_result jsonb;
    v_participants jsonb;
    v_participant jsonb;
    v_source_data jsonb;
    v_import jsonb;
    v_import_facts jsonb;
    v_source_context jsonb;
    v_source_type text;
    v_source_external_id text;
    v_result_type text;
    v_event_date date;
    v_placement integer;
    v_result_value numeric;
    v_medal text;
    v_discipline text;
    v_round text;
    v_result_unit text;
    v_result_text text;
    v_title text;
    v_source_url text;
    v_athlete_profile_id uuid;
    v_position integer;
    v_participant_role text;
    v_is_reserve boolean;
    v_profile_id uuid;
    v_profile_ids uuid[] := ARRAY[]::uuid[];
    v_participant_payload jsonb;
    v_payload jsonb;
    v_existing_payload jsonb;
    v_payload_hash text;
    v_existing_id uuid;
    v_result_id uuid;
    v_row_number integer;
    v_selected boolean;
    v_status text;
    v_message text;
    v_results jsonb := '[]'::jsonb;
    v_inserted integer := 0;
    v_unchanged integer := 0;
    v_conflicts integer := 0;
    v_skipped integer := 0;
    v_participant_count integer := 0;
    v_item_count integer := 0;
    v_batch_source_type text := NULL;
    v_source_event_id text;
    v_source_result_id text;
    v_family text;
    v_result_status text;
    v_value_kind text;
    v_components jsonb;
    v_component jsonb;
    v_component_key_count integer;
    v_source_row integer;
    v_source_team_id text;
    v_entry_id text;
    v_category text;
    v_source_classification text;
    v_achievement jsonb;
    v_achievement_type text;
    v_achievement_label text;
    v_existing_import jsonb;
    v_existing_context jsonb;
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

    IF p_competition_id IS NULL OR btrim(p_competition_id) = ''
       OR p_batch_id IS NULL THEN
        RAISE EXCEPTION 'Veranstaltung und Importbatch sind erforderlich.'
            USING ERRCODE = '22023';
    END IF;
    IF p_mapping_version IS NULL OR length(p_mapping_version) > 80
       OR p_parser_version IS NULL OR length(p_parser_version) > 80 THEN
        RAISE EXCEPTION 'Mapping- und Parser-Version sind ungültig.'
            USING ERRCODE = '22023';
    END IF;
    IF p_dry_run IS NULL THEN
        RAISE EXCEPTION 'Der Vorschau-Modus muss ausdrücklich true oder false sein.'
            USING ERRCODE = '22023';
    END IF;
    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
        RAISE EXCEPTION 'Der Import muss eine JSON-Liste mit 1 bis 1000 Ergebniszeilen enthalten.'
            USING ERRCODE = '22023';
    END IF;
    IF jsonb_array_length(p_items) = 0
       OR jsonb_array_length(p_items) > 1000 THEN
        RAISE EXCEPTION 'Der Import muss 1 bis 1000 Ergebniszeilen enthalten.'
            USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
        SELECT 1
          FROM jsonb_array_elements(p_items) AS request(item)
         GROUP BY lower(btrim(request.item->>'source_type')),
                  btrim(request.item->>'source_external_id')
        HAVING count(*) > 1
    ) THEN
        RAISE EXCEPTION 'Die Datei enthält doppelte Quellschlüssel; bitte Konflikte zuerst auflösen.'
            USING ERRCODE = '22023';
    END IF;

    SELECT c.name, c.location, c.sport_id
      INTO v_competition_name, v_location, v_sport_id
      FROM public.competitions AS c
     WHERE c.id = p_competition_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Die Zielveranstaltung ist nicht verfügbar.'
            USING ERRCODE = '22023';
    END IF;

    FOR v_lock_key IN
        SELECT DISTINCT
            p_competition_id || ':' ||
            lower(btrim(request.item->>'source_type')) || ':' ||
            btrim(request.item->>'source_external_id')
          FROM jsonb_array_elements(p_items) AS request(item)
         WHERE jsonb_typeof(request.item) = 'object'
           AND NULLIF(btrim(request.item->>'source_type'), '') IS NOT NULL
           AND NULLIF(btrim(request.item->>'source_external_id'), '') IS NOT NULL
         ORDER BY 1
    LOOP
        PERFORM pg_advisory_xact_lock(hashtextextended(v_lock_key, 0));
    END LOOP;

    FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
    LOOP
        v_item_count := v_item_count + 1;
        IF jsonb_typeof(v_item) <> 'object' THEN
            RAISE EXCEPTION 'Importzeile % ist ungültig.', v_item_count
                USING ERRCODE = '22023';
        END IF;

        v_row_number := NULLIF(v_item->>'row_number', '')::integer;
        v_selected := coalesce((v_item->>'selected')::boolean, false);
        v_source_type := lower(btrim(coalesce(v_item->>'source_type', '')));
        v_source_external_id := btrim(coalesce(v_item->>'source_external_id', ''));
        v_result := v_item->'result';
        v_participants := coalesce(v_item->'participants', '[]'::jsonb);
        v_source_data := coalesce(v_item->'source_data', '{}'::jsonb);

        IF v_source_type !~ '^[a-z0-9][a-z0-9_-]{0,49}$'
           OR length(v_source_external_id) = 0
           OR length(v_source_external_id) > 300 THEN
            RAISE EXCEPTION 'Importzeile % benötigt einen gültigen Quell-Namespace und stabilen Schlüssel.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        IF v_batch_source_type IS NULL THEN
            v_batch_source_type := v_source_type;
        ELSIF v_batch_source_type <> v_source_type THEN
            v_batch_source_type := 'mixed';
        END IF;
        IF jsonb_typeof(v_result) <> 'object'
           OR jsonb_typeof(v_participants) <> 'array'
           OR jsonb_typeof(v_source_data) <> 'object' THEN
            RAISE EXCEPTION 'Ergebnis, Beteiligte oder Herkunft in Zeile % sind ungültig.', v_row_number
                USING ERRCODE = '22023';
        END IF;

        v_result_type := lower(btrim(coalesce(v_result->>'result_type', '')));
        IF v_result_type IS NULL
           OR v_result_type NOT IN ('individual', 'relay', 'team', 'match', 'ranking', 'summary') THEN
            RAISE EXCEPTION 'Ergebnistyp in Zeile % ist nicht erlaubt.', v_row_number
                USING ERRCODE = '22023';
        END IF;

        v_event_date := NULLIF(v_result->>'event_date', '')::date;
        v_discipline := NULLIF(btrim(v_result->>'discipline'), '');
        v_round := NULLIF(btrim(v_result->>'round'), '');
        v_result_text := NULLIF(btrim(v_result->>'result_text'), '');
        v_result_unit := NULLIF(btrim(v_result->>'result_unit'), '');
        v_title := NULLIF(btrim(v_result->>'title'), '');
        v_source_url := NULLIF(btrim(v_result->>'source_url'), '');
        v_placement := NULLIF(v_result->>'placement', '')::integer;
        v_result_value := NULLIF(v_result->>'result_value', '')::numeric;
        v_medal := NULLIF(btrim(v_result->>'medal'), '');

        IF v_event_date IS NULL OR v_discipline IS NULL THEN
            RAISE EXCEPTION 'Wettkampftag und Disziplin sind in Zeile % erforderlich.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        IF v_placement IS NOT NULL AND v_placement < 1 THEN
            RAISE EXCEPTION 'Rang in Zeile % muss positiv sein.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        IF v_medal IS NOT NULL AND v_medal NOT IN ('Gold', 'Silber', 'Bronze', 'keine') THEN
            RAISE EXCEPTION 'Medaille in Zeile % ist ungültig.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        IF v_result_type = 'summary' AND p_competition_id IS NULL THEN
            RAISE EXCEPTION 'Gesamtergebnisse müssen einer Veranstaltung zugeordnet sein.'
                USING ERRCODE = '22023';
        END IF;

        v_athlete_profile_id := NULLIF(v_result->>'athlete_profile_id', '')::uuid;
        v_profile_ids := ARRAY[]::uuid[];
        v_participant_payload := '[]'::jsonb;

        FOR v_participant IN SELECT value FROM jsonb_array_elements(v_participants)
        LOOP
            v_profile_id := NULLIF(v_participant->>'athlete_profile_id', '')::uuid;
            IF v_profile_id IS NULL OR v_profile_id = ANY(v_profile_ids) THEN
                RAISE EXCEPTION 'Beteiligtenprofile in Zeile % fehlen oder sind doppelt.', v_row_number
                    USING ERRCODE = '22023';
            END IF;
            v_profile_ids := array_append(v_profile_ids, v_profile_id);
            v_position := NULLIF(v_participant->>'position', '')::integer;
            v_participant_role := NULLIF(left(btrim(v_participant->>'participant_role'), 80), '');
            v_is_reserve := coalesce((v_participant->>'is_reserve')::boolean, false);
            IF v_position IS NOT NULL AND v_position < 1 THEN
                RAISE EXCEPTION 'Beteiligtenposition in Zeile % muss positiv sein.', v_row_number
                    USING ERRCODE = '22023';
            END IF;
            v_participant_payload := v_participant_payload || jsonb_build_array(
                jsonb_build_object(
                    'athlete_profile_id', v_profile_id,
                    'participant_role', v_participant_role,
                    'position', v_position,
                    'is_reserve', v_is_reserve
                )
            );
        END LOOP;
        SELECT coalesce(
            jsonb_agg(
                participant.value
                ORDER BY
                    NULLIF(participant.value->>'position', '')::integer NULLS LAST,
                    participant.value->>'athlete_profile_id'
            ),
            '[]'::jsonb
        )
          INTO v_participant_payload
          FROM jsonb_array_elements(v_participant_payload) AS participant(value);

        IF EXISTS (
            SELECT 1
              FROM jsonb_array_elements(v_participant_payload) AS participant(value)
             WHERE NULLIF(participant.value->>'position', '') IS NOT NULL
             GROUP BY participant.value->>'position'
            HAVING count(*) > 1
        ) THEN
            RAISE EXCEPTION 'Beteiligtenpositionen in Zeile % müssen eindeutig sein.', v_row_number
                USING ERRCODE = '22023';
        END IF;

        IF cardinality(v_profile_ids) > 0
           AND EXISTS (
               SELECT 1
                 FROM unnest(v_profile_ids) AS requested(profile_id)
                WHERE NOT EXISTS (
                    SELECT 1
                      FROM public.athleten_profile AS profile
                     WHERE profile.id = requested.profile_id
                       AND profile.aktiv IS TRUE
                )
           ) THEN
            RAISE EXCEPTION 'Alle Beteiligten müssen auf aktive Profile verweisen (Zeile %).', v_row_number
                USING ERRCODE = '22023';
        END IF;

        IF v_result_type = 'individual' THEN
            IF cardinality(v_profile_ids) <> 1 THEN
                RAISE EXCEPTION 'Einzelergebnisse benötigen genau ein Profil (Zeile %).', v_row_number
                    USING ERRCODE = '22023';
            END IF;
            IF v_athlete_profile_id IS DISTINCT FROM v_profile_ids[1] THEN
                RAISE EXCEPTION 'Hauptprofil und Beteiligtenrelation stimmen in Zeile % nicht überein.', v_row_number
                    USING ERRCODE = '22023';
            END IF;
        ELSIF v_athlete_profile_id IS NOT NULL THEN
            RAISE EXCEPTION 'Nur Einzelergebnisse dürfen ein primäres Profil tragen (Zeile %).', v_row_number
                USING ERRCODE = '22023';
        END IF;

        v_import := coalesce(v_source_data->'_import', '{}'::jsonb);
        IF jsonb_typeof(v_import) <> 'object' THEN
            RAISE EXCEPTION 'Importherkunft in Zeile % ist ungültig.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        v_family := NULLIF(btrim(v_import->>'family'), '');
        IF v_family IS NULL
           OR v_family NOT IN (
            'time-speed', 'measurement', 'points', 'ranking',
            'match', 'team-relay', 'combined', 'participation'
        ) THEN
            RAISE EXCEPTION 'Ergebnisfamilie in Zeile % ist ungültig.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        v_result_status := upper(btrim(coalesce(v_import->>'result_status', '')));
        IF v_result_status NOT IN (
            'OK', 'DNS', 'DNF', 'DSQ', 'WDR', 'ABORTED', 'PROVISIONAL'
        ) THEN
            RAISE EXCEPTION 'Sportlicher Status in Zeile % ist ungültig.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        v_value_kind := NULLIF(left(btrim(v_import->>'value_kind'), 80), '');
        v_source_event_id := NULLIF(left(btrim(v_import->>'source_event_id'), 200), '');
        v_source_result_id := NULLIF(left(btrim(v_import->>'source_result_id'), 200), '');
        v_source_team_id := NULLIF(left(btrim(v_import->>'source_team_id'), 200), '');
        v_entry_id := NULLIF(left(btrim(v_import->>'entry_id'), 200), '');
        v_category := NULLIF(left(btrim(v_import->>'category'), 100), '');
        v_source_classification := NULLIF(
            left(btrim(v_import->>'source_classification'), 100), ''
        );
        v_achievement := v_import->'achievement';
        IF v_achievement IS NULL OR v_achievement = 'null'::jsonb THEN
            v_achievement_type := NULL;
            v_achievement_label := NULL;
        ELSE
            IF jsonb_typeof(v_achievement) <> 'object' THEN
                RAISE EXCEPTION 'Auszeichnung in Zeile % ist ungültig.', v_row_number
                    USING ERRCODE = '22023';
            END IF;
            v_achievement_type := NULLIF(
                upper(btrim(v_achievement->>'type')), ''
            );
            v_achievement_label := NULLIF(
                left(btrim(v_achievement->>'label'), 160), ''
            );
            IF v_achievement_type IS NULL
               OR v_achievement_type NOT IN (
                   'PB', 'SB', 'NR', 'NJR', 'SR', 'CR', 'OTHER'
               ) THEN
                RAISE EXCEPTION 'Auszeichnungstyp in Zeile % ist ungültig.', v_row_number
                    USING ERRCODE = '22023';
            END IF;
            v_achievement := jsonb_build_object(
                'type', v_achievement_type,
                'label', v_achievement_label
            );
        END IF;
        v_source_row := NULLIF(v_import->>'source_row', '')::integer;
        v_components := coalesce(v_import->'components', '[]'::jsonb);
        IF jsonb_typeof(v_components) <> 'array' THEN
            RAISE EXCEPTION 'Teilwerte in Zeile % müssen eine Liste sein.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        IF jsonb_array_length(v_components) > 100
           OR octet_length(v_components::text) > 12000 THEN
            RAISE EXCEPTION 'Teilwerte in Zeile % überschreiten die erlaubte Größe.', v_row_number
                USING ERRCODE = '22023';
        END IF;
        FOR v_component IN
            SELECT value FROM jsonb_array_elements(v_components)
        LOOP
            IF jsonb_typeof(v_component) NOT IN (
                'string', 'number', 'boolean', 'object'
            ) THEN
                RAISE EXCEPTION 'Teilwerte in Zeile % müssen einfache Werte sein.', v_row_number
                    USING ERRCODE = '22023';
            END IF;
            IF jsonb_typeof(v_component) = 'object' THEN
                SELECT count(*)
                  INTO v_component_key_count
                  FROM jsonb_object_keys(v_component);
                IF v_component_key_count > 20
                   OR octet_length(v_component::text) > 4000 THEN
                    RAISE EXCEPTION 'Teilwert in Zeile % überschreitet die erlaubte Größe.', v_row_number
                        USING ERRCODE = '22023';
                END IF;
                IF EXISTS (
                    SELECT 1
                      FROM jsonb_each(v_component) AS property(key, value)
                     WHERE jsonb_typeof(property.value) IN ('array', 'object', 'null')
                        OR octet_length(property.value::text) > 500
                ) THEN
                    RAISE EXCEPTION 'Teilwerte in Zeile % dürfen nur begrenzte skalare Werte enthalten.', v_row_number
                        USING ERRCODE = '22023';
                END IF;
            END IF;
        END LOOP;

        v_source_context := jsonb_build_object(
            'competition', NULLIF(left(btrim(v_source_data#>>'{source_context,competition}'), 300), ''),
            'location', NULLIF(left(btrim(v_source_data#>>'{source_context,location}'), 200), ''),
            'sport', NULLIF(left(btrim(v_source_data#>>'{source_context,sport}'), 100), ''),
            'season', NULLIF(left(btrim(v_source_data#>>'{source_context,season}'), 80), ''),
            'event_time', NULLIF(left(btrim(v_source_data#>>'{source_context,event_time}'), 40), ''),
            'time_zone', NULLIF(left(btrim(v_source_data#>>'{source_context,time_zone}'), 80), '')
        );
        v_import_facts := jsonb_build_object(
            'family', v_family,
            'result_status', v_result_status,
            'value_kind', v_value_kind,
            'components', v_components,
            'entry_id', v_entry_id,
            'category', v_category,
            'source_classification', v_source_classification,
            'achievement', v_achievement,
            'source_event_id', v_source_event_id,
            'source_result_id', v_source_result_id,
            'source_team_id', v_source_team_id
        );

        v_payload := jsonb_build_object(
            'result', jsonb_build_object(
                'result_type', v_result_type,
                'athlete_profile_id', v_athlete_profile_id,
                'event_date', v_event_date,
                'location', v_location,
                'sport_id', v_sport_id,
                'discipline', v_discipline,
                'round', v_round,
                'placement', v_placement,
                'medal', v_medal,
                'result_value', v_result_value,
                'result_unit', v_result_unit,
                'result_text', v_result_text,
                'title', v_title,
                'source_url', v_source_url
            ),
            'participants', v_participant_payload,
            'source_data', jsonb_build_object(
                '_import', v_import_facts,
                'source_context', v_source_context
            )
        );
        v_payload_hash := md5(v_payload::text);

        SELECT r.id,
               jsonb_build_object(
                   'result', jsonb_build_object(
                       'result_type', r.result_type,
                       'athlete_profile_id', r.athlete_profile_id,
                       'event_date', r.event_date,
                       'location', r.location,
                       'sport_id', r.sport_id,
                       'discipline', r.discipline,
                       'round', r.round,
                       'placement', r.placement,
                       'medal', r.medal,
                       'result_value', r.result_value,
                       'result_unit', r.result_unit,
                       'result_text', r.result_text,
                       'title', r.title,
                       'source_url', r.source_url
                   ),
                   'participants', coalesce((
                       SELECT jsonb_agg(
                           jsonb_build_object(
                               'athlete_profile_id', rp.athlete_profile_id,
                               'participant_role', rp.participant_role,
                               'position', rp.position,
                               'is_reserve', rp.is_reserve
                           )
                           ORDER BY rp.position NULLS LAST, rp.athlete_profile_id
                       )
                         FROM public.competition_result_participants AS rp
                        WHERE rp.result_id = r.id
                   ), '[]'::jsonb),
                   'source_data', jsonb_build_object(
                       '_import', jsonb_build_object(
                           'family', r.source_data#>>'{_import,family}',
                           'result_status', r.source_data#>>'{_import,result_status}',
                           'value_kind', r.source_data#>>'{_import,value_kind}',
                           'components', coalesce(r.source_data#>'{_import,components}', '[]'::jsonb),
                           'entry_id', r.source_data#>>'{_import,entry_id}',
                           'category', r.source_data#>>'{_import,category}',
                           'source_classification', r.source_data#>>'{_import,source_classification}',
                           'achievement', r.source_data#>'{_import,achievement}',
                           'source_event_id', r.source_data#>>'{_import,source_event_id}',
                           'source_result_id', r.source_data#>>'{_import,source_result_id}',
                           'source_team_id', r.source_data#>>'{_import,source_team_id}'
                       ),
                       'source_context', jsonb_build_object(
                           'competition', r.source_data#>>'{source_context,competition}',
                           'location', r.source_data#>>'{source_context,location}',
                           'sport', r.source_data#>>'{source_context,sport}',
                           'season', r.source_data#>>'{source_context,season}',
                           'event_time', r.source_data#>>'{source_context,event_time}',
                           'time_zone', r.source_data#>>'{source_context,time_zone}'
                       )
                   )
               )
          INTO v_existing_id, v_existing_payload
          FROM public.competition_results AS r
         WHERE r.competition_id = p_competition_id
           AND r.source_type = v_source_type
           AND r.source_external_id = v_source_external_id
         FOR UPDATE;

        IF v_existing_id IS NOT NULL THEN
            v_result_id := v_existing_id;
            IF v_existing_payload = v_payload THEN
                v_status := 'unchanged';
                v_message := 'Gleicher Schlüssel und gleiche kanonische Daten.';
                v_unchanged := v_unchanged + 1;
            ELSE
                v_status := 'conflict';
                v_message := 'Gleicher Quellschlüssel mit abweichenden Daten; keine Änderung vorgenommen.';
                v_conflicts := v_conflicts + 1;
            END IF;
        ELSIF NOT v_selected THEN
            v_status := 'skipped';
            v_message := 'In der Vorschau nicht ausgewählt.';
            v_skipped := v_skipped + 1;
        ELSIF p_dry_run THEN
            v_status := 'new';
            v_message := 'Neues Ergebnis; noch nicht gespeichert.';
        ELSE
            v_import := v_import_facts || jsonb_build_object(
                'import_batch_id', p_batch_id,
                'mapping_version', p_mapping_version,
                'parser_version', p_parser_version,
                'source_row', v_source_row,
                'payload_hash', v_payload_hash
            );
            v_source_data := jsonb_build_object(
                'sport_import_002', true,
                '_import', v_import,
                'source_context', v_source_context
            );

            INSERT INTO public.competition_results (
                competition_id,
                athlete_profile_id,
                result_type,
                competition_name,
                event_date,
                location,
                sport_id,
                discipline,
                round,
                placement,
                medal,
                result_value,
                result_unit,
                result_text,
                title,
                source_url,
                status,
                created_by,
                source_type,
                source_external_id,
                source_data
            ) VALUES (
                p_competition_id,
                v_athlete_profile_id,
                v_result_type,
                v_competition_name,
                v_event_date,
                v_location,
                v_sport_id,
                v_discipline,
                v_round,
                v_placement,
                v_medal,
                v_result_value,
                v_result_unit,
                v_result_text,
                v_title,
                v_source_url,
                'vorlaeufig',
                v_user_id,
                v_source_type,
                v_source_external_id,
                v_source_data
            )
            RETURNING id INTO v_result_id;

            FOR v_participant IN SELECT value FROM jsonb_array_elements(v_participants)
            LOOP
                INSERT INTO public.competition_result_participants (
                    result_id,
                    athlete_profile_id,
                    participant_role,
                    position,
                    is_reserve
                ) VALUES (
                    v_result_id,
                    NULLIF(v_participant->>'athlete_profile_id', '')::uuid,
                    NULLIF(btrim(v_participant->>'participant_role'), ''),
                    NULLIF(v_participant->>'position', '')::integer,
                    coalesce((v_participant->>'is_reserve')::boolean, false)
                );
                v_participant_count := v_participant_count + 1;
            END LOOP;

            v_status := 'inserted';
            v_message := 'Ergebnis und Beteiligte atomar gespeichert.';
            v_inserted := v_inserted + 1;
        END IF;

        v_results := v_results || jsonb_build_array(
            jsonb_build_object(
                'row_number', v_row_number,
                'source_external_id', v_source_external_id,
                'result_id', v_result_id,
                'status', v_status,
                'message', v_message
            )
        );
    END LOOP;

    IF NOT p_dry_run THEN
        INSERT INTO public.competition_result_import_batches (
            id,
            competition_id,
            created_by,
            source_type,
            parser_version,
            mapping_version,
            counts
        ) VALUES (
            p_batch_id,
            p_competition_id,
            v_user_id,
            coalesce(v_batch_source_type, 'generic_csv'),
            p_parser_version,
            p_mapping_version,
            jsonb_build_object(
                'inserted', v_inserted,
                'unchanged', v_unchanged,
                'conflicts', v_conflicts,
                'skipped', v_skipped,
                'participants', v_participant_count
            )
        )
        ON CONFLICT (id) DO UPDATE
            SET counts = EXCLUDED.counts
          WHERE competition_result_import_batches.created_by = EXCLUDED.created_by
            AND competition_result_import_batches.competition_id = EXCLUDED.competition_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Importbatch-ID gehört bereits zu einem anderen Nutzer oder Kontext.'
                USING ERRCODE = '23505';
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'batch_id', p_batch_id,
        'dry_run', p_dry_run,
        'inserted', v_inserted,
        'unchanged', v_unchanged,
        'conflicts', v_conflicts,
        'skipped', v_skipped,
        'participants', v_participant_count,
        'items', v_results
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.import_competition_results_batch(
    text, uuid, jsonb, text, text, boolean
) FROM PUBLIC, anon, authenticated;

COMMIT;
