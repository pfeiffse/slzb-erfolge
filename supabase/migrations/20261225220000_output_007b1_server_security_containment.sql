-- OUTPUT-007B.1: temporary fail-closed containment, not a publication path.
-- Do not apply without the prerequisites in docs/OUTPUT-007B1-server-security.md.
BEGIN;

-- Existing INSERT policies cannot validate the source, identity, list version,
-- or channel against authoritative server-side data.
REVOKE INSERT, UPDATE, DELETE, TRUNCATE
  ON public.datenschutz_abgleich_entscheidungen
  FROM PUBLIC, anon, authenticated;

-- RLS does not protect TRUNCATE, which was included in earlier ALL grants.
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.competition_results
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.output_007b1_block_result_publication()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, pg_temp
AS $$
BEGIN
  IF NEW.status = 'veroeffentlicht' THEN
    RAISE EXCEPTION
      'Result publication is blocked until server-side privacy verification is available.';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.output_007b1_block_result_publication()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS output_007b1_block_result_publication
  ON public.competition_results;
CREATE TRIGGER output_007b1_block_result_publication
BEFORE INSERT OR UPDATE ON public.competition_results
FOR EACH ROW
EXECUTE FUNCTION public.output_007b1_block_result_publication();

COMMENT ON FUNCTION public.output_007b1_block_result_publication() IS
  'Temporary fail-closed guard; not an editorial approval or delivery mechanism.';

COMMIT;
