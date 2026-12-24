import { expect, test } from "@playwright/test";

test("production service-worker scope and app-shell cache are preserved", async ({ page }) => {
  await page.goto("/slzb-erfolge/slzb-v3/index.html", { waitUntil: "domcontentloaded" });
  await expect.poll(() => page.evaluate(() =>
    Boolean(navigator.serviceWorker?.controller)
  ), { timeout: 15000 }).toBe(true);

  const workerState = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const cacheNames = await caches.keys();
    const appShellName = cacheNames.find(name =>
      name.startsWith("slzb-erfolge-v3-") && !name.endsWith("-vp")
    );
    const cachedUrls = appShellName
      ? (await caches.open(appShellName)).keys().then(requests =>
        requests.map(request => new URL(request.url).pathname)
      )
      : [];
    return {
      scope: registration.scope,
      scriptUrl: registration.active?.scriptURL || "",
      appShellName: appShellName || null,
      cachedUrls: await cachedUrls
    };
  });

  expect(workerState.scope).toBe(`${new URL("/", page.url()).origin}/slzb-erfolge/slzb-v3/`);
  expect(workerState.scriptUrl).toBe(`${new URL("/", page.url()).origin}/slzb-erfolge/slzb-v3/sw.js`);
  expect(workerState.appShellName).not.toBeNull();
  expect(workerState.cachedUrls).toContain("/slzb-erfolge/slzb-v3/index.html");
  expect(workerState.cachedUrls).toContain("/slzb-erfolge/slzb-v3/slzb-logo.png");
});
