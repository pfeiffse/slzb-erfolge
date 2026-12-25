import { expect, test } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("recovered A3 and Social renderers wrap multi-results and preserve single-result pixels", async ({ page }, testInfo) => {
  const baseCommit = "ab1e779a28d2717832a6dc72c1f52cdc6c47973e";
  const baseSources = [
    "slzb-v3/poster.js",
    "slzb-v3/features/output/a3-print-renderer.js",
    "slzb-v3/features/output/a3-layout-renderers.js",
    "slzb-v3/features/output/social-poster-renderer.js"
  ].map(file => execFileSync("git", ["show", `${baseCommit}:${file}`], {
    cwd: root,
    encoding: "utf8"
  }));
  const initialize = async (targetPage, sources) => {
    await targetPage.goto("/tests/e2e/blank.html");
    for (const source of sources) {
      if (typeof source === "string" && source.includes("function ")) {
        await targetPage.addScriptTag({ content: source });
      } else {
        await targetPage.addScriptTag({ path: path.join(root, source) });
      }
    }
    await targetPage.evaluate(() => {
      window.SLZB_DB = { getSportart: () => null };
      window.ladeMontserrat = async () => {};
      window.ladeLogo = async () => null;
      window.zeigeDatenschutzAusgabeSperre = async () => true;
    });
  };
  const renderSingle = async targetPage => targetPage.evaluate(async () => {
    const photoCanvas = document.createElement("canvas");
    photoCanvas.width = 320;
    photoCanvas.height = 240;
    const photoContext = photoCanvas.getContext("2d");
    photoContext.fillStyle = "#003366";
    photoContext.fillRect(0, 0, 160, 240);
    photoContext.fillStyle = "#e2001a";
    photoContext.fillRect(160, 0, 160, 240);
    const entity = {
      bilder: [{ signedUrl: photoCanvas.toDataURL("image/png") }],
      sportartText: "Eisschnelllauf",
      disziplin: "500 m",
      platzierung: 1,
      medaille: "Gold",
      titel: "Alexandra Sauer",
      beteiligte: [{ anzeigename: "Alexandra Sauer" }],
      ergebnisWert: "39,15",
      ergebnisEinheit: "s",
      ergebnisText: "39,15 s",
      wettbewerbText: "Berliner Meisterschaft",
      datum: "2026-12-10"
    };
    const a3 = document.createElement("canvas");
    a3.id = "single-a3";
    document.body.replaceChildren(a3);
    await zeichneA3Vollbild(a3.id, entity);
    const a3Hash = await crypto.subtle.digest(
      "SHA-256",
      a3.getContext("2d").getImageData(0, 0, a3.width, a3.height).data
    );
    const a3Pixels = [...new Uint8Array(a3Hash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
    const social = document.createElement("canvas");
    social.id = "single-social";
    document.body.appendChild(social);
    await zeichneSocialFormat(social.id, entity, "beitrag");
    const socialHash = await crypto.subtle.digest(
      "SHA-256",
      social.getContext("2d").getImageData(0, 0, social.width, social.height).data
    );
    const socialPixels = [...new Uint8Array(socialHash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
    return { a3Pixels, socialPixels };
  });

  const baselinePage = await page.context().newPage();
  await initialize(baselinePage, baseSources);
  const baselineHashes = await renderSingle(baselinePage);
  await baselinePage.locator("#single-a3").screenshot({
    path: testInfo.outputPath("a3-single-baseline.png")
  });
  await baselinePage.locator("#single-social").screenshot({
    path: testInfo.outputPath("social-single-baseline.png")
  });
  await initialize(page, [
    "slzb-v3/poster.js",
    "slzb-v3/features/output/a3-print-renderer.js",
    "slzb-v3/features/output/a3-layout-renderers.js",
    "slzb-v3/features/output/social-poster-renderer.js"
  ]);
  const targetHashes = await renderSingle(page);
  expect(targetHashes).toEqual(baselineHashes);
  await page.locator("#single-a3").screenshot({
    path: testInfo.outputPath("a3-single-target.png")
  });
  await page.locator("#single-social").screenshot({
    path: testInfo.outputPath("social-single-target.png")
  });
  await baselinePage.close();

  for (const withPhoto of [false, true]) {
    for (const resultCount of [2, 3, 4]) {
      const output = await page.evaluate(async ({ withPhoto, resultCount }) => {
      const photoCanvas = document.createElement("canvas");
      photoCanvas.width = 320;
      photoCanvas.height = 240;
      const photoContext = photoCanvas.getContext("2d");
      photoContext.fillStyle = "#003366";
      photoContext.fillRect(0, 0, 160, 240);
      photoContext.fillStyle = "#e2001a";
      photoContext.fillRect(160, 0, 160, 240);
      const photo = photoCanvas.toDataURL("image/png");
      const entity = {
        bilder: withPhoto ? [{ signedUrl: photo }] : [],
        sportartText: "Eisschnelllauf",
        disziplin: "Individueller Mehrkampf mit sehr langer Disziplinbezeichnung",
        titel: "Alexandra Sauer",
        beteiligte: [{ anzeigename: "Alexandra Sauer" }],
        ergebnisText: [
          "Platz 1: 500 m Eisschnelllauf · 39,15 s",
          "Platz 2: 1000 m Eisschnelllauf · 1:18,42 min",
          "Platz 3: Individueller Mehrkampf · 184,275 Punkte",
          "Platz 4: Langstrecken-Gesamtwertung der Berlin-Brandenburgischen Meisterschaften über alle Qualifikationsrunden · 12:04,88 min"
        ].slice(0, resultCount).join(" | "),
        wettbewerbText: "Berliner Meisterschaft"
        };
      const results = [];
      window.__recoveryScreenshots = {};
      for (const [id, draw] of [
        ["multi-a3", () => zeichneA3Vollbild("multi-a3", entity)],
        ["multi-social", () => zeichneSocialFormat("multi-social", entity, "beitrag")]
      ]) {
        const canvas = document.createElement("canvas");
        canvas.id = id;
        document.body.replaceChildren(canvas);
        const drawnText = [];
        const context = canvas.getContext("2d");
        const fillText = context.fillText.bind(context);
        context.fillText = (text, ...args) => {
          drawnText.push({ text: String(text), font: context.font });
          return fillText(text, ...args);
        };
        await draw();
        results.push({
          id,
          width: canvas.width,
          height: canvas.height,
          text: drawnText.map(item => item.text).join(" "),
          resultFonts: drawnText
            .filter(item => /Platz [1-4]|Eisschnelllauf|Mehrkampf|Gesamtwertung/.test(item.text))
            .map(item => item.font)
        });
        window.__recoveryScreenshots[id] = canvas.toDataURL("image/png");
      }
      return results;
      }, { withPhoto, resultCount });
      const a3 = output.find(item => item.id === "multi-a3");
      const social = output.find(item => item.id === "multi-social");
      expect([a3.width, a3.height]).toEqual([1587, 1123]);
      expect([social.width, social.height]).toEqual([1080, 1350]);
      for (const result of [a3, social]) {
        const drawnText = result.text.toLocaleLowerCase("de");
        for (const required of ["platz 1", `platz ${resultCount}`, "mehrkampf"]) {
          expect(drawnText).toContain(required);
        }
        if (resultCount === 4) expect(drawnText).toContain("gesamtwertung");
      expect(result.resultFonts.length).toBeGreaterThan(0);
      const fontSizes = result.resultFonts
        .map(font => Number(font.match(/(\d+)px/)?.[1] || 0))
        .filter(Boolean);
      expect(Math.min(...fontSizes)).toBeGreaterThanOrEqual(result.id === "multi-a3" ? 20 : 18);
      }
      if (resultCount === 4) {
        for (const { id } of output) {
          const screenshotId = `${id}-screenshot`;
          await page.evaluate(async ({ canvasId, screenshotId }) => {
            const image = document.createElement("img");
            image.id = screenshotId;
            image.src = window.__recoveryScreenshots[canvasId];
            await image.decode();
            document.body.appendChild(image);
          }, { canvasId: id, screenshotId });
          await page.locator(`#${screenshotId}`).screenshot({
            path: testInfo.outputPath(`${id}-${withPhoto ? "photo" : "no-photo"}.png`)
          });
        }
      }
    }
  }
});

test("social, reel and A3 output layouts render without clipping", async ({ page }, testInfo) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1587, height: 1123 });
  await page.goto("/tests/e2e/blank.html");
  for (const script of [
    "slzb-v3/poster.js",
    "slzb-v3/features/media/image-crop.js",
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/output/a3-print-renderer.js",
    "slzb-v3/features/output/a3-layout-renderers.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/athletes/athlete-renderers.js",
    "slzb-v3/features/output/social-poster-renderer.js",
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
    window.zeigeDatenschutzAusgabeSperre = async () => true;
    const response = await fetch("/slzb-v3/slzb-logo.png");
    if (!response.ok) throw new Error("SLZB logo could not be loaded");
    const logoData = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      response.blob().then(blob => reader.readAsDataURL(blob), reject);
    });

    return { photo, logoData };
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
      canvas.id = "social-preview";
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
  await expect(page.locator(".reference-result .result-photo")).toHaveCount(1);
  await page.waitForTimeout(1200);
  await expect(page.locator(".scene.active .reference-names")).toHaveCSS("opacity", "1");
  await page.screenshot({ path: testInfo.outputPath("reel-9x16-photo.png") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".scene.active .reference-names")).toHaveCSS("animation-name", "none");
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
  await expect(noPhotoPage.locator(".reference-result .result-photo")).toHaveCount(0);
  await expect(noPhotoPage.locator(".reference-result")).toBeVisible();
  await noPhotoPage.waitForTimeout(1200);
  await expect(noPhotoPage.locator(".scene.active .reference-names")).toHaveCSS("opacity", "1");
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
  const photoGlassRatio = await page.locator(".single-result .story-grid").evaluate(grid =>
    grid.getBoundingClientRect().height / grid.closest(".story-sheet").getBoundingClientRect().height
  );
  expect(photoGlassRatio).toBeGreaterThan(0.14);
  expect(photoGlassRatio).toBeLessThan(0.2);
  await page.screenshot({ path: testInfo.outputPath("a3-landscape-photo.png") });

  const withoutPhotoHtml = await makeA3(rows.slice(0, 1));
  await page.setContent(withoutPhotoHtml);
  await expect(page.locator(".story-sheet")).toHaveCount(1);
  await expect(page.locator(".sheet-photo")).toHaveCount(0);
  await expect(page.locator(".a3-header")).toBeVisible();
  await expect(page.locator(".a3-header-art")).toHaveCount(1);
  await expect(page.locator(".footer")).toContainText("Schul- und Leistungssportzentrum Berlin");
  await expect(page.locator(".footer")).toContainText("#SLZBerlin");
  await page.screenshot({ path: testInfo.outputPath("a3-landscape-no-photo.png") });

  const multiResultHtml = await makeA3(rows.slice(0, 3), { "profile-1": assets.photo });
  await page.setContent(multiResultHtml);
  await expect(page.locator(".story-sheet")).toHaveCount(1);
  await expect(page.locator(".story-result")).toHaveCount(3);
  await expect(page.locator(".story-grid")).toContainText("12,34 s");
  await expect(page.locator(".story-grid")).toContainText("14,34 s");
  await page.screenshot({ path: testInfo.outputPath("a3-landscape-multiple-results.png") });
  const athleteRows = rows.slice(0, 3).map(row => ({
    ...row,
    participants: [{
      ...row.participants[0],
      athlete_profile_id: "profile-1",
      profile: { id: "profile-1", name: "Lena Neumann" }
    }]
  }));
  const athleteStory = await createViewModel(
    {
      ...makeStory(athleteRows.map(row => row.id), "print-a3-landscape", []),
      storyType: "athlete-selected-results",
      profileId: "profile-1"
    },
    athleteRows
  );
  await page.setContent(await page.evaluate(viewModel =>
    window.createSportsStoryPrintHtml(viewModel),
  athleteStory));
  await expect(page.locator(".story-sheet")).toHaveCount(1);
  await expect(page.locator(".story-result")).toHaveCount(3);
  await expect(page.locator(".story-grid")).toContainText("14,34 s");
  await page.screenshot({ path: testInfo.outputPath("a3-athlete-multi-result.png") });
  const multiPageHtml = await makeA3(rows, { "profile-1": assets.photo });
  await page.setContent(multiPageHtml);
  await expect(page.locator(".story-sheet")).toHaveCount(2);
  await expect(page.locator(".story-result")).toHaveCount(7);
  await expect(page.locator(".story-sheet .story-result").first()).toBeVisible();
  await expect(page.locator(".story-sheet .story-result").last()).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("a3-landscape-multi-page.png") });

  const checkTransitionSequence = async (
    html,
    phases,
    animationPrefix,
    viewport,
    screenshotName,
    logoWipeScreenshotName
  ) => {
    const transitionPage = await page.context().newPage();
    await transitionPage.setViewportSize(viewport);
    const pageErrors = [];
    const onPageError = error => pageErrors.push(error.message);
    transitionPage.on("pageerror", onPageError);
    await transitionPage.setContent(html);
    await transitionPage.evaluate(() => {
      window.__activeSceneCounts = [];
      window.__wipePhases = [];
      const wipe = document.querySelector(".broadcast-wipe");
      new MutationObserver(() => {
        const phase = ["cover", "hold", "reveal"].find(name => wipe.classList.contains(name)) || "idle";
        if (window.__wipePhases.at(-1)?.phase !== phase) {
          window.__wipePhases.push({ phase, time: performance.now() });
        }
      }).observe(wipe, { attributes: true, attributeFilter: ["class"] });
      const root = document.querySelector("#story-scenes, #scenes");
      new MutationObserver(() => {
        window.__activeSceneCounts.push(root.querySelectorAll(".scene.active").length);
      }).observe(root, { subtree: true, attributes: true, attributeFilter: ["class"] });
    });
    for (let index = 0; index < phases.length; index += 1) {
      const [oldPhase, nextPhase] = phases[index];
      try {
        await transitionPage.waitForFunction(() =>
          document.querySelector(".broadcast-wipe")?.classList.contains("cover"),
        null, { timeout: 5000 });
      } catch (error) {
        const state = await transitionPage.evaluate(() => ({
          mediaReduced: matchMedia("(prefers-reduced-motion: reduce)").matches,
          screenClasses: document.querySelector("main")?.className,
          wipeClasses: document.querySelector(".broadcast-wipe")?.className,
          activePhases: [...document.querySelectorAll(".scene.active")].map(scene => scene.dataset.phase),
          durations: [...document.querySelectorAll(".scene")].map(scene => scene.dataset.duration)
        }));
        transitionPage.off("pageerror", onPageError);
        throw new Error(`Transition ${oldPhase} → ${nextPhase} did not start: ${JSON.stringify({ state, pageErrors })}`, { cause: error });
      }
      const covered = await transitionPage.evaluate(() => {
        const wipe = document.querySelector(".broadcast-wipe");
        const active = [...document.querySelectorAll(".scene.active")];
        const pending = document.querySelector(".scene.pending");
        return {
          phases: active.map(scene => scene.dataset.phase),
          animationName: getComputedStyle(wipe).animationName,
          pendingVisibility: pending ? getComputedStyle(pending).visibility : null
        };
      });
      expect(covered.phases).toEqual([oldPhase]);
      expect(covered.animationName).toBe(`${animationPrefix}Cover`);
      expect(covered.pendingVisibility).toBe("hidden");

      await transitionPage.waitForFunction(() =>
        document.querySelector(".broadcast-wipe")?.classList.contains("hold")
      );
      const held = await transitionPage.evaluate(() => {
        const wipe = document.querySelector(".broadcast-wipe");
        const screen = document.querySelector("main").getBoundingClientRect();
        const bounds = wipe.getBoundingClientRect();
        const logo = wipe.querySelector(".wipe-logo");
        const logoBounds = logo.getBoundingClientRect();
        return {
          phases: [...document.querySelectorAll(".scene.active")].map(scene => scene.dataset.phase),
          bounds: [bounds.left - screen.left, bounds.top - screen.top, bounds.right - screen.right, bounds.bottom - screen.bottom],
          logoCentered: Math.abs(logoBounds.left + logoBounds.width / 2 - (screen.left + screen.width / 2)) < 8 &&
            Math.abs(logoBounds.top + logoBounds.height / 2 - (screen.top + screen.height / 2)) < 8,
          logoWidth: logoBounds.width / screen.width,
          logoVisible: getComputedStyle(logo).display !== "none",
          filter: getComputedStyle(logo).filter,
          logoCounterSkew: Math.abs(
            new DOMMatrix(getComputedStyle(logo).transform).c - Math.tan(14 * Math.PI / 180)
          ) < 0.001,
          fallbackHidden: wipe.querySelector(".wipe-fallback").hidden
        };
      });
      expect(held.phases).toEqual([nextPhase]);
      expect(held.bounds.every(delta => Math.abs(delta) < 1)).toBe(true);
      expect(held.logoCentered).toBe(true);
      expect(held.logoWidth).toBeGreaterThan(0.25);
      expect(held.logoVisible).toBe(true);
      expect(held.filter).toBe("none");
      expect(held.logoCounterSkew).toBe(true);
      expect(held.fallbackHidden).toBe(true);
      if (logoWipeScreenshotName) {
        await transitionPage.screenshot({ path: testInfo.outputPath(logoWipeScreenshotName) });
      }

      await transitionPage.waitForFunction(() =>
        document.querySelector(".broadcast-wipe")?.classList.contains("reveal")
      );
      const revealed = await transitionPage.evaluate(() => ({
        phases: [...document.querySelectorAll(".scene.active")].map(scene => scene.dataset.phase),
        animationName: getComputedStyle(document.querySelector(".broadcast-wipe")).animationName,
        transform: getComputedStyle(document.querySelector(".broadcast-wipe")).transform
      }));
      expect(revealed.phases).toEqual([nextPhase]);
      expect(revealed.animationName).toBe(`${animationPrefix}Reveal`);
      expect(revealed.transform).not.toBe("none");
      await transitionPage.waitForFunction(() =>
        !document.querySelector(".broadcast-wipe").classList.contains("reveal")
      );
    }
    expect(await transitionPage.evaluate(() =>
      window.__activeSceneCounts.every(count => count > 0)
    )).toBe(true);
    const timings = await transitionPage.evaluate(() => window.__wipePhases);
    const firstCover = timings.findIndex(entry => entry.phase === "cover");
    expect(timings.slice(firstCover, firstCover + 4).map(entry => entry.phase))
      .toEqual(["cover", "hold", "reveal", "idle"]);
    expect(timings[firstCover + 1].time - timings[firstCover].time).toBeGreaterThanOrEqual(400);
    expect(timings[firstCover + 1].time - timings[firstCover].time).toBeLessThan(700);
    expect(timings[firstCover + 2].time - timings[firstCover + 1].time).toBeGreaterThanOrEqual(680);
    expect(timings[firstCover + 2].time - timings[firstCover + 1].time).toBeLessThan(950);
    expect(timings[firstCover + 3].time - timings[firstCover + 2].time).toBeGreaterThanOrEqual(400);
    expect(timings[firstCover + 3].time - timings[firstCover + 2].time).toBeLessThan(700);
    expect(timings[firstCover + 3].time - timings[firstCover].time).toBeGreaterThanOrEqual(1550);
    expect(timings[firstCover + 3].time - timings[firstCover].time).toBeLessThan(1900);
    const nextIdle = timings.slice(firstCover + 4).find(entry => entry.phase === "idle");
    if (nextIdle) {
      expect(nextIdle.time - timings[firstCover + 3].time).toBeGreaterThanOrEqual(1750);
      expect(nextIdle.time - timings[firstCover + 3].time).toBeLessThan(2200);
    }
    if (screenshotName) {
      await transitionPage.addStyleTag({
        content: ".scene.active *{animation:none!important;opacity:1!important;transform:none!important}"
      });
      await transitionPage.screenshot({ path: testInfo.outputPath(screenshotName) });
    }
    transitionPage.off("pageerror", onPageError);
    await transitionPage.close();
  };
  let reducedMotionHtml;
  for (const format of ["screen-split", "screen-16x9", "reel-9x16"]) {
    const story = await createViewModel(
      makeStory(rows.map(row => row.id), format, [], true, true),
      rows,
      { "profile-1": assets.photo }
    );
    const screenHtml = await page.evaluate(({ viewModel, logo }) =>
      window.createSportsStoryScreenHtml(viewModel, logo),
    { viewModel: story, logo: assets.logoData });
    if (format === "screen-split") reducedMotionHtml = screenHtml;
    const storyPage = await page.context().newPage();
    await storyPage.setViewportSize(format === "reel-9x16"
      ? { width: 1080, height: 1920 }
      : format === "screen-split" ? { width: 1080, height: 1215 } : { width: 1920, height: 1080 });
    await storyPage.setContent(screenHtml);
    await expect(storyPage.locator(".scene .reference-result")).toHaveCount(7);
    await expect(storyPage.locator(".scene.active")).toHaveAttribute("data-phase", "result-0");
    await expect.poll(() => storyPage.locator(".scene.active").getAttribute("data-phase"),
      { timeout: 5000 }).toBe("result-1");
    await storyPage.screenshot({ path: testInfo.outputPath(`story-${format}.png`) });
    await storyPage.close();
  }

  const fastPodiumHtml = html => html
    .replaceAll("dataset.duration='2000'", "dataset.duration='1800'")
    .replaceAll("scene.dataset.duration=String(result.placement===1?4000:3000)", "scene.dataset.duration='1800'")
    .replaceAll("finish.dataset.duration='6000'", "finish.dataset.duration='1800'")
    .replaceAll("finish.dataset.duration='4000'", "finish.dataset.duration='1800'");
  const podiumRows = rows.slice(0, 3).map(row => ({ ...row, discipline: "100 m" }));
  const podiumModel = await page.evaluate(({ selectedRows, competition, photo }) =>
    window.createPodiumOutputViewModel({
      family: "podium",
      resultIds: selectedRows.map(row => row.id),
      format: "screen-split",
      theme: "slzb-default",
      media: { mode: "auto" },
      motion: { enabled: true }
    }, selectedRows, competition, {
      approvedProfileMediaById: {
        "profile-1": photo,
        "profile-2": photo,
        "profile-3": photo
      }
    }),
  { selectedRows: podiumRows, competition, photo: assets.photo });
  const podiumPrintHtml = await page.evaluate(viewModel =>
    window.createPodiumPrintHtml(viewModel),
  podiumModel);
  await page.setViewportSize({ width: 1587, height: 1123 });
  await page.setContent(podiumPrintHtml);
  await expect(page.locator(".poster-backdrop")).toHaveCount(1);
  await expect(page.locator(".place")).toHaveCount(3);
  await expect(page.locator("header")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("a3-podium-photo.png") });
  const podiumPhases = ["intro", "place-3", "place-2", "place-1", "podium"];
  let reducedPodiumHtml;
  for (const format of ["screen-split", "screen-16x9", "reel-9x16"]) {
    const screenHtml = await page.evaluate(({ viewModel, logo }) =>
      window.createPodiumScreenHtml(viewModel, logo),
    { viewModel: { ...podiumModel, format }, logo: assets.logoData });
    expect(screenHtml).toContain(`class="wipe-logo" src="${assets.logoData}"`);
    if (format === "screen-split") reducedPodiumHtml = fastPodiumHtml(screenHtml);
    const phases = [...podiumPhases, ...(format === "reel-9x16" ? ["outro"] : [])];
    await page.setViewportSize(format === "reel-9x16"
      ? { width: 1080, height: 1920 }
      : format === "screen-split" ? { width: 960, height: 1080 } : { width: 1920, height: 1080 });
    await checkTransitionSequence(
      fastPodiumHtml(screenHtml),
      phases.map((phase, index) => [phase, phases[(index + 1) % phases.length]]),
      "podiumWipe",
      format === "reel-9x16"
        ? { width: 1080, height: 1920 }
        : format === "screen-split" ? { width: 960, height: 1080 } : { width: 1920, height: 1080 },
      `podium-${format}.png`,
      `podium-logo-wipe-${format}.png`
    );
  }

  const reducedMotionPage = await page.context().newPage();
  await reducedMotionPage.emulateMedia({ reducedMotion: "reduce" });
  await reducedMotionPage.setContent(reducedMotionHtml);
  await expect(reducedMotionPage.locator(".scene.active")).toHaveAttribute("data-phase", "result-0");
  await reducedMotionPage.locator("#next").focus();
  await reducedMotionPage.locator("#next").click();
  await expect(reducedMotionPage.locator(".scene.active")).toHaveAttribute("data-phase", "result-1");
  await reducedMotionPage.close();

  for (const html of [reducedPodiumHtml]) {
    const interruptedPage = await page.context().newPage();
    await interruptedPage.setContent(html);
    await interruptedPage.waitForSelector(".broadcast-wipe.hold", { state: "attached" });
    await interruptedPage.emulateMedia({ reducedMotion: "reduce" });
    await interruptedPage.waitForTimeout(850);
    await expect(interruptedPage.locator(".broadcast-wipe.cover, .broadcast-wipe.hold, .broadcast-wipe.reveal")).toHaveCount(0);
    await expect(interruptedPage.locator(".scene.active")).toHaveCount(1);
    await interruptedPage.close();
  }

  const motionOffStory = await createViewModel(
    makeStory(rows.map(row => row.id), "reel-9x16", [], false, true),
    rows,
    { "profile-1": assets.photo }
  );
  const motionOffHtml = await page.evaluate(viewModel =>
    window.createSportsStoryScreenHtml(viewModel),
  motionOffStory);
  const motionOffPage = await page.context().newPage();
  await motionOffPage.setContent(motionOffHtml);
  await expect(motionOffPage.locator(".scene.active")).toHaveCount(1);
  await expect(motionOffPage.locator(".scene.active")).toHaveAttribute("data-phase", "result-0");
  await motionOffPage.close();
});

