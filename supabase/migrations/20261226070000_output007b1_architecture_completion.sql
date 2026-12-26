-- OUTPUT-007B.1: central, version-bound publication and delivery architecture.
-- This migration is prepared for an isolated test database only.
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.output_publication_facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type text NOT NULL CHECK (source_type IN ('achievement','competition','competition_result')),
  source_id text NOT NULL CHECK (length(btrim(source_id)) BETWEEN 1 AND 200),
  fact_type text NOT NULL CHECK (fact_type IN ('fachlich_bestaetigt','redaktionelle_freigabe')),
  channel text,
  dataset_hash text NOT NULL CHECK (length(dataset_hash) = 71),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 2000),
  confirmed_by uuid NOT NULL REFERENCES auth.users(id),
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  superseded_at timestamptz,
  superseded_by uuid
);

CREATE TABLE IF NOT EXISTS public.output_publication_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 1 AND 200),
  source_type text NOT NULL,
  source_ids jsonb NOT NULL,
  channel text NOT NULL CHECK (channel IN ('print','presse','homepage','events','digital_signage','social','social_media')),
  dataset_hash text NOT NULL,
  list_version text NOT NULL,
  source_hash text NOT NULL,
  decision_state text NOT NULL CHECK (decision_state IN ('CLEAR','REVIEW_REQUIRED','BLOCKED','TECHNICAL_BLOCK')),
  granted_by uuid NOT NULL REFERENCES auth.users(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  revoke_reason text,
  UNIQUE (idempotency_key)
);

