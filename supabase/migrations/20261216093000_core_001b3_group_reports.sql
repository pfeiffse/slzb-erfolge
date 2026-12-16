CREATE TABLE IF NOT EXISTS public.achievement_result_links (
  achievement_id uuid NOT NULL
    REFERENCES public.achievements(id) ON DELETE CASCADE,
  result_id uuid NOT NULL
    REFERENCES public.competition_results(id) ON DELETE RESTRICT,
  sort_order integer NOT NULL CHECK (sort_order >= 0),
  grouping_mode text NOT NULL
    CHECK (grouping_mode IN ('person', 'discipline')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (achievement_id, result_id),
  UNIQUE (achievement_id, sort_order)
);

ALTER TABLE public.achievement_result_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY achievement_result_links_select
  ON public.achievement_result_links
  FOR SELECT TO authenticated
  USING (public.slzb_can_view_achievement(achievement_id));

CREATE POLICY achievement_result_links_insert
  ON public.achievement_result_links
  FOR INSERT TO authenticated
  WITH CHECK (public.slzb_can_edit_achievement(achievement_id));

CREATE POLICY achievement_result_links_update
  ON public.achievement_result_links
  FOR UPDATE TO authenticated
  USING (public.slzb_can_edit_achievement(achievement_id))
  WITH CHECK (public.slzb_can_edit_achievement(achievement_id));

CREATE POLICY achievement_result_links_delete
  ON public.achievement_result_links
  FOR DELETE TO authenticated
  USING (public.slzb_can_edit_achievement(achievement_id));

GRANT SELECT, INSERT, UPDATE, DELETE
  ON public.achievement_result_links TO authenticated;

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
         )
    INTO v_result_competition_id, v_has_participant
    FROM public.competition_results result
   WHERE result.id = NEW.result_id;

  IF v_report_type IS DISTINCT FROM 'Sammelmeldung'
     OR v_report_competition_id IS NULL
     OR v_result_competition_id IS DISTINCT FROM v_report_competition_id
     OR NOT COALESCE(v_has_participant, false) THEN
    RAISE EXCEPTION 'Ergebnis passt nicht zur Sammelmeldung oder hat keine zugeordneten Personen';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER achievement_result_links_validate
  BEFORE INSERT OR UPDATE ON public.achievement_result_links
  FOR EACH ROW EXECUTE FUNCTION public.validate_achievement_result_link();

CREATE OR REPLACE FUNCTION public.save_achievement_group_report(
  p_report_id uuid,
  p_expected_version integer,
  p_title text,
  p_sport_id text,
  p_competition_id text,
  p_event_date date,
  p_description text,
  p_grouping_mode text,
  p_result_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_report_id uuid := COALESCE(p_report_id, gen_random_uuid());
  v_reporter_name text;
  v_result_count integer;
  v_result_id uuid;
  v_order integer := 0;
BEGIN
  IF auth.uid() IS NULL OR NOT public.slzb_user_active() THEN
    RAISE EXCEPTION 'Aktive Anmeldung erforderlich';
  END IF;

  IF p_title IS NULL OR btrim(p_title) = ''
     OR p_event_date IS NULL
     OR p_competition_id IS NULL
     OR p_grouping_mode IS NULL
     OR p_grouping_mode NOT IN ('person', 'discipline')
     OR p_result_ids IS NULL
     OR cardinality(p_result_ids) = 0 THEN
    RAISE EXCEPTION 'Titel, Veranstaltung, Datum, Gruppierung und mindestens ein Ergebnis sind erforderlich';
  END IF;

  IF array_position(p_result_ids, NULL::uuid) IS NOT NULL THEN
    RAISE EXCEPTION 'Leere Ergebnis-IDs sind nicht erlaubt';
  END IF;

  IF cardinality(p_result_ids) <>
     (SELECT count(DISTINCT ids.result_id) FROM unnest(p_result_ids) AS ids(result_id)) THEN
    RAISE EXCEPTION 'Doppelte Ergebnis-IDs sind nicht erlaubt';
  END IF;

  SELECT count(*)
    INTO v_result_count
    FROM public.competition_results result
   WHERE result.id = ANY(p_result_ids)
     AND result.competition_id = p_competition_id
     AND (
       result.athlete_profile_id IS NOT NULL
       OR EXISTS (
         SELECT 1
           FROM public.competition_result_participants participant
          WHERE participant.result_id = result.id
            AND participant.athlete_profile_id IS NOT NULL
       )
     );

  IF v_result_count <> cardinality(p_result_ids) THEN
    RAISE EXCEPTION 'Ergebnisse fehlen, haben keine Personen oder gehören zu einer anderen Veranstaltung';
  END IF;

  IF p_expected_version IS NULL THEN
    IF p_report_id IS NOT NULL
       AND public.slzb_can_edit_achievement(p_report_id) THEN
      RAISE EXCEPTION 'Die Version der bestehenden Sammelmeldung fehlt. Bitte neu laden.';
    END IF;

    SELECT display_name
      INTO v_reporter_name
      FROM public.profiles
     WHERE user_id = auth.uid()
       AND active;

    IF v_reporter_name IS NULL THEN
      RAISE EXCEPTION 'Aktives Nutzerprofil nicht gefunden';
    END IF;

    INSERT INTO public.achievements (
      id, report_type, title, sport_id, competition_id, event_date,
      short_info, status, reporter_id, reporter_name
    )
    VALUES (
      v_report_id, 'Sammelmeldung', btrim(p_title), p_sport_id,
      p_competition_id, p_event_date, COALESCE(p_description, ''),
      'Eingereicht', auth.uid(), v_reporter_name
    );
  ELSE
    IF p_report_id IS NULL
       OR NOT public.slzb_can_edit_achievement(p_report_id) THEN
      RAISE EXCEPTION 'Keine Berechtigung zum Bearbeiten dieser Sammelmeldung';
    END IF;

    UPDATE public.achievements
       SET title = btrim(p_title),
           sport_id = p_sport_id,
           competition_id = p_competition_id,
           event_date = p_event_date,
           short_info = COALESCE(p_description, ''),
           updated_at = now(),
           version = version + 1
     WHERE id = v_report_id
       AND report_type = 'Sammelmeldung'
       AND version = p_expected_version
    RETURNING id INTO v_report_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Versionskonflikt: Die Sammelmeldung wurde zwischenzeitlich geändert oder ist nicht mehr bearbeitbar. Bitte neu laden.';
    END IF;

    DELETE FROM public.achievement_result_links
     WHERE achievement_id = v_report_id;
  END IF;

  FOREACH v_result_id IN ARRAY p_result_ids LOOP
    INSERT INTO public.achievement_result_links (
      achievement_id, result_id, sort_order, grouping_mode
    )
    VALUES (v_report_id, v_result_id, v_order, p_grouping_mode);
    v_order := v_order + 1;
  END LOOP;

  RETURN v_report_id;
END;
$$;

-- Andere bestehende Schreibwege erhöhen achievements.version teilweise nicht.
-- Diese RPC schützt nur Sammelmeldungsbearbeitungen anhand der jeweils geladenen Version.
REVOKE ALL ON FUNCTION public.save_achievement_group_report(
  uuid, integer, text, text, text, date, text, text, uuid[]
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_achievement_group_report(
  uuid, integer, text, text, text, date, text, text, uuid[]
) TO authenticated;
