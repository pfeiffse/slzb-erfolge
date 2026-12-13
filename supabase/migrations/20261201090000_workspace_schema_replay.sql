-- Replays the five workspace relations from the versioned Human-approved
-- STAGING-001/002 structural evidence listed in replay-manifest.json.
-- This migration contains schema only and performs no data or remote actions.

CREATE TABLE IF NOT EXISTS "public"."competition_entries" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "competition_id" "text" NOT NULL,
    "athlete_profile_id" "uuid",
    "discipline" "text" NOT NULL,
    "round" "text",
    "starts_at" timestamp with time zone,
    "start_number" "text",
    "status" "text" DEFAULT 'geplant'::"text" NOT NULL,
    "notiz" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "entry_type" "text" DEFAULT 'individual'::"text" NOT NULL,
    "section_label" "text",
    "heat_label" "text",
    "lane_label" "text",
    "group_label" "text",
    "sequence_number" integer,
    "source_type" "text" DEFAULT 'manual'::"text" NOT NULL,
    "source_url" "text",
    "source_event_id" "text",
    "source_external_id" "text",
    "source_key" "text",
    "source_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "imported_at" timestamp with time zone,
    "start_date" date,
    CONSTRAINT "competition_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "competition_entries_status_check" CHECK ("status" = ANY (ARRAY['geplant'::text, 'bestaetigt'::text, 'gestartet'::text, 'beendet'::text, 'nicht_gestartet'::text, 'abgemeldet'::text])),
    CONSTRAINT "competition_entries_entry_type_check" CHECK ("entry_type" = ANY (ARRAY['individual'::text, 'relay'::text, 'team'::text, 'pair'::text, 'double'::text, 'boat'::text, 'other'::text])),
    CONSTRAINT "competition_entries_source_type_check" CHECK ("source_type" = ANY (ARRAY['manual'::text, 'generic_text'::text, 'generic_csv'::text, 'lenex'::text, 'speedskatingnews'::text, 'website'::text, 'api'::text, 'other'::text])),
    CONSTRAINT "competition_entries_athlete_profile_id_fkey" FOREIGN KEY ("athlete_profile_id") REFERENCES "public"."athleten_profile"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "competition_entries_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "public"."competitions"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "competition_entries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id")
);

ALTER TABLE "public"."competition_entries" OWNER TO "postgres";
ALTER TABLE "public"."competition_entries" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "competition_entries_select" ON "public"."competition_entries"
    FOR SELECT TO "authenticated"
    USING ("public"."slzb_user_active"());
CREATE POLICY "competition_entries_insert" ON "public"."competition_entries"
    FOR INSERT TO "authenticated"
    WITH CHECK (
        "public"."slzb_user_active"()
        AND "created_by" = "auth"."uid"()
        AND "public"."slzb_has_role"(ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'schueler'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])
    );
CREATE POLICY "competition_entries_update" ON "public"."competition_entries"
    FOR UPDATE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    )
    WITH CHECK (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    );
CREATE POLICY "competition_entries_delete" ON "public"."competition_entries"
    FOR DELETE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    );

CREATE TABLE IF NOT EXISTS "public"."competition_participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "competition_id" "text" NOT NULL,
    "athlete_profile_id" "uuid" NOT NULL,
    "status" "text" DEFAULT 'geplant'::"text" NOT NULL,
    "klasse" "text",
    "kader" "text",
    "notiz" "text",
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "competition_participants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "competition_participants_competition_id_athlete_profile_id_key" UNIQUE ("competition_id", "athlete_profile_id"),
    CONSTRAINT "competition_participants_athlete_profile_id_fkey" FOREIGN KEY ("athlete_profile_id") REFERENCES "public"."athleten_profile"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "competition_participants_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "public"."competitions"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "competition_participants_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id")
);

ALTER TABLE "public"."competition_participants" OWNER TO "postgres";
ALTER TABLE "public"."competition_participants" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "competition_participants_select" ON "public"."competition_participants"
    FOR SELECT TO "authenticated"
    USING ("public"."slzb_user_active"());
CREATE POLICY "competition_participants_insert" ON "public"."competition_participants"
    FOR INSERT TO "authenticated"
    WITH CHECK (
        "public"."slzb_user_active"()
        AND "created_by" = "auth"."uid"()
        AND "public"."slzb_has_role"(ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'schueler'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])
    );
