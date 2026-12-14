import { expect, test } from "@playwright/test";
import { installStagingProxy } from "./staging-proxy.mjs";
import { APPROVED_STAGING_REF, APPROVED_STAGING_URL } from "../../scripts/staging/target.mjs";

test("local browser uses the isolated staging proxy without service workers", async ({ page }) => {
  const local = "http://127.0.0.1:4174";
  await installStagingProxy(page.context(), local, {
    url: APPROVED_STAGING_URL,
    ref: APPROVED_STAGING_REF,
    anonKey: "sb_publishable_abcdefghijklmnopqrst"
  });
  await page.goto("/slzb-v3/");
  await expect(page.locator("#login-email")).toBeVisible();
  const urls = await page.evaluate(() => ({
    auth: String(Backend.client.authUrl),
    rest: String(Backend.client.rest.url),
    config: window.SLZB_CONFIG.supabaseUrl
  }));
  expect(urls.config).toBe(`${local}/__staging`);
  expect(urls.auth).toBe(`${local}/__staging/auth/v1`);
  expect(urls.rest).toBe(`${local}/__staging/rest/v1`);
  expect(page.context().serviceWorkers()).toHaveLength(0);
  expect(await page.evaluate(async () => {
    try {
      await fetch("https://example.com/");
      return "allowed";
    } catch {
      return "blocked";
    }
  })).toBe("blocked");
});
