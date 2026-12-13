import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  canonicalSqlSha256,
  inspectReplaySources
} from "./schema-replay.mjs";

function inspectSqlReplay(schemaSql, approvedSchemaSql = schemaSql) {
  const repositoryRoot = fs.mkdtempSync(
    path.join(os.tmpdir(), "staging-schema-replay-")
  );
  const schemaMigration = "supabase/migrations/workspace.sql";
  const replayManifest = {
    migrations: ["supabase/migrations/base.sql", schemaMigration],
    schemaEvidence: [],
    workspaceE2e: {
      schemaMigration,
      schemaMigrationSha256: canonicalSqlSha256(approvedSchemaSql),
      requiredRelations: ["example"]
    }
  };
  const baseSql = `
CREATE SEQUENCE IF NOT EXISTS "public"."achievement_no_seq";
CREATE SEQUENCE IF NOT EXISTS "public"."erfolg_seq";
CREATE TABLE IF NOT EXISTS "public"."achievements" (
  "achievement_no" "text" DEFAULT "public"."achievement_no_seq"
);
CREATE OR REPLACE FUNCTION "public"."next_achievement_no"() RETURNS "text" AS $$
  SELECT nextval('erfolg_seq');
$$;
`;

  try {
    fs.mkdirSync(path.join(repositoryRoot, "supabase/migrations"), {
      recursive: true
    });
    fs.writeFileSync(
      path.join(repositoryRoot, replayManifest.migrations[0]),
      baseSql
    );
    fs.writeFileSync(path.join(repositoryRoot, schemaMigration), schemaSql);
    return inspectReplaySources({ repositoryRoot, replayManifest });
  } finally {
    fs.rmSync(repositoryRoot, { recursive: true, force: true });
  }
}

test("replay accepts identical SQL with LF, CRLF, and CR line endings", () => {
  const lf = 'CREATE TABLE "public"."example" (\n  id integer\n);\n';

  for (const source of [lf, lf.replace(/\n/g, "\r\n"), lf.replace(/\n/g, "\r")]) {
    const result = inspectSqlReplay(source, lf);
    assert.equal(result.schemaContractMatches, true);
    assert.equal(result.ready, true);
  }
});

test("replay fails closed when SQL content changes", () => {
  const approved = 'CREATE TABLE "public"."example" (\n  id integer\n);\n';
  const changed = 'CREATE TABLE "public"."example" (\n  id bigint\n);\n';
  const result = inspectSqlReplay(changed, approved);

  assert.equal(result.schemaContractMatches, false);
  assert.equal(result.ready, false);
});

test("replay check fails when a migration is missing", () => {
  const migration = "supabase/migrations/missing.sql";
  const result = inspectReplaySources({
    repositoryRoot: "/nonexistent-staging-replay-test-root",
    replayManifest: {
      migrations: [migration],
      schemaEvidence: [],
      workspaceE2e: {
        schemaMigration: migration,
        schemaMigrationSha256: "unused",
        requiredRelations: []
      }
    }
  });

  assert.deepEqual(result.missingFiles, [migration]);
  assert.equal(result.ready, false);
});

test("replay sources preserve both achievement sequences and their distinct use", () => {
  const result = inspectReplaySources();
  assert.deepEqual(result.missingFiles, []);
  assert.equal(result.sequenceSemanticsPreserved, true);
  assert.deepEqual(result.sequenceChecks, {
    achievementNoSequence: true,
    erfolgSequence: true,
    achievementDefault: true,
    achievementDefaultOverrideAbsent: true,
    nextAchievementNoUsesErfolgSequence: true
  });
});

test("replay check uses the approved schema evidence and all workspace relations", () => {
  const result = inspectReplaySources();
  assert.deepEqual(result.missingEvidence, []);
  assert.deepEqual(result.missingRelations, []);
  assert.equal(result.schemaContractMatches, true);
  assert.deepEqual(result.schemaEvidence, [
    ".agent/human-input/STAGING-001-production-schema-metadata.md",
    ".agent/human-input/STAGING-001-production-schema-metadata-phase2.md",
    ".agent/human-input/STAGING-001-production-schema-metadata-phase3.md",
    ".agent/human-input/STAGING-002-authoritative-workspace-schema.md",
    ".agent/human-input/STAGING-002-schema-completion-final.md"
  ]);
  assert.equal(result.ready, true);
});

test("workspace migration preserves approved CHECK, column, FK and RLS contracts", async () => {
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../.."
  );
  const migration = fs.readFileSync(
    path.join(
      root,
      "supabase/migrations/20261201090000_workspace_schema_replay.sql"
    ),
    "utf8"
  );

  for (const fragment of [
    `"competition_entries_status_check" CHECK ("status" = ANY (ARRAY['geplant'::text, 'bestaetigt'::text, 'gestartet'::text, 'beendet'::text, 'nicht_gestartet'::text, 'abgemeldet'::text]))`,
    `"competition_results_event_reference_check" CHECK ("competition_id" IS NOT NULL OR NULLIF(TRIM(BOTH FROM "competition_name"), ''::text) IS NOT NULL)`,
    `"competition_results_summary_competition_check" CHECK ("result_type" <> 'summary'::text OR "competition_id" IS NOT NULL)`,
    `"participant_role" "text",`,
    `"created_by" "uuid" DEFAULT "auth"."uid"(),`,
    `"entry_id" "uuid" NOT NULL,`,
    `"athlete_profile_id" "uuid" NOT NULL,`,
    `"competition_entry_participants_athlete_profile_id_fkey" FOREIGN KEY ("athlete_profile_id") REFERENCES "public"."athleten_profile"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    `"competition_results_competition_id_fkey" FOREIGN KEY ("competition_id") REFERENCES "public"."competitions"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    `CREATE POLICY "competition_entry_participants_insert"`,
    `"created_by" = "auth"."uid"()`,
    `ALTER TABLE "public"."competition_entry_participants" ENABLE ROW LEVEL SECURITY`
  ]) {
    assert.ok(migration.includes(fragment), `Missing approved schema fragment: ${fragment}`);
  }
});
