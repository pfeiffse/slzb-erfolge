import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { inspectReplaySources } from "./schema-replay.mjs";
import {
  assertStagingDatabaseTarget,
  assertStagingTarget
} from "./target.mjs";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);
const fixtureRoot = path.join(root, "supabase/staging");
const fixtures = JSON.parse(
  fs.readFileSync(path.join(fixtureRoot, "fixtures.json"), "utf8")
);

export function inspectFixtureArtifacts() {
  const seed = fs.readFileSync(path.join(fixtureRoot, "seed.sql"), "utf8");
  const reset = fs.readFileSync(path.join(fixtureRoot, "reset.sql"), "utf8");
  const fixedIds = [
    ...fixtures.athletes.map(row => row.id),
    ...fixtures.competitionParticipants,
    ...fixtures.entries,
    ...fixtures.entryParticipants,
    ...fixtures.results,
    ...fixtures.resultParticipants
  ];
  const uniqueIds = new Set(fixedIds);

  if (!fixtures.syntheticOnly || !fixtures.fixedIdsAreNotProductionIds) {
    throw new Error("Fixture manifest must declare synthetic-only fixed IDs.");
  }
  if (uniqueIds.size !== fixedIds.length) {
    throw new Error("Fixture manifest contains duplicate fixed UUIDs.");
  }
  if (
    !seed.includes("'STAGING-002'") ||
    !seed.includes("ON CONFLICT (id) DO UPDATE") ||
    !reset.includes("STAGING-002") ||
    !reset.includes("WHERE id IN (")
  ) {
    throw new Error("Fixture SQL is missing its marker or idempotent guards.");
  }
  for (const id of fixedIds) {
    if (!seed.includes(id) || !reset.includes(id)) {
      throw new Error(`Fixture UUID ${id} is not bounded in seed and reset SQL.`);
    }
  }
  if (
    !reset.includes("IS DISTINCT FROM 'STAGING-002'") ||
    !seed.includes("IS DISTINCT FROM 'STAGING-002'") ||
    /CURRENT_DATE/i.test(seed)
  ) {
    throw new Error(
      "Seed/reset must use stable dates and strict marker comparisons."
    );
  }
  if (/DELETE\s+FROM\s+public\.\w+\s*;/i.test(reset)) {
    throw new Error("Unbounded fixture deletion is prohibited.");
  }
  return {
    fixedUuidCount: fixedIds.length,
    marker: fixtures.marker,
    seedPath: "supabase/staging/seed.sql",
    resetPath: "supabase/staging/reset.sql"
  };
}

export function fixtureWriteBlockReason(env, mode) {
  try {
    assertStagingTarget(
      env.STAGING_SUPABASE_URL,
      env.STAGING_SUPABASE_REF
    );
    assertStagingDatabaseTarget(
      env.STAGING_DATABASE_URL,
      env.STAGING_SUPABASE_REF
    );
  } catch (error) {
    return error.message;
  }

  if (env.STAGING_E2E_APPROVED !== "1") {
    return "STAGING_E2E_APPROVED=1 human approval gate is missing.";
  }
  if (env.STAGING_SCHEMA_READY !== "1") {
    return "STAGING_SCHEMA_READY=1 human schema-replay gate is missing.";
  }
  if (env.STAGING_FIXTURE_WRITE !== "I_UNDERSTAND_STAGING_MUTATION") {
    return "Explicit STAGING_FIXTURE_WRITE gate is missing.";
  }
  if (
    mode === "reset" &&
    env.STAGING_FIXTURE_RESET !== "I_APPROVE_STAGING_RESET"
  ) {
    return "Separate STAGING_FIXTURE_RESET approval is missing.";
  }
  if (!inspectReplaySources().ready) {
    return "Repository replay sources do not contain the complete workspace E2E schema.";
  }
  return null;
}

function runFixture(mode) {
  const reason = fixtureWriteBlockReason(process.env, mode);
  if (reason) {
    throw new Error(`BLOCKED: ${reason}`);
  }

  const database = assertStagingDatabaseTarget(
    process.env.STAGING_DATABASE_URL,
    process.env.STAGING_SUPABASE_REF
  );
  const sqlPath = path.join(
    fixtureRoot,
    mode === "seed" ? "seed.sql" : "reset.sql"
  );
  const env = {
    ...process.env,
    PGHOST: database.hostname,
    PGPORT: database.port || "5432",
    PGUSER: decodeURIComponent(database.username),
    PGPASSWORD: decodeURIComponent(database.password),
    PGDATABASE: database.pathname.slice(1),
    PGSSLMODE: "require",
    PGAPPNAME: `slzb-staging-${mode}-STAGING-002`
  };
  delete env.STAGING_DATABASE_URL;

  const result = spawnSync(
    "psql",
    [
      "--no-psqlrc",
      "--set=ON_ERROR_STOP=1",
      "--file",
      sqlPath
    ],
    {
      cwd: root,
      env,
      stdio: "inherit"
    }
  );
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`Fixture ${mode} failed with status ${result.status}.`);
  }
  console.log(
    `PASS: STAGING-002 ${mode} completed on approved staging target ${process.env.STAGING_SUPABASE_REF}.`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  try {
    const details = inspectFixtureArtifacts();
    if (args.includes("--check")) {
      console.log(
        `PASS: synthetic fixture safety checks (${details.fixedUuidCount} fixed synthetic UUIDs); no database access or mutation.`
      );
    } else if (args[0] === "seed" || args[0] === "reset") {
      runFixture(args[0]);
    } else {
      console.error(
        "Usage: node scripts/staging/fixtures.mjs --check | seed | reset"
      );
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
