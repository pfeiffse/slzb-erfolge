import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const APPROVED_STAGING_URL =
  "https://mvowwpuitmtnvqvbknhm.supabase.co";
export const APPROVED_STAGING_REF = "mvowwpuitmtnvqvbknhm";
export const APPROVED_STAGING_DB_HOST =
  `db.${APPROVED_STAGING_REF}.supabase.co`;

export function assertStagingTarget(urlValue, refValue) {
  if (typeof urlValue !== "string" || typeof refValue !== "string") {
    throw new Error("Staging URL and project ref are both required.");
  }

  const url = new URL(urlValue);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash ||
    !["", "/"].includes(url.pathname) ||
    url.origin !== APPROVED_STAGING_URL
  ) {
    throw new Error("Target URL is not the approved staging Supabase URL.");
  }

  if (
    refValue !== APPROVED_STAGING_REF ||
    url.hostname !== `${refValue}.supabase.co`
  ) {
    throw new Error("Project ref does not match the approved staging target.");
  }

  return {
    url: APPROVED_STAGING_URL,
    ref: APPROVED_STAGING_REF
  };
}

export function assertStagingDatabaseTarget(databaseUrl, refValue) {
  assertStagingTarget(
    `https://${refValue}.supabase.co`,
    refValue
  );
  if (typeof databaseUrl !== "string" || !databaseUrl) {
    throw new Error("STAGING_DATABASE_URL is required for fixture writes.");
  }

  const parsed = new URL(databaseUrl);
  if (!["postgres:", "postgresql:"].includes(parsed.protocol)) {
    throw new Error("Staging database URL must use PostgreSQL.");
  }
  if (
    parsed.hostname !== APPROVED_STAGING_DB_HOST ||
    parsed.pathname !== "/postgres" ||
    parsed.searchParams.get("sslmode") !== "require" ||
    [...parsed.searchParams.keys()].some(key => key !== "sslmode") ||
    (parsed.port && parsed.port !== "5432") ||
    parsed.hash
  ) {
    throw new Error("Database connection does not identify approved staging.");
  }
  if (!parsed.username || !parsed.password) {
    throw new Error("Staging database connection credentials are incomplete.");
  }

  return parsed;
}

function selfTest() {
  assert.deepEqual(
    assertStagingTarget(
      APPROVED_STAGING_URL,
      APPROVED_STAGING_REF
    ),
    {
      url: APPROVED_STAGING_URL,
      ref: APPROVED_STAGING_REF
    }
  );
  assertStagingTarget(
    `${APPROVED_STAGING_URL}/`,
    APPROVED_STAGING_REF
  );

  for (const [url, ref] of [
    ["https://other-project.supabase.co", "other-project"],
    ["http://mvowwpuitmtnvqvbknhm.supabase.co", APPROVED_STAGING_REF],
    [APPROVED_STAGING_URL, "other-ref"],
    [`${APPROVED_STAGING_URL}/path`, APPROVED_STAGING_REF],
    [`${APPROVED_STAGING_URL}?query=1`, APPROVED_STAGING_REF],
    [`${APPROVED_STAGING_URL}#fragment`, APPROVED_STAGING_REF]
  ]) {
    assert.throws(() => assertStagingTarget(url, ref));
  }

  console.log("PASS: staging target validation self-test (no network access)");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--self-test")) {
    selfTest();
  } else if (process.argv.includes("--env")) {
    try {
      assertStagingTarget(
        process.env.STAGING_SUPABASE_URL,
        process.env.STAGING_SUPABASE_REF
      );
      console.log(
        `PASS: approved staging target ${APPROVED_STAGING_REF} (no connection attempted)`
      );
    } catch (error) {
      console.error(`BLOCKED: ${error.message}`);
      process.exitCode = 1;
    }
  } else if (process.argv.includes("--env-or-skip")) {
    const { STAGING_SUPABASE_URL: url, STAGING_SUPABASE_REF: ref } =
      process.env;
    if (!url && !ref) {
      console.log(
        "BLOCKED: staging URL/ref are not configured; no network connection attempted."
      );
    } else {
      try {
        assertStagingTarget(url, ref);
        console.log(
          `PASS: approved staging target ${APPROVED_STAGING_REF} (no connection attempted)`
        );
      } catch (error) {
        console.error(`BLOCKED: ${error.message}`);
        process.exitCode = 1;
      }
    }
  } else {
    const urlIndex = process.argv.indexOf("--url");
    const refIndex = process.argv.indexOf("--ref");
    if (urlIndex < 0 || refIndex < 0) {
      console.error(
        "Usage: node scripts/staging/target.mjs --url <url> --ref <project-ref> | --env | --env-or-skip | --self-test"
      );
      process.exitCode = 2;
    } else {
      try {
        const target = assertStagingTarget(
          process.argv[urlIndex + 1],
          process.argv[refIndex + 1]
        );
        console.log(
          `PASS: approved staging target ${target.ref} (no connection attempted)`
        );
      } catch (error) {
        console.error(`BLOCKED: ${error.message}`);
        process.exitCode = 1;
      }
    }
  }
}
