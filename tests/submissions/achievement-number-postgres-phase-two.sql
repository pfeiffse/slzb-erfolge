\set ON_ERROR_STOP on

DO $test$
DECLARE
  v_last bigint;
  v_is_called boolean;
  v_next text;
BEGIN
  SELECT last_value, is_called
    INTO v_last, v_is_called
    FROM public.achievement_no_seq;

  IF v_last <> 59 OR NOT v_is_called THEN
    RAISE EXCEPTION 'Reapplying the migration changed sequence state unexpectedly: %, %',
      v_last, v_is_called;
  END IF;

  INSERT INTO public.achievements (title)
  VALUES ('sequence-after-repeated-migration')
  RETURNING achievement_no INTO v_next;

  IF v_next <> 'ERF-00000060' THEN
    RAISE EXCEPTION 'Expected number 60 after repeated migration, got %', v_next;
  END IF;

  PERFORM setval('public.achievement_no_seq', 100, true);
  IF public.sync_achievement_no_seq() <> 100 THEN
    RAISE EXCEPTION 'Synchronization decreased a sequence already ahead of table data';
  END IF;

  INSERT INTO public.achievements (title)
  VALUES ('sequence-does-not-decrease')
  RETURNING achievement_no INTO v_next;

  IF v_next <> 'ERF-00000101' THEN
    RAISE EXCEPTION 'Expected an ahead sequence to continue at 101, got %', v_next;
  END IF;
END;
$test$;
