


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."achievement_status" AS ENUM (
    'Entwurf',
    'Unvollständig',
    'Eingereicht',
    'Rückfrage an Melder',
    'Datenprüfung',
    'Dublettenverdacht',
    'Einwilligungsprüfung',
    'Redaktion',
    'Freigabe Öffentlichkeitsarbeit',
    'Teilweise freigegeben',
    'Freigegeben',
    'Veröffentlicht',
    'Archiviert',
    'Wegen Einwilligung gesperrt',
    'Widerrufen',
    'Zur Löschung vorgemerkt',
    'Gelöscht/Anonymisiert'
);


ALTER TYPE "public"."achievement_status" OWNER TO "postgres";


CREATE TYPE "public"."app_role" AS ENUM (
    'trainer',
    'redaktion',
    'oea',
    'datenschutz',
    'admin',
    'mitarbeiter',
    'schueler'
);


ALTER TYPE "public"."app_role" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."bereinige_abgelaufene_tokens"() RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  DELETE FROM pw_reset_tokens
  WHERE ablauf_am < NOW() OR verwendet = true;
END;
$$;


ALTER FUNCTION "public"."bereinige_abgelaufene_tokens"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."change_achievement_status"("p_achievement_id" "uuid", "p_new_status" "public"."achievement_status", "p_comment" "text" DEFAULT ''::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$ declare v_old achievement_status; v_role app_role; v_name text; begin select status into v_old from achievements where id=p_achievement_id for update; if not found then raise exception 'Meldung nicht gefunden'; end if; select role,display_name into v_role,v_name from profiles where user_id=auth.uid() and active; if not status_transition_allowed(v_role,v_old,p_new_status) then raise exception 'Statuswechsel nicht erlaubt'; end if; update achievements set status=p_new_status,updated_at=now(),version=version+1 where id=p_achievement_id; insert into achievement_status_history(achievement_id,old_status,new_status,changed_by,changed_by_name,comment) values(p_achievement_id,v_old,p_new_status,auth.uid(),v_name,p_comment); insert into audit_log(actor_id,action,entity_type,entity_id,details) values(auth.uid(),'status_change','achievement',p_achievement_id::text,jsonb_build_object('old',v_old,'new',p_new_status)); end $$;


ALTER FUNCTION "public"."change_achievement_status"("p_achievement_id" "uuid", "p_new_status" "public"."achievement_status", "p_comment" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."current_user_role"() RETURNS "public"."app_role"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$ select role from profiles where user_id=auth.uid() and active $$;


ALTER FUNCTION "public"."current_user_role"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."email_for_username"("p_username" "text") RETURNS "text"
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public', 'auth'
    AS $$ select u.email from auth.users u join public.profiles p on p.user_id=u.id where lower(p.username)=lower(p_username) and p.active limit 1 $$;


ALTER FUNCTION "public"."email_for_username"("p_username" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."kuerzel_zu_id"("k" "text") RETURNS "text"
    LANGUAGE "sql"
    AS $$
  SELECT id FROM slzb_sportarten WHERE kuerzel = UPPER(TRIM(k)) LIMIT 1;
$$;


ALTER FUNCTION "public"."kuerzel_zu_id"("k" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."next_achievement_no"() RETURNS "text"
    LANGUAGE "sql"
    AS $$
  SELECT 'ERF-' || LPAD(nextval('erfolg_seq')::text, 8, '0');
$$;


ALTER FUNCTION "public"."next_achievement_no"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."slzb_can_edit_achievement"("target_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.achievements a
    WHERE a.id = target_id
      AND a.deleted_at IS NULL
      AND public.slzb_user_active()
      AND (
        (
          a.reporter_id = auth.uid()
          AND public.slzb_has_role(
            ARRAY[
              'trainer',
              'mitarbeiter',
              'schueler'
            ]::public.app_role[]
          )
          AND a.status::text IN (
            'Entwurf',
            'Unvollständig',
            'Eingereicht',
            'Rückfrage an Melder'
          )
        )
        OR public.slzb_has_role(
          ARRAY[
            'redaktion',
            'oea',
            'datenschutz',
            'admin'
          ]::public.app_role[]
        )
      )
  )
$$;


ALTER FUNCTION "public"."slzb_can_edit_achievement"("target_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."slzb_can_view_achievement"("target_id" "uuid") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.achievements a
    WHERE a.id = target_id
      AND public.slzb_user_active()
      AND (
        a.reporter_id = auth.uid()
        OR public.slzb_has_role(ARRAY['redaktion','oea','datenschutz','admin']::public.app_role[])
      )
      AND (
        a.deleted_at IS NULL
        OR public.slzb_has_role(ARRAY['admin']::public.app_role[])
      )
  )
$$;


ALTER FUNCTION "public"."slzb_can_view_achievement"("target_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."slzb_has_role"("allowed" "public"."app_role"[]) RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT COALESCE(public.current_user_role() = ANY(allowed), false)
$$;


ALTER FUNCTION "public"."slzb_has_role"("allowed" "public"."app_role"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."slzb_user_active"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.user_id = auth.uid() AND p.active = true
  )
$$;


ALTER FUNCTION "public"."slzb_user_active"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."status_transition_allowed"("p_role" "public"."app_role", "p_old" "public"."achievement_status", "p_new" "public"."achievement_status") RETURNS boolean
    LANGUAGE "sql" IMMUTABLE
    AS $$ select case p_role
 when 'admin' then true
 when 'trainer' then (p_old,p_new) in (('Entwurf','Eingereicht'),('Rückfrage an Melder','Eingereicht'))
 when 'redaktion' then (p_old,p_new) in (('Eingereicht','Datenprüfung'),('Eingereicht','Rückfrage an Melder'),('Eingereicht','Unvollständig'),('Eingereicht','Dublettenverdacht'),('Datenprüfung','Einwilligungsprüfung'),('Datenprüfung','Redaktion'),('Datenprüfung','Rückfrage an Melder'),('Einwilligungsprüfung','Redaktion'),('Einwilligungsprüfung','Wegen Einwilligung gesperrt'),('Dublettenverdacht','Redaktion'),('Dublettenverdacht','Gelöscht/Anonymisiert'),('Redaktion','Freigabe Öffentlichkeitsarbeit'),('Redaktion','Rückfrage an Melder'),('Unvollständig','Rückfrage an Melder'),('Unvollständig','Redaktion'))
 when 'oea' then (p_old,p_new) in (('Freigabe Öffentlichkeitsarbeit','Freigegeben'),('Freigabe Öffentlichkeitsarbeit','Teilweise freigegeben'),('Freigabe Öffentlichkeitsarbeit','Redaktion'),('Freigegeben','Veröffentlicht'),('Freigegeben','Archiviert'))
 when 'datenschutz' then (p_old,p_new) in (('Einwilligungsprüfung','Redaktion'),('Einwilligungsprüfung','Wegen Einwilligung gesperrt'),('Wegen Einwilligung gesperrt','Einwilligungsprüfung'),('Wegen Einwilligung gesperrt','Zur Löschung vorgemerkt')) else false end $$;


ALTER FUNCTION "public"."status_transition_allowed"("p_role" "public"."app_role", "p_old" "public"."achievement_status", "p_new" "public"."achievement_status") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_updated_at"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."achievement_media" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "achievement_id" "uuid" NOT NULL,
    "storage_path" "text" NOT NULL,
    "original_name" "text" NOT NULL,
    "mime_type" "text" NOT NULL,
    "creator" "text" NOT NULL,
    "source" "text" NOT NULL,
    "caption" "text",
    "alt_text" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "file_size" bigint,
    "copyright_holder" "text",
    "uploaded_by" "uuid"
);


ALTER TABLE "public"."achievement_media" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."achievement_no_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."achievement_no_seq" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."achievement_participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "achievement_id" "uuid" NOT NULL,
    "student_id" "text",
    "participant_role" "text" DEFAULT 'Athlet'::"text" NOT NULL,
    "consent_status" "text" DEFAULT 'Nicht geprüft'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."achievement_participants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."achievement_status_history" (
    "id" bigint NOT NULL,
    "achievement_id" "uuid" NOT NULL,
    "old_status" "public"."achievement_status",
    "new_status" "public"."achievement_status" NOT NULL,
    "changed_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "changed_by" "uuid",
    "changed_by_name" "text",
    "comment" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."achievement_status_history" OWNER TO "postgres";


ALTER TABLE "public"."achievement_status_history" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."achievement_status_history_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."achievements" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "achievement_no" "text" DEFAULT ('ERF-'::"text" || "lpad"(("nextval"('"public"."achievement_no_seq"'::"regclass"))::"text", 8, '0'::"text")) NOT NULL,
    "report_type" "text" NOT NULL,
    "title" "text" NOT NULL,
    "sport_id" "text",
    "discipline" "text",
    "competition_id" "text",
    "event_date" "date" NOT NULL,
    "location" "text",
    "level" "text",
    "placement" integer,
    "medal" "text",
    "result_value" numeric,
    "result_unit" "text",
    "result_text" "text",
    "short_info" "text",
    "source_url" "text",
    "status" "public"."achievement_status" DEFAULT 'Entwurf'::"public"."achievement_status" NOT NULL,
    "reporter_id" "uuid" NOT NULL,
    "reporter_name" "text" NOT NULL,
    "submitted_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "consent_checked" boolean DEFAULT false NOT NULL,
    "article_text" "text",
    "ai_draft" "text",
    "duplicate_flag" boolean DEFAULT false NOT NULL,
    "duplicate_note" "text",
    "version" integer DEFAULT 1 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "video_url" "text",
    "deleted_at" timestamp with time zone,
    "deleted_by" "uuid",
    "deleted_by_name" "text",
    "delete_reason" "text",
    "created_at" timestamp with time zone GENERATED ALWAYS AS ("submitted_at") STORED,
    "event_date_bis" "date",
    "profil_id" "uuid",
    CONSTRAINT "achievements_placement_check" CHECK ((("placement" IS NULL) OR ("placement" >= 1)))
);


ALTER TABLE "public"."achievements" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."app_nutzer" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "username" "text" NOT NULL,
    "password_hash" "text" NOT NULL,
    "anzeigename" "text" NOT NULL,
    "rolle" "text" NOT NULL,
    "aktiv" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "last_login" timestamp with time zone,
    "email" "text",
    "email_benachrichtigungen" boolean DEFAULT true,
    CONSTRAINT "app_nutzer_rolle_check" CHECK (("rolle" = ANY (ARRAY['trainer'::"text", 'redaktion'::"text", 'oea'::"text", 'datenschutz'::"text", 'admin'::"text"])))
);


ALTER TABLE "public"."app_nutzer" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."athleten_profile" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "vorname" "text",
    "nachname" "text",
    "sportart" "text",
    "klasse" "text",
    "kader" "text",
    "bild_url" "text",
    "storage_path" "text",
    "notizen" "text",
    "aktiv" boolean DEFAULT true,
    "erstellt_von" "uuid",
    "erstellt_am" timestamp with time zone DEFAULT "now"(),
    "aktualisiert_am" timestamp with time zone DEFAULT "now"(),
    "storage_bucket" "text" DEFAULT 'achievement-media'::"text"
);


ALTER TABLE "public"."athleten_profile" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."audit_log" (
    "id" bigint NOT NULL,
    "actor_id" "uuid",
    "action" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "text",
    "details" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."audit_log" OWNER TO "postgres";


ALTER TABLE "public"."audit_log" ALTER COLUMN "id" ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME "public"."audit_log_id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);



CREATE TABLE IF NOT EXISTS "public"."competitions" (
    "id" "text" DEFAULT ('WB-'::"text" || "substr"(("gen_random_uuid"())::"text", 1, 8)) NOT NULL,
    "name" "text" NOT NULL,
    "organizer" "text",
    "location" "text",
    "starts_on" "date",
    "ends_on" "date",
    "level" "text",
    "sport_id" "text"
);


ALTER TABLE "public"."competitions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."consents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "student_id" "text" NOT NULL,
    "photo" boolean DEFAULT false NOT NULL,
    "print" boolean DEFAULT false NOT NULL,
    "homepage" boolean DEFAULT false NOT NULL,
    "digital_signage" boolean DEFAULT false NOT NULL,
    "social_media" boolean DEFAULT false NOT NULL,
    "single_portrayal" boolean DEFAULT false NOT NULL,
    "show_class" boolean DEFAULT false NOT NULL,
    "valid_until" "date",
    "revoked_at" timestamp with time zone,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid"
);


ALTER TABLE "public"."consents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."datenschutz_widerspruch" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nachname" "text" NOT NULL,
    "vorname" "text" NOT NULL,
    "klasse" "text",
    "name_print" boolean DEFAULT false,
    "name_presse" boolean DEFAULT false,
    "name_homepage" boolean DEFAULT false,
    "name_events" boolean DEFAULT false,
    "name_social" boolean DEFAULT false,
    "foto_print" boolean DEFAULT false,
    "foto_presse" boolean DEFAULT false,
    "foto_homepage" boolean DEFAULT false,
    "foto_events" boolean DEFAULT false,
    "foto_social" boolean DEFAULT false,
    "importiert_am" timestamp with time zone DEFAULT "now"(),
    "importiert_von" "uuid",
    "schuljahr" "text" DEFAULT '2026/27'::"text"
);


