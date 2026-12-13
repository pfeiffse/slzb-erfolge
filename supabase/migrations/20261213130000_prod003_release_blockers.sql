-- PROD-003: close confirmed access-control gaps without changing production.

-- Public achievement widgets need published content, not internal workflow data.
REVOKE ALL ON TABLE public.achievements FROM anon;
GRANT SELECT (
  id,
  title,
  report_type,
  sport_id,
  event_date,
  result_text,
  article_text,
  short_info,
  placement,
  medal,
  level,
  status,
  deleted_at
) ON TABLE public.achievements TO anon;

-- Active application users only may read or mutate athlete profiles.
DROP POLICY IF EXISTS ap_delete ON public.athleten_profile;
DROP POLICY IF EXISTS ap_insert ON public.athleten_profile;
DROP POLICY IF EXISTS ap_select ON public.athleten_profile;
DROP POLICY IF EXISTS ap_update ON public.athleten_profile;
DROP POLICY IF EXISTS athleten_profile_delete ON public.athleten_profile;
DROP POLICY IF EXISTS athleten_profile_insert ON public.athleten_profile;
DROP POLICY IF EXISTS athleten_profile_select ON public.athleten_profile;
DROP POLICY IF EXISTS athleten_profile_update ON public.athleten_profile;

CREATE POLICY prod003_athleten_profile_select
  ON public.athleten_profile FOR SELECT TO authenticated
  USING (
    public.slzb_user_active()
    AND ("aktiv" = true OR "erstellt_von" = auth.uid())
  );
CREATE POLICY prod003_athleten_profile_insert
  ON public.athleten_profile FOR INSERT TO authenticated
  WITH CHECK (
    public.slzb_user_active()
    AND "erstellt_von" = auth.uid()
  );
CREATE POLICY prod003_athleten_profile_update
  ON public.athleten_profile FOR UPDATE TO authenticated
  USING (
    public.slzb_user_active()
    AND (
      "erstellt_von" = auth.uid()
      OR public.slzb_has_role(ARRAY['redaktion', 'oea', 'admin']::public.app_role[])
    )
  )
  WITH CHECK (
    public.slzb_user_active()
    AND (
      "erstellt_von" = auth.uid()
      OR public.slzb_has_role(ARRAY['redaktion', 'oea', 'admin']::public.app_role[])
    )
  );
CREATE POLICY prod003_athleten_profile_delete
  ON public.athleten_profile FOR DELETE TO authenticated
  USING (
    public.slzb_user_active()
    AND (
      "erstellt_von" = auth.uid()
      OR public.slzb_has_role(ARRAY['admin']::public.app_role[])
    )
  );

-- Participant rows are authorized through their parent entry, not their own creator.
DROP POLICY IF EXISTS competition_entry_participants_insert ON public.competition_entry_participants;
DROP POLICY IF EXISTS competition_entry_participants_update ON public.competition_entry_participants;
DROP POLICY IF EXISTS competition_entry_participants_delete ON public.competition_entry_participants;

CREATE POLICY competition_entry_participants_insert
  ON public.competition_entry_participants FOR INSERT TO authenticated
  WITH CHECK (
    public.slzb_user_active()
    AND "created_by" = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.competition_entries e
      WHERE e.id = "entry_id"
        AND (
          e."created_by" = auth.uid()
          OR public.slzb_has_role(ARRAY['redaktion', 'oea', 'admin']::public.app_role[])
        )
    )
  );
CREATE POLICY competition_entry_participants_update
  ON public.competition_entry_participants FOR UPDATE TO authenticated
  USING (
    public.slzb_user_active()
    AND EXISTS (
      SELECT 1
      FROM public.competition_entries e
      WHERE e.id = "entry_id"
        AND (
          e."created_by" = auth.uid()
          OR public.slzb_has_role(ARRAY['redaktion', 'oea', 'admin']::public.app_role[])
        )
    )
  )
  WITH CHECK (
    public.slzb_user_active()
    AND EXISTS (
      SELECT 1
      FROM public.competition_entries e
      WHERE e.id = "entry_id"
        AND (
          e."created_by" = auth.uid()
          OR public.slzb_has_role(ARRAY['redaktion', 'oea', 'admin']::public.app_role[])
        )
    )
  );
