CREATE OR REPLACE FUNCTION public.sync_achievement_no_seq()
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_max bigint;
  v_last bigint;
  v_is_called boolean;
BEGIN
  LOCK TABLE public.achievements IN ACCESS EXCLUSIVE MODE;

  SELECT max(substring(achievement_no FROM '^ERF-([0-9]+)$')::bigint)
    INTO v_max
    FROM public.achievements
   WHERE achievement_no ~ '^ERF-[0-9]+$';

  SELECT last_value, is_called
    INTO v_last, v_is_called
    FROM public.achievement_no_seq;

  IF v_max IS NOT NULL
     AND (v_max > v_last OR (v_max = v_last AND NOT v_is_called)) THEN
    PERFORM pg_catalog.setval(
      'public.achievement_no_seq'::pg_catalog.regclass,
      v_max,
      true
    );
    v_last := v_max;
  END IF;

  RETURN v_last;
END;
$$;

ALTER FUNCTION public.sync_achievement_no_seq() OWNER TO postgres;

REVOKE ALL ON FUNCTION public.sync_achievement_no_seq() FROM PUBLIC;

SELECT public.sync_achievement_no_seq();