CREATE POLICY "competition_participants_update" ON "public"."competition_participants"
    FOR UPDATE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    )
    WITH CHECK (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    );
CREATE POLICY "competition_participants_delete" ON "public"."competition_participants"
    FOR DELETE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    );

CREATE TABLE IF NOT EXISTS "public"."competition_entry_participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "entry_id" "uuid" NOT NULL,
    "athlete_profile_id" "uuid" NOT NULL,
    "participant_role" "text",
    "position" integer,
    "is_reserve" boolean DEFAULT false NOT NULL,
    "created_by" "uuid" DEFAULT "auth"."uid"(),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "competition_entry_participants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "competition_entry_participants_entry_id_athlete_profile_id_key" UNIQUE ("entry_id", "athlete_profile_id"),
    CONSTRAINT "competition_entry_participants_athlete_profile_id_fkey" FOREIGN KEY ("athlete_profile_id") REFERENCES "public"."athleten_profile"("id") ON DELETE RESTRICT ON UPDATE NO ACTION,
    CONSTRAINT "competition_entry_participants_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "public"."competition_entries"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

ALTER TABLE "public"."competition_entry_participants" OWNER TO "postgres";
ALTER TABLE "public"."competition_entry_participants" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "competition_entry_participants_select" ON "public"."competition_entry_participants"
    FOR SELECT TO "authenticated"
    USING ("public"."slzb_user_active"());
CREATE POLICY "competition_entry_participants_insert" ON "public"."competition_entry_participants"
    FOR INSERT TO "authenticated"
    WITH CHECK (
        "public"."slzb_user_active"()
        AND "created_by" = "auth"."uid"()
        AND "public"."slzb_has_role"(ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'schueler'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])
    );
CREATE POLICY "competition_entry_participants_update" ON "public"."competition_entry_participants"
    FOR UPDATE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    )
    WITH CHECK (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    );
CREATE POLICY "competition_entry_participants_delete" ON "public"."competition_entry_participants"
    FOR DELETE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    );

CREATE TABLE IF NOT EXISTS "public"."competition_results" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "competition_id" "text",
    "entry_id" "uuid",
    "athlete_profile_id" "uuid",
    "result_type" "text" DEFAULT 'individual'::"text" NOT NULL,
    "competition_name" "text",
    "event_date" date NOT NULL,
    "location" "text",
    "sport_id" "text",
    "discipline" "text",
    "round" "text",
    "placement" integer,
    "medal" "text",
    "result_value" numeric,
    "result_unit" "text",
    "result_text" "text",
    "title" "text",
    "short_info" "text",
    "source_url" "text",
    "status" "text" DEFAULT 'vorlaeufig'::"text" NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "source_type" "text",
    "source_external_id" "text",
    "source_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    CONSTRAINT "competition_results_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "competition_results_result_type_check" CHECK ("result_type" = ANY (ARRAY['individual'::text, 'relay'::text, 'team'::text, 'match'::text, 'ranking'::text, 'summary'::text])),
    CONSTRAINT "competition_results_status_check" CHECK ("status" = ANY (ARRAY['vorlaeufig'::text, 'bestaetigt'::text, 'veroeffentlicht'::text, 'korrigiert'::text])),
    CONSTRAINT "competition_results_placement_check" CHECK ("placement" IS NULL OR "placement" >= 1),
    CONSTRAINT "competition_results_medal_check" CHECK ("medal" IS NULL OR "medal" = ANY (ARRAY['Gold'::text, 'Silber'::text, 'Bronze'::text, 'keine'::text])),
    CONSTRAINT "competition_results_event_reference_check" CHECK ("competition_id" IS NOT NULL OR NULLIF(TRIM(BOTH FROM "competition_name"), ''::text) IS NOT NULL),
    CONSTRAINT "competition_results_individual_athlete_check" CHECK ("result_type" <> 'individual'::text OR "athlete_profile_id" IS NOT NULL),
    CONSTRAINT "competition_results_summary_competition_check" CHECK ("result_type" <> 'summary'::text OR "competition_id" IS NOT NULL),
    CONSTRAINT "competition_results_athlete_profile_id_fkey" FOREIGN KEY ("athlete_profile_id") REFERENCES "public"."athleten_profile"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
    CONSTRAINT "competition_results_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "public"."competitions"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
    CONSTRAINT "competition_results_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "public"."competition_entries"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
    CONSTRAINT "competition_results_sport_id_fkey" FOREIGN KEY ("sport_id") REFERENCES "public"."sports"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
    CONSTRAINT "competition_results_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id")
);