CREATE TABLE IF NOT EXISTS public.output_delivery_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  authorization_id uuid NOT NULL REFERENCES public.output_publication_authorizations(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (length(token_hash) = 71),
  monitor_id text NOT NULL CHECK (length(btrim(monitor_id)) BETWEEN 1 AND 200),
  content_hash text NOT NULL CHECK (length(content_hash) = 71),
  issued_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.output_delivery_revocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type text,
  source_id text,
  channel text,
  reason text NOT NULL,
  revoked_by uuid NOT NULL REFERENCES auth.users(id),
  revoked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.output_delivery_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid,
  action text NOT NULL,
  source_type text,
  source_ids jsonb,
  channel text,
  decision_state text,
  authorization_id uuid,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.output_publication_facts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.output_publication_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.output_delivery_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.output_delivery_revocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.output_delivery_audit ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.output_publication_facts,
  public.output_publication_authorizations,
  public.output_delivery_tokens,
  public.output_delivery_revocations,
  public.output_delivery_audit
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.output_normalize_name(p_value text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT lower(
    translate(
      trim(regexp_replace(COALESCE(p_value,''), '[^[:alnum:]]+', ' ', 'g')),
      'äöüßÄÖÜ', 'aoussAOU'
    )
  )
$$;

CREATE OR REPLACE FUNCTION public.output_privacy_list_hash()
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_hash text;
BEGIN
  SELECT 'sha256-' || encode(digest(
    COALESCE(string_agg(
      id::text || '|' ||
      coalesce(output_normalize_name(vorname),'') || '|' ||
      coalesce(output_normalize_name(nachname),'') || '|' ||
      coalesce(name_print::text,'false') || '|' ||
      coalesce(name_presse::text,'false') || '|' ||
      coalesce(name_homepage::text,'false') || '|' ||
      coalesce(name_events::text,'false') || '|' ||
      coalesce(name_social::text,'false') || '|' ||
      coalesce(foto_print::text,'false') || '|' ||
      coalesce(foto_presse::text,'false') || '|' ||
      coalesce(foto_homepage::text,'false') || '|' ||
      coalesce(foto_events::text,'false') || '|' ||
      coalesce(foto_social::text,'false'),
      chr(10) ORDER BY id::text
    ), ''),'sha256'), 'hex')
  INTO v_hash
  FROM public.datenschutz_widerspruch;
  RETURN v_hash;
EXCEPTION WHEN undefined_column OR undefined_table THEN
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.output_privacy_list_hash() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.output_name_match_kind(p_result_name text, p_entry_vorname text, p_entry_nachname text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  WITH r AS (
    SELECT string_to_array(output_normalize_name(p_result_name), ' ') AS parts
  ), e AS (
    SELECT
      string_to_array(output_normalize_name(p_entry_vorname), ' ') AS first,
      string_to_array(output_normalize_name(p_entry_nachname), ' ') AS last
  )
  SELECT CASE
    WHEN cardinality(r.parts) < 2 OR cardinality(e.first) = 0 OR cardinality(e.last) = 0 THEN 'none'
    WHEN array_to_string(r.parts, ' ') =
         (array_to_string(e.first, ' ') || ' ' || array_to_string(e.last, ' '))
      OR array_to_string(r.parts, ' ') =
         (array_to_string(e.last, ' ') || ' ' || array_to_string(e.first, ' '))
      THEN 'exact'
    WHEN r.parts[1] = e.first[1] AND r.parts[cardinality(r.parts)] = e.last[cardinality(e.last)]
      THEN CASE WHEN cardinality(r.parts) = cardinality(e.first) + cardinality(e.last)
                THEN 'exact' ELSE 'possible' END
    ELSE 'none'
  END
  FROM r, e
$$;

DROP FUNCTION IF EXISTS public.datenschutz_pruefe_ausgabe(text[],text,boolean,text,text);
CREATE OR REPLACE FUNCTION public.datenschutz_pruefe_ausgabe(
  p_names text[],
  p_channel text,
  p_requires_photo boolean,
  p_source_type text DEFAULT NULL,
  p_source_id text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_list_hash text;
  v_source_hash text;
  v_name text;
  v_entry record;
  v_match text;
  v_state text := 'CLEAR';
  v_decision boolean;
  v_name_field text;
  v_photo_field text;
  v_review jsonb := '[]'::jsonb;
  v_blocked jsonb := '[]'::jsonb;
BEGIN
  IF v_user IS NULL OR NOT public.slzb_user_active() THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false,'reason','Authentication or active profile unavailable');
  END IF;
  IF p_channel IS NULL OR p_names IS NULL OR cardinality(p_names) = 0
     OR p_source_type IS NULL OR p_source_id IS NULL THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false,'reason','Missing publication identity or source');
  END IF;
  v_list_hash := public.output_privacy_list_hash();
  IF v_list_hash IS NULL THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false,'reason','Negative list unavailable');
  END IF;
  v_source_hash := 'sha256-' || encode(digest(
    coalesce(p_source_type,'') || '|' || coalesce(p_source_id,'') || '|' ||
    coalesce(array_to_string(p_names, '|'),'') || '|' || coalesce(p_channel,'') || '|' ||
    coalesce(p_requires_photo::text,'false'),
  'sha256'), 'hex');

  v_name_field := CASE p_channel
    WHEN 'print' THEN 'name_print'
    WHEN 'presse' THEN 'name_presse'
    WHEN 'homepage' THEN 'name_homepage'
    WHEN 'events' THEN 'name_events'
    WHEN 'digital_signage' THEN 'name_events'
    WHEN 'social' THEN 'name_social'
    WHEN 'social_media' THEN 'name_social'
    ELSE NULL
  END;
  v_photo_field := CASE p_channel
    WHEN 'print' THEN 'foto_print'
    WHEN 'presse' THEN 'foto_presse'
    WHEN 'homepage' THEN 'foto_homepage'
    WHEN 'events' THEN 'foto_events'
    WHEN 'digital_signage' THEN 'foto_events'
    WHEN 'social' THEN 'foto_social'
    WHEN 'social_media' THEN 'foto_social'
    ELSE NULL
  END;
  IF v_name_field IS NULL OR v_photo_field IS NULL THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false,'reason','Unknown output channel');
  END IF;

  FOREACH v_name IN ARRAY p_names LOOP
    FOR v_entry IN SELECT * FROM public.datenschutz_widerspruch LOOP
      v_match := public.output_name_match_kind(v_name, v_entry.vorname, v_entry.nachname);
      IF v_match = 'none' THEN CONTINUE; END IF;
      IF v_match = 'possible' THEN
        SELECT EXISTS (
          SELECT 1
          FROM public.datenschutz_abgleich_entscheidungen d
          WHERE d.source_type=p_source_type
            AND d.source_id=p_source_id
            AND d.negative_entry_id=v_entry.id
            AND d.result_name_normalized=public.output_normalize_name(v_name)
            AND d.channel=p_channel
            AND d.list_version=v_list_hash
            AND d.source_hash=v_source_hash
            AND d.decision_type IN ('identical','different')
        ) INTO v_decision;
        IF NOT v_decision THEN
          v_state := 'REVIEW_REQUIRED';
          v_review := v_review || jsonb_build_array(jsonb_build_object('name',v_name,'entryId',v_entry.id));
        END IF;
      ELSE
        v_decision := CASE v_name_field
          WHEN 'name_print' THEN v_entry.name_print
          WHEN 'name_presse' THEN v_entry.name_presse
          WHEN 'name_homepage' THEN v_entry.name_homepage
          WHEN 'name_events' THEN v_entry.name_events
          ELSE v_entry.name_social
        END;
        IF p_requires_photo THEN
          v_decision := v_decision OR CASE v_photo_field
            WHEN 'foto_print' THEN v_entry.foto_print
            WHEN 'foto_presse' THEN v_entry.foto_presse
            WHEN 'foto_homepage' THEN v_entry.foto_homepage
            WHEN 'foto_events' THEN v_entry.foto_events
            ELSE v_entry.foto_social
          END;
        END IF;
        IF v_decision THEN
          v_state := 'BLOCKED';
          v_blocked := v_blocked || jsonb_build_array(jsonb_build_object('name',v_name,'entryId',v_entry.id));
        END IF;
      END IF;
    END LOOP;
  END LOOP;

  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_review) r)
     AND v_state <> 'BLOCKED' THEN v_state := 'REVIEW_REQUIRED'; END IF;

  RETURN jsonb_build_object(
    'state', v_state,
    'allowed', v_state = 'CLEAR',
    'listVersion', v_list_hash,
    'sourceHash', v_source_hash,
    'reviewRequired', v_state = 'REVIEW_REQUIRED',
    'reviewCount', jsonb_array_length(v_review),
    'blockedCount', jsonb_array_length(v_blocked)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.datenschutz_pruefe_ausgabe(text[],text,boolean,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.datenschutz_pruefe_ausgabe(text[],text,boolean,text,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.datenschutz_pruefe_ausgabe_multi(
  p_names text[],
  p_channel text,
  p_requires_photo boolean,
  p_source_type text,
  p_source_ids text[]
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_source text;
  v_decision jsonb;
  v_state text := 'CLEAR';
  v_list_version text;
  v_source_hash text;
BEGIN
  IF p_source_ids IS NULL OR cardinality(p_source_ids)=0 OR cardinality(p_source_ids)>100
     OR p_names IS NULL OR cardinality(p_names)=0 THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false,'reason','Missing publication sources');
  END IF;
  FOREACH v_source IN ARRAY p_source_ids LOOP
    v_decision := public.datenschutz_pruefe_ausgabe(
      p_names,p_channel,p_requires_photo,p_source_type,v_source
    );
    v_list_version := coalesce(v_decision->>'listVersion',v_list_version);
    v_source_hash := coalesce(v_decision->>'sourceHash',v_source_hash);
    IF v_decision->>'state'='BLOCKED' THEN v_state := 'BLOCKED';
    ELSIF v_decision->>'state'='TECHNICAL_BLOCK' THEN v_state := 'TECHNICAL_BLOCK';
    ELSIF v_decision->>'state'='REVIEW_REQUIRED' AND v_state='CLEAR' THEN v_state := 'REVIEW_REQUIRED';
    END IF;
  END LOOP;
  RETURN jsonb_build_object(
    'state',v_state,
    'allowed',v_state='CLEAR',
    'listVersion',v_list_version,
    'sourceHash',v_source_hash
  );
END;
$$;
REVOKE ALL ON FUNCTION public.datenschutz_pruefe_ausgabe_multi(text[],text,boolean,text,text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.datenschutz_pruefe_ausgabe_multi(text[],text,boolean,text,text[]) TO authenticated;

DROP FUNCTION IF EXISTS public.datenschutz_gepruefter_statuswechsel(uuid,public.achievement_status,text);
CREATE OR REPLACE FUNCTION public.datenschutz_gepruefter_statuswechsel(
  p_achievement_id uuid,
  p_status public.achievement_status,
  p_comment text DEFAULT ''
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_names text[];
  v_decision jsonb;
  v_role_allowed boolean;
  v_fact_active boolean;
BEGIN
  IF v_user IS NULL OR NOT public.slzb_user_active()
     OR NOT public.slzb_has_role(ARRAY['redaktion','oea','datenschutz','admin']::public.app_role[]) THEN
    RETURN jsonb_build_object('state','BLOCKED','allowed',false,'reason','Editorial role required');
  END IF;
  IF p_status NOT IN ('Freigegeben','Veröffentlicht','Teilweise freigegeben') THEN
    UPDATE public.achievements SET status=p_status, updated_at=now() WHERE id=p_achievement_id;
    RETURN jsonb_build_object('state','CLEAR','allowed',true);
  END IF;
  SELECT array_agg(distinct coalesce(ap.anzeigename,p.name))
    INTO v_names
  FROM public.achievements a
  LEFT JOIN public.achievement_participants ap ON ap.achievement_id=a.id
  LEFT JOIN public.athleten_profile p ON p.id=ap.profil_id
  WHERE a.id=p_achievement_id;
  IF v_names IS NULL OR cardinality(v_names)=0 THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false,'reason','Missing persons');
  END IF;
  v_decision := public.datenschutz_pruefe_ausgabe(v_names,'social',true,'achievement',p_achievement_id::text);
  IF coalesce((v_decision->>'allowed')::boolean,false) <> true THEN
    RETURN v_decision;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.output_publication_facts f
    WHERE f.source_type='achievement' AND f.source_id=p_achievement_id::text
      AND f.fact_type='fachlich_bestaetigt'
      AND f.superseded_at IS NULL
      AND (f.expires_at IS NULL OR f.expires_at > now())
  ) INTO v_fact_active;
  IF NOT v_fact_active THEN
    RETURN jsonb_build_object('state','REVIEW_REQUIRED','allowed',false,'reason','Fachliche Bestätigung fehlt');
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.output_publication_facts f
    WHERE f.source_type='achievement' AND f.source_id=p_achievement_id::text
      AND f.fact_type='redaktionelle_freigabe'
      AND f.channel IN ('social','social_media')
      AND f.superseded_at IS NULL
      AND (f.expires_at IS NULL OR f.expires_at > now())
  ) INTO v_role_allowed;
  IF NOT v_role_allowed THEN
    RETURN jsonb_build_object('state','REVIEW_REQUIRED','allowed',false,'reason','Redaktionelle Kanalfreigabe fehlt');
  END IF;
  INSERT INTO public.output_publication_authorizations(
    idempotency_key,source_type,source_ids,channel,dataset_hash,list_version,source_hash,
    decision_state,granted_by,expires_at
  ) VALUES (
    'achievement-status-' || p_achievement_id::text || '-' || p_status::text,
    'achievement',jsonb_build_array(p_achievement_id::text),'social',
    'sha256-' || encode(digest(p_achievement_id::text || '|' || p_status::text,'sha256'),'hex'),
    v_decision->>'listVersion',v_decision->>'sourceHash','CLEAR',v_user,now()+interval '5 minutes'
  ) ON CONFLICT (idempotency_key) DO UPDATE
    SET expires_at=GREATEST(public.output_publication_authorizations.expires_at,now()+interval '5 minutes'),
        revoked_at=NULL,
        revoke_reason=NULL
  ;
  UPDATE public.achievements SET status=p_status, updated_at=now() WHERE id=p_achievement_id;
  INSERT INTO public.output_delivery_audit(actor_id,action,source_type,source_ids,channel,decision_state,reason)
  VALUES(v_user,'achievement.publication.approved','achievement',jsonb_build_array(p_achievement_id::text),'social','CLEAR',coalesce(p_comment,''));
  RETURN jsonb_build_object('state','CLEAR','allowed',true);
END;
$$;
REVOKE ALL ON FUNCTION public.datenschutz_gepruefter_statuswechsel(uuid,public.achievement_status,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.datenschutz_gepruefter_statuswechsel(uuid,public.achievement_status,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.output_request_publication(
  p_source_type text,
  p_source_ids text[],
  p_names text[],
  p_channel text,
  p_requires_photo boolean,
  p_idempotency_key text,
  p_expires_seconds integer DEFAULT 300
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_decision jsonb;
  v_dataset_hash text;
  v_authorization public.output_publication_authorizations;
  v_expiry timestamptz;
BEGIN
  IF v_user IS NULL OR NOT public.slzb_user_active()
     OR NOT public.slzb_has_role(ARRAY['redaktion','oea','datenschutz','admin']::public.app_role[]) THEN
    RETURN jsonb_build_object('state','BLOCKED','allowed',false,'reason','Publication role required');
  END IF;
  IF p_source_ids IS NULL OR cardinality(p_source_ids)=0 OR cardinality(p_source_ids)>100
     OR p_names IS NULL OR cardinality(p_names)=0 OR p_idempotency_key IS NULL
     OR p_expires_seconds IS NULL OR p_expires_seconds < 30 OR p_expires_seconds > 3600 THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false,'reason','Invalid publication request');
  END IF;
  SELECT a INTO v_authorization
  FROM public.output_publication_authorizations a
  WHERE a.idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_authorization.revoked_at IS NULL AND v_authorization.expires_at>now()
       AND v_authorization.source_ids=jsonb_build_array(p_source_ids)
       AND v_authorization.channel=p_channel THEN
      RETURN jsonb_build_object('state',v_authorization.decision_state,'allowed',v_authorization.decision_state='CLEAR','authorizationId',v_authorization.id,'expiresAt',v_authorization.expires_at);
    END IF;
  END IF;
  v_decision := public.datenschutz_pruefe_ausgabe(p_names,p_channel,p_requires_photo,p_source_type,p_source_ids[1]);
  IF coalesce((v_decision->>'allowed')::boolean,false) <> true THEN
    RETURN v_decision;
  END IF;
  IF EXISTS (
    SELECT s.source_id
    FROM unnest(p_source_ids) AS s(source_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.output_publication_facts f
      WHERE f.source_type=p_source_type
        AND f.source_id=s.source_id
        AND f.fact_type='fachlich_bestaetigt'
        AND f.superseded_at IS NULL
        AND (f.expires_at IS NULL OR f.expires_at>now())
    )
  ) THEN
    RETURN jsonb_build_object('state','REVIEW_REQUIRED','allowed',false,'reason','Fachliche Bestätigung für alle Datensätze fehlt');
  END IF;
  IF EXISTS (
    SELECT s.source_id
    FROM unnest(p_source_ids) AS s(source_id)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.output_publication_facts f
      WHERE f.source_type=p_source_type
        AND f.source_id=s.source_id
        AND f.fact_type='redaktionelle_freigabe'
        AND f.channel=p_channel
        AND f.superseded_at IS NULL
        AND (f.expires_at IS NULL OR f.expires_at>now())
    )
  ) THEN
    RETURN jsonb_build_object('state','REVIEW_REQUIRED','allowed',false,'reason','Redaktionelle Kanalfreigabe für alle Datensätze fehlt');
  END IF;
  v_dataset_hash := 'sha256-' || encode(digest(
    p_source_type || '|' || array_to_string(p_source_ids,'|') || '|' ||
    array_to_string(p_names,'|') || '|' || p_channel,
  'sha256'), 'hex');
  v_expiry := now() + make_interval(secs=>p_expires_seconds);
  INSERT INTO public.output_publication_authorizations(
    idempotency_key,source_type,source_ids,channel,dataset_hash,list_version,source_hash,
    decision_state,granted_by,expires_at
  ) VALUES (
    p_idempotency_key,p_source_type,to_jsonb(p_source_ids),p_channel,v_dataset_hash,
    v_decision->>'listVersion',v_decision->>'sourceHash','CLEAR',v_user,v_expiry
  ) RETURNING * INTO v_authorization;
  INSERT INTO public.output_delivery_audit(actor_id,action,source_type,source_ids,channel,decision_state,authorization_id,reason)
  VALUES(v_user,'publication.authorization.granted',p_source_type,to_jsonb(p_source_ids),p_channel,'CLEAR',v_authorization.id,'Atomic central authorization');
  RETURN jsonb_build_object('state','CLEAR','allowed',true,'authorizationId',v_authorization.id,'expiresAt',v_expiry);
END;
$$;
REVOKE ALL ON FUNCTION public.output_request_publication(text,text[],text[],text,boolean,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.output_request_publication(text,text[],text[],text,boolean,text,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.output_issue_delivery_token(
  p_authorization_id uuid,
  p_monitor_id text,
  p_content_hash text,
  p_ttl_seconds integer DEFAULT 60
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_authorization public.output_publication_authorizations;
  v_raw text;
  v_hash text;
  v_expiry timestamptz;
BEGIN
  IF v_user IS NULL OR NOT public.slzb_user_active() THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false);
  END IF;
  SELECT * INTO v_authorization FROM public.output_publication_authorizations
   WHERE id=p_authorization_id;
  IF NOT FOUND OR v_authorization.decision_state<> 'CLEAR'
     OR v_authorization.revoked_at IS NOT NULL OR v_authorization.expires_at<=now() THEN
    RETURN jsonb_build_object('state','BLOCKED','allowed',false);
  END IF;
  IF p_ttl_seconds IS NULL OR p_ttl_seconds<30 OR p_ttl_seconds>60 THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false);
  END IF;
  v_expiry := least(v_authorization.expires_at, now()+make_interval(secs=>p_ttl_seconds));
  v_raw := encode(gen_random_bytes(32),'hex');
  v_hash := 'sha256-' || encode(digest(v_raw,'sha256'),'hex');
  INSERT INTO public.output_delivery_tokens(authorization_id,token_hash,monitor_id,content_hash,expires_at)
  VALUES(p_authorization_id,v_hash,p_monitor_id,p_content_hash,v_expiry);
  RETURN jsonb_build_object('allowed',true,'token',v_raw,'expiresAt',v_expiry);
END;
$$;
REVOKE ALL ON FUNCTION public.output_issue_delivery_token(uuid,text,text,integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.output_issue_delivery_token(uuid,text,text,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.output_validate_delivery(
  p_token text,
  p_monitor_id text,
  p_content_hash text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_token record;
  v_authorization public.output_publication_authorizations;
  v_hash text;
  v_list_hash text;
BEGIN
  IF p_token IS NULL OR p_monitor_id IS NULL OR p_content_hash IS NULL THEN
    RETURN jsonb_build_object('state','TECHNICAL_BLOCK','allowed',false);
  END IF;
  v_hash := 'sha256-' || encode(digest(p_token,'sha256'),'hex');
  SELECT * INTO v_token FROM public.output_delivery_tokens
   WHERE token_hash=v_hash;
  IF NOT FOUND OR v_token.revoked_at IS NOT NULL OR v_token.expires_at<=now()
     OR v_token.monitor_id<>p_monitor_id OR v_token.content_hash<>p_content_hash THEN
    RETURN jsonb_build_object('state','BLOCKED','allowed',false);
  END IF;
  SELECT * INTO v_authorization FROM public.output_publication_authorizations
   WHERE id=v_token.authorization_id;
  IF NOT FOUND OR v_authorization.revoked_at IS NOT NULL OR v_authorization.expires_at<=now()
     OR v_authorization.decision_state<> 'CLEAR' THEN
    RETURN jsonb_build_object('state','BLOCKED','allowed',false);
  END IF;
  v_list_hash := public.output_privacy_list_hash();
  IF v_list_hash IS NULL OR v_list_hash<>v_authorization.list_version THEN
    RETURN jsonb_build_object('state','BLOCKED','allowed',false,'reason','Privacy list changed');
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.output_delivery_revocations r
    WHERE r.revoked_at>v_authorization.granted_at
      AND (r.channel IS NULL OR r.channel=v_authorization.channel)
      AND (r.source_id IS NULL OR r.source_id=ANY(
        SELECT value FROM jsonb_array_elements_text(v_authorization.source_ids)
      ))
  ) THEN
    RETURN jsonb_build_object('state','BLOCKED','allowed',false,'reason','Publication revoked');
  END IF;
  RETURN jsonb_build_object('state','CLEAR','allowed',true,'expiresAt',least(v_token.expires_at,v_authorization.expires_at));
END;
$$;
REVOKE ALL ON FUNCTION public.output_validate_delivery(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.output_validate_delivery(text,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.output_revoke_authorization(
  p_authorization_id uuid,
  p_reason text
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_user uuid := auth.uid(); v_authorization public.output_publication_authorizations;
BEGIN
  IF v_user IS NULL OR NOT public.slzb_user_active()
     OR NOT public.slzb_has_role(ARRAY['redaktion','datenschutz','admin']::public.app_role[]) THEN
    RETURN jsonb_build_object('allowed',false,'reason','Revocation role required');
  END IF;
  UPDATE public.output_publication_authorizations
     SET revoked_at=now(),revoke_reason=p_reason
   WHERE id=p_authorization_id AND revoked_at IS NULL
  RETURNING * INTO v_authorization;
  IF NOT FOUND THEN RETURN jsonb_build_object('allowed',true,'alreadyRevoked',true); END IF;
  UPDATE public.output_delivery_tokens SET revoked_at=now() WHERE authorization_id=p_authorization_id AND revoked_at IS NULL;
  INSERT INTO public.output_delivery_revocations(source_type,source_id,channel,reason,revoked_by)
  SELECT v_authorization.source_type,value,v_authorization.channel,p_reason,v_user
    FROM jsonb_array_elements_text(v_authorization.source_ids);
  INSERT INTO public.output_delivery_audit(actor_id,action,source_type,source_ids,channel,decision_state,authorization_id,reason)
  VALUES(v_user,'publication.authorization.revoked',v_authorization.source_type,v_authorization.source_ids,v_authorization.channel,'BLOCKED',p_authorization_id,p_reason);
  RETURN jsonb_build_object('allowed',true,'revokedAt',now());
END;
$$;
REVOKE ALL ON FUNCTION public.output_revoke_authorization(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.output_revoke_authorization(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.output_007b1_block_achievement_insert()
RETURNS trigger LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.status::text IN ('Freigegeben','Veröffentlicht','Teilweise freigegeben') THEN
    RAISE EXCEPTION 'Public achievement publication is blocked until server-side privacy verification is activated.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.output_007b1_block_achievement_insert() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.output_007b1_block_unverified_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.status::text IN ('Freigegeben','Veröffentlicht','Teilweise freigegeben')
     AND NOT EXISTS (
       SELECT 1 FROM public.output_publication_authorizations a
       WHERE a.channel='social'
         AND a.decision_state='CLEAR'
         AND a.revoked_at IS NULL
         AND a.expires_at>now()
         AND a.source_ids ? NEW.id::text
     ) THEN
    RAISE EXCEPTION 'Public achievement publication is blocked until server-side privacy verification is activated.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.output_007b1_block_unverified_publication() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.output_007b1_block_result_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.status='veroeffentlicht'
     AND NOT EXISTS (
       SELECT 1 FROM public.output_publication_authorizations a
       WHERE a.channel IN ('events','digital_signage','print','presse','homepage','social','social_media')
         AND a.decision_state='CLEAR'
         AND a.revoked_at IS NULL
         AND a.expires_at>now()
         AND a.source_ids ? NEW.id::text
     ) THEN
    RAISE EXCEPTION 'Result publication is blocked until server-side privacy verification is available.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.output_007b1_block_result_publication() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.output_007b1_authorized_achievement_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status::text IN ('Freigegeben','Veröffentlicht','Teilweise freigegeben') THEN
    RAISE EXCEPTION 'Direct achievement publication bypass is prohibited.';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status
     AND NEW.status::text IN ('Freigegeben','Veröffentlicht','Teilweise freigegeben') THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.output_publication_authorizations a
      WHERE a.channel='social'
        AND a.decision_state='CLEAR'
        AND a.revoked_at IS NULL
        AND a.expires_at>now()
        AND a.source_ids ? NEW.id::text
    ) THEN
      RAISE EXCEPTION 'Direct achievement publication bypass is prohibited.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.output_007b1_authorized_achievement_publication() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS output_007b1_authorized_achievement_publication ON public.achievements;
CREATE TRIGGER output_007b1_authorized_achievement_publication
BEFORE INSERT OR UPDATE ON public.achievements
FOR EACH ROW EXECUTE FUNCTION public.output_007b1_authorized_achievement_publication();

CREATE OR REPLACE FUNCTION public.output_007b1_authorized_result_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.status = 'veroeffentlicht'
     AND NOT EXISTS (
       SELECT 1 FROM public.output_publication_authorizations a
       WHERE a.decision_state='CLEAR'
         AND a.revoked_at IS NULL
         AND a.expires_at>now()
         AND a.source_ids ? NEW.id::text
     ) THEN
    RAISE EXCEPTION 'Direct result publication bypass is prohibited.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.output_007b1_authorized_result_publication() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS output_007b1_authorized_result_publication ON public.competition_results;
CREATE TRIGGER output_007b1_authorized_result_publication
BEFORE INSERT OR UPDATE ON public.competition_results
FOR EACH ROW EXECUTE FUNCTION public.output_007b1_authorized_result_publication();

COMMIT;
