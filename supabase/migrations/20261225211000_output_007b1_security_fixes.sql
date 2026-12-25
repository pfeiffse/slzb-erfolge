-- OUTPUT-007B.1 security containment.
-- Do not execute until the prerequisites in
-- docs/OUTPUT-007B1-security-fixes.md are satisfied.
BEGIN;

ALTER TABLE public.datenschutz_abgleich_entscheidungen
  ADD COLUMN IF NOT EXISTS channel text;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.datenschutz_abgleich_entscheidungen
    WHERE list_version IS NULL
       OR source_hash IS NULL
       OR negative_entry_id IS NULL
       OR channel IS NULL
  ) THEN
    RAISE EXCEPTION
      'Manual review of legacy privacy decisions is required before this migration can be activated.';
  END IF;
END;
$$;

ALTER TABLE public.datenschutz_abgleich_entscheidungen
  DROP CONSTRAINT IF EXISTS datenschutz_abgleich_entscheidungen_negative_entry_id_fkey;

ALTER TABLE public.datenschutz_abgleich_entscheidungen
  ALTER COLUMN list_version SET NOT NULL,
  ALTER COLUMN source_hash SET NOT NULL,
  ALTER COLUMN negative_entry_id SET NOT NULL,
  ALTER COLUMN channel SET NOT NULL;

ALTER TABLE public.datenschutz_abgleich_entscheidungen
  ADD CONSTRAINT datenschutz_abgleich_entscheidungen_channel_check
    CHECK (channel IN ('print', 'presse', 'homepage', 'events', 'social')),
  ADD CONSTRAINT datenschutz_abgleich_entscheidungen_version_check
    CHECK (length(btrim(list_version)) > 0 AND length(btrim(source_hash)) > 0);

DROP POLICY IF EXISTS "ds_decision_select"
  ON public.datenschutz_abgleich_entscheidungen;
CREATE POLICY "ds_decision_select"
  ON public.datenschutz_abgleich_entscheidungen
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.user_id = auth.uid()
        AND profiles.active = true
        AND profiles.role IN ('redaktion', 'oea', 'datenschutz', 'admin')
    )
  );

DROP POLICY IF EXISTS "ds_decision_insert"
  ON public.datenschutz_abgleich_entscheidungen;
CREATE POLICY "ds_decision_insert"
  ON public.datenschutz_abgleich_entscheidungen
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.user_id = auth.uid()
        AND profiles.active = true
        AND profiles.role IN ('redaktion', 'oea', 'datenschutz', 'admin')
    )
  );

REVOKE ALL ON public.datenschutz_abgleich_entscheidungen FROM anon;
REVOKE UPDATE, DELETE, TRUNCATE
  ON public.datenschutz_abgleich_entscheidungen
  FROM authenticated;
GRANT SELECT, INSERT
  ON public.datenschutz_abgleich_entscheidungen
  TO authenticated;

CREATE OR REPLACE FUNCTION public.datenschutz_abgleich_entscheidung_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'Privacy decision audit rows are immutable.';
  END IF;

  IF NEW.decision_type <> 'identical' AND EXISTS (
    SELECT 1
    FROM public.datenschutz_abgleich_entscheidungen existing
    WHERE existing.source_type = NEW.source_type
      AND existing.source_id = NEW.source_id
      AND existing.result_name_normalized = NEW.result_name_normalized
      AND existing.negative_entry_id = NEW.negative_entry_id
      AND existing.channel = NEW.channel
      AND existing.decision_type = 'identical'
  ) THEN
    RAISE EXCEPTION
      'A confirmed privacy restriction cannot be overridden by an editorial decision.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS datenschutz_abgleich_entscheidung_guard_trigger
  ON public.datenschutz_abgleich_entscheidungen;