ALTER TABLE "public"."competition_results" OWNER TO "postgres";
ALTER TABLE "public"."competition_results" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "competition_results_select" ON "public"."competition_results"
    FOR SELECT TO "authenticated"
    USING ("public"."slzb_user_active"());
CREATE POLICY "competition_results_insert" ON "public"."competition_results"
    FOR INSERT TO "authenticated"
    WITH CHECK (
        "public"."slzb_user_active"()
        AND "created_by" = "auth"."uid"()
        AND "public"."slzb_has_role"(ARRAY['trainer'::"public"."app_role", 'mitarbeiter'::"public"."app_role", 'schueler'::"public"."app_role", 'redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])
    );
CREATE POLICY "competition_results_update" ON "public"."competition_results"
    FOR UPDATE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    )
    WITH CHECK (
        "public"."slzb_user_active"()
        AND ("created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
    );
CREATE POLICY "competition_results_delete" ON "public"."competition_results"
    FOR DELETE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"])
    );

CREATE TABLE IF NOT EXISTS "public"."competition_result_participants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "result_id" "uuid" NOT NULL,
    "athlete_profile_id" "uuid" NOT NULL,
    "participant_role" "text",
    "position" integer,
    "is_reserve" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "competition_result_participants_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "competition_result_participants_result_id_athlete_profile_id_key" UNIQUE ("result_id", "athlete_profile_id"),
    CONSTRAINT "competition_result_participants_position_check" CHECK ("position" IS NULL OR "position" >= 1),
    CONSTRAINT "competition_result_participants_athlete_profile_id_fkey" FOREIGN KEY ("athlete_profile_id") REFERENCES "public"."athleten_profile"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "competition_result_participants_result_id_fkey" FOREIGN KEY ("result_id") REFERENCES "public"."competition_results"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);

ALTER TABLE "public"."competition_result_participants" OWNER TO "postgres";
ALTER TABLE "public"."competition_result_participants" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "competition_result_participants_select" ON "public"."competition_result_participants"
    FOR SELECT TO "authenticated"
    USING ("public"."slzb_user_active"());
CREATE POLICY "competition_result_participants_insert" ON "public"."competition_result_participants"
    FOR INSERT TO "authenticated"
    WITH CHECK (
        "public"."slzb_user_active"()
        AND EXISTS (
            SELECT 1
            FROM "public"."competition_results" "r"
            WHERE "r"."id" = "competition_result_participants"."result_id"
              AND ("r"."created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
        )
    );
CREATE POLICY "competition_result_participants_update" ON "public"."competition_result_participants"
    FOR UPDATE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND EXISTS (
            SELECT 1
            FROM "public"."competition_results" "r"
            WHERE "r"."id" = "competition_result_participants"."result_id"
              AND ("r"."created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
        )
    )
    WITH CHECK (
        "public"."slzb_user_active"()
        AND EXISTS (
            SELECT 1
            FROM "public"."competition_results" "r"
            WHERE "r"."id" = "competition_result_participants"."result_id"
              AND ("r"."created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
        )
    );
CREATE POLICY "competition_result_participants_delete" ON "public"."competition_result_participants"
    FOR DELETE TO "authenticated"
    USING (
        "public"."slzb_user_active"()
        AND EXISTS (
            SELECT 1
            FROM "public"."competition_results" "r"
            WHERE "r"."id" = "competition_result_participants"."result_id"
              AND ("r"."created_by" = "auth"."uid"() OR "public"."slzb_has_role"(ARRAY['redaktion'::"public"."app_role", 'oea'::"public"."app_role", 'admin'::"public"."app_role"]))
        )
    );

GRANT ALL ON TABLE "public"."competition_entries" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."competition_participants" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."competition_entry_participants" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."competition_results" TO "anon", "authenticated", "service_role";
GRANT ALL ON TABLE "public"."competition_result_participants" TO "anon", "authenticated", "service_role";
