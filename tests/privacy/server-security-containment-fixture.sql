CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE
AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA public, auth TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;

CREATE TYPE public.achievement_status AS ENUM (
  'Entwurf', 'Freigegeben', 'Veröffentlicht', 'Teilweise freigegeben'
);
CREATE TABLE public.profiles (user_id uuid PRIMARY KEY, active boolean, role text);
GRANT SELECT ON public.profiles TO authenticated;
CREATE TABLE public.datenschutz_widerspruch (id uuid PRIMARY KEY);
CREATE TABLE public.achievements (id uuid PRIMARY KEY, status public.achievement_status);
CREATE TABLE public.achievement_participants (id uuid PRIMARY KEY);
CREATE TABLE public.achievement_media (id uuid PRIMARY KEY);
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievement_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievement_media ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.achievements TO anon, authenticated;
CREATE POLICY fixture_achievement_access ON public.achievements
  FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE FUNCTION public.change_achievement_status(uuid, public.achievement_status, text)
RETURNS void LANGUAGE plpgsql AS $$ BEGIN RETURN; END $$;

CREATE TABLE public.competition_results (
  id uuid PRIMARY KEY,
  created_by uuid NOT NULL,
  status text NOT NULL,
  title text
);
ALTER TABLE public.competition_results ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.competition_results TO anon, authenticated;
CREATE POLICY fixture_result_select ON public.competition_results
  FOR SELECT TO authenticated USING (true);
CREATE POLICY fixture_result_insert ON public.competition_results
  FOR INSERT TO authenticated WITH CHECK (created_by = auth.uid());
CREATE POLICY fixture_result_update ON public.competition_results
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid()) WITH CHECK (created_by = auth.uid());

INSERT INTO auth.users VALUES
  ('00000000-0000-0000-0000-000000000001'),
  ('00000000-0000-0000-0000-000000000002');
INSERT INTO public.profiles VALUES
  ('00000000-0000-0000-0000-000000000001', true, 'trainer'),
  ('00000000-0000-0000-0000-000000000002', true, 'redaktion');
INSERT INTO public.achievements VALUES
  ('00000000-0000-0000-0000-000000000020', 'Entwurf');
INSERT INTO public.competition_results VALUES
  ('00000000-0000-0000-0000-000000000010',
   '00000000-0000-0000-0000-000000000001', 'bestaetigt', 'Synthetic result'),
  ('00000000-0000-0000-0000-000000000011',
   '00000000-0000-0000-0000-000000000001', 'veroeffentlicht', 'Legacy result');
