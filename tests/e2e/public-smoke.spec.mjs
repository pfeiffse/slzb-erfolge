import { expect, test } from "@playwright/test";

test("public entry redirects to the app login shell without credentials", async ({ page }) => {
  await page.route("**/*", async route => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.origin === "http://127.0.0.1:4173") {
      await route.continue();
    } else {
      await route.abort();
    }
  });

  await page.goto("/");

  await expect(page).toHaveURL(/\/slzb-v3\/$/);
  await expect(page).toHaveTitle("SLZB-Erfolge");
  await expect(page.locator("#login-email")).toBeVisible();
  await expect(page.locator("#login-passwort")).toBeVisible();
});