ALTER TABLE "public"."datenschutz_widerspruch" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."email_log" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "empfaenger" "text" NOT NULL,
    "betreff" "text" NOT NULL,
    "typ" "text" NOT NULL,
    "erfolg_id" "uuid",
    "gesendet_am" timestamp with time zone DEFAULT "now"(),
    "status" "text" DEFAULT 'gesendet'::"text"
);


ALTER TABLE "public"."email_log" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."erfolg_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."erfolg_seq" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."erfolge" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "erfolg_nr" "text",
    "meldungsart" "text" NOT NULL,
    "titel" "text" NOT NULL,
    "sportart_id" "uuid",
    "disziplin" "text",
    "wettbewerb_id" "uuid",
    "datum" "date",
    "ort" "text",
    "ebene" "text",
    "platzierung" integer,
    "medaille" "text" DEFAULT 'keine'::"text",
    "ergebnis_wert" numeric,
    "ergebnis_einheit" "text",
    "ergebnis_text" "text",
    "kurzinfo" "text",
    "text_intern" "text",
    "text_artikel" "text",
    "text_ki_entwurf" "text",
    "quelle_original" "text",
    "quelle_url" "text",
    "status" "text" DEFAULT 'Entwurf'::"text",
    "melder_id" "uuid",
    "melder_name" "text",
    "eingangsdatum" timestamp with time zone DEFAULT "now"(),
    "veroeffentlichung_von" "date",
    "veroeffentlichung_bis" "date",
    "dubletten_hinweis" boolean DEFAULT false,
    "dubletten_text" "text",
    "einwilligung_geprueft" boolean DEFAULT false,
    "importauftrag_id" "uuid",
    "schuljahr" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."erfolge" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."erfolgsbeteiligungen" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "erfolg_id" "uuid" NOT NULL,
    "schueler_id" "uuid",
    "team_id" "uuid",
    "rolle" "text" DEFAULT 'Athlet'::"text",
    "individuelles_ergebnis" "text",
    "anzeigename_override" "text",
    "einwilligungsstatus" "text" DEFAULT 'Nicht geprüft'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."erfolgsbeteiligungen" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."import_jobs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "source_filename" "text",
    "total_rows" integer DEFAULT 0 NOT NULL,
    "success_rows" integer DEFAULT 0 NOT NULL,
    "error_rows" integer DEFAULT 0 NOT NULL,
    "status" "text" NOT NULL,
    "error_log" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."import_jobs" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."importauftraege" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "quelldatei_name" "text",
    "melder_id" "uuid",
    "import_datum" timestamp with time zone DEFAULT "now"(),
    "gesamt_zeilen" integer DEFAULT 0,
    "erfolgreich" integer DEFAULT 0,
    "fehler" integer DEFAULT 0,
    "warnungen" integer DEFAULT 0,
    "fehlerprotokoll" "text",
    "status" "text" DEFAULT 'Hochgeladen'::"text"
);


ALTER TABLE "public"."importauftraege" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."kalender_eintraege" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "datum" "date" NOT NULL,
    "datum_bis" "date",
    "datum_anzeige" "text",
    "sportart" "text" NOT NULL,
    "veranstaltung" "text" NOT NULL,
    "ort" "text" DEFAULT ''::"text",
    "klasse" "text" DEFAULT ''::"text",
    "teilnahme" "text" DEFAULT 'Ja'::"text",
    "prioritaet" integer DEFAULT 4,
    "prioritaet_text" "text" DEFAULT '4 – Regulär'::"text",
    "erstellt_von" "uuid",
    "erstellt_am" timestamp with time zone DEFAULT "now"(),
    "geaendert_am" timestamp with time zone DEFAULT "now"(),
    "ueberschreibt" "text",
    "land" "text",
    "link" "text"
);


