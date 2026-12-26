DO $test$
BEGIN
  IF has_table_privilege('authenticated', 'public.datenschutz_abgleich_entscheidungen', 'INSERT')
     OR has_table_privilege('anon', 'public.datenschutz_abgleich_entscheidungen', 'INSERT')
     OR has_column_privilege('authenticated', 'public.datenschutz_abgleich_entscheidungen', 'source_id', 'INSERT')
     OR NOT has_table_privilege('authenticated', 'public.datenschutz_abgleich_entscheidungen', 'SELECT')
  THEN
    RAISE EXCEPTION 'Unexpected editorial decision privileges';
  END IF;
  IF has_table_privilege('authenticated', 'public.competition_results', 'TRUNCATE')
     OR has_table_privilege('anon', 'public.competition_results', 'TRUNCATE')
     OR has_table_privilege('authenticated', 'public.competition_results', 'TRIGGER')
  THEN
    RAISE EXCEPTION 'Unsafe result table privileges remain';
  END IF;
  IF has_function_privilege('anon', 'public.datenschutz_pruefe_ausgabe(text[],text,boolean,text,text)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.datenschutz_pruefe_ausgabe(text[],text,boolean,text,text)', 'EXECUTE')
     OR has_table_privilege('anon', 'public.achievements', 'SELECT')
  THEN
    RAISE EXCEPTION 'Unexpected privacy RPC privileges';
  END IF;
END;
$test$;

SET ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', false);

DO $test$
BEGIN
  IF NOT coalesce(
       (public.datenschutz_pruefe_ausgabe(
         ARRAY['Synthetic Person'], 'social', false, 'competition_result',
         '00000000-0000-0000-0000-000000000010'
       )->>'allowed')::boolean,
       false
     ) THEN
    RAISE EXCEPTION 'The synthetic source must receive a CLEAR privacy decision';
  END IF;
  IF coalesce(
       (public.datenschutz_gepruefter_statuswechsel(
         '00000000-0000-0000-0000-000000000020', 'Freigegeben', ''
       )->>'allowed')::boolean,
       true
     ) THEN
    RAISE EXCEPTION 'The status RPC must require publication facts';
  END IF;
  BEGIN
    INSERT INTO public.achievements VALUES
      ('00000000-0000-0000-0000-000000000021', 'Freigegeben');
    RAISE EXCEPTION 'Published achievement insert was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%publication%' AND SQLERRM NOT LIKE '%bypass%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.achievements SET status = 'Veröffentlicht'
    WHERE id = '00000000-0000-0000-0000-000000000020';
    RAISE EXCEPTION 'Published achievement update was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%publication%' AND SQLERRM NOT LIKE '%bypass%' THEN RAISE; END IF;
  END;
  BEGIN
    TRUNCATE public.competition_results;
    RAISE EXCEPTION 'Unauthorised truncate was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    INSERT INTO public.datenschutz_abgleich_entscheidungen
      (source_type, source_id, result_name, result_name_normalized, negative_entry_id,
       decision_type, reason, list_version, source_hash, channel, created_by)
    VALUES
      ('competition_result', 'manipulated-id', 'Synthetic Person', 'synthetic person',
       '00000000-0000-0000-0000-000000000099', 'different', 'Synthetic reason',
       'forged-version', 'forged-source', 'social', auth.uid());
    RAISE EXCEPTION 'Trainer decision was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
  BEGIN
    INSERT INTO public.competition_results (id, created_by, status)
    VALUES ('00000000-0000-0000-0000-000000000012', auth.uid(), 'veroeffentlicht');
    RAISE EXCEPTION 'Published result insert was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%publication%' AND SQLERRM NOT LIKE '%bypass%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.competition_results SET status = 'veroeffentlicht'
    WHERE id = '00000000-0000-0000-0000-000000000010';
    RAISE EXCEPTION 'Repeated publication was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%publication%' AND SQLERRM NOT LIKE '%bypass%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.competition_results SET status = 'veroeffentlicht'
    WHERE id = '00000000-0000-0000-0000-000000000010';
    RAISE EXCEPTION 'Published result update was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%publication%' AND SQLERRM NOT LIKE '%bypass%' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.competition_results SET title = 'Changed'
    WHERE id = '00000000-0000-0000-0000-000000000011';
    RAISE EXCEPTION 'Legacy published result edit was accepted';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM NOT LIKE '%publication%' AND SQLERRM NOT LIKE '%bypass%' THEN RAISE; END IF;
  END;
  UPDATE public.competition_results SET status = 'bestaetigt'
  WHERE id = '00000000-0000-0000-0000-000000000011';
  UPDATE public.competition_results SET title = 'Corrected'
  WHERE id = '00000000-0000-0000-0000-000000000010';
  IF NOT EXISTS (
    SELECT 1 FROM public.competition_results
    WHERE id = '00000000-0000-0000-0000-000000000010'
      AND status = 'bestaetigt' AND title = 'Corrected'
  ) THEN
    RAISE EXCEPTION 'Normal result edits must remain available';
  END IF;
END;
$test$;

SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', false);
DO $test$
BEGIN
  BEGIN
    INSERT INTO public.datenschutz_abgleich_entscheidungen
      (source_type, source_id, result_name, result_name_normalized, negative_entry_id,
       decision_type, reason, list_version, source_hash, channel, created_by)
    VALUES
      ('competition_result', 'manipulated-id', 'Synthetic Person', 'synthetic person',
       '00000000-0000-0000-0000-000000000099', 'different', 'Synthetic reason',
       'forged-version', 'forged-source', 'social', auth.uid());
    RAISE EXCEPTION 'Unverified editorial decision was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$test$;
RESET ROLE;
