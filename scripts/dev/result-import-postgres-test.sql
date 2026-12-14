\set ON_ERROR_STOP on
BEGIN;

DO $test$
DECLARE
    rpc_definition text := pg_get_functiondef(
        'public.import_competition_results_batch(text,uuid,jsonb,text,text,boolean)'::regprocedure
    );
    identity_rpc_definition text := pg_get_functiondef(
        'public.import_competition_results_batch_with_identities(text,uuid,jsonb,text,text,boolean)'::regprocedure
    );
    base_rpc oid := 'public.import_competition_results_batch(text,uuid,jsonb,text,text,boolean)'::regprocedure;
    wrapper_rpc oid := 'public.import_competition_results_batch_with_identities(text,uuid,jsonb,text,text,boolean)'::regprocedure;
BEGIN
    IF current_setting('server_version_num')::integer / 10000 <> 16 THEN
        RAISE EXCEPTION 'This integration test requires PostgreSQL 16.';
    END IF;
    IF position('p_dry_run IS NULL' IN rpc_definition) = 0
       OR position('jsonb_object_keys' IN rpc_definition) = 0 THEN
        RAISE EXCEPTION 'Apply the current SPORT-IMPORT-002 migration to this isolated test database first.';
    END IF;
    IF position('identity_confirmed' IN identity_rpc_definition) = 0
       OR position('source_classification' IN identity_rpc_definition) = 0 THEN
        RAISE EXCEPTION 'Apply the current SPORT-IMPORT-002 identity migration to this isolated test database first.';
    END IF;
    IF has_function_privilege('authenticated', base_rpc, 'EXECUTE')
       OR has_function_privilege('anon', base_rpc, 'EXECUTE')
       OR EXISTS (
           SELECT 1
           FROM aclexplode(COALESCE(
               (SELECT proacl FROM pg_proc WHERE oid = base_rpc),
               acldefault('f', (SELECT proowner FROM pg_proc WHERE oid = base_rpc))
           )) AS privilege
           WHERE privilege.grantee = 0
             AND privilege.privilege_type = 'EXECUTE'
       ) THEN
        RAISE EXCEPTION 'The base result-import RPC must not be executable by PUBLIC, anon, or authenticated.';
    END IF;
    IF NOT has_function_privilege('authenticated', wrapper_rpc, 'EXECUTE')
       OR has_function_privilege('anon', wrapper_rpc, 'EXECUTE')
       OR NOT (
           SELECT prosecdef
           FROM pg_proc
           WHERE oid = wrapper_rpc
       )
       OR NOT has_function_privilege(
           (SELECT proowner FROM pg_proc WHERE oid = wrapper_rpc),
           base_rpc,
           'EXECUTE'
       ) THEN
        RAISE EXCEPTION 'The identity wrapper must be SECURITY DEFINER, executable by authenticated, and able to call the protected base RPC.';
    END IF;
END;
$test$;

CREATE TEMP TABLE sport_import_002_test_ids (
    user_id uuid NOT NULL,
    competition_id text NOT NULL,
    profile_a uuid NOT NULL,
    profile_b uuid NOT NULL
) ON COMMIT DROP;

INSERT INTO sport_import_002_test_ids
SELECT gen_random_uuid(),
       'sport-import-002-' || gen_random_uuid()::text,
       gen_random_uuid(),
       gen_random_uuid();

INSERT INTO auth.users (id)
SELECT user_id FROM sport_import_002_test_ids
ON CONFLICT (id) DO NOTHING;

SELECT set_config(
    'request.jwt.claim.sub',
    (SELECT user_id::text FROM sport_import_002_test_ids),
    true
);

INSERT INTO public.competitions (id, name, location, sport_id)
SELECT competition_id, 'SPORT-IMPORT-002 synthetic test', NULL, NULL
FROM sport_import_002_test_ids;

INSERT INTO public.athleten_profile (id, name, aktiv)
SELECT profile_a, 'SPORT-IMPORT-002 Person A', true FROM sport_import_002_test_ids
UNION ALL
SELECT profile_b, 'SPORT-IMPORT-002 Person B', true FROM sport_import_002_test_ids;