ALTER TABLE "public"."kalender_eintraege" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."medienobjekte" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "erfolg_id" "uuid" NOT NULL,
    "dateiname" "text",
    "storage_path" "text",
    "dateityp" "text",
    "hauptbild" boolean DEFAULT false,
    "bildunterschrift" "text",
    "alternativtext" "text",
    "urheber" "text" NOT NULL,
    "quelle" "text" NOT NULL,
    "rechte" "text",
    "rechte_ablaufdatum" "date",
    "personenbezug" boolean DEFAULT false,
    "abgebildete_ids" "text",
    "freigabe_status" "text" DEFAULT 'Nicht geprüft'::"text",
    "freigabe_print" boolean DEFAULT false,
    "freigabe_homepage" boolean DEFAULT false,
    "freigabe_digital" boolean DEFAULT false,
    "freigabe_social" boolean DEFAULT false,
    "freigabe_a3" boolean DEFAULT false,
    "sperre" boolean DEFAULT false,
    "sperre_grund" "text",
    "anzeigedauer_bis" "date",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."medienobjekte" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."notifications" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "typ" "text" DEFAULT 'neue_meldung'::"text" NOT NULL,
    "titel" "text" NOT NULL,
    "nachricht" "text",
    "link" "text",
    "erstellt_von" "uuid",
    "erstellt_von_name" "text",
    "gelesen" boolean DEFAULT false,
    "erstellt_am" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."notifications" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."poster_drafts" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "achievement_id" "uuid" NOT NULL,
    "typ" "text" NOT NULL,
    "variante" integer DEFAULT 1,
    "format" "text" DEFAULT 'hochformat'::"text",
    "titel" "text",
    "athlet" "text",
    "wettbewerb" "text",
    "datum" "date",
    "ort" "text",
    "platzierung" integer,
    "medaille" "text" DEFAULT 'keine'::"text",
    "ebene" "text",
    "sportart" "text",
    "storage_path" "text",
    "notiz" "text",
    "erstellt_am" timestamp with time zone DEFAULT "now"(),
    "erstellt_von" "uuid",
    "erstellt_von_name" "text",
    "version" integer DEFAULT 1,
    "parent_id" "uuid",
    CONSTRAINT "poster_drafts_typ_check" CHECK (("typ" = ANY (ARRAY['a3'::"text", 'bildschirm'::"text", 'social'::"text"])))
);


ALTER TABLE "public"."poster_drafts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "user_id" "uuid" NOT NULL,
    "username" "text" NOT NULL,
    "display_name" "text" NOT NULL,
    "role" "public"."app_role" DEFAULT 'trainer'::"public"."app_role" NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON TABLE "public"."profiles" IS 'Fachliche Benutzerprofile; Änderungen fremder Nutzer ausschließlich über die Admin Edge Function.';



CREATE TABLE IF NOT EXISTS "public"."publikationen" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "erfolg_id" "uuid" NOT NULL,
    "kanal" "text",
    "titel" "text",
    "text_lang" "text",
    "text_kurz" "text",
    "hashtags" "text",
    "freigabe_einwilligung" boolean DEFAULT false,
    "freigabe_redaktion" boolean DEFAULT false,
    "freigabe_oea" boolean DEFAULT false,
    "veroeffentlichungsstatus" "text" DEFAULT 'Entwurf'::"text",
    "veroeffentlicht_am" timestamp with time zone,
    "veroeffentlicht_von" "text",
    "url" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."publikationen" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pw_reset_tokens" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "nutzer_id" "uuid" NOT NULL,
    "token_hash" "text" NOT NULL,
    "erstellt_am" timestamp with time zone DEFAULT "now"(),
    "ablauf_am" timestamp with time zone NOT NULL,
    "verwendet" boolean DEFAULT false,
    "verwendet_am" timestamp with time zone
);


ALTER TABLE "public"."pw_reset_tokens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."schueler" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "schueler_nr" "text",
    "vorname" "text" NOT NULL,
    "nachname" "text" NOT NULL,
    "anzeigename" "text" NOT NULL,
    "klasse" "text",
    "sportart_id" "uuid",
    "gruppe" "text",
    "aktiv" boolean DEFAULT true,
    "ew_foto" boolean DEFAULT false,
    "ew_print" boolean DEFAULT false,
    "ew_homepage" boolean DEFAULT false,
    "ew_digital_signage" boolean DEFAULT false,
    "ew_social_media" boolean DEFAULT false,
    "ew_einzeldarstellung" boolean DEFAULT false,
    "ew_klasse" boolean DEFAULT false,
    "ew_gueltig_bis" "date",
    "ew_widerruf" boolean DEFAULT false,
    "ew_widerruf_datum" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."schueler" OWNER TO "postgres";


CREATE SEQUENCE IF NOT EXISTS "public"."schueler_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE "public"."schueler_seq" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_beteiligungen" (
    "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
    "erfolg_id" "text" NOT NULL,
    "schueler_id" "text",
    "rolle" "text" DEFAULT 'Athlet'::"text",
    "einwilligungsstatus" "text" DEFAULT 'Nicht geprüft'::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."slzb_beteiligungen" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_erfolge" (
    "id" "text" NOT NULL,
    "erfolg_nr" "text",
    "meldungsart" "text" NOT NULL,
    "titel" "text" NOT NULL,
    "sportart_id" "text",
    "disziplin" "text" DEFAULT ''::"text",
    "wettbewerb_id" "text",
    "datum" "date",
    "ort" "text" DEFAULT ''::"text",
    "ebene" "text" DEFAULT ''::"text",
    "platzierung" integer,
    "medaille" "text" DEFAULT 'keine'::"text",
    "ergebnis_wert" numeric,
    "ergebnis_einheit" "text" DEFAULT ''::"text",
    "ergebnis_text" "text" DEFAULT ''::"text",
    "kurzinfo" "text" DEFAULT ''::"text",
    "text_artikel" "text" DEFAULT ''::"text",
    "text_ki_entwurf" "text" DEFAULT ''::"text",
    "quelle_original" "text" DEFAULT ''::"text",
    "quelle_url" "text" DEFAULT ''::"text",
    "status" "text" DEFAULT 'Entwurf'::"text",
    "melder_id" "text",
    "melder_name" "text" DEFAULT ''::"text",
    "eingangsdatum" timestamp with time zone DEFAULT "now"(),
    "einwilligung_geprueft" boolean DEFAULT false,
    "dubletten_hinweis" boolean DEFAULT false,
    "dubletten_text" "text" DEFAULT ''::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."slzb_erfolge" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_nutzer" (
    "id" "text" NOT NULL,
    "username" "text" NOT NULL,
    "password_hash" "text" NOT NULL,
    "anzeigename" "text" NOT NULL,
    "rolle" "text" NOT NULL,
    "aktiv" boolean DEFAULT true,
    "last_login" timestamp with time zone,
    "email" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "slzb_nutzer_rolle_check" CHECK (("rolle" = ANY (ARRAY['trainer'::"text", 'redaktion'::"text", 'oea'::"text", 'datenschutz'::"text", 'admin'::"text"])))
);


ALTER TABLE "public"."slzb_nutzer" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_protokoll" (
    "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
    "erfolg_id" "text" NOT NULL,
    "status_alt" "text" DEFAULT ''::"text",
    "status_neu" "text" NOT NULL,
    "zeitpunkt" timestamp with time zone DEFAULT "now"(),
    "person" "text" DEFAULT ''::"text",
    "kommentar" "text" DEFAULT ''::"text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."slzb_protokoll" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_schueler" (
    "id" "text" NOT NULL,
    "schueler_nr" "text",
    "vorname" "text" NOT NULL,
    "nachname" "text" NOT NULL,
    "anzeigename" "text" NOT NULL,
    "klasse" "text" DEFAULT ''::"text",
    "sportart_id" "text",
    "gruppe" "text" DEFAULT ''::"text",
    "aktiv" boolean DEFAULT true,
    "ew_foto" boolean DEFAULT false,
    "ew_print" boolean DEFAULT false,
    "ew_homepage" boolean DEFAULT false,
    "ew_digital_signage" boolean DEFAULT false,
    "ew_social_media" boolean DEFAULT false,
    "ew_einzeldarstellung" boolean DEFAULT false,
    "ew_klasse" boolean DEFAULT false,
    "ew_gueltig_bis" "date",
    "ew_widerruf" boolean DEFAULT false,
    "ew_widerruf_datum" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."slzb_schueler" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_sportarten" (
    "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
    "name" "text" NOT NULL,
    "kuerzel" "text",
    "kategorie" "text",
    "disziplinen" "text"[] DEFAULT '{}'::"text"[],
    "aktiv" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."slzb_sportarten" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_teams" (
    "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
    "name" "text" NOT NULL,
    "sportart_id" "text",
    "kategorie" "text" DEFAULT ''::"text",
    "schuljahr" "text" DEFAULT ''::"text",
    "aktiv" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."slzb_teams" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."slzb_wettbewerbe" (
    "id" "text" DEFAULT ("gen_random_uuid"())::"text" NOT NULL,
    "name" "text" NOT NULL,
    "veranstalter" "text" DEFAULT ''::"text",
    "ort" "text" DEFAULT ''::"text",
    "beginn" "date",
    "ende" "date",
    "ebene" "text" DEFAULT ''::"text",
    "sportart_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."slzb_wettbewerbe" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sportarten" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "kuerzel" "text",
    "kategorie" "text",
    "disziplinen" "text"[],
    "aktiv" boolean DEFAULT true,
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."sportarten" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sports" (
    "id" "text" NOT NULL,
    "name" "text" NOT NULL,
    "code" "text" NOT NULL,
    "category" "text",
    "active" boolean DEFAULT true NOT NULL,
    "disciplines" "text"[] DEFAULT '{}'::"text"[] NOT NULL
);


ALTER TABLE "public"."sports" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."statusprotokoll" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "erfolg_id" "uuid" NOT NULL,
    "status_alt" "text",
    "status_neu" "text" NOT NULL,
    "zeitpunkt" timestamp with time zone DEFAULT "now"(),
    "person_id" "uuid",
    "person_name" "text",
    "kommentar" "text",
    "aktion" "text" DEFAULT 'Statuswechsel'::"text"
);


