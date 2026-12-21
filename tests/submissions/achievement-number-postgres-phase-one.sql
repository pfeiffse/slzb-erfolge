\set ON_ERROR_STOP on

DO $test$
DECLARE
  v_first text;
  v_second text;
  v_after_sync bigint;
  v_next text;
  v_constraint text;
BEGIN
  INSERT INTO public.achievements (title)
  VALUES ('sequence-consecutive-1')
  RETURNING achievement_no INTO v_first;

  INSERT INTO public.achievements (title)
  VALUES ('sequence-consecutive-2')
  RETURNING achievement_no INTO v_second;

  IF v_first <> 'ERF-00000001' OR v_second <> 'ERF-00000002' THEN
    RAISE EXCEPTION 'Expected consecutive default numbers; received %, %', v_first, v_second;
  END IF;

  INSERT INTO public.achievements (achievement_no, title)
  VALUES ('ERF-00000058', 'existing-higher-number');

  PERFORM setval('public.achievement_no_seq', 13, true);
  v_after_sync := public.sync_achievement_no_seq();

  IF v_after_sync <> 58 THEN
    RAISE EXCEPTION 'Expected sequence synchronization to advance to 58, got %', v_after_sync;
  END IF;

  INSERT INTO public.achievements (title)
  VALUES ('sequence-after-higher-existing-number')
  RETURNING achievement_no INTO v_next;

  IF v_next <> 'ERF-00000059' THEN
    RAISE EXCEPTION 'Expected next number 59 after existing 58, got %', v_next;
  END IF;

  BEGIN
    INSERT INTO public.achievements (achievement_no, title)
    VALUES ('ERF-00000058', 'duplicate-explicit-number');
    RAISE EXCEPTION 'Expected the UNIQUE constraint to reject a duplicate number';
  EXCEPTION WHEN unique_violation THEN
    GET STACKED DIAGNOSTICS v_constraint = CONSTRAINT_NAME;
    IF v_constraint <> 'achievements_achievement_no_key' THEN
      RAISE EXCEPTION 'Duplicate failed on unexpected constraint: %', v_constraint;
    END IF;
  END;

  IF (SELECT count(*) FROM public.achievements
       WHERE achievement_no = 'ERF-00000058') <> 1 THEN
    RAISE EXCEPTION 'Existing achievement number was changed or duplicated';
  END IF;
END;
$test$;