DO $test$
BEGIN
    IF EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgrelid = 'public.competition_result_participants'::regclass
          AND tgname = 'test_fail_participant'
          AND NOT tgisinternal
    ) THEN
        ALTER TABLE public.competition_result_participants
            DISABLE TRIGGER test_fail_participant;
    END IF;
END;
$test$;

DO $test$
DECLARE
    test_ids record;
    item jsonb;
    changed_item jsonb;
    changed_identity_item jsonb;
    response jsonb;
    batch_count integer;
    participant_count integer;
    original_result_text text;
    stored_achievement jsonb;
    test_batch uuid;
    namespace text;
BEGIN
    SELECT * INTO STRICT test_ids FROM sport_import_002_test_ids;
    test_batch := gen_random_uuid();
    item := jsonb_build_object(
        'row_number', 2,
        'selected', true,
        'source_type', 'test-v1',
        'source_external_id', 'relay-1',
        'result', jsonb_build_object(
            'result_type', 'relay',
            'event_date', '2026-12-05',
            'discipline', 'Synthetic Relay',
            'placement', 2,
            'result_text', '1:23,45'
        ),
        'participants', jsonb_build_array(
            jsonb_build_object(
                'athlete_profile_id', test_ids.profile_a,
                'participant_role', 'relay_member',
                'position', 1,
                'is_reserve', false,
                'source_namespace', 'test-v1',
                'source_external_id', 'athlete-a',
                'source_name_normalized', 'person a',
                'identity_context_key', 'v1:["junior a b","mixed",""]',
                'identity_confirmed', true
            ),
            jsonb_build_object(
                'athlete_profile_id', test_ids.profile_b,
                'participant_role', 'relay_member',
                'position', 2,
                'is_reserve', false,
                'source_namespace', 'test-v1',
                'source_external_id', 'athlete-b',
                'source_name_normalized', 'person b',
                'identity_context_key', 'v1:["junior a b","mixed",""]',
                'identity_confirmed', true
            )
        ),
        'source_data', jsonb_build_object(
            '_import', jsonb_build_object(
                'family', 'team-relay',
                'result_status', 'OK',
                'category', 'Junioren A/B',
                'source_classification', 'Mixed',
                'source_result_id', 'relay-1',
                'achievement', jsonb_build_object(
                    'type', 'NJR',
                    'label', 'Jun B'
                ),
                'components', jsonb_build_array(
                    jsonb_build_object('split', '100 m', 'time', '12.34')
                )
            )
        )
    );

    response := public.import_competition_results_batch_with_identities(
        test_ids.competition_id, test_batch, jsonb_build_array(item),
        'test-v1', 'test-v1', true
    );
    IF response#>>'{items,0,status}' <> 'new' THEN
        RAISE EXCEPTION 'Dry-run should report new: %', response;
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.competition_results
        WHERE competition_id = test_ids.competition_id
    ) THEN
        RAISE EXCEPTION 'Dry-run persisted a result.';
    END IF;
    IF EXISTS (
        SELECT 1 FROM public.competition_result_import_batches
        WHERE competition_id = test_ids.competition_id
    ) THEN
        RAISE EXCEPTION 'Dry-run persisted a batch audit row.';
    END IF;

    changed_identity_item := jsonb_set(
        jsonb_set(
            jsonb_set(
                jsonb_set(item, '{source_type}', '"generic_csv"'),
                '{source_external_id}',
                to_jsonb('v1:["meet-1","result-42"]'::text)
            ),
            '{source_data,_import,source_event_id}',
            to_jsonb('meet-1'::text)
        ),
        '{source_data,_import,source_result_id}',
        to_jsonb('result-42'::text)
    );
    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(changed_identity_item),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Generic namespace accepted an external result ID.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    changed_identity_item := jsonb_set(
        jsonb_set(
            jsonb_set(item, '{source_type}', '"generic_csv"'),
            '{source_external_id}',
            to_jsonb('fingerprint-v1-' || repeat('a', 64))
        ),
        '{participants,0,source_namespace}',
        '"generic_csv"'
    );
    changed_identity_item := jsonb_set(
        changed_identity_item,
        '{participants,0,source_external_id}',
        '"42"'
    );
    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(changed_identity_item),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Generic namespace accepted an external participant ID.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(), jsonb_build_array(item),
            'test-v1', 'test-v1', NULL
        );
        RAISE EXCEPTION 'NULL dry-run flag was accepted.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    response := public.import_competition_results_batch_with_identities(
        test_ids.competition_id, test_batch, jsonb_build_array(item),
        'test-v1', 'test-v1', false
    );
    IF response#>>'{items,0,status}' <> 'inserted' THEN
        RAISE EXCEPTION 'Insert should report inserted: %', response;
    END IF;
    SELECT count(*) INTO participant_count
    FROM public.competition_result_participants AS participant
    JOIN public.competition_results AS result ON result.id = participant.result_id
    WHERE result.competition_id = test_ids.competition_id;
    IF participant_count <> 2 THEN
        RAISE EXCEPTION 'Expected two relay participants; got %.', participant_count;
    END IF;
    IF (
        SELECT count(*)
          FROM public.competition_result_participant_identities AS identity
          JOIN public.competition_results AS result ON result.id = identity.result_id
         WHERE result.competition_id = test_ids.competition_id
    ) <> 2 THEN
        RAISE EXCEPTION 'Confirmed participant source identities were not persisted.';
    END IF;
    IF NOT EXISTS (
        SELECT 1
        FROM public.competition_results AS result
        WHERE result.competition_id = test_ids.competition_id
          AND result.source_data#>>'{_import,components,0,split}' = '100 m'
          AND result.source_data#>>'{_import,category}' = 'Junioren A/B'
          AND result.source_data#>>'{_import,source_classification}' = 'Mixed'
          AND result.source_data#>>'{_import,source_result_id}' = 'relay-1'
          AND result.source_data#>'{_import,achievement}' =
              '{"type":"NJR","label":"Jun B"}'::jsonb
    ) THEN
        RAISE EXCEPTION 'Canonical classification, achievement or component persistence failed.';
    END IF;

    response := public.result_import_lookup_participant_identities(
        jsonb_build_array(
            jsonb_build_object(
                'row_number', 2,
                'participant_index', 0,
                'source_namespace', 'test-v1',
                'external_id', 'athlete-a',
                'normalized_source_name', 'person a',
                'identity_context_key', 'v1:["junior a b","mixed",""]'
            )
        )
    );
    IF response#>>'{0,match_kind}' <> 'SOURCE_ID'
       OR response#>'{0,candidate_profile_ids}' <>
          jsonb_build_array(test_ids.profile_a) THEN
        RAISE EXCEPTION 'Confirmed external participant ID did not resolve: %', response;
    END IF;
    BEGIN
        PERFORM public.result_import_lookup_participant_identities(
            jsonb_build_array(
                jsonb_build_object(
                    'row_number', 2,
                    'participant_index', 0,
                    'source_namespace', 'generic_csv',
                    'external_id', 'athlete-a',
                    'normalized_source_name', 'person a',
                    'identity_context_key', 'v1:["junior a b","mixed",""]'
                )
            )
        );
        RAISE EXCEPTION 'Generic namespace lookup was allowed for an external participant ID.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;
    response := public.result_import_lookup_participant_identities(
        jsonb_build_array(
            jsonb_build_object(
                'row_number', 2,
                'participant_index', 0,
                'source_namespace', 'test-v1',
                'external_id', NULL,
                'normalized_source_name', 'person a',
                'identity_context_key', 'v1:["junior a b","mixed",""]'
            )
        )
    );
    IF response#>>'{0,match_kind}' <> 'SOURCE_ALIAS'
       OR response#>'{0,candidate_profile_ids}' <>
          jsonb_build_array(test_ids.profile_a) THEN
        RAISE EXCEPTION 'Confirmed source alias did not resolve: %', response;
    END IF;
    response := public.result_import_lookup_participant_identities(
        jsonb_build_array(
            jsonb_build_object(
                'row_number', 2,
                'participant_index', 0,
                'source_namespace', 'another-source',
                'external_id', 'athlete-a',
                'normalized_source_name', 'person a',
                'identity_context_key', 'v1:["junior a b","mixed",""]'
            )
        )
    );
    IF jsonb_array_length(response#>'{0,candidate_profile_ids}') <> 0 THEN
        RAISE EXCEPTION 'Source identity lookup crossed namespace boundaries: %', response;
    END IF;

    response := public.import_competition_results_batch_with_identities(
        test_ids.competition_id, gen_random_uuid(), jsonb_build_array(item),
        'test-v1', 'test-v1', false
    );
    IF response#>>'{items,0,status}' <> 'unchanged' THEN
        RAISE EXCEPTION 'Exact reimport should be unchanged: %', response;
    END IF;
    SELECT count(*) INTO participant_count
    FROM public.competition_result_participants AS participant
    JOIN public.competition_results AS result ON result.id = participant.result_id
    WHERE result.competition_id = test_ids.competition_id;
    IF participant_count <> 2 THEN
        RAISE EXCEPTION 'Reimport duplicated participants; got %.', participant_count;
    END IF;

    changed_item := jsonb_set(
        jsonb_set(item, '{result,result_text}', '"1:25,00"'),
        '{source_data,_import,achievement,label}',
        '"Jun C"'
    );
    response := public.import_competition_results_batch_with_identities(
        test_ids.competition_id, gen_random_uuid(), jsonb_build_array(changed_item),
        'test-v1', 'test-v1', false
    );
    IF response#>>'{items,0,status}' <> 'conflict' THEN
        RAISE EXCEPTION 'Changed source payload should conflict: %', response;
    END IF;
    SELECT result_text, source_data#>'{_import,achievement}'
      INTO original_result_text, stored_achievement
    FROM public.competition_results
    WHERE competition_id = test_ids.competition_id;
    IF original_result_text <> '1:23,45'
       OR stored_achievement <> '{"type":"NJR","label":"Jun B"}'::jsonb THEN
        RAISE EXCEPTION 'Conflict overwrote the existing result.';
    END IF;

    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(jsonb_set(
                item,
                '{source_data,_import,achievement,label}',
                to_jsonb('Jun B' || repeat('x', 156))
            )),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Overlong achievement label was silently truncated.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(jsonb_set(
                item,
                '{source_data,_import,source_classification}',
                to_jsonb(repeat('x', 101))
            )),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Overlong source classification was silently truncated.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    changed_identity_item := jsonb_set(
        item,
        '{participants,0,source_external_id}',
        '"athlete-c"'
    );
    response := public.import_competition_results_batch_with_identities(
        test_ids.competition_id, gen_random_uuid(),
        jsonb_build_array(changed_identity_item),
        'test-v1', 'test-v1', true
    );
    IF response#>>'{items,0,status}' <> 'conflict' THEN
        RAISE EXCEPTION 'Changed participant source identity should conflict: %', response;
    END IF;

    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(
                jsonb_set(item, '{source_external_id}', '"duplicate-row-a"'),
                jsonb_set(item, '{source_external_id}', '"duplicate-row-b"')
            ),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Duplicate positive row numbers were accepted.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;
    IF EXISTS (
        SELECT 1 FROM public.competition_results
         WHERE competition_id = test_ids.competition_id
           AND source_external_id IN ('duplicate-row-a', 'duplicate-row-b')
    ) THEN
        RAISE EXCEPTION 'Duplicate row-number validation happened after writes.';
    END IF;

    changed_identity_item := jsonb_set(
        jsonb_set(
            jsonb_set(item, '{row_number}', '3'::jsonb),
            '{source_external_id}',
            '"batch-conflict-b"'
        ),
        '{participants,0,athlete_profile_id}',
        to_jsonb(test_ids.profile_b::text)
    );
    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(item, changed_identity_item),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Cross-profile identity collisions in one batch were accepted.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;
    IF EXISTS (
        SELECT 1 FROM public.competition_results
         WHERE competition_id = test_ids.competition_id
           AND source_external_id = 'batch-conflict-b'
    ) THEN
        RAISE EXCEPTION 'In-batch identity conflict left a result behind.';
    END IF;

    FOREACH namespace IN ARRAY ARRAY['Acme.Results', 'Acme/Results']
    LOOP
        BEGIN
            PERFORM public.import_competition_results_batch_with_identities(
                test_ids.competition_id, gen_random_uuid(),
                jsonb_build_array(jsonb_set(
                    item,
                    '{source_type}',
                    to_jsonb(namespace)
                )),
                'test-v1', 'test-v1', false
            );
            RAISE EXCEPTION 'Lossy source namespace % was accepted.', namespace;
        EXCEPTION WHEN invalid_parameter_value THEN
            NULL;
        END;
    END LOOP;

    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(
                item,
                jsonb_set(item, '{row_number}', '3'::jsonb)
            ),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Duplicate source keys in a batch were accepted.';
    EXCEPTION WHEN invalid_parameter_value THEN
        NULL;
    END;

    SELECT count(*) INTO batch_count
    FROM public.competition_result_import_batches
    WHERE competition_id = test_ids.competition_id;
    IF batch_count <> 3 THEN
        RAISE EXCEPTION 'Expected three successful non-preview batches; got %.', batch_count;
    END IF;

    EXECUTE $ddl$
        CREATE OR REPLACE FUNCTION public.sport_import_002_test_fail_participant()
        RETURNS trigger LANGUAGE plpgsql AS $body$
        BEGIN
            IF NEW.position = 2 THEN
                RAISE EXCEPTION 'simulated SPORT-IMPORT-002 participant failure';
            END IF;
            RETURN NEW;
        END
        $body$
    $ddl$;
    CREATE TRIGGER sport_import_002_test_fail_participant
        BEFORE INSERT ON public.competition_result_participants
        FOR EACH ROW EXECUTE FUNCTION public.sport_import_002_test_fail_participant();

    BEGIN
        PERFORM public.import_competition_results_batch_with_identities(
            test_ids.competition_id, gen_random_uuid(),
            jsonb_build_array(jsonb_set(item, '{source_external_id}', '"atomic-failure"')),
            'test-v1', 'test-v1', false
        );
        RAISE EXCEPTION 'Atomic-failure trigger did not run.';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'simulated SPORT-IMPORT-002 participant failure' THEN
            RAISE;
        END IF;
    END;

    IF EXISTS (
        SELECT 1 FROM public.competition_results
        WHERE competition_id = test_ids.competition_id
          AND source_external_id = 'atomic-failure'
    ) OR EXISTS (
        SELECT 1 FROM public.competition_result_participants AS participant
        JOIN public.competition_results AS result ON result.id = participant.result_id
        WHERE result.competition_id = test_ids.competition_id
          AND result.source_external_id = 'atomic-failure'
    ) THEN
        RAISE EXCEPTION 'Atomic failure left a result or participant behind.';
    END IF;
    SELECT count(*) INTO batch_count
    FROM public.competition_result_import_batches
    WHERE competition_id = test_ids.competition_id;
    IF batch_count <> 3 THEN
        RAISE EXCEPTION 'Failed batch left an audit row.';
    END IF;

    UPDATE public.competition_result_participant_identities
       SET external_participant_id = 'athlete-a',
           normalized_source_name = 'person a'
     WHERE result_id = (
         SELECT id FROM public.competition_results
          WHERE competition_id = test_ids.competition_id
     )
       AND athlete_profile_id = test_ids.profile_b;
    response := public.result_import_lookup_participant_identities(
        jsonb_build_array(
            jsonb_build_object(
                'row_number', 2,
                'participant_index', 0,
                'source_namespace', 'test-v1',
                'external_id', 'athlete-a',
                'normalized_source_name', 'person a',
                'identity_context_key', 'v1:["junior a b","mixed",""]'
            )
        )
    );
    IF jsonb_array_length(response#>'{0,candidate_profile_ids}') <> 2 THEN
        RAISE EXCEPTION 'Ambiguous confirmed source IDs must return both candidates: %', response;
    END IF;
END;
$test$;

ROLLBACK;
\echo 'PostgreSQL 16 result RPC, identity/alias lookup, strict namespaces, unique row numbers, overlength rejection, conflicts, duplicates and atomic rollback passed.'