ALTER TABLE "public"."statusprotokoll" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."students" (
    "id" "text" DEFAULT ('SLZB-'::"text" || "substr"(("gen_random_uuid"())::"text", 1, 8)) NOT NULL,
    "student_number" "text",
    "first_name" "text" NOT NULL,
    "last_name" "text" NOT NULL,
    "display_name" "text" NOT NULL,
    "class_name" "text",
    "group_name" "text",
    "sport_id" "text",
    "active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."students" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."teams" (
    "id" "text" DEFAULT ('TM-'::"text" || "substr"(("gen_random_uuid"())::"text", 1, 8)) NOT NULL,
    "name" "text" NOT NULL,
    "sport_id" "text",
    "category" "text",
    "school_year" "text",
    "active" boolean DEFAULT true NOT NULL
);


ALTER TABLE "public"."teams" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."veranstaltungs_workspace" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "erstellt_von" "uuid",
    "veranstaltung" "text" NOT NULL,
    "ort" "text",
    "sportart" "text",
    "format" "text" DEFAULT 'carousel'::"text",
    "teamfoto_url" "text",
    "teamfoto_path" "text",
    "athleten" "jsonb" DEFAULT '[]'::"jsonb",
    "gespeichert_am" timestamp with time zone DEFAULT "now"(),
    "geaendert_am" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."veranstaltungs_workspace" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."voting_campaigns" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "titel" "text" NOT NULL,
    "monat" "text" NOT NULL,
    "beschreibung" "text",
    "status" "text" DEFAULT 'entwurf'::"text",
    "start_at" timestamp with time zone,
    "end_at" timestamp with time zone,
    "erstellt_von" "uuid",
    "erstellt_am" timestamp with time zone DEFAULT "now"(),
    "ergebnis_sichtbar" boolean DEFAULT false,
    CONSTRAINT "voting_campaigns_status_check" CHECK (("status" = ANY (ARRAY['entwurf'::"text", 'aktiv'::"text", 'beendet'::"text"])))
);


ALTER TABLE "public"."voting_campaigns" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."voting_candidates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "campaign_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "sportart" "text",
    "erfolg" "text" NOT NULL,
    "bild_url" "text",
    "klasse" "text",
    "reihenfolge" integer DEFAULT 1,
    "erstellt_am" timestamp with time zone DEFAULT "now"(),
    "storage_path" "text",
    "storage_bucket" "text" DEFAULT 'achievement-media'::"text"
);


ALTER TABLE "public"."voting_candidates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."voting_votes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "campaign_id" "uuid" NOT NULL,
    "candidate_id" "uuid" NOT NULL,
    "voter_token" "text" NOT NULL,
    "abgestimmt_am" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."voting_votes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."wettbewerbe" (
    "id" "uuid" DEFAULT "extensions"."uuid_generate_v4"() NOT NULL,
    "name" "text" NOT NULL,
    "veranstalter" "text",
    "ort" "text",
    "beginn" "date",
    "ende" "date",
    "ebene" "text",
    "sportart_id" "uuid",
    "quelle_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."wettbewerbe" OWNER TO "postgres";


ALTER TABLE ONLY "public"."achievement_media"
    ADD CONSTRAINT "achievement_media_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."achievement_media"
    ADD CONSTRAINT "achievement_media_storage_path_key" UNIQUE ("storage_path");



ALTER TABLE ONLY "public"."achievement_participants"
    ADD CONSTRAINT "achievement_participants_achievement_id_student_id_key" UNIQUE ("achievement_id", "student_id");



ALTER TABLE ONLY "public"."achievement_participants"
    ADD CONSTRAINT "achievement_participants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."achievement_status_history"
    ADD CONSTRAINT "achievement_status_history_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."achievements"
    ADD CONSTRAINT "achievements_achievement_no_key" UNIQUE ("achievement_no");



ALTER TABLE ONLY "public"."achievements"
    ADD CONSTRAINT "achievements_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."app_nutzer"
    ADD CONSTRAINT "app_nutzer_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."app_nutzer"
    ADD CONSTRAINT "app_nutzer_username_key" UNIQUE ("username");



ALTER TABLE ONLY "public"."athleten_profile"
    ADD CONSTRAINT "athleten_profile_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."audit_log"
    ADD CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."competitions"
    ADD CONSTRAINT "competitions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."consents"
    ADD CONSTRAINT "consents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."consents"
    ADD CONSTRAINT "consents_student_id_key" UNIQUE ("student_id");



ALTER TABLE ONLY "public"."datenschutz_widerspruch"
    ADD CONSTRAINT "datenschutz_widerspruch_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."email_log"
    ADD CONSTRAINT "email_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."erfolge"
    ADD CONSTRAINT "erfolge_erfolg_nr_key" UNIQUE ("erfolg_nr");



ALTER TABLE ONLY "public"."erfolge"
    ADD CONSTRAINT "erfolge_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."erfolgsbeteiligungen"
    ADD CONSTRAINT "erfolgsbeteiligungen_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."import_jobs"
    ADD CONSTRAINT "import_jobs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."importauftraege"
    ADD CONSTRAINT "importauftraege_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."kalender_eintraege"
    ADD CONSTRAINT "kalender_eintraege_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."medienobjekte"
    ADD CONSTRAINT "medienobjekte_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."poster_drafts"
    ADD CONSTRAINT "poster_drafts_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("user_id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_username_key" UNIQUE ("username");



ALTER TABLE ONLY "public"."publikationen"
    ADD CONSTRAINT "publikationen_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pw_reset_tokens"
    ADD CONSTRAINT "pw_reset_tokens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."pw_reset_tokens"
    ADD CONSTRAINT "pw_reset_tokens_token_hash_key" UNIQUE ("token_hash");



ALTER TABLE ONLY "public"."schueler"
    ADD CONSTRAINT "schueler_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."schueler"
    ADD CONSTRAINT "schueler_schueler_nr_key" UNIQUE ("schueler_nr");



ALTER TABLE ONLY "public"."slzb_beteiligungen"
    ADD CONSTRAINT "slzb_beteiligungen_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."slzb_erfolge"
    ADD CONSTRAINT "slzb_erfolge_erfolg_nr_key" UNIQUE ("erfolg_nr");



ALTER TABLE ONLY "public"."slzb_erfolge"
    ADD CONSTRAINT "slzb_erfolge_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."slzb_nutzer"
    ADD CONSTRAINT "slzb_nutzer_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."slzb_nutzer"
    ADD CONSTRAINT "slzb_nutzer_username_key" UNIQUE ("username");



ALTER TABLE ONLY "public"."slzb_protokoll"
    ADD CONSTRAINT "slzb_protokoll_erfolg_id_zeitpunkt_status_neu_key" UNIQUE ("erfolg_id", "zeitpunkt", "status_neu");



ALTER TABLE ONLY "public"."slzb_protokoll"
    ADD CONSTRAINT "slzb_protokoll_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."slzb_schueler"
    ADD CONSTRAINT "slzb_schueler_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."slzb_schueler"
    ADD CONSTRAINT "slzb_schueler_schueler_nr_key" UNIQUE ("schueler_nr");



ALTER TABLE ONLY "public"."slzb_sportarten"
    ADD CONSTRAINT "slzb_sportarten_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."slzb_teams"
    ADD CONSTRAINT "slzb_teams_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."slzb_wettbewerbe"
    ADD CONSTRAINT "slzb_wettbewerbe_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sportarten"
    ADD CONSTRAINT "sportarten_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sports"
    ADD CONSTRAINT "sports_code_key" UNIQUE ("code");



ALTER TABLE ONLY "public"."sports"
    ADD CONSTRAINT "sports_name_key" UNIQUE ("name");



ALTER TABLE ONLY "public"."sports"
    ADD CONSTRAINT "sports_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."statusprotokoll"
    ADD CONSTRAINT "statusprotokoll_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_student_number_key" UNIQUE ("student_number");



ALTER TABLE ONLY "public"."teams"
    ADD CONSTRAINT "teams_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."veranstaltungs_workspace"
    ADD CONSTRAINT "veranstaltungs_workspace_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."voting_campaigns"
    ADD CONSTRAINT "voting_campaigns_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."voting_candidates"
    ADD CONSTRAINT "voting_candidates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."voting_votes"
    ADD CONSTRAINT "voting_votes_campaign_id_voter_token_key" UNIQUE ("campaign_id", "voter_token");



ALTER TABLE ONLY "public"."voting_votes"
    ADD CONSTRAINT "voting_votes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."wettbewerbe"
    ADD CONSTRAINT "wettbewerbe_pkey" PRIMARY KEY ("id");



