import fs from "node:fs/promises";
import path from "node:path";
import { test, expect } from "@playwright/test";
import {
  collectStrictBrowserErrors,
  installSafeStagingNetwork,
  requireStagingGates,
  stagingStorageStatePath
} from "./staging-helpers.mjs";

test("staging-only trainer authentication setup", async ({ page }) => {
  const gates = requireStagingGates();
  const assertNoBrowserErrors = collectStrictBrowserErrors(page);
  await installSafeStagingNetwork(page, gates);
  await page.goto("/slzb-v3/");
  await expect(page.locator("#login-email")).toBeVisible();
  await page.locator("#login-email").fill(gates.email);
  await page.locator("#login-passwort").fill(gates.password);
  await page.locator("#login-btn").click();
  await expect(page.locator("#app")).toBeVisible();
  await expect(page.locator("#login-screen")).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => Auth.rolle()))
    .toBe("trainer");
  assertNoBrowserErrors();

  const storageStatePath = path.resolve(stagingStorageStatePath);
  await fs.mkdir(path.dirname(storageStatePath), { recursive: true });
  await page.context().storageState({ path: storageStatePath });
  console.log(
    `PASS: staging-only authenticated browser state stored at ${stagingStorageStatePath}`
  );
});
