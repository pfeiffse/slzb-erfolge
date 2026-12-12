import assert from "node:assert/strict";
import test from "node:test";
import {
  APPROVED_STAGING_DB_HOST,
  APPROVED_STAGING_REF,
  APPROVED_STAGING_URL,
  assertStagingDatabaseTarget,
  assertStagingTarget
} from "./target.mjs";

test("only the exact approved HTTPS project is accepted", () => {
  assert.equal(
    assertStagingTarget(
      APPROVED_STAGING_URL,
      APPROVED_STAGING_REF
    ).ref,
    APPROVED_STAGING_REF
  );

  for (const target of [
    ["https://other-project.supabase.co", "other-project"],
    ["http://mvowwpuitmtnvqvbknhm.supabase.co", APPROVED_STAGING_REF],
    [APPROVED_STAGING_URL, "wrong-ref"],
    [`${APPROVED_STAGING_URL}/path`, APPROVED_STAGING_REF],
    [`${APPROVED_STAGING_URL}?x=1`, APPROVED_STAGING_REF]
  ]) {
    assert.throws(() => assertStagingTarget(...target));
  }
});

test("direct database target requires exact staging host and TLS", () => {
  const valid =
    `postgresql://postgres:example@${APPROVED_STAGING_DB_HOST}/postgres?sslmode=require`;
  assert.equal(
    assertStagingDatabaseTarget(valid, APPROVED_STAGING_REF).hostname,
    APPROVED_STAGING_DB_HOST
  );
  assert.throws(() =>
    assertStagingDatabaseTarget(
      "postgresql://postgres:example@db.other-project.supabase.co/postgres?sslmode=require",
      APPROVED_STAGING_REF
    )
  );
  assert.throws(() =>
    assertStagingDatabaseTarget(
      `postgresql://postgres:example@${APPROVED_STAGING_DB_HOST}/postgres`,
      APPROVED_STAGING_REF
    )
  );
});