CREATE UNIQUE INDEX "achievement_media_storage_path_uq" ON "public"."achievement_media" USING "btree" ("storage_path") WHERE ("storage_path" IS NOT NULL);



CREATE INDEX "idx_achievements_deleted_at" ON "public"."achievements" USING "btree" ("deleted_at") WHERE ("deleted_at" IS NULL);



CREATE INDEX "idx_achievements_profil_id" ON "public"."achievements" USING "btree" ("profil_id");



CREATE INDEX "idx_athleten_profile_name" ON "public"."athleten_profile" USING "btree" ("name");



CREATE INDEX "idx_athleten_profile_sportart" ON "public"."athleten_profile" USING "btree" ("sportart");



CREATE INDEX "idx_ds_name" ON "public"."datenschutz_widerspruch" USING "btree" ("nachname", "vorname");



CREATE INDEX "idx_ds_schuljahr" ON "public"."datenschutz_widerspruch" USING "btree" ("schuljahr");



CREATE INDEX "idx_kalender_ueberschreibt" ON "public"."kalender_eintraege" USING "btree" ("ueberschreibt");



CREATE INDEX "idx_poster_drafts_achievement" ON "public"."poster_drafts" USING "btree" ("achievement_id");



CREATE INDEX "idx_poster_drafts_typ" ON "public"."poster_drafts" USING "btree" ("achievement_id", "typ", "erstellt_am" DESC);



CREATE INDEX "idx_pw_reset_token_hash" ON "public"."pw_reset_tokens" USING "btree" ("token_hash") WHERE ("verwendet" = false);



CREATE INDEX "idx_ws_erstellt_von" ON "public"."veranstaltungs_workspace" USING "btree" ("erstellt_von");



CREATE INDEX "idx_ws_gespeichert" ON "public"."veranstaltungs_workspace" USING "btree" ("gespeichert_am" DESC);



CREATE UNIQUE INDEX "profiles_username_lower_unique" ON "public"."profiles" USING "btree" ("lower"("username"));



CREATE OR REPLACE TRIGGER "erfolge_updated_at" BEFORE UPDATE ON "public"."erfolge" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "erfolge_updated_at" BEFORE UPDATE ON "public"."slzb_erfolge" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



ALTER TABLE ONLY "public"."achievement_media"
    ADD CONSTRAINT "achievement_media_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."achievement_media"
    ADD CONSTRAINT "achievement_media_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."achievement_participants"
    ADD CONSTRAINT "achievement_participants_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."achievement_participants"
    ADD CONSTRAINT "achievement_participants_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id");



ALTER TABLE ONLY "public"."achievement_status_history"
    ADD CONSTRAINT "achievement_status_history_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."achievement_status_history"
    ADD CONSTRAINT "achievement_status_history_changed_by_fkey" FOREIGN KEY ("changed_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."achievements"
    ADD CONSTRAINT "achievements_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "public"."competitions"("id");



ALTER TABLE ONLY "public"."achievements"
    ADD CONSTRAINT "achievements_deleted_by_fkey" FOREIGN KEY ("deleted_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."achievements"
    ADD CONSTRAINT "achievements_profil_id_fkey" FOREIGN KEY ("profil_id") REFERENCES "public"."athleten_profile"("id");



ALTER TABLE ONLY "public"."achievements"
    ADD CONSTRAINT "achievements_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."achievements"
    ADD CONSTRAINT "achievements_sport_id_fkey" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id");



ALTER TABLE ONLY "public"."athleten_profile"
    ADD CONSTRAINT "athleten_profile_erstellt_von_fkey" FOREIGN KEY ("erstellt_von") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."competitions"
    ADD CONSTRAINT "competitions_sport_id_fkey" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id");



ALTER TABLE ONLY "public"."consents"
    ADD CONSTRAINT "consents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."consents"
    ADD CONSTRAINT "consents_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."datenschutz_widerspruch"
    ADD CONSTRAINT "datenschutz_widerspruch_importiert_von_fkey" FOREIGN KEY ("importiert_von") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."email_log"
    ADD CONSTRAINT "email_log_erfolg_id_fkey" FOREIGN KEY ("erfolg_id") REFERENCES "public"."erfolge"("id");



ALTER TABLE ONLY "public"."erfolge"
    ADD CONSTRAINT "erfolge_importauftrag_id_fkey" FOREIGN KEY ("importauftrag_id") REFERENCES "public"."importauftraege"("id");



ALTER TABLE ONLY "public"."erfolge"
    ADD CONSTRAINT "erfolge_melder_id_fkey" FOREIGN KEY ("melder_id") REFERENCES "public"."app_nutzer"("id");



ALTER TABLE ONLY "public"."erfolge"
    ADD CONSTRAINT "erfolge_sportart_id_fkey" FOREIGN KEY ("sportart_id") REFERENCES "public"."sportarten"("id");



ALTER TABLE ONLY "public"."erfolge"
    ADD CONSTRAINT "erfolge_wettbewerb_id_fkey" FOREIGN KEY ("wettbewerb_id") REFERENCES "public"."wettbewerbe"("id");



ALTER TABLE ONLY "public"."erfolgsbeteiligungen"
    ADD CONSTRAINT "erfolgsbeteiligungen_erfolg_id_fkey" FOREIGN KEY ("erfolg_id") REFERENCES "public"."erfolge"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."erfolgsbeteiligungen"
    ADD CONSTRAINT "erfolgsbeteiligungen_schueler_id_fkey" FOREIGN KEY ("schueler_id") REFERENCES "public"."schueler"("id");



ALTER TABLE ONLY "public"."import_jobs"
    ADD CONSTRAINT "import_jobs_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."importauftraege"
    ADD CONSTRAINT "importauftraege_melder_id_fkey" FOREIGN KEY ("melder_id") REFERENCES "public"."app_nutzer"("id");



ALTER TABLE ONLY "public"."kalender_eintraege"
    ADD CONSTRAINT "kalender_eintraege_erstellt_von_fkey" FOREIGN KEY ("erstellt_von") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."medienobjekte"
    ADD CONSTRAINT "medienobjekte_erfolg_id_fkey" FOREIGN KEY ("erfolg_id") REFERENCES "public"."erfolge"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notifications"
    ADD CONSTRAINT "notifications_erstellt_von_fkey" FOREIGN KEY ("erstellt_von") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."poster_drafts"
    ADD CONSTRAINT "poster_drafts_achievement_id_fkey" FOREIGN KEY ("achievement_id") REFERENCES "public"."achievements"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."poster_drafts"
    ADD CONSTRAINT "poster_drafts_erstellt_von_fkey" FOREIGN KEY ("erstellt_von") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."poster_drafts"
    ADD CONSTRAINT "poster_drafts_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."poster_drafts"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."publikationen"
    ADD CONSTRAINT "publikationen_erfolg_id_fkey" FOREIGN KEY ("erfolg_id") REFERENCES "public"."erfolge"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."pw_reset_tokens"
    ADD CONSTRAINT "pw_reset_tokens_nutzer_id_fkey" FOREIGN KEY ("nutzer_id") REFERENCES "public"."app_nutzer"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."schueler"
    ADD CONSTRAINT "schueler_sportart_id_fkey" FOREIGN KEY ("sportart_id") REFERENCES "public"."sportarten"("id");



ALTER TABLE ONLY "public"."slzb_beteiligungen"
    ADD CONSTRAINT "slzb_beteiligungen_erfolg_id_fkey" FOREIGN KEY ("erfolg_id") REFERENCES "public"."slzb_erfolge"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."slzb_beteiligungen"
    ADD CONSTRAINT "slzb_beteiligungen_schueler_id_fkey" FOREIGN KEY ("schueler_id") REFERENCES "public"."slzb_schueler"("id");



ALTER TABLE ONLY "public"."slzb_erfolge"
    ADD CONSTRAINT "slzb_erfolge_melder_id_fkey" FOREIGN KEY ("melder_id") REFERENCES "public"."slzb_nutzer"("id");



ALTER TABLE ONLY "public"."slzb_erfolge"
    ADD CONSTRAINT "slzb_erfolge_sportart_id_fkey" FOREIGN KEY ("sportart_id") REFERENCES "public"."slzb_sportarten"("id");



ALTER TABLE ONLY "public"."slzb_erfolge"
    ADD CONSTRAINT "slzb_erfolge_wettbewerb_id_fkey" FOREIGN KEY ("wettbewerb_id") REFERENCES "public"."slzb_wettbewerbe"("id");



ALTER TABLE ONLY "public"."slzb_protokoll"
    ADD CONSTRAINT "slzb_protokoll_erfolg_id_fkey" FOREIGN KEY ("erfolg_id") REFERENCES "public"."slzb_erfolge"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."slzb_schueler"
    ADD CONSTRAINT "slzb_schueler_sportart_id_fkey" FOREIGN KEY ("sportart_id") REFERENCES "public"."slzb_sportarten"("id");



ALTER TABLE ONLY "public"."slzb_teams"
    ADD CONSTRAINT "slzb_teams_sportart_id_fkey" FOREIGN KEY ("sportart_id") REFERENCES "public"."slzb_sportarten"("id");



ALTER TABLE ONLY "public"."slzb_wettbewerbe"
    ADD CONSTRAINT "slzb_wettbewerbe_sportart_id_fkey" FOREIGN KEY ("sportart_id") REFERENCES "public"."slzb_sportarten"("id");



ALTER TABLE ONLY "public"."statusprotokoll"
    ADD CONSTRAINT "statusprotokoll_erfolg_id_fkey" FOREIGN KEY ("erfolg_id") REFERENCES "public"."erfolge"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."statusprotokoll"
    ADD CONSTRAINT "statusprotokoll_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "public"."app_nutzer"("id");



ALTER TABLE ONLY "public"."students"
    ADD CONSTRAINT "students_sport_id_fkey" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id");



ALTER TABLE ONLY "public"."teams"
    ADD CONSTRAINT "teams_sport_id_fkey" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id");



ALTER TABLE ONLY "public"."veranstaltungs_workspace"
    ADD CONSTRAINT "veranstaltungs_workspace_erstellt_von_fkey" FOREIGN KEY ("erstellt_von") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."voting_campaigns"
    ADD CONSTRAINT "voting_campaigns_erstellt_von_fkey" FOREIGN KEY ("erstellt_von") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."voting_candidates"
    ADD CONSTRAINT "voting_candidates_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."voting_campaigns"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."voting_votes"
    ADD CONSTRAINT "voting_votes_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "public"."voting_campaigns"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."voting_votes"
    ADD CONSTRAINT "voting_votes_candidate_id_fkey" FOREIGN KEY ("candidate_id") REFERENCES "public"."voting_candidates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."wettbewerbe"
    ADD CONSTRAINT "wettbewerbe_sportart_id_fkey" FOREIGN KEY ("sportart_id") REFERENCES "public"."sportarten"("id");



ALTER TABLE "public"."achievement_media" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."achievement_participants" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."achievement_status_history" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."achievements" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "achievements_delete_admin_only" ON "public"."achievements" FOR DELETE TO "authenticated" USING ("public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"]));



