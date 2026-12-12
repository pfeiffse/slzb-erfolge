import assert from "node:assert/strict";
import test from "node:test";
import {
  fixtureWriteBlockReason,
  inspectFixtureArtifacts
} from "./fixtures.mjs";
import {
  APPROVED_STAGING_DB_HOST,
  APPROVED_STAGING_REF,
  APPROVED_STAGING_URL
} from "./target.mjs";

test("fixture manifest and SQL are synthetic, fixed, idempotent and bounded", () => {
  const result = inspectFixtureArtifacts();
  assert.equal(result.marker, "STAGING-002");
  assert.equal(result.fixedUuidCount, 26);
});

test("fixture writes fail closed without every target and human gate", () => {
  assert.match(
    fixtureWriteBlockReason({}, "seed"),
    /URL and project ref are both required/
  );

  const env = {
    STAGING_SUPABASE_URL: APPROVED_STAGING_URL,
    STAGING_SUPABASE_REF: APPROVED_STAGING_REF,
    STAGING_DATABASE_URL:
      `postgresql://postgres:example@${APPROVED_STAGING_DB_HOST}/postgres?sslmode=require`
  };
  assert.match(
    fixtureWriteBlockReason(env, "seed"),
    /human approval gate/
  );
  env.STAGING_E2E_APPROVED = "1";
  assert.match(
    fixtureWriteBlockReason(env, "seed"),
    /schema-replay gate/
  );
  env.STAGING_SCHEMA_READY = "1";
  env.STAGING_FIXTURE_WRITE = "I_UNDERSTAND_STAGING_MUTATION";
  assert.match(
    fixtureWriteBlockReason(env, "seed"),
    /complete workspace E2E schema/
  );
  assert.match(
    fixtureWriteBlockReason(
      {
        ...env,
        STAGING_SUPABASE_URL: "https://other-project.supabase.co",
        STAGING_SUPABASE_REF: "other-project"
      },
      "seed"
    ),
    /approved staging Supabase URL/
  );
});
