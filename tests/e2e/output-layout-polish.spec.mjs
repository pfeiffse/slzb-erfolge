import { expect, test } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("social, reel and A3 output layouts render without clipping", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1587, height: 1123 });
  await page.goto("/tests/e2e/blank.html");
  for (const script of [
    "slzb-v3/poster.js",
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/output/a3-print-renderer.js",
    "slzb-v3/features/output/a3-layout-renderers.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  const assets = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1200;
    const context = canvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#0b63ce");
    gradient.addColorStop(0.52, "#e2001a");
    gradient.addColorStop(1, "#e3b23c");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "rgba(255,255,255,.55)";
    for (let index = 0; index < 7; index += 1) {
      context.beginPath();
      context.arc(130 + index * 100, 280 + (index % 2) * 90, 48, 0, Math.PI * 2);
      context.fill();
    }
    const photo = canvas.toDataURL("image/png");
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "#003366";
    context.fillRect(0, 0, 320, 120);
    context.fillStyle = "#fff";
    context.font = "bold 72px Arial";
    context.fillText("SLZB", 24, 88);
    const logo = new Image();
    logo.src = canvas.toDataURL("image/png");
    await logo.decode();
    _slzbLogo = logo;
    window._slzbLogo = logo;
    window.SLZB_DB = { getSportart: () => null };
    window.ladeMontserrat = async () => {};
    window.ladeLogo = async () => logo;
    return { photo };
  });
  const rows = Array.from({ length: 7 }, (_, index) => ({
    id: `visual-${index + 1}`,
    competition_id: "visual-event",
    result_type: "individual",
    event_date: "2026-12-10",
    discipline: `${100 + index * 100} m`,
    round: "Finale",
    placement: index + 1,
    result_text: `${12 + index},34 s`,
    status: "bestaetigt",
    source_data: { _import: { category: "U18", result_status: "OK" } },
    participants: [{
      athlete_profile_id: `profile-${index + 1}`,
      position: 1,
      profile: { id: `profile-${index + 1}`, name: "Lena Neumann" }
    }]
  }));
  const competition = {
    id: "visual-event",
    name: "Berliner Meisterschaft",
    location: "Berlin",
    starts_on: "2026-12-10",
    ends_on: "2026-12-11"
  };
  const makeStory = (resultIds, format, names, motion = false, photo = false) => ({
    storyType: resultIds.length === 1 ? "single-result" : "selected-event-results",
    resultIds,
    format,
    theme: "slzb-default",
    media: { mode: "auto" },
    motion: { enabled: motion },
    names,
    photo
  });
  const createViewModel = async (definition, selectedRows, profileMediaById = {}) =>
    page.evaluate(({ definition, selectedRows, profileMediaById, competition }) =>
      window.createSportsStoryViewModel(
        definition,
        selectedRows,
        competition,
        { approvedProfileMediaById: profileMediaById }
      ),
    { definition, selectedRows, profileMediaById, competition });
  const renderFeed = async (name, filename, photo) => {
    const currentRows = [{
      ...rows[0],
      participants: [{
        ...rows[0].participants[0],
        profile: { ...rows[0].participants[0].profile, name }
      }]
    }];
    const story = await createViewModel(
      makeStory([currentRows[0].id], "feed-4x5", [name], false, photo),
      currentRows,
      photo ? { "profile-1": assets.photo } : {}
    );
    await page.evaluate(async viewModel => {
      const canvas = document.createElement("canvas");
      document.body.replaceChildren(canvas);
      await window.renderSportsStoryFeed(canvas, viewModel);
    }, story);
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveJSProperty("width", 1080);
    await expect(canvas).toHaveJSProperty("height", 1350);
    await canvas.screenshot({ path: testInfo.outputPath(filename) });
  };

  await renderFeed("Katherine Alexandria Champion von Hohenstein-Wittgenstein", "social-4x5-long.png", true);
  await renderFeed("Lena Neumann", "social-4x5-normal.png", false);

  for (const [filename, withPhoto] of [
    ["a3-fullbleed-canvas-photo.png", true],
    ["a3-fullbleed-canvas-no-photo.png", false]
  ]) {
    await page.evaluate(async ({ withPhoto, photo }) => {
      const canvas = document.createElement("canvas");
      canvas.id = "a3-fullbleed";
      document.body.replaceChildren(canvas);
      await window.zeichneA3Vollbild(canvas.id, {
        bilder: withPhoto ? [{ signedUrl: photo }] : [],
        sportartText: "100 M",
        platzierung: 1,
        medaille: "gold",
        titel: "Lena Neumann",
        beteiligte: [{ anzeigename: "Lena Neumann" }],
        ergebnisWert: "12,34",
        ergebnisEinheit: "s",
        ergebnisText: "12,34 s",
        wettbewerbText: "Berliner Meisterschaft",
        datum: "2026-12-10",
        datumBis: "2026-12-11"
      });
    }, { withPhoto, photo: assets.photo });
    const canvas = page.locator("#a3-fullbleed");
    await expect(canvas).toHaveJSProperty("width", 1587);
    await expect(canvas).toHaveJSProperty("height", 1123);
    await canvas.screenshot({ path: testInfo.outputPath(filename) });
  }

  const reelStory = await createViewModel(
    makeStory([rows[0].id], "reel-9x16", [], true, true),
    rows.slice(0, 1),
    { "profile-1": assets.photo }
  );
  const reelHtml = await page.evaluate(viewModel =>
    window.createSportsStoryScreenHtml(viewModel),
  reelStory);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await page.setContent(reelHtml);
  await page.locator('.scene[data-phase="result-0"]').evaluate(scene => {
    document.querySelectorAll(".scene").forEach(item => item.classList.remove("active"));
    scene.classList.add("active");
  });
  await expect(page.locator(".format-reel .brand")).toBeHidden();
  await expect(page.locator(".format-reel .story-label")).toBeHidden();
  await expect(page.locator(".format-reel .result-photo")).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(page.locator(".format-reel .scene.active .result-card .names")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: testInfo.outputPath("reel-9x16-photo.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".format-reel .scene.active .result-card .names")).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  const noPhotoStory = await createViewModel(
    makeStory([rows[0].id], "reel-9x16", [], true, false),
    rows.slice(0, 1)
  );
  const noPhotoHtml = await page.evaluate(viewModel =>
    window.createSportsStoryScreenHtml(viewModel),
  noPhotoStory);
  const noPhotoPage = await page.context().newPage();
  await noPhotoPage.setViewportSize({ width: 1080, height: 1920 });
  await noPhotoPage.setContent(noPhotoHtml);
  await noPhotoPage.locator('.scene[data-phase="result-0"]').evaluate(scene => {
    document.querySelectorAll(".scene").forEach(item => item.classList.remove("active"));
    scene.classList.add("active");
  });
  await expect(noPhotoPage.locator(".format-reel .result-photo")).toHaveCount(0);
  await expect(noPhotoPage.locator(".format-reel .result-card")).toBeVisible();
  await noPhotoPage.waitForTimeout(1200);
  await expect(noPhotoPage.locator(".format-reel .scene.active .result-card .names")).toHaveCSS("opacity", "1");
  await noPhotoPage.screenshot({ path: testInfo.outputPath("reel-9x16-no-photo.png") });
  await noPhotoPage.close();

  await page.setViewportSize({ width: 1587, height: 1123 });
  const makeA3 = async (selectedRows, profileMediaById = {}) => {
    const story = await createViewModel(
      makeStory(selectedRows.map(row => row.id), "print-a3-landscape", []),
      selectedRows,
      profileMediaById
    );
    return page.evaluate(viewModel => window.createSportsStoryPrintHtml(viewModel), story);
  };
  const withPhotoHtml = await makeA3(rows.slice(0, 1), { "profile-1": assets.photo });
  await page.setContent(withPhotoHtml);
  await expect(page.locator(".story-sheet")).toHaveCount(1);
  await expect(page.locator(".sheet-photo")).toHaveCount(1);
  await expect(page.locator(".story-result .names")).toContainText("Lena Neumann");
  await page.screenshot({ path: testInfo.outputPath("a3-landscape-photo.png") });

  const withoutPhotoHtml = await makeA3(rows.slice(0, 1));
  await page.setContent(withoutPhotoHtml);
  await expect(page.locator(".story-sheet")).toHaveCount(1);
  await expect(page.locator(".sheet-photo")).toHaveCount(0);
  await expect(page.locator(".a3-header")).toBeVisible();
  await expect(page.locator(".a3-header-art")).toHaveCount(1);
  await expect(page.locator(".footer")).toContainText("Berliner Meisterschaft");
  await page.screenshot({ path: testInfo.outputPath("a3-landscape-no-photo.png") });

  const multiResultHtml = await makeA3(rows.slice(0, 3), { "profile-1": assets.photo });
  await page.setContent(multiResultHtml);
  await expect(page.locator(".story-sheet")).toHaveCount(1);
  await expect(page.locator(".story-result")).toHaveCount(3);
  await expect(page.locator(".story-grid")).toContainText("12,34 s");
  await expect(page.locator(".story-grid")).toContainText("14,34 s");
  await page.screenshot({ path: testInfo.outputPath("a3-landscape-multiple-results.png") });
});