CREATE POLICY "achievements_insert" ON "public"."achievements" FOR INSERT TO "authenticated" WITH CHECK (("public"."slzb_user_active"() AND ("reporter_id" = "auth"."uid"()) AND ("deleted_at" IS NULL) AND "public"."slzb_has_role"(ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'schueler'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])));



CREATE POLICY "achievements_select" ON "public"."achievements" FOR SELECT TO "authenticated" USING (("public"."slzb_user_active"() AND (("reporter_id" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"])) AND (("deleted_at" IS NULL) OR "public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"]))));



CREATE POLICY "achievements_update" ON "public"."achievements" FOR UPDATE USING (("public"."slzb_user_active"() AND (("reporter_id" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"])))) WITH CHECK (("public"."slzb_user_active"() AND (("reporter_id" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"]))));



CREATE POLICY "anon_all" ON "public"."app_nutzer" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."email_log" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."erfolge" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."erfolgsbeteiligungen" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."importauftraege" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."medienobjekte" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."publikationen" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."pw_reset_tokens" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."schueler" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_beteiligungen" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_erfolge" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_nutzer" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_protokoll" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_schueler" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_sportarten" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_teams" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."slzb_wettbewerbe" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."sportarten" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."statusprotokoll" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "anon_all" ON "public"."wettbewerbe" TO "anon" USING (true) WITH CHECK (true);



CREATE POLICY "ap_delete" ON "public"."athleten_profile" FOR DELETE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."active" = true) AND ("p"."role" = 'admin'::"public"."app_role"))))));



CREATE POLICY "ap_insert" ON "public"."athleten_profile" FOR INSERT TO "authenticated" WITH CHECK (("erstellt_von" = "auth"."uid"()));



CREATE POLICY "ap_select" ON "public"."athleten_profile" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ap_update" ON "public"."athleten_profile" FOR UPDATE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."active" = true) AND ("p"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])))))));



ALTER TABLE "public"."app_nutzer" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."athleten_profile" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "athleten_profile_delete" ON "public"."athleten_profile" FOR DELETE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"])));



CREATE POLICY "athleten_profile_insert" ON "public"."athleten_profile" FOR INSERT TO "authenticated" WITH CHECK (("erstellt_von" = "auth"."uid"()));



CREATE POLICY "athleten_profile_select" ON "public"."athleten_profile" FOR SELECT TO "authenticated" USING ((("aktiv" = true) OR ("erstellt_von" = "auth"."uid"())));



CREATE POLICY "athleten_profile_update" ON "public"."athleten_profile" FOR UPDATE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])));



CREATE POLICY "audit_admin" ON "public"."audit_log" FOR SELECT TO "authenticated" USING (("public"."current_user_role"() = 'admin'::"public"."app_role"));



ALTER TABLE "public"."audit_log" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "competition_read" ON "public"."competitions" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."competitions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "competitions_delete" ON "public"."competitions" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = 'admin'::"public"."app_role")))));



CREATE POLICY "competitions_insert" ON "public"."competitions" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = ANY (ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))))));



CREATE POLICY "competitions_select" ON "public"."competitions" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "competitions_update" ON "public"."competitions" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))))));



ALTER TABLE "public"."consents" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."datenschutz_widerspruch" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ds_delete" ON "public"."datenschutz_widerspruch" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = ANY (ARRAY['datenschutz'::"public"."app_role", 'admin'::"public"."app_role"]))))));



CREATE POLICY "ds_insert" ON "public"."datenschutz_widerspruch" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = ANY (ARRAY['datenschutz'::"public"."app_role", 'admin'::"public"."app_role"]))))));



CREATE POLICY "ds_select" ON "public"."datenschutz_widerspruch" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = ANY (ARRAY['datenschutz'::"public"."app_role", 'admin'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role"]))))));



ALTER TABLE "public"."email_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."erfolge" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."erfolgsbeteiligungen" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "history_delete_admin_only" ON "public"."achievement_status_history" FOR DELETE TO "authenticated" USING ("public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"]));



CREATE POLICY "history_insert" ON "public"."achievement_status_history" FOR INSERT TO "authenticated" WITH CHECK ((("changed_by" = "auth"."uid"()) AND "public"."slzb_can_view_achievement"("achievement_id") AND "public"."slzb_has_role"(ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'schueler'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"])));



CREATE POLICY "history_select" ON "public"."achievement_status_history" FOR SELECT TO "authenticated" USING ("public"."slzb_can_view_achievement"("achievement_id"));



ALTER TABLE "public"."import_jobs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."importauftraege" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "imports_own" ON "public"."import_jobs" FOR SELECT TO "authenticated" USING ((("created_by" = "auth"."uid"()) OR ("public"."current_user_role"() = ANY (ARRAY['redaktion'::"public"."app_role", 'admin'::"public"."app_role"]))));



CREATE POLICY "kalender_delete" ON "public"."kalender_eintraege" FOR DELETE TO "authenticated" USING ("public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"]));



ALTER TABLE "public"."kalender_eintraege" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "kalender_insert" ON "public"."kalender_eintraege" FOR INSERT TO "authenticated" WITH CHECK (("erstellt_von" = "auth"."uid"()));



CREATE POLICY "kalender_read" ON "public"."kalender_eintraege" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "kalender_update" ON "public"."kalender_eintraege" FOR UPDATE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'admin'::"public"."app_role"])));



CREATE POLICY "media_delete" ON "public"."achievement_media" FOR DELETE TO "authenticated" USING ((("uploaded_by" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])));



CREATE POLICY "media_insert" ON "public"."achievement_media" FOR INSERT TO "authenticated" WITH CHECK ((("uploaded_by" = "auth"."uid"()) AND "public"."slzb_can_view_achievement"("achievement_id") AND "public"."slzb_has_role"(ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'schueler'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])));



CREATE POLICY "media_select" ON "public"."achievement_media" FOR SELECT TO "authenticated" USING ((("uploaded_by" = "auth"."uid"()) OR "public"."slzb_can_view_achievement"("achievement_id")));



CREATE POLICY "media_update" ON "public"."achievement_media" FOR UPDATE TO "authenticated" USING ((("uploaded_by" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"]))) WITH CHECK ((("uploaded_by" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"])));



ALTER TABLE "public"."medienobjekte" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "notif_insert" ON "public"."notifications" FOR INSERT TO "authenticated" WITH CHECK (true);



CREATE POLICY "notif_select" ON "public"."notifications" FOR SELECT TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."active" = true) AND ("p"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))))));



CREATE POLICY "notif_update" ON "public"."notifications" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."active" = true)))));



ALTER TABLE "public"."notifications" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "participants_delete" ON "public"."achievement_participants" FOR DELETE TO "authenticated" USING ("public"."slzb_can_edit_achievement"("achievement_id"));



CREATE POLICY "participants_insert" ON "public"."achievement_participants" FOR INSERT TO "authenticated" WITH CHECK ("public"."slzb_can_edit_achievement"("achievement_id"));



