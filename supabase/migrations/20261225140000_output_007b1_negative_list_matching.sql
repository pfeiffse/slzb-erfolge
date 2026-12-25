-- OUTPUT-007B.1: redaktionelle Klärung unsicherer Negativlisten-Treffer
-- Diese Migration wird bewusst nicht ausgeführt. Sie ist für Staging/Produktionsfreigabe vorzubereiten.

BEGIN;

CREATE TABLE IF NOT EXISTS public.datenschutz_abgleich_entscheidungen (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type text NOT NULL
    CHECK (source_type IN ('achievement', 'competition', 'competition_result')),
  source_id text NOT NULL CHECK (length(btrim(source_id)) BETWEEN 1 AND 200),
  result_name text NOT NULL CHECK (length(btrim(result_name)) BETWEEN 1 AND 300),
  result_name_normalized text NOT NULL CHECK (length(btrim(result_name_normalized)) BETWEEN 1 AND 300),
  negative_entry_id uuid REFERENCES public.datenschutz_widerspruch(id) ON DELETE SET NULL,
  decision_type text NOT NULL CHECK (decision_type IN ('identical', 'different', 'unresolved')),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 2000),
  list_version text,
  source_hash text,
  created_by uuid NOT NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS datenschutz_abgleich_entscheidungen_lookup_idx
  ON public.datenschutz_abgleich_entscheidungen (
    source_type,
    source_id,
    result_name_normalized,
    created_at DESC
  );

ALTER TABLE public.datenschutz_abgleich_entscheidungen ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ds_decision_select" ON public.datenschutz_abgleich_entscheidungen;
CREATE POLICY "ds_decision_select"
  ON public.datenschutz_abgleich_entscheidungen
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.user_id = auth.uid()
        AND profiles.active = true
        AND profiles.role IN ('redaktion','oea','datenschutz','admin')
    )
  );

DROP POLICY IF EXISTS "ds_decision_insert" ON public.datenschutz_abgleich_entscheidungen;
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
        AND profiles.role IN ('redaktion','oea','datenschutz','admin')
    )
  );

CREATE OR REPLACE FUNCTION public.datenschutz_abgleich_entscheidung_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.datenschutz_abgleich_entscheidungen existing
    WHERE existing.source_type = NEW.source_type
      AND existing.source_id = NEW.source_id
      AND existing.result_name_normalized = NEW.result_name_normalized
      AND existing.decision_type = 'identical'
  ) AND NEW.decision_type <> 'identical' THEN
    RAISE EXCEPTION 'Eine bestätigte Datenschutzsperre darf nicht redaktionell aufgehoben werden.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS datenschutz_abgleich_entscheidung_guard_trigger
  ON public.datenschutz_abgleich_entscheidungen;

CREATE TRIGGER datenschutz_abgleich_entscheidung_guard_trigger
BEFORE INSERT ON public.datenschutz_abgleich_entscheidungen
FOR EACH ROW EXECUTE FUNCTION public.datenschutz_abgleich_entscheidung_guard();

COMMENT ON TABLE public.datenschutz_abgleich_entscheidungen IS
  'Protokoll redaktioneller Entscheidungen zu unsicheren Abgleichen mit der Datenschutz-Negativliste.';

COMMIT;
