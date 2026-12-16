import { expect, test } from "@playwright/test";
import { inspectReplaySources } from "../../scripts/staging/schema-replay.mjs";
import {
  APPROVED_STAGING_REF,
  assertStagingTarget
} from "../../scripts/staging/target.mjs";
import { assertSupabasePublicKey } from "../../scripts/staging/public-key.mjs";
import { installStagingProxy } from "./staging-proxy.mjs";

export const FIXTURE_COMPETITION_ID = "STAGING-002-E2E-COMPETITION";
export const FIXTURE_COMPETITION_NAME =
  "STAGING-002 Synthetic Workspace E2E";
const STORAGE_STATE_PATH = ".auth/staging-state.json";

function skipWithReason(reason) {
  console.log(reason);
  test.skip(true, reason);
}

export function requireStagingGates() {
  const env = process.env;
  if (!env.STAGING_SUPABASE_URL && !env.STAGING_SUPABASE_REF) {
    skipWithReason(
      "SKIP: staging URL/ref and authenticated-human gates are not configured."
    );
  }

  assertStagingTarget(
    env.STAGING_SUPABASE_URL,
    env.STAGING_SUPABASE_REF
  );

  if (env.STAGING_SUPABASE_ANON_KEY) {
    assertSupabasePublicKey(env.STAGING_SUPABASE_ANON_KEY);
  }

  const missing = [
    ["STAGING_SUPABASE_ANON_KEY", env.STAGING_SUPABASE_ANON_KEY],
    ["STAGING_E2E_EMAIL", env.STAGING_E2E_EMAIL],
    ["STAGING_E2E_PASSWORD", env.STAGING_E2E_PASSWORD]
  ]
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) {
    skipWithReason(
      `SKIP: missing staging credentials (${missing.join(", ")}); no production fallback is used.`
    );
  }
  if (env.STAGING_E2E_APPROVED !== "1") {
    skipWithReason(
      "BLOCKED: STAGING_E2E_APPROVED=1 human authorization is required."
    );
  }
  if (env.STAGING_SCHEMA_READY !== "1" || !inspectReplaySources().ready) {
    skipWithReason(
      "BLOCKED: approved workspace E2E schema replay is not ready."
    );
  }
  if (env.STAGING_FIXTURES_READY !== "1") {
    skipWithReason(
      "BLOCKED: the synthetic STAGING-002 fixture set is not provisioned."
    );
  }

  return {
    url: env.STAGING_SUPABASE_URL,
    ref: APPROVED_STAGING_REF,
    anonKey: env.STAGING_SUPABASE_ANON_KEY,
    email: env.STAGING_E2E_EMAIL,
    password: env.STAGING_E2E_PASSWORD
  };
}

export async function installSafeStagingNetwork(page, gates) {
  assertSupabasePublicKey(gates.anonKey);
  const localOrigin = new URL(
    test.info().project.use.baseURL
  ).origin;
  if (test.info().project.metadata.stagingProxy) {
    await installStagingProxy(page.context(), localOrigin, gates);
    return;
  }
  const stagingOrigin = new URL(gates.url).origin;

  await page.route("**/*", async route => {
    const requestUrl = new URL(route.request().url());
    if (
      requestUrl.origin === localOrigin ||
      requestUrl.origin === stagingOrigin
    ) {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.route("**/slzb-v3/config.js*", async route => {
    await route.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body:
        "window.SLZB_CONFIG = " +
        JSON.stringify({
          supabaseUrl: gates.url,
          supabaseAnonKey: gates.anonKey,
          appName: "SLZB-Erfolge staging E2E",
          version: "3.0"
        }) +
        ";"
    });
  });
}

export function collectStrictBrowserErrors(page) {
  const errors = [];
  page.on("pageerror", error => errors.push(`pageerror: ${error.message}`));
  page.on("console", message => {
    if (message.type() === "error") {
      errors.push(`console.error: ${message.text()}`);
    }
  });
  return () => {
    expect(
      errors,
      "pageerror and unexpected console.error must fail the test"
    ).toEqual([]);
  };
}

export async function openFixtureWorkspace(page, gates) {
  await installSafeStagingNetwork(page, gates);
  const assertNoBrowserErrors = collectStrictBrowserErrors(page);
  await page.goto("/slzb-v3/");
  await expect(page.locator("#app")).toBeVisible();
  await page.locator('.nav-item[data-page="veranstaltungen"]').click();

  const fixtureCard = page
    .locator(".competition-list-card")
    .filter({ hasText: FIXTURE_COMPETITION_NAME });
  await expect(fixtureCard).toBeVisible();
  await fixtureCard.click();
  await expect(
    page.locator(".modal-overlay h3", {
      hasText: "Veranstaltungsübersicht"
    })
  ).toBeVisible();
  await expect(
    page.locator(".modal-overlay")
  ).toContainText(FIXTURE_COMPETITION_NAME);
  assertNoBrowserErrors();
  return assertNoBrowserErrors;
}

export async function openWorkspaceArea(page, area, gates) {
  const assertNoBrowserErrors =
    await openFixtureWorkspace(page, gates);
  const actionButtons = {
    participants: "Teilnehmende verwalten",
    starts: "Starts verwalten",
    "result-new": "Ergebnis erfassen",
    "message-create": "Meldung erstellen",
    "message-new": "Sammelmeldung erstellen",
    messages: "Vorhandene Meldungen anzeigen",
    outputs: "Ausgaben öffnen"
  };
  if (!actionButtons[area]) throw new Error(`Unknown workspace area: ${area}`);
  await page.getByRole("button", {
    name: actionButtons[area],
    exact: true
  }).click();
  return assertNoBrowserErrors;
}

export async function assertWorkspaceReturned(page) {
  await expect(
    page.locator(".modal-overlay").filter({
      has: page.getByRole("heading", {
        name: /Veranstaltungsübersicht/
      })
    })
  ).toBeVisible();
  await expect(
    page.locator(".modal-overlay").filter({
      has: page.locator("[data-close-dashboard]")
    })
  ).toContainText(FIXTURE_COMPETITION_NAME);
}

export const stagingStorageStatePath = STORAGE_STATE_PATH;