CREATE POLICY "participants_select" ON "public"."achievement_participants" FOR SELECT TO "authenticated" USING ("public"."slzb_can_view_achievement"("achievement_id"));



CREATE POLICY "participants_update" ON "public"."achievement_participants" FOR UPDATE TO "authenticated" USING ("public"."slzb_can_edit_achievement"("achievement_id")) WITH CHECK ("public"."slzb_can_edit_achievement"("achievement_id"));



ALTER TABLE "public"."poster_drafts" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "poster_drafts_delete" ON "public"."poster_drafts" FOR DELETE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = 'admin'::"public"."app_role"))))));



CREATE POLICY "poster_drafts_insert" ON "public"."poster_drafts" FOR INSERT TO "authenticated" WITH CHECK (("erstellt_von" = "auth"."uid"()));



CREATE POLICY "poster_drafts_select" ON "public"."poster_drafts" FOR SELECT TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."active" = true) AND ("profiles"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])))))));



CREATE POLICY "poster_drafts_update" ON "public"."poster_drafts" FOR UPDATE TO "authenticated" USING (("erstellt_von" = "auth"."uid"()));



CREATE POLICY "privacy_consents_read" ON "public"."consents" FOR SELECT TO "authenticated" USING (("public"."current_user_role"() = ANY (ARRAY['redaktion'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"])));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles_delete_admin" ON "public"."profiles" FOR DELETE TO "authenticated" USING (("public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"]) AND ("user_id" <> "auth"."uid"())));



CREATE POLICY "profiles_insert_admin" ON "public"."profiles" FOR INSERT TO "authenticated" WITH CHECK ("public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"]));



CREATE POLICY "profiles_select_self_or_admin" ON "public"."profiles" FOR SELECT TO "authenticated" USING ((("user_id" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"])));



CREATE POLICY "profiles_update_admin" ON "public"."profiles" FOR UPDATE TO "authenticated" USING ("public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"])) WITH CHECK ("public"."slzb_has_role"(ARRAY['admin'::"public"."app_role"]));



ALTER TABLE "public"."publikationen" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pw_reset_tokens" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reference_read" ON "public"."sports" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."schueler" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_beteiligungen" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_erfolge" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_nutzer" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_protokoll" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_schueler" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_sportarten" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_teams" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."slzb_wettbewerbe" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sportarten" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sports" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "staff_students_read" ON "public"."students" FOR SELECT TO "authenticated" USING (("public"."current_user_role"() = ANY (ARRAY['trainer'::"public"."app_role", 'redaktion'::"public"."app_role", 'datenschutz'::"public"."app_role", 'admin'::"public"."app_role"])));



ALTER TABLE "public"."statusprotokoll" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."students" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."teams" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "teams_read" ON "public"."teams" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."veranstaltungs_workspace" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."voting_campaigns" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "voting_campaigns_delete" ON "public"."voting_campaigns" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."role" = 'admin'::"public"."app_role") AND ("profiles"."active" = true)))));



CREATE POLICY "voting_campaigns_insert" ON "public"."voting_campaigns" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])) AND ("profiles"."active" = true)))));



CREATE POLICY "voting_campaigns_select" ON "public"."voting_campaigns" FOR SELECT TO "authenticated", "anon" USING (true);



CREATE POLICY "voting_campaigns_update" ON "public"."voting_campaigns" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])) AND ("profiles"."active" = true)))));



ALTER TABLE "public"."voting_candidates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "voting_candidates_delete" ON "public"."voting_candidates" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])) AND ("profiles"."active" = true)))));



CREATE POLICY "voting_candidates_insert" ON "public"."voting_candidates" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."user_id" = "auth"."uid"()) AND ("profiles"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])) AND ("profiles"."active" = true)))));



CREATE POLICY "voting_candidates_select" ON "public"."voting_candidates" FOR SELECT TO "authenticated", "anon" USING (true);



CREATE POLICY "voting_candidates_update" ON "public"."voting_candidates" FOR UPDATE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."voting_campaigns" "c"
  WHERE (("c"."id" = "voting_candidates"."campaign_id") AND (("c"."erstellt_von" = "auth"."uid"()) OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role", 'schueler'::"public"."app_role"]))))));



ALTER TABLE "public"."voting_votes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "voting_votes_insert" ON "public"."voting_votes" FOR INSERT TO "authenticated", "anon" WITH CHECK (true);



CREATE POLICY "voting_votes_select" ON "public"."voting_votes" FOR SELECT TO "authenticated", "anon" USING (true);



ALTER TABLE "public"."wettbewerbe" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "widget_media_read" ON "public"."achievement_media" FOR SELECT TO "anon" USING ((EXISTS ( SELECT 1
   FROM "public"."achievements" "a"
  WHERE (("a"."id" = "achievement_media"."achievement_id") AND ("a"."status" = ANY (ARRAY['Freigegeben'::"public"."achievement_status", 'Veröffentlicht'::"public"."achievement_status"])) AND ("a"."deleted_at" IS NULL)))));



CREATE POLICY "widget_participants_read" ON "public"."achievement_participants" FOR SELECT TO "anon" USING ((EXISTS ( SELECT 1
   FROM "public"."achievements" "a"
  WHERE (("a"."id" = "achievement_participants"."achievement_id") AND ("a"."status" = ANY (ARRAY['Freigegeben'::"public"."achievement_status", 'Veröffentlicht'::"public"."achievement_status"])) AND ("a"."deleted_at" IS NULL)))));



CREATE POLICY "widget_public_read" ON "public"."achievements" FOR SELECT TO "anon" USING ((("status" = ANY (ARRAY['Freigegeben'::"public"."achievement_status", 'Veröffentlicht'::"public"."achievement_status"])) AND ("deleted_at" IS NULL)));



CREATE POLICY "widget_voting_campaigns" ON "public"."voting_campaigns" FOR SELECT TO "anon" USING (("status" = ANY (ARRAY['aktiv'::"text", 'beendet'::"text"])));



CREATE POLICY "widget_voting_candidates" ON "public"."voting_candidates" FOR SELECT TO "anon" USING ((EXISTS ( SELECT 1
   FROM "public"."voting_campaigns" "c"
  WHERE (("c"."id" = "voting_candidates"."campaign_id") AND ("c"."status" = ANY (ARRAY['aktiv'::"text", 'beendet'::"text"]))))));



CREATE POLICY "widget_voting_votes_read" ON "public"."voting_votes" FOR SELECT TO "anon" USING ((EXISTS ( SELECT 1
   FROM "public"."voting_campaigns" "c"
  WHERE (("c"."id" = "voting_votes"."campaign_id") AND ("c"."status" = ANY (ARRAY['aktiv'::"text", 'beendet'::"text"]))))));



CREATE POLICY "ws_delete" ON "public"."veranstaltungs_workspace" FOR DELETE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."active" = true) AND ("p"."role" = 'admin'::"public"."app_role"))))));



CREATE POLICY "ws_insert" ON "public"."veranstaltungs_workspace" FOR INSERT TO "authenticated" WITH CHECK (("erstellt_von" = "auth"."uid"()));



CREATE POLICY "ws_select" ON "public"."veranstaltungs_workspace" FOR SELECT TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."active" = true) AND ("p"."role" = ANY (ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])))))));



CREATE POLICY "ws_update" ON "public"."veranstaltungs_workspace" FOR UPDATE TO "authenticated" USING ((("erstellt_von" = "auth"."uid"()) OR (EXISTS ( SELECT 1
   FROM "public"."profiles" "p"
  WHERE (("p"."user_id" = "auth"."uid"()) AND ("p"."active" = true) AND ("p"."role" = 'admin'::"public"."app_role"))))));





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."achievement_media";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."achievement_status_history";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."achievements";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."veranstaltungs_workspace";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."voting_campaigns";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."voting_votes";



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































GRANT ALL ON FUNCTION "public"."bereinige_abgelaufene_tokens"() TO "anon";
GRANT ALL ON FUNCTION "public"."bereinige_abgelaufene_tokens"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."bereinige_abgelaufene_tokens"() TO "service_role";



