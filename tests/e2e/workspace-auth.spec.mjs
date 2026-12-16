import { expect, test } from "@playwright/test";
import {
  assertWorkspaceReturned,
  FIXTURE_COMPETITION_ID,
  FIXTURE_COMPETITION_NAME,
  openFixtureWorkspace,
  openWorkspaceArea,
  requireStagingGates
} from "./staging-helpers.mjs";

test("E2E-01 event opens the synthetic workspace", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openFixtureWorkspace(page, gates);
  await expect(page.locator(".modal-overlay")).toContainText("Teilnehmende");
  await expect(page.locator(".modal-overlay")).toContainText("Starts");
  await expect(page.locator(".modal-overlay")).toContainText("Ergebnisse");
  assertNoBrowserErrors();
});

test("E2E-02 workspace opens participants and returns", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openWorkspaceArea(page, "participants", gates);
  const participantsOverlay = page
    .locator(".modal-overlay")
    .filter({
      has: page.getByRole("heading", {
        name: "Teilnehmer",
        exact: true
      })
    });
  await expect(participantsOverlay).toBeVisible();
  await expect(participantsOverlay).toContainText(FIXTURE_COMPETITION_NAME);
  await expect(participantsOverlay).toContainText(
    "STAGING-002 Synthetic Athlete 01"
  );
  await participantsOverlay.getByRole("button", { name: "Schließen" }).click();
  await assertWorkspaceReturned(page);
  await expect(
    page.locator(".modal-overlay").filter({
      has: page.locator("[data-close-dashboard]")
    })
  ).toContainText(
    FIXTURE_COMPETITION_NAME
  );
  assertNoBrowserErrors();
});

test("E2E-03 workspace opens starts and returns", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openWorkspaceArea(page, "starts", gates);
  await expect(page.locator("#start-management-overlay")).toBeVisible();
  await expect(page.locator("#start-management-overlay")).toContainText(
    FIXTURE_COMPETITION_NAME
  );
  await page.locator("#start-management-close").click();
  await assertWorkspaceReturned(page);
  assertNoBrowserErrors();
});

test("E2E-04 workspace opens result entry and returns", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openWorkspaceArea(page, "result-new", gates);
  await expect(page.locator("#main-page")).toContainText(
    FIXTURE_COMPETITION_NAME
  );
  await page.getByRole("button", { name: "Zurück zur Veranstaltung" }).click();
  await assertWorkspaceReturned(page);
  assertNoBrowserErrors();
});

test("E2E-05 event message entry opens the shared type selection and returns", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openWorkspaceArea(page, "message-create", gates);
  const messagePage = page.locator("#main-page");
  await expect(messagePage).toContainText("Neue Meldung");
  await expect(messagePage).toContainText(
    "Veranstaltungskontext wird für diese Meldung erhalten."
  );
  await expect(messagePage).toContainText(
    "← Zurück zur Veranstaltung"
  );
  await expect(messagePage).toContainText(FIXTURE_COMPETITION_NAME);
  await page.locator(".meldungsart-card")
    .filter({ hasText: "Einzelerfolg" })
    .click();
  await expect(page.locator("#f-wettbewerb-id")).toHaveValue(
    FIXTURE_COMPETITION_ID
  );
  await page.getByRole("button", { name: "Zurück zur Veranstaltung" }).click();
  await assertWorkspaceReturned(page);
  assertNoBrowserErrors();
});

test("E2E-06 event keeps the existing bulk-report entry point", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openWorkspaceArea(page, "message-new", gates);
  const messagePage = page.locator("#main-page");
  await expect(messagePage).toContainText("Sammelmeldung");
  await expect(messagePage).toContainText(FIXTURE_COMPETITION_NAME);
  await page.getByRole("button", { name: "Zurück zur Veranstaltung" }).click();
  await assertWorkspaceReturned(page);
  assertNoBrowserErrors();
});

test("E2E-07 event message list filters by competition and returns", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openWorkspaceArea(page, "messages", gates);
  const messagePage = page.locator("#main-page");
  await expect(messagePage).toContainText("Meine Meldungen");
  await expect(messagePage).toContainText(FIXTURE_COMPETITION_NAME);
  await page.getByRole("button", { name: "Zurück zur Veranstaltung" }).click();
  await assertWorkspaceReturned(page);
  assertNoBrowserErrors();
});

test("E2E-08 workspace opens broadcast and returns", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors =
    await openWorkspaceArea(page, "outputs", gates);
  await expect(page.locator("#main-page")).toContainText(
    "Zurück zur Veranstaltung"
  );
  await page.getByRole("button", {
    name: "Zurück zur Veranstaltung"
  }).click();
  await expect(page.locator(".modal-overlay")).toContainText(
    "Veranstaltungsübersicht"
  );
  assertNoBrowserErrors();
});
