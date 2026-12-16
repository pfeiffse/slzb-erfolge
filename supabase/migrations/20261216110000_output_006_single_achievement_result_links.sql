-- OUTPUT-006: reuse the CORE-001B.3 relation for individual and team reports.
-- Apply only after the repository's normal human-controlled migration gate.
BEGIN;

CREATE OR REPLACE FUNCTION public.validate_achievement_result_link()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_report_competition_id text;
  v_result_competition_id text;
  v_report_type text;
  v_has_participant boolean;
BEGIN
  SELECT competition_id, report_type
    INTO v_report_competition_id, v_report_type
    FROM public.achievements
   WHERE id = NEW.achievement_id;

  SELECT competition_id,
         athlete_profile_id IS NOT NULL OR EXISTS (
           SELECT 1
             FROM public.competition_result_participants participant
            WHERE participant.result_id = result.id
              AND participant.athlete_profile_id IS NOT NULL
         )
    INTO v_result_competition_id, v_has_participant
    FROM public.competition_results result
   WHERE result.id = NEW.result_id;

  IF v_report_type IS NULL
     OR v_report_type NOT IN ('Sammelmeldung', 'Einzelerfolg', 'Teamerfolg')
     OR v_report_competition_id IS NULL
     OR v_result_competition_id IS DISTINCT FROM v_report_competition_id
     OR NOT COALESCE(v_has_participant, false) THEN
    RAISE EXCEPTION 'Ergebnis passt nicht zur Meldung oder hat keine zugeordneten Personen';
  END IF;

  IF v_report_type <> 'Sammelmeldung'
     AND EXISTS (
       SELECT 1
         FROM public.achievement_result_links existing
        WHERE existing.achievement_id = NEW.achievement_id
          AND existing.result_id <> NEW.result_id
          AND (TG_OP <> 'UPDATE' OR existing.result_id <> OLD.result_id)
     ) THEN
    RAISE EXCEPTION 'Einzelerfolg und Teamerfolg können genau ein kanonisches Ergebnis referenzieren';
  END IF;

  RETURN NEW;
END;
$$;

COMMIT;