test("event previews, monitor HTML and result broadcast reuse the same layouts", async ({ page }, testInfo) => {
  const browserErrors = [];
  await page.goto("/tests/e2e/blank.html");
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = "/slzb-v3/";
    document.head.append(base);
  });
  page.on("console", message => {
    if (message.type() === "error") browserErrors.push(message.text());
  });
  page.on("pageerror", error => browserErrors.push(error.message));
  page.on("requestfailed", request =>
    browserErrors.push(`${request.url()}: ${request.failure()?.errorText || "request failed"}`)
  );
  page.on("response", response => {
    if (response.status() >= 400) {
      browserErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  for (const script of [
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/media/image-crop.js",
    "slzb-v3/features/output/dynamic-result-presentation.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js",
    "slzb-v3/features/athletes/athlete-renderers.js",
    "slzb-v3/features/output/social-poster-renderer.js",
    "slzb-v3/features/output/broadcast-studio.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  const fixture = await page.evaluate(async () => {
    const profile = { id: "p1", name: "Alexandria Strongfield", sportart: "Schwimmen", klasse: "11", kader: "Landeskader" };
    const participant = { athlete_profile_id: "p1", position: 1, profile };
    const rows = [
      { id: "r1", competition_id: "event", result_type: "individual", discipline: "100 m", round: "Finale", result_text: "12,34 s", placement: 2, medal: "Silber", source_data: { _import: { category: "U18" } }, participants: [participant] },
      { id: "r2", competition_id: "event", result_type: "individual", discipline: "200 m", placement: 3, medal: "Bronze", source_data: { _import: { result_status: "DNF" } }, participants: [participant] }
    ];
    const competition = { id: "event", name: "Berliner Meisterschaft", participants: [profile], results: rows };
    window._competitionsVerwaltung = [competition];
    document.body.innerHTML = `<select id="broadcast-competition"><option value="event">event</option></select>
      <select id="broadcast-athlete-select"><option value="p1">p1</option></select>
      <select id="broadcast-athlete-format"><option value="social">social</option><option value="split">split</option></select>
      <div id="broadcast-athlete-preview"></div><div id="broadcast-result-modal">
      <select id="broadcast-result-select"><option value="0">0</option></select>
      <select id="broadcast-result-photo"><option value="">none</option></select>
      <div id="broadcast-result-preview"></div></div>`;
    const modal = document.getElementById("broadcast-result-modal");
    modal._broadcastCompetition = competition;
    modal._broadcastResults = rows;
    broadcastErgebnisVorschauAktualisieren();
    broadcastAthletVorschauAktualisieren();
    const definition = {
      format: "screen-split", theme: "slzb-default",
      media: { mode: "none" }, motion: { enabled: false }
    };
    const resultModel = createSportsStoryViewModel({
      ...definition, storyType: "single-result", resultIds: ["r1"]
    }, rows, competition);
    const athleteModel = createSportsStoryViewModel({
      ...definition, storyType: "athlete-selected-results", profileId: "p1", resultIds: ["r1", "r2"]
    }, rows, competition);
    const cropped = createSportsStoryViewModel({
      ...definition, media: { mode: "auto" }, storyType: "athlete-selected-results",
      profileId: "p1", resultIds: ["r1", "r2"]
    }, rows, competition, {
      approvedProfileMediaById: { p1: "data:image/png;base64,UE5H" }
    });
    cropped.results[0].crop = { x: .3, y: .2, zoom: 1.5 };
    const croppedHtml = createSportsStoryScreenHtml(cropped);
    cropped.results.forEach(result => { result.mediaSelection = "none"; });
    const noPhotoHtml = createSportsStoryScreenHtml(cropped);
    modal._broadcastApprovedPhotos = [{ key: "photo", url: "data:image/png;base64,UE5H" }];
    modal._broadcastCropState = new Map([["photo", { x: .3, y: .2, zoom: 1.5 }]]);
    document.getElementById("broadcast-result-photo").innerHTML = '<option value="photo">photo</option>';
    const athletePreview = document.querySelector("#broadcast-athlete-preview .reference-athlete").outerHTML;
    const previewCanvas = document.createElement("canvas");
    previewCanvas.width = 1080;
    previewCanvas.height = 1350;
    const previewDataUrl = previewCanvas.toDataURL("image/png");
    window.athletAusgabeAlsBild = async (_athlete, width, height) => {
      if (width === 1920 && height === 1080) {
        const monitorCanvas = document.createElement("canvas");
        monitorCanvas.width = width;
        monitorCanvas.height = height;
        return { width, height, dataUrl: monitorCanvas.toDataURL("image/png") };
      }
      return { width: 1080, height: 1350, dataUrl: previewDataUrl };
    };
    document.getElementById("broadcast-athlete-format").value = "split";
    await broadcastAthletVorschauAktualisieren();
    await broadcastErgebnisVorschauAktualisieren();
    const originalPreview = document.querySelector("#broadcast-athlete-preview img");
    await originalPreview.decode();
    const resultPreviewFrame = document.querySelector("#broadcast-result-preview iframe");
    if (!resultPreviewFrame) {
      throw new Error(`Dynamic result preview failed: ${document.querySelector("#broadcast-result-preview").textContent}`);
    }
    const presentation = await broadcastErgebnisPresentationBauen(
      { competition, result: rows[0] },
      null,
      { x: .5, y: .22, zoom: 1 },
      false
    );
    return {
      resultPreviewFrame: {
        title: resultPreviewFrame?.title,
        src: resultPreviewFrame?.src
      },
      athletePreview,
      originalPreview: {
        targetWidth: Number(originalPreview.parentElement.dataset.targetWidth),
        targetHeight: Number(originalPreview.parentElement.dataset.targetHeight),
        sourceWidth: originalPreview.naturalWidth,
        sourceHeight: originalPreview.naturalHeight,
        dataUrl: originalPreview.src,
        expectedDataUrl: previewDataUrl,
        stageChildren: originalPreview.parentElement.children.length
      },
      resultHtml: createSportsStoryScreenHtml(resultModel),
      athleteHtml: createSportsStoryScreenHtml(athleteModel),
      croppedHtml, noPhotoHtml,
      profile, competition, rows,
      manifest: {
        mode: "result",
        format: "events",
        dynamicAthlete: true,
        motion: { enabled: false },
        presentation
      }
    };
  });
  expect(fixture.originalPreview).toEqual({
    targetWidth: 1080,
    targetHeight: 1215,
    sourceWidth: 1080,
    sourceHeight: 1350,
    dataUrl: fixture.originalPreview.expectedDataUrl,
    expectedDataUrl: fixture.originalPreview.expectedDataUrl,
    stageChildren: 1
  });
  const standalone = await page.context().newPage();
  await standalone.route("**/*", route => route.abort());
  await standalone.emulateMedia({ reducedMotion: "reduce" });
  await standalone.setContent(fixture.resultHtml);
  await expect(standalone.locator(".reference-result"))
    .toContainText("Alexandria Strongfield");
  await expect(standalone.locator(".reference-result"))
    .toContainText("12,34 s");
  expect(fixture.resultPreviewFrame.title).toBe("Vorschau der dynamischen Ergebnispräsentation");
  expect(fixture.resultPreviewFrame.src).toContain("mode=manifest");
  await standalone.close();
  const athleteStandalone = await page.context().newPage();
  await athleteStandalone.route("**/*", route => route.abort());
  await athleteStandalone.emulateMedia({ reducedMotion: "reduce" });
  await athleteStandalone.setContent(fixture.athleteHtml);
  expect(fixture.athletePreview).toContain("Schwimmen · 11 · Landeskader");
  await expect(athleteStandalone.locator(".scene .reference-result")).toHaveCount(2);
  await expect(athleteStandalone.locator(".scene.active .reference-result")).toContainText("12,34 s");
  await athleteStandalone.locator("#next").focus();
  await athleteStandalone.locator("#next").click();
  await expect(athleteStandalone.locator(".scene.active .reference-result")).toContainText("DNF");
  await expect(athleteStandalone.locator(".scene.active .reference-result")).not.toContainText("Bronze");
  await athleteStandalone.close();
  const cropStandalone = await page.context().newPage();
  await cropStandalone.emulateMedia({ reducedMotion: "reduce" });
  await cropStandalone.setContent(fixture.croppedHtml);
  const croppedPhoto = cropStandalone.locator(".scene.active .reference-photo");
  await expect(croppedPhoto).toHaveAttribute("data-crop-x", "0.3");
  await expect(croppedPhoto).toHaveAttribute("data-crop-y", "0.2");
  await expect(croppedPhoto).toHaveAttribute("data-crop-zoom", "1.5");
  await cropStandalone.close();
  const noPhotoStandalone = await page.context().newPage();
  await noPhotoStandalone.emulateMedia({ reducedMotion: "reduce" });
  await noPhotoStandalone.setContent(fixture.noPhotoHtml);
  await expect(noPhotoStandalone.locator(".scene.active .reference-photo")).toHaveCount(0);
  await noPhotoStandalone.close();

  await page.evaluate(manifest => localStorage.setItem("reference-layout-test", JSON.stringify(manifest)), fixture.manifest);
  await page.goto("/slzb-v3/sports-broadcast.html?mode=manifest&manifestId=reference-layout-test");
  await expect(page.locator("#root")).toContainText("Alexandria Strongfield");
  await page.evaluate(() => window._nativeSceneController.next());
  await page.evaluate(() => window._nativeSceneController.next());
  await expect(page.locator("#root")).toContainText("12,34 s");

  await page.route("**/slzb-v3/config.js", route => route.fulfill({
    contentType: "application/javascript",
    body: "window.SLZB_CONFIG={supabaseUrl:location.origin,supabaseAnonKey:'test'};"
  }));
  const directProfile = {
    ...fixture.profile,
    name: "Alexandria Wilhelmine Maximiliane von Hohenstein Beispiel Athletin"
  };
  const directResults = [
    {
      id: "athlete-r1", athlete_profile_id: "p1", competition_id: "event",
      result_type: "individual", discipline: "100 m Freistil", round: "Finale",
      result_text: "12,34 s", placement: 2, medal: "Silber",
      source_data: { _import: { category: "U18" } }
    },
    {
      id: "athlete-r2", athlete_profile_id: "p1", competition_id: "event",
      result_type: "individual",
      discipline: "200 m Freistil im überregionalen Nachwuchswettbewerb mit verlängerter Qualifikationsrunde",
      round: "Halbfinale", placement: 3, medal: "Bronze",
      source_data: { _import: { category: "U18", result_status: "DNF" } }
    },
    {
      id: "athlete-r3", athlete_profile_id: "p1", competition_id: "event",
      result_type: "individual", discipline: "400 m Freistil", round: "Finale",
      result_value: 271.26, result_unit: "s",
      source_data: { _import: { category: "U20" } }
    },
    {
      id: "athlete-r4", athlete_profile_id: "p1", competition_id: "event",
      result_type: "individual",
      discipline: "800 m Freistil bei den offenen Berliner Meisterschaften",
      round: "Vorlauf", result_text: "9:12,87 min",
      source_data: { _import: { category: "Offene Klasse" } }
    }
  ];
  await page.route("**/rest/v1/**", route => {
    const table = new URL(route.request().url()).pathname.split("/").at(-1);
    const values = {
      athleten_profile: [directProfile],
      competitions: [fixture.competition],
      competition_results: directResults,
      competition_result_participants: [],
      datenschutz_widerspruch: []
    };
    return route.fulfill({ json: values[table] || [] });
  });
  for (const target of [
    { format: "events", width: 1920, height: 1080 },
    { format: "split", width: 1080, height: 1215 },
    { format: "reel", width: 1080, height: 1920 }
  ]) {
    await page.setViewportSize({ width: target.width, height: target.height });
    await page.goto(`/slzb-v3/sports-broadcast.html?mode=athlete&athleteId=p1&competitionId=event&format=${target.format}`);
    const athleteOutput = page.locator("#root #original-athlete-output");
    const stage = page.locator("#root #original-athlete-stage");
    await expect(athleteOutput).toBeVisible();
    await expect.poll(() => athleteOutput.evaluate(image =>
      [image.naturalWidth, image.naturalHeight]
    )).toEqual([target.width, target.height]);
    await expect(stage).toHaveAttribute("data-target-width", String(target.width));
    await expect(stage).toHaveAttribute("data-target-height", String(target.height));
    await expect(page.locator("#broadcast-video-export")).toBeHidden();
    await page.screenshot({
      path: testInfo.outputPath(`athlete-${target.format}.png`)
    });
  }
  expect(browserErrors).toEqual([]);
});

test("full, split, and reel stages reuse the original athlete PNG without overlays", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/slzb-v3/sports-broadcast.html?mode=manifest&manifestId=pixel-reuse-fixture");
  const experimentDir = process.env.PODIUM_FONT_EXPERIMENT_DIR;
  if (experimentDir) {
    const fontFiles = {
      "normal.ttf": ["Montserrat-variable.ttf", "0f7b311b2f3279e4eef9b2f968bcdbab6e28f4daeb1f049f4f278a902bcd82f7"],
      "italic.ttf": ["Montserrat-italic-variable.ttf", "51607f316bc020e59f03cbf51543eecffbea501c0b31d73e5b82927c5cca442c"]
    };
    for (const [filename, hash] of Object.values(fontFiles)) {
      const actual = createHash("sha256").update(fs.readFileSync(path.join(experimentDir, filename))).digest("hex");
      if (actual !== hash) throw new Error(`Unexpected font hash: ${filename}`);
    }
    await page.route("**/font-experiment/*.ttf", async route => {
      const filename = new URL(route.request().url()).pathname.split("/").pop();
      const font = fontFiles[filename];
      if (!font) throw new Error(`Unexpected font request: ${filename}`);
      await route.fulfill({ path: path.join(experimentDir, font[0]), contentType: "font/ttf" });
    });
    await page.addStyleTag({ content: `
      @font-face { font-family: Montserrat; font-style: normal; font-weight: 100 900; src: url('/font-experiment/normal.ttf'); }
      @font-face { font-family: Montserrat; font-style: italic; font-weight: 100 900; src: url('/font-experiment/italic.ttf'); }
    ` });
    await page.evaluate(async () => {
      for (const font of ["700 28px Montserrat", "800 35px Montserrat", "800 italic 97px Montserrat", "900 italic 45px Montserrat"]) {
        const faces = await document.fonts.load(font);
        if (!faces.length || faces.some(face => face.status !== "loaded")) throw new Error(`Font not loaded: ${font}`);
      }
      await document.fonts.ready;
    });
  }
  const baselinePng = fs.readFileSync(
    new URL("../output/fixtures/athlete-006b1b-reference.png", import.meta.url)
  ).toString("base64");

  await page.evaluate(async baselinePngBase64 => {
    await ladeMontserrat();
    await ladeLogo();
    const photoCanvas = document.createElement("canvas");
    photoCanvas.width = 320;
    photoCanvas.height = 240;
    const photoContext = photoCanvas.getContext("2d");
    const photoGradient = photoContext.createLinearGradient(0, 0, 320, 240);
    photoGradient.addColorStop(0, "#e2001a");
    photoGradient.addColorStop(1, "#0b63ce");
    photoContext.fillStyle = photoGradient;
    photoContext.fillRect(0, 0, 320, 240);
    photoContext.fillStyle = "#fff";
    photoContext.fillRect(35, 40, 90, 150);
    photoContext.fillStyle = "#003366";
    photoContext.beginPath();
    photoContext.arc(235, 120, 55, 0, Math.PI * 2);
    photoContext.fill();
    const photo = new Image();
    photo.src = photoCanvas.toDataURL("image/png");
    await photo.decode();
    const options = {
      name: "Synthetic Athlete",
      vorname: "Synthetic",
      nachname: "Athlete",
      sportart: "Schwimmen",
      kader: "Landeskader",
      klasse: "U18",
      akzent: "blau",
      bild: photo
    };
    window._bildOffset = { x: 0.5, y: 0.5 };
    window._bildZoom = 1;
    const original = document.createElement("canvas");
    original.width = 1080;
    original.height = 1350;
    await zeichneAthletQuadrat(
      original.getContext("2d"),
      original.width,
      original.height,
      options
    );
    window.__originalAthletePixels = new Uint8ClampedArray(
      original.getContext("2d").getImageData(0, 0, 1080, 1350).data
    );
    const baselineImage = new Image();
    baselineImage.src = `data:image/png;base64,${baselinePngBase64}`;
    await baselineImage.decode();
    const baselineCanvas = document.createElement("canvas");
    baselineCanvas.width = 1080;
    baselineCanvas.height = 1350;
    const baselineContext = baselineCanvas.getContext("2d");
    baselineContext.drawImage(baselineImage, 0, 0);
    window.__baselineAthletePixels = new Uint8ClampedArray(
      baselineContext.getImageData(0, 0, 1080, 1350).data
    );
    const rendererOutput = await athletAusgabeAlsBild(options);
    window.__rendererOutput = rendererOutput;
    localStorage.setItem("pixel-reuse-fixture", JSON.stringify({
      version: 1,
      mode: "team",
      format: "events",
      competition: { name: "Synthetic Competition" },
      athletes: [{
        id: "profile-1",
        name: options.name,
        renderer_output: rendererOutput
      }],
      results: []
    }));
    loadBroadcastManifestMode();
    broadcastTeamWiedergabeStoppen();
    teamSceneIndex = 1;
    renderTeamScene(teamScenes[teamSceneIndex]);
    await document.querySelector("#root #original-athlete-output").decode();
  }, baselinePng);

  const comparison = await page.locator("#root #original-athlete-output").evaluate(image => {
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const actual = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const expected = window.__originalAthletePixels;
    const baseline = window.__baselineAthletePixels;
    let differingPixels = 0;
    let baselineDifferingPixels = 0;
    for (let index = 0; index < actual.length; index += 4) {
      if (
        actual[index] !== expected[index] ||
        actual[index + 1] !== expected[index + 1] ||
        actual[index + 2] !== expected[index + 2] ||
        actual[index + 3] !== expected[index + 3]
      ) {
        differingPixels += 1;
      }
      if (
        expected[index] !== baseline[index] ||
        expected[index + 1] !== baseline[index + 1] ||
        expected[index + 2] !== baseline[index + 2] ||
        expected[index + 3] !== baseline[index + 3]
      ) {
        baselineDifferingPixels += 1;
      }
    }
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      differingPixels,
      baselineDifferingPixels,
      sourceMatches: image.src === window.__rendererOutput.dataUrl
    };
  });

  const pixelArtifacts = await page.evaluate(() => {
    const image = document.querySelector("#root #original-athlete-output");
    const actualCanvas = document.createElement("canvas");
    actualCanvas.width = image.naturalWidth;
    actualCanvas.height = image.naturalHeight;
    const actualContext = actualCanvas.getContext("2d");
    actualContext.drawImage(image, 0, 0);
    const actual = actualContext.getImageData(0, 0, actualCanvas.width, actualCanvas.height);

    const differenceCanvas = document.createElement("canvas");
    differenceCanvas.width = actualCanvas.width;
    differenceCanvas.height = actualCanvas.height;
    const differenceContext = differenceCanvas.getContext("2d");
    differenceContext.putImageData(
      new ImageData(actual.data, actualCanvas.width, actualCanvas.height),
      0,
      0
    );
    const difference = differenceContext.getImageData(0, 0, actualCanvas.width, actualCanvas.height);
    let minX = actualCanvas.width;
    let minY = actualCanvas.height;
    let maxX = -1;
    let maxY = -1;
    let differingPixels = 0;
    for (let index = 0; index < difference.data.length; index += 4) {
      const pixel = index / 4;
      const x = pixel % actualCanvas.width;
      const y = Math.floor(pixel / actualCanvas.width);
      if (
        actual.data[index] !== window.__baselineAthletePixels[index] ||
        actual.data[index + 1] !== window.__baselineAthletePixels[index + 1] ||
        actual.data[index + 2] !== window.__baselineAthletePixels[index + 2] ||
        actual.data[index + 3] !== window.__baselineAthletePixels[index + 3]
      ) {
        differingPixels += 1;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
        difference.data[index] = 255;
        difference.data[index + 1] = 0;
        difference.data[index + 2] = 255;
        difference.data[index + 3] = 255;
      } else {
        difference.data[index] = 0;
        difference.data[index + 1] = 0;
        difference.data[index + 2] = 0;
        difference.data[index + 3] = 0;
      }
    }
    differenceContext.putImageData(difference, 0, 0);
    return {
      actualDataUrl: actualCanvas.toDataURL("image/png"),
      differenceDataUrl: differenceCanvas.toDataURL("image/png"),
      width: actualCanvas.width,
      height: actualCanvas.height,
      differingPixels,
      bounds: differingPixels > 0
        ? { minX, minY, maxX, maxY, width: maxX - minX + 1, height: maxY - minY + 1 }
        : null
    };
  });
  const fontDiagnostics = await page.evaluate(() => {
    const context = document.createElement("canvas").getContext("2d");
    const samples = [
      { role: "sport", font: "800 35px Montserrat, Arial, sans-serif", text: "SCHWIMMEN" },
      { role: "subtitle", font: "800 23px Montserrat, Arial, sans-serif", text: "LANDESKADER" },
      { role: "name", font: "800 italic 97px Montserrat, Arial, sans-serif", text: "SYNTHETIC" },
      { role: "name", font: "800 italic 97px Montserrat, Arial, sans-serif", text: "ATHLETE" },
      { role: "school", font: "700 28px Montserrat, Arial, sans-serif", text: "Schul- und Leistungssportzentrum Berlin" },
      { role: "hashtag", font: "900 italic 45px Montserrat, Arial, sans-serif", text: "#SLZBerlin" }
    ];
    const canvasMetrics = samples.map(({ role, font, text }) => {
      context.font = font;
      const metrics = context.measureText(text);
      return {
        role,
        font,
        text,
        width: metrics.width,
        actualBoundingBoxLeft: metrics.actualBoundingBoxLeft,
        actualBoundingBoxRight: metrics.actualBoundingBoxRight,
        actualBoundingBoxAscent: metrics.actualBoundingBoxAscent,
        actualBoundingBoxDescent: metrics.actualBoundingBoxDescent
      };
    });
    return {
      documentFontSetStatus: document.fonts.status,
      registeredFontFaces: Array.from(document.fonts, face => ({
        family: face.family,
        style: face.style,
        weight: face.weight,
        status: face.status
      })),
      stylesheetLinks: Array.from(document.querySelectorAll('link[rel="stylesheet"]'), link => link.href),
      canvasMetrics
    };
  });

  fs.writeFileSync(
    testInfo.outputPath("pixel-actual-athlete-1080x1350.png"),
    Buffer.from(pixelArtifacts.actualDataUrl.split(",")[1], "base64")
  );
  fs.copyFileSync(
    new URL("../output/fixtures/athlete-006b1b-reference.png", import.meta.url),
    testInfo.outputPath("pixel-reference-athlete-1080x1350.png")
  );
  fs.writeFileSync(
    testInfo.outputPath("pixel-difference-athlete-1080x1350.png"),
    Buffer.from(pixelArtifacts.differenceDataUrl.split(",")[1], "base64")
  );
  fs.writeFileSync(
    testInfo.outputPath("pixel-difference-documentation.json"),
    JSON.stringify({
      resolution: { width: pixelArtifacts.width, height: pixelArtifacts.height },
      differingPixels: pixelArtifacts.differingPixels,
      bounds: pixelArtifacts.bounds,
      differenceLegend: "Magenta pixels differ from the stored baseline; transparent pixels match.",
      sourceMatches: comparison.sourceMatches,
      reusedOutputDifferingPixels: comparison.differingPixels,
      rendererBaselineDifferingPixels: comparison.baselineDifferingPixels,
      fontDiagnostics
    }, null, 2)
  );

  expect(comparison).toEqual({
    width: 1080,
    height: 1350,
    differingPixels: 0,
    baselineDifferingPixels: 0,
    sourceMatches: true
  });

  const originalPage = await page.context().newPage();
  await originalPage.setViewportSize({ width: 1080, height: 1350 });
  const outputDataUrl = await page.evaluate(() => window.__rendererOutput.dataUrl);
  await originalPage.setContent(
    `<style>html,body{margin:0;width:100%;height:100%;background:#000}</style><img style="display:block;width:1080px;height:1350px" src="${outputDataUrl}">`
  );
  await originalPage.locator("img").evaluate(image => image.decode());
  await originalPage.screenshot({ path: testInfo.outputPath("visual-athlete-original-4x5.png") });
  await originalPage.close();

  const targetStages = [
    {
      format: "events",
      width: 1920,
      height: 1080,
      displayed: [528, 0, 864, 1080],
      screenshot: "visual-athlete-monitor-full-16x9.png"
    },
    {
      format: "split",
      width: 1080,
      height: 1215,
      displayed: [54, 0, 972, 1215],
      screenshot: "visual-athlete-monitor-split-8x9.png"
    },
    {
      format: "story",
      width: 1080,
      height: 1920,
      displayed: [0, 285, 1080, 1350],
      screenshot: "visual-athlete-reel-9x16.png"
    }
  ];

  for (const target of targetStages) {
    await page.setViewportSize({ width: target.width, height: target.height });
    await page.evaluate(({ format }) => {
      document.body.dataset.broadcastFormat = format;
      renderOriginalAthleteOutput(window.__rendererOutput);
      return document.querySelector("#root #original-athlete-output").decode();
    }, target);
    const displayed = await page.locator("#original-athlete-stage").evaluate(stage => {
      const rect = stage.querySelector("img").getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const image = stage.querySelector("img");
      return {
        stage: [stageRect.x, stageRect.y, stageRect.width, stageRect.height],
        image: [rect.x, rect.y, rect.width, rect.height],
        source: [image.naturalWidth, image.naturalHeight],
        sourceMatches: image.src === window.__rendererOutput.dataUrl,
        stageChildren: stage.children.length,
        rootChildren: document.querySelector("#root").children.length,
        filter: getComputedStyle(image).filter,
        transform: getComputedStyle(image).transform
      };
    });
    expect(displayed).toEqual({
      stage: [0, 0, target.width, target.height],
      image: target.displayed,
      source: [1080, 1350],
      sourceMatches: true,
      stageChildren: 1,
      rootChildren: 1,
      filter: "none",
      transform: "none"
    });
    await expect(page.locator("#root .athlete-content, #root .athlete-kicker, #root .headline, #root .wipe")).toHaveCount(0);
    await expect(page.locator("#broadcast-video-export")).toBeHidden();
    await expect(page.locator("#wipe")).not.toHaveClass(/go/);
    await page.screenshot({ path: testInfo.outputPath(target.screenshot) });
  }

  const reducedMotionAnimation = await page.evaluate(() => {
    teamSceneIndex = 0;
    renderTeamScene(teamScenes[teamSceneIndex]);
    return getComputedStyle(document.querySelector("#root .headline")).animationName;
  });
  expect(reducedMotionAnimation).toBe("none");
  await page.evaluate(() => nextTeamScene());
  await expect(page.locator("#wipe")).not.toHaveClass(/go/);

  for (const target of targetStages) {
    const standalonePage = await page.context().newPage();
    const standalonePageErrors = [];
    standalonePage.on("pageerror", error => standalonePageErrors.push(error.message));
    await standalonePage.route("**/*", route => route.abort());
    await standalonePage.emulateMedia({ reducedMotion: "reduce" });
    await standalonePage.setViewportSize({ width: target.width, height: target.height });
    const standaloneHtml = await page.evaluate(format =>
      athletAusgabeStandaloneHtml([window.__rendererOutput], 5000, format),
    target.format);
    expect(standaloneHtml).toContain('id="athlete-stage"');
    expect(standaloneHtml).not.toMatch(/https?:\/\//);
    await standalonePage.setContent(standaloneHtml);
    const standaloneOutput = standalonePage.locator("#athlete-output");
    await expect(standaloneOutput).toHaveAttribute("src", /^data:image\/png;base64,/);
    await expect.poll(() => standaloneOutput.evaluate(image =>
      [image.naturalWidth, image.naturalHeight]
    )).toEqual([1080, 1350]);
    const standaloneDimensions = await standalonePage.locator("#athlete-stage").evaluate(stage => {
      const stageRect = stage.getBoundingClientRect();
      const imageRect = stage.querySelector("img").getBoundingClientRect();
      return {
        stage: [stageRect.width, stageRect.height],
        image: [imageRect.x, imageRect.y, imageRect.width, imageRect.height],
        children: stage.children.length
      };
    });
    expect(standaloneDimensions).toEqual({
      stage: [target.width, target.height],
      image: target.displayed,
      children: 1
    });
    expect(standalonePageErrors).toEqual([]);
    await standalonePage.close();
  }
});
