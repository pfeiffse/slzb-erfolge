import { expect, test } from "@playwright/test";
import { loadScriptsOnce } from "../../scripts/diagnostics/windows-e2e-helpers.mjs";

test("diagnostic loader skips duplicate cache-busted scripts and captures probe failures", async ({ page }, testInfo) => {
  const events = {
    console: [],
    pageErrors: [],
    requestFailures: [],
    httpErrors: []
  };
  page.on("console", message => {
    if (message.type() === "error") events.console.push(message.text());
  });
  page.on("pageerror", error => events.pageErrors.push(error.message));
  page.on("requestfailed", request => events.requestFailures.push(request.url()));
  page.on("response", response => {
    if (response.status() >= 400) events.httpErrors.push(response.url());
  });

  await page.goto("/tests/e2e/blank.html");
  const declarationModules = [
    "slzb-v3/features/media/image-crop.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js"
  ];
  for (const [index, script] of declarationModules.entries()) {
    await page.addScriptTag({ url: `/${script}?v=diagnostic-${index}` });
  }
  const alreadyLoaded = await loadScriptsOnce(page, declarationModules);
  expect(alreadyLoaded).toEqual({ loaded: [], skipped: declarationModules });
  expect(await page.evaluate(() => [
    typeof OUTPUT_BILD_CROP_FORMATS,
    typeof PODIUM_FORMATS,
    typeof SPORTS_STORY_PAGE_CAPACITIES
  ])).toEqual(["object", "object", "object"]);
  expect(events.pageErrors).toEqual([]);

  await page.goto("/tests/e2e/blank.html");
  const result = await loadScriptsOnce(page, [
    ...declarationModules,
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js"
  ]);
  expect(result.loaded).toEqual(declarationModules);
  expect(result.skipped).toEqual(declarationModules.slice(1));
  expect(events.pageErrors).toEqual([]);
  expect(await page.evaluate(() => typeof window.OUTPUT_BILD_CROP_FORMATS)).toBe("object");

  await page.evaluate(() => {
    const image = new Image();
    image.src = "/slzb-v3/__diagnostic-missing-image__.png";
    document.body.append(image);
  });
  await expect.poll(() => events.httpErrors.length).toBeGreaterThan(0);
  await expect.poll(() => events.console.length).toBeGreaterThan(0);

  await expect(loadScriptsOnce(page, [
    "slzb-v3/__diagnostic-missing-script__.js"
  ])).rejects.toThrow();
  expect(events.httpErrors.some(url => url.includes("__diagnostic-missing-script__.js"))).toBe(true);

  await page.route("**/__diagnostic-network-failure__", route => route.abort());
  await page.evaluate(() => {
    const image = new Image();
    image.src = "/slzb-v3/__diagnostic-network-failure__";
    document.body.append(image);
  });
  await expect.poll(() => events.requestFailures.length).toBeGreaterThan(0);

  await page.evaluate(() => setTimeout(() => {
    throw new Error("diagnostic self-test page error");
  }, 0));
  await expect.poll(() => events.pageErrors).toContain("diagnostic self-test page error");

  await testInfo.attach("diagnostic-selftest-events", {
    body: JSON.stringify(events, null, 2),
    contentType: "application/json"
  });
});

test("diagnostic manifest probe sends through a valid parent iframe handshake", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  const result = await page.evaluate(() => new Promise(resolve => {
    const manifestId = "windows-diagnostic-synthetic";
    const frame = document.createElement("iframe");
    const timeout = setTimeout(() => resolve({ type: "timeout" }), 5000);
    const onMessage = event => {
      if (event.origin !== location.origin ||
          event.source !== frame.contentWindow ||
          event.data?.manifestId !== manifestId) return;
      if (event.data.type === "slzb-broadcast-ready") {
        frame.contentWindow.postMessage({
          type: "slzb-broadcast-manifest",
          manifestId,
          payload: {
            manifest: {
              mode: "program",
              competition: { id: "diagnostic", name: "Diagnostic event" },
              entries: [{
                discipline: "500 m",
                athlete_name: "Diagnostic athlete"
              }]
            },
            images: []
          }
        }, location.origin);
      } else if (
        event.data.type === "slzb-broadcast-accepted" ||
        event.data.type === "slzb-broadcast-rejected"
      ) {
        clearTimeout(timeout);
        window.removeEventListener("message", onMessage);
        resolve({ type: event.data.type, manifestId });
      }
    };
    window.addEventListener("message", onMessage);
    frame.src = `/slzb-v3/sports-broadcast.html?mode=manifest&transport=message&manifestId=${manifestId}`;
    document.body.append(frame);
  }));

  expect(result).toEqual({
    type: "slzb-broadcast-accepted",
    manifestId: "windows-diagnostic-synthetic"
  });
  await expect(page.frameLocator("iframe").locator("#root")).toContainText("500 m");
});