CREATE POLICY competition_entry_participants_delete
  ON public.competition_entry_participants FOR DELETE TO authenticated
  USING (
    public.slzb_user_active()
    AND EXISTS (
      SELECT 1
      FROM public.competition_entries e
      WHERE e.id = "entry_id"
        AND (
          e."created_by" = auth.uid()
          OR public.slzb_has_role(ARRAY['redaktion', 'oea', 'admin']::public.app_role[])
        )
    )
  );

-- Username lookup is not used by the email-based login and must not expose emails.
REVOKE ALL ON FUNCTION public.email_for_username(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.email_for_username(text) FROM anon;
REVOKE ALL ON FUNCTION public.email_for_username(text) FROM authenticated;

-- Only active/finished campaigns and their candidates are public.
DROP POLICY IF EXISTS voting_campaigns_select ON public.voting_campaigns;
DROP POLICY IF EXISTS widget_voting_campaigns ON public.voting_campaigns;
CREATE POLICY voting_campaigns_select_active_users
  ON public.voting_campaigns FOR SELECT TO authenticated
  USING (public.slzb_user_active());
CREATE POLICY widget_voting_campaigns
  ON public.voting_campaigns FOR SELECT TO anon
  USING ("status" = ANY (ARRAY['aktiv', 'beendet']));

DROP POLICY IF EXISTS voting_candidates_select ON public.voting_candidates;
DROP POLICY IF EXISTS widget_voting_candidates ON public.voting_candidates;
CREATE POLICY voting_candidates_select_active_users
  ON public.voting_candidates FOR SELECT TO authenticated
  USING (public.slzb_user_active());
CREATE POLICY widget_voting_candidates
  ON public.voting_candidates FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.voting_campaigns c
      WHERE c.id = "campaign_id"
        AND c."status" = ANY (ARRAY['aktiv', 'beendet'])
    )
  );

-- Keep public vote totals, but never expose voter tokens (or any other vote columns).
DROP POLICY IF EXISTS voting_votes_select ON public.voting_votes;
DROP POLICY IF EXISTS widget_voting_votes_read ON public.voting_votes;
CREATE POLICY voting_votes_select_active_users
  ON public.voting_votes FOR SELECT TO authenticated
  USING (public.slzb_user_active());
CREATE POLICY widget_voting_votes_read
  ON public.voting_votes FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.voting_campaigns c
      WHERE c.id = "campaign_id"
        AND c."status" = ANY (ARRAY['aktiv', 'beendet'])
    )
  );
REVOKE ALL ON TABLE public.voting_votes FROM anon;
GRANT INSERT ON TABLE public.voting_votes TO anon;
GRANT SELECT ("campaign_id", "candidate_id")
  ON TABLE public.voting_votes TO anon;

-- Preserve public voting while enforcing campaign state, dates, and candidate ownership.
DROP POLICY IF EXISTS voting_votes_insert ON public.voting_votes;
CREATE POLICY voting_votes_insert
  ON public.voting_votes FOR INSERT TO authenticated, anon
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.voting_campaigns c
      JOIN public.voting_candidates candidate
        ON candidate.id = "candidate_id"
       AND candidate.campaign_id = c.id
      WHERE c.id = "campaign_id"
        AND c."status" = 'aktiv'
        AND (c.start_at IS NULL OR c.start_at <= now())
        AND (c.end_at IS NULL OR c.end_at >= now())
    )
    AND (
      auth.uid() IS NULL
      OR public.slzb_user_active()
    )
  );