GRANT ALL ON FUNCTION "public"."change_achievement_status"("p_achievement_id" "uuid", "p_new_status" "public"."achievement_status", "p_comment" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."change_achievement_status"("p_achievement_id" "uuid", "p_new_status" "public"."achievement_status", "p_comment" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."change_achievement_status"("p_achievement_id" "uuid", "p_new_status" "public"."achievement_status", "p_comment" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."current_user_role"() TO "anon";
GRANT ALL ON FUNCTION "public"."current_user_role"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."current_user_role"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."email_for_username"("p_username" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."email_for_username"("p_username" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."email_for_username"("p_username" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."email_for_username"("p_username" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."kuerzel_zu_id"("k" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."kuerzel_zu_id"("k" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."kuerzel_zu_id"("k" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."next_achievement_no"() TO "anon";
GRANT ALL ON FUNCTION "public"."next_achievement_no"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."next_achievement_no"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."slzb_can_edit_achievement"("target_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."slzb_can_edit_achievement"("target_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."slzb_can_edit_achievement"("target_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."slzb_can_edit_achievement"("target_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."slzb_can_view_achievement"("target_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."slzb_can_view_achievement"("target_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."slzb_can_view_achievement"("target_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."slzb_can_view_achievement"("target_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."slzb_has_role"("allowed" "public"."app_role"[]) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."slzb_has_role"("allowed" "public"."app_role"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."slzb_has_role"("allowed" "public"."app_role"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."slzb_has_role"("allowed" "public"."app_role"[]) TO "service_role";



REVOKE ALL ON FUNCTION "public"."slzb_user_active"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."slzb_user_active"() TO "anon";
GRANT ALL ON FUNCTION "public"."slzb_user_active"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."slzb_user_active"() TO "service_role";



GRANT ALL ON FUNCTION "public"."status_transition_allowed"("p_role" "public"."app_role", "p_old" "public"."achievement_status", "p_new" "public"."achievement_status") TO "anon";
GRANT ALL ON FUNCTION "public"."status_transition_allowed"("p_role" "public"."app_role", "p_old" "public"."achievement_status", "p_new" "public"."achievement_status") TO "authenticated";
GRANT ALL ON FUNCTION "public"."status_transition_allowed"("p_role" "public"."app_role", "p_old" "public"."achievement_status", "p_new" "public"."achievement_status") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "service_role";


















GRANT ALL ON TABLE "public"."achievement_media" TO "authenticated";
GRANT ALL ON TABLE "public"."achievement_media" TO "service_role";
GRANT SELECT ON TABLE "public"."achievement_media" TO "anon";



GRANT ALL ON SEQUENCE "public"."achievement_no_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."achievement_no_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."achievement_no_seq" TO "service_role";



GRANT ALL ON TABLE "public"."achievement_participants" TO "authenticated";
GRANT ALL ON TABLE "public"."achievement_participants" TO "service_role";
GRANT SELECT ON TABLE "public"."achievement_participants" TO "anon";



GRANT ALL ON TABLE "public"."achievement_status_history" TO "authenticated";
GRANT ALL ON TABLE "public"."achievement_status_history" TO "service_role";



GRANT ALL ON SEQUENCE "public"."achievement_status_history_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."achievement_status_history_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."achievement_status_history_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."achievements" TO "authenticated";
GRANT ALL ON TABLE "public"."achievements" TO "service_role";
GRANT SELECT ON TABLE "public"."achievements" TO "anon";



GRANT ALL ON TABLE "public"."app_nutzer" TO "authenticated";
GRANT ALL ON TABLE "public"."app_nutzer" TO "service_role";



GRANT ALL ON TABLE "public"."athleten_profile" TO "anon";
GRANT ALL ON TABLE "public"."athleten_profile" TO "authenticated";
GRANT ALL ON TABLE "public"."athleten_profile" TO "service_role";



GRANT ALL ON TABLE "public"."audit_log" TO "anon";
GRANT ALL ON TABLE "public"."audit_log" TO "authenticated";
GRANT ALL ON TABLE "public"."audit_log" TO "service_role";



GRANT ALL ON SEQUENCE "public"."audit_log_id_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."audit_log_id_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."audit_log_id_seq" TO "service_role";



GRANT ALL ON TABLE "public"."competitions" TO "anon";
GRANT ALL ON TABLE "public"."competitions" TO "authenticated";
GRANT ALL ON TABLE "public"."competitions" TO "service_role";



GRANT ALL ON TABLE "public"."consents" TO "anon";
GRANT ALL ON TABLE "public"."consents" TO "authenticated";
GRANT ALL ON TABLE "public"."consents" TO "service_role";



GRANT ALL ON TABLE "public"."datenschutz_widerspruch" TO "anon";
GRANT ALL ON TABLE "public"."datenschutz_widerspruch" TO "authenticated";
GRANT ALL ON TABLE "public"."datenschutz_widerspruch" TO "service_role";



GRANT ALL ON TABLE "public"."email_log" TO "authenticated";
GRANT ALL ON TABLE "public"."email_log" TO "service_role";



GRANT ALL ON SEQUENCE "public"."erfolg_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."erfolg_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."erfolg_seq" TO "service_role";



GRANT ALL ON TABLE "public"."erfolge" TO "authenticated";
GRANT ALL ON TABLE "public"."erfolge" TO "service_role";



GRANT ALL ON TABLE "public"."erfolgsbeteiligungen" TO "authenticated";
GRANT ALL ON TABLE "public"."erfolgsbeteiligungen" TO "service_role";



GRANT ALL ON TABLE "public"."import_jobs" TO "anon";
GRANT ALL ON TABLE "public"."import_jobs" TO "authenticated";
GRANT ALL ON TABLE "public"."import_jobs" TO "service_role";



GRANT ALL ON TABLE "public"."importauftraege" TO "authenticated";
GRANT ALL ON TABLE "public"."importauftraege" TO "service_role";



GRANT ALL ON TABLE "public"."kalender_eintraege" TO "anon";
GRANT ALL ON TABLE "public"."kalender_eintraege" TO "authenticated";
GRANT ALL ON TABLE "public"."kalender_eintraege" TO "service_role";



GRANT ALL ON TABLE "public"."medienobjekte" TO "authenticated";
GRANT ALL ON TABLE "public"."medienobjekte" TO "service_role";



GRANT ALL ON TABLE "public"."notifications" TO "anon";
GRANT ALL ON TABLE "public"."notifications" TO "authenticated";
GRANT ALL ON TABLE "public"."notifications" TO "service_role";



GRANT ALL ON TABLE "public"."poster_drafts" TO "anon";
GRANT ALL ON TABLE "public"."poster_drafts" TO "authenticated";
GRANT ALL ON TABLE "public"."poster_drafts" TO "service_role";



GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."publikationen" TO "authenticated";
GRANT ALL ON TABLE "public"."publikationen" TO "service_role";



GRANT ALL ON TABLE "public"."pw_reset_tokens" TO "authenticated";
GRANT ALL ON TABLE "public"."pw_reset_tokens" TO "service_role";



GRANT ALL ON TABLE "public"."schueler" TO "authenticated";
GRANT ALL ON TABLE "public"."schueler" TO "service_role";



GRANT ALL ON SEQUENCE "public"."schueler_seq" TO "anon";
GRANT ALL ON SEQUENCE "public"."schueler_seq" TO "authenticated";
GRANT ALL ON SEQUENCE "public"."schueler_seq" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_beteiligungen" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_beteiligungen" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_erfolge" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_erfolge" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_nutzer" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_nutzer" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_protokoll" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_protokoll" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_schueler" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_schueler" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_sportarten" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_sportarten" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_teams" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_teams" TO "service_role";



GRANT ALL ON TABLE "public"."slzb_wettbewerbe" TO "authenticated";
GRANT ALL ON TABLE "public"."slzb_wettbewerbe" TO "service_role";



GRANT ALL ON TABLE "public"."sportarten" TO "authenticated";
GRANT ALL ON TABLE "public"."sportarten" TO "service_role";



GRANT ALL ON TABLE "public"."sports" TO "anon";
GRANT ALL ON TABLE "public"."sports" TO "authenticated";
GRANT ALL ON TABLE "public"."sports" TO "service_role";



GRANT ALL ON TABLE "public"."statusprotokoll" TO "authenticated";
GRANT ALL ON TABLE "public"."statusprotokoll" TO "service_role";



GRANT ALL ON TABLE "public"."students" TO "anon";
GRANT ALL ON TABLE "public"."students" TO "authenticated";
GRANT ALL ON TABLE "public"."students" TO "service_role";



GRANT ALL ON TABLE "public"."teams" TO "anon";
GRANT ALL ON TABLE "public"."teams" TO "authenticated";
GRANT ALL ON TABLE "public"."teams" TO "service_role";



GRANT ALL ON TABLE "public"."veranstaltungs_workspace" TO "anon";
GRANT ALL ON TABLE "public"."veranstaltungs_workspace" TO "authenticated";
GRANT ALL ON TABLE "public"."veranstaltungs_workspace" TO "service_role";



GRANT ALL ON TABLE "public"."voting_campaigns" TO "anon";
GRANT ALL ON TABLE "public"."voting_campaigns" TO "authenticated";
GRANT ALL ON TABLE "public"."voting_campaigns" TO "service_role";



GRANT ALL ON TABLE "public"."voting_candidates" TO "anon";
GRANT ALL ON TABLE "public"."voting_candidates" TO "authenticated";
GRANT ALL ON TABLE "public"."voting_candidates" TO "service_role";



GRANT ALL ON TABLE "public"."voting_votes" TO "anon";
GRANT ALL ON TABLE "public"."voting_votes" TO "authenticated";
GRANT ALL ON TABLE "public"."voting_votes" TO "service_role";



GRANT ALL ON TABLE "public"."wettbewerbe" TO "authenticated";
GRANT ALL ON TABLE "public"."wettbewerbe" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































