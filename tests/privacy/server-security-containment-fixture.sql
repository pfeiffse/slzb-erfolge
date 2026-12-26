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
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname='app_role' AND typnamespace='public'::regnamespace) THEN
    CREATE TYPE public.app_role AS ENUM (
      'trainer','mitarbeiter','schueler','redaktion','oea','datenschutz','admin'
    );
  END IF;
END;
$$;
CREATE OR REPLACE FUNCTION public.slzb_user_active()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND active=true)
$$;
CREATE OR REPLACE FUNCTION public.slzb_has_role(p_roles public.app_role[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id=auth.uid() AND active=true
      AND role::public.app_role = ANY(p_roles)
  )
$$;
GRANT SELECT ON public.profiles TO authenticated;
CREATE TABLE public.datenschutz_widerspruch (id uuid PRIMARY KEY);
ALTER TABLE public.datenschutz_widerspruch
  ADD COLUMN vorname text,
  ADD COLUMN nachname text,
  ADD COLUMN name_print boolean DEFAULT false,
  ADD COLUMN name_presse boolean DEFAULT false,
  ADD COLUMN name_homepage boolean DEFAULT false,
  ADD COLUMN name_events boolean DEFAULT false,
  ADD COLUMN name_social boolean DEFAULT false,
  ADD COLUMN foto_print boolean DEFAULT false,
  ADD COLUMN foto_presse boolean DEFAULT false,
  ADD COLUMN foto_homepage boolean DEFAULT false,
  ADD COLUMN foto_events boolean DEFAULT false,
  ADD COLUMN foto_social boolean DEFAULT false,
  ADD COLUMN schuljahr text;
CREATE TABLE public.achievements (id uuid PRIMARY KEY, status public.achievement_status);
CREATE TABLE public.achievement_participants (id uuid PRIMARY KEY);
ALTER TABLE public.achievement_participants
  ADD COLUMN achievement_id uuid,
  ADD COLUMN anzeigename text,
  ADD COLUMN profil_id uuid;
CREATE TABLE public.athleten_profile (
  id uuid PRIMARY KEY,
  name text,
  vorname text,
  nachname text
);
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
  title text,
  athlete_profile_id uuid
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
INSERT INTO public.athleten_profile (id,name,vorname,nachname) VALUES
  ('00000000-0000-0000-0000-000000000030','Synthetic Person','Synthetic','Person');
INSERT INTO public.competition_results VALUES
  ('00000000-0000-0000-0000-000000000010',
   '00000000-0000-0000-0000-000000000001', 'bestaetigt', 'Synthetic result',
   '00000000-0000-0000-0000-000000000030'),
  ('00000000-0000-0000-0000-000000000011',
   '00000000-0000-0000-0000-000000000001', 'veroeffentlicht', 'Legacy result',
   '00000000-0000-0000-0000-000000000030');
