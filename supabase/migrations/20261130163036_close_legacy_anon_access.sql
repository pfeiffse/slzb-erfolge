begin;

-- Sicherheitsfix:
-- Nicht mehr produktiv verwendete Tabellen dürfen nicht anonym
-- gelesen, angelegt, verändert oder gelöscht werden.

drop policy if exists "anon_all" on public.app_nutzer;
drop policy if exists "anon_all" on public.email_log;
drop policy if exists "anon_all" on public.erfolge;
drop policy if exists "anon_all" on public.erfolgsbeteiligungen;
drop policy if exists "anon_all" on public.importauftraege;
drop policy if exists "anon_all" on public.medienobjekte;
drop policy if exists "anon_all" on public.publikationen;
drop policy if exists "anon_all" on public.pw_reset_tokens;
drop policy if exists "anon_all" on public.schueler;
drop policy if exists "anon_all" on public.slzb_beteiligungen;
drop policy if exists "anon_all" on public.slzb_erfolge;
drop policy if exists "anon_all" on public.slzb_nutzer;
drop policy if exists "anon_all" on public.slzb_protokoll;
drop policy if exists "anon_all" on public.slzb_schueler;
drop policy if exists "anon_all" on public.slzb_sportarten;
drop policy if exists "anon_all" on public.slzb_teams;
drop policy if exists "anon_all" on public.slzb_wettbewerbe;
drop policy if exists "anon_all" on public.sportarten;
drop policy if exists "anon_all" on public.statusprotokoll;
drop policy if exists "anon_all" on public.wettbewerbe;

revoke all on table public.app_nutzer from anon;
revoke all on table public.email_log from anon;
revoke all on table public.erfolge from anon;
revoke all on table public.erfolgsbeteiligungen from anon;
revoke all on table public.importauftraege from anon;
revoke all on table public.medienobjekte from anon;
revoke all on table public.publikationen from anon;
revoke all on table public.pw_reset_tokens from anon;
revoke all on table public.schueler from anon;
revoke all on table public.slzb_beteiligungen from anon;
revoke all on table public.slzb_erfolge from anon;
revoke all on table public.slzb_nutzer from anon;
revoke all on table public.slzb_protokoll from anon;
revoke all on table public.slzb_schueler from anon;
revoke all on table public.slzb_sportarten from anon;
revoke all on table public.slzb_teams from anon;
revoke all on table public.slzb_wettbewerbe from anon;
revoke all on table public.sportarten from anon;
revoke all on table public.statusprotokoll from anon;
revoke all on table public.wettbewerbe from anon;

-- Verhindert zusätzlich anonyme Nutzung der alten Sequenz.
revoke all on sequence public.schueler_seq from anon;

commit;