CREATE TRIGGER datenschutz_abgleich_entscheidung_guard_trigger
BEFORE INSERT OR UPDATE OR DELETE
ON public.datenschutz_abgleich_entscheidungen
FOR EACH ROW EXECUTE FUNCTION public.datenschutz_abgleich_entscheidung_guard();

CREATE OR REPLACE FUNCTION public.output_007b1_block_unverified_publication()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status::text IN ('Freigegeben', 'Veröffentlicht', 'Teilweise freigegeben') THEN
    RAISE EXCEPTION
      'Public achievement publication is blocked until server-side privacy verification is activated.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS output_007b1_block_achievement_insert
  ON public.achievements;
CREATE TRIGGER output_007b1_block_achievement_insert
BEFORE INSERT ON public.achievements
FOR EACH ROW
EXECUTE FUNCTION public.output_007b1_block_unverified_publication();

DROP TRIGGER IF EXISTS output_007b1_block_achievement_status_update
  ON public.achievements;
CREATE TRIGGER output_007b1_block_achievement_status_update
BEFORE UPDATE OF status ON public.achievements
FOR EACH ROW
EXECUTE FUNCTION public.output_007b1_block_unverified_publication();

REVOKE ALL ON FUNCTION public.change_achievement_status(
  uuid, public.achievement_status, text
) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.datenschutz_pruefe_ausgabe(
  p_names text[],
  p_channel text,
  p_requires_photo boolean,
  p_source_type text DEFAULT NULL,
  p_source_id text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Fail closed until an independently verified server matcher and
  -- source-bound authorization implementation replaces this guard.
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION public.datenschutz_gepruefter_statuswechsel(
  p_achievement_id uuid,
  p_status public.achievement_status,
  p_comment text DEFAULT ''
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Fail closed until the atomic server-side publishing verifier is ready.
  RETURN false;
END;
$$;

REVOKE ALL ON FUNCTION public.datenschutz_pruefe_ausgabe(
  text[], text, boolean, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.datenschutz_pruefe_ausgabe(
  text[], text, boolean, text, text
) TO authenticated;

REVOKE ALL ON FUNCTION public.datenschutz_gepruefter_statuswechsel(
  uuid, public.achievement_status, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.datenschutz_gepruefter_statuswechsel(
  uuid, public.achievement_status, text
) TO authenticated;

DROP POLICY IF EXISTS output_007b1_deny_public_achievements
  ON public.achievements;
CREATE POLICY output_007b1_deny_public_achievements
  ON public.achievements
  AS RESTRICTIVE FOR SELECT TO anon
  USING (false);

DROP POLICY IF EXISTS output_007b1_deny_public_participants
  ON public.achievement_participants;
CREATE POLICY output_007b1_deny_public_participants
  ON public.achievement_participants
  AS RESTRICTIVE FOR SELECT TO anon
  USING (false);

DROP POLICY IF EXISTS output_007b1_deny_public_media
  ON public.achievement_media;
CREATE POLICY output_007b1_deny_public_media
  ON public.achievement_media
  AS RESTRICTIVE FOR SELECT TO anon
  USING (false);

REVOKE SELECT ON public.achievements FROM anon;
REVOKE SELECT ON public.achievement_participants FROM anon;
REVOKE SELECT ON public.achievement_media FROM anon;

COMMENT ON FUNCTION public.datenschutz_pruefe_ausgabe(
  text[], text, boolean, text, text
) IS
  'Fail-closed placeholder. Replace only with a tested server-side matcher bound to current source and list versions.';
COMMENT ON FUNCTION public.datenschutz_gepruefter_statuswechsel(
  uuid, public.achievement_status, text
) IS
  'Fail-closed placeholder. Publication is intentionally disabled until an atomic privacy verifier is implemented.';
COMMENT ON TABLE public.datenschutz_abgleich_entscheidungen IS
  'Immutable, role-restricted and channel/source/list-version-bound editorial decisions; negative_entry_id is retained as an audit reference without a foreign key so list replacement cannot erase history.';

COMMIT;
