import { expect, test } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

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
  await expect(page.locator(".format-reel .result-card .result-photo")).toHaveCount(1);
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
  const fastStoryHtml = html => html
    .replace(/dataset\.duration='(?:1800|3600|5000)'/g, "dataset.duration='1800'")
    .replace("scene.dataset.duration=String(3600+Math.max(0,page.results.length-1)*900)", "scene.dataset.duration='1800'");
  const checkDirectSceneSequence = async (html, phases, viewport) => {
    const sequencePage = await page.context().newPage();
    await sequencePage.setViewportSize(viewport);
    await sequencePage.setContent(html);
    await expect(sequencePage.locator(".broadcast-wipe, .wipe-logo, .wipe-fallback")).toHaveCount(0);
    const expectedSequence = [...phases, phases[0]];
    await sequencePage.evaluate(() => {
      const root = document.querySelector("#story-scenes");
      const activePhase = () => root.querySelector(".scene.active")?.dataset.phase || null;
      window.__activeSceneSequence = [activePhase()];
      new MutationObserver(() => {
        const phase = activePhase();
        if (phase && window.__activeSceneSequence.at(-1) !== phase) {
          window.__activeSceneSequence.push(phase);
        }
      }).observe(root, { subtree: true, attributes: true, attributeFilter: ["class"] });
    });
    await sequencePage.waitForFunction(expected =>
      expected.every((phase, index) => window.__activeSceneSequence[index] === phase),
    expectedSequence, { timeout: 10000 });
    expect(await sequencePage.evaluate(() => ({
      sequence: window.__activeSceneSequence.slice(0, document.querySelectorAll(".scene").length + 1),
      activeCount: document.querySelectorAll(".scene.active").length
    }))).toEqual({
      sequence: expectedSequence,
      activeCount: 1
    });
    await sequencePage.close();
  };
  let reducedMotionHtml;
  for (const format of ["screen-split", "screen-16x9", "reel-9x16"]) {
    const story = await createViewModel(
      makeStory(rows.map(row => row.id), format, [], true, true),
      rows,
      { "profile-1": assets.photo }
    );
    const pages = await page.evaluate(viewModel => window.paginateStoryResults(viewModel), story);
    expect(pages).toHaveLength(format === "reel-9x16" ? 3 : 4);
    expect(pages.flatMap(resultPage => resultPage.results)).toHaveLength(7);
    const screenHtml = await page.evaluate(({ viewModel, logo }) =>
      window.createSportsStoryScreenHtml(viewModel, logo),
    { viewModel: story, logo: assets.logoData });
    expect(screenHtml).not.toMatch(/broadcast-wipe|wipe-logo|wipe-fallback|storyWipe/);
    if (format === "screen-split") reducedMotionHtml = fastStoryHtml(screenHtml);
    const phases = [
      "intro",
      ...pages.map(resultPage => `results-page-${resultPage.index}`),
      ...(format === "reel-9x16" ? ["outro"] : [])
    ];
    await page.setViewportSize(format === "reel-9x16"
      ? { width: 1080, height: 1920 }
      : format === "screen-split" ? { width: 1080, height: 1215 } : { width: 1920, height: 1080 });
    await checkDirectSceneSequence(
      fastStoryHtml(screenHtml),
      phases,
      format === "reel-9x16"
        ? { width: 1080, height: 1920 }
        : format === "screen-split" ? { width: 1080, height: 1215 } : { width: 1920, height: 1080 }
    );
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
  await reducedMotionPage.setContent(reducedMotionHtml);
  await reducedMotionPage.emulateMedia({ reducedMotion: "reduce" });
  await reducedMotionPage.waitForFunction(() =>
    document.querySelector(".story-screen")?.classList.contains("static-paging")
  );
  await expect(reducedMotionPage.locator(".story-page[data-page='1'].active")).toBeVisible();
  await expect(reducedMotionPage.locator(".broadcast-wipe, .wipe-logo, .wipe-fallback")).toHaveCount(0);
  await reducedMotionPage.locator(".story-page[data-page='1'] [data-page-action='next']").click();
  await expect(reducedMotionPage.locator(".story-page[data-page='2'].active")).toBeVisible();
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
  await expect(motionOffPage.locator(".scene.active")).toHaveAttribute("data-phase", "results-page-1");
  await expect(motionOffPage.locator(".broadcast-wipe, .wipe-logo, .wipe-fallback")).toHaveCount(0);
  await motionOffPage.close();
});

test("event previews, monitor HTML and result broadcast reuse the same layouts", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  for (const script of [
    "slzb-v3/poster.js",
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/athletes/athlete-renderers.js",
    "slzb-v3/features/media/image-crop.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js",
    "slzb-v3/features/output/broadcast-studio.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  const fixture = await page.evaluate(async () => {
    const photoCanvas = document.createElement("canvas");
    photoCanvas.width = 400;
    photoCanvas.height = 300;
    const photoContext = photoCanvas.getContext("2d");
    const gradient = photoContext.createLinearGradient(0, 0, 400, 300);
    gradient.addColorStop(0, "#0b63ce");
    gradient.addColorStop(1, "#e2001a");
    photoContext.fillStyle = gradient;
    photoContext.fillRect(0, 0, 400, 300);
    const photo = photoCanvas.toDataURL("image/png");
    const logoCanvas = document.createElement("canvas");
    logoCanvas.width = 320;
    logoCanvas.height = 120;
    const logoContext = logoCanvas.getContext("2d");
    logoContext.fillStyle = "#003366";
    logoContext.fillRect(0, 0, 320, 120);
    logoContext.fillStyle = "#fff";
    logoContext.font = "bold 72px Arial";
    logoContext.fillText("SLZB", 24, 88);
    const logo = new Image();
    logo.src = logoCanvas.toDataURL("image/png");
    await logo.decode();
    _slzbLogo = logo;
    window._slzbLogo = logo;
    window.SLZB_DB = { getSportart: () => null };
    window.ladeMontserrat = async () => {};
    window.ladeLogo = async () => logo;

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
      approvedProfileMediaById: { p1: photo }
    });
    cropped.results[0].selectedMedia = { url: photo, source: "profile" };
    cropped.results[0].crop = { x: .3, y: .2, zoom: 1.5 };
    const croppedHtml = await createSportsStoryScreenOutputHtml(cropped);
    const noPhotoHtml = await createSportsStoryScreenOutputHtml(athleteModel);
    const resultPreview = document.querySelector("#broadcast-result-preview .reference-result").outerHTML;
    modal._broadcastApprovedPhotos = [{ key: "photo", url: "data:image/png;base64,UE5H" }];
    modal._broadcastCropState = new Map([["photo", { x: .3, y: .2, zoom: 1.5 }]]);
    document.getElementById("broadcast-result-photo").innerHTML = '<option value="photo">photo</option>';
    broadcastErgebnisVorschauAktualisieren();
    return {
      resultPreview,
      croppedResultPreview: document.querySelector("#broadcast-result-preview .reference-photo").outerHTML,
      athletePreview: document.querySelector("#broadcast-athlete-preview .reference-athlete").outerHTML,
      resultHtml: createSportsStoryScreenHtml(resultModel),
      athleteHtml: await createSportsStoryScreenOutputHtml(athleteModel),
      croppedHtml, noPhotoHtml,
      profile, competition, rows,
      manifest: {
        mode: "result", format: "events", competition,
        result: {
          id: "r1", discipline: "100 m", category: "U18", round: "Finale", result_type: "individual",
          result_text: "12,34 s", placement: 2, medal: "Silber",
          canonical_participants: [{ profileId: "p1", name: profile.name, role: "athlete", position: 1, isReserve: false }]
        }
      }
    };
  });
  const standalone = await page.context().newPage();
  await standalone.route("**/*", route => route.abort());
  await standalone.emulateMedia({ reducedMotion: "reduce" });
  await standalone.setContent(fixture.resultHtml);
  expect(await standalone.locator(".result-card .reference-result").evaluate(node => node.outerHTML))
    .toBe(fixture.resultPreview);
  await standalone.close();
  const athleteStandalone = await page.context().newPage();
  await athleteStandalone.route("**/*", route => route.abort());
  await athleteStandalone.emulateMedia({ reducedMotion: "reduce" });
  await athleteStandalone.setContent(fixture.athleteHtml);
  const athleteImage = athleteStandalone.locator(".scene.active .athlete-output-image");
  await expect(athleteImage).toHaveCount(1);
  await expect(athleteImage).toHaveJSProperty("naturalWidth", 1080);
  await expect(athleteImage).toHaveJSProperty("naturalHeight", 1215);
  expect(await athleteStandalone.locator("#sports-story-data").evaluate(node =>
    JSON.parse(node.textContent).results.map(result => result.id)
  )).toEqual(["r1", "r2"]);
  expect(await athleteStandalone.locator("#sports-story-data").evaluate(node =>
    JSON.parse(node.textContent).athlete.id
  )).toBe("p1");
  await athleteStandalone.close();
  const cropStandalone = await page.context().newPage();
  await cropStandalone.emulateMedia({ reducedMotion: "reduce" });
  await cropStandalone.setContent(fixture.croppedHtml);
  const croppedPhoto = cropStandalone.locator(".scene.active .athlete-output-image");
  await expect(croppedPhoto).toHaveJSProperty("naturalWidth", 1080);
  await expect(croppedPhoto).toHaveJSProperty("naturalHeight", 1215);
  await cropStandalone.close();
  const noPhotoStandalone = await page.context().newPage();
  await noPhotoStandalone.emulateMedia({ reducedMotion: "reduce" });
  await noPhotoStandalone.setContent(fixture.noPhotoHtml);
  await expect(noPhotoStandalone.locator(".scene.active .athlete-output-image")).toHaveJSProperty("naturalWidth", 1080);
  await noPhotoStandalone.close();

  await page.evaluate(manifest => localStorage.setItem("reference-layout-test", JSON.stringify(manifest)), fixture.manifest);
  await page.goto("/slzb-v3/sports-broadcast.html?mode=manifest&manifestId=reference-layout-test");
  await expect(page.locator("#root .reference-result")).toBeVisible();
  expect(await page.locator("#root .reference-result").evaluate(node => node.outerHTML))
    .toBe(fixture.resultPreview);

  await page.route("**/slzb-v3/config.js", route => route.fulfill({
    contentType: "application/javascript",
    body: "window.SLZB_CONFIG={supabaseUrl:location.origin,supabaseAnonKey:'test'};"
  }));
  await page.route("**/rest/v1/**", route => {
    const table = new URL(route.request().url()).pathname.split("/").at(-1);
    const values = {
      athleten_profile: [fixture.profile],
      competitions: [fixture.competition],
      competition_results: fixture.rows,
      competition_result_participants: [],
      datenschutz_widerspruch: []
    };
    return route.fulfill({ json: values[table] || [] });
  });
  await page.goto("/slzb-v3/sports-broadcast.html?mode=athlete&athleteId=p1&competitionId=event&format=events");
  await expect(page.locator("#root .reference-athlete")).toBeVisible();
  expect(await page.locator("#root .reference-athlete").evaluate(node => node.outerHTML))
    .toBe(fixture.athletePreview);
});

test("dynamic athlete outputs reuse the original renderer in all monitor formats", async ({ page }, testInfo) => {
  await page.goto("/tests/e2e/blank.html");
  for (const script of [
    "slzb-v3/poster.js",
    "slzb-v3/features/media/image-crop.js",
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/athletes/athlete-renderers.js",
    "slzb-v3/features/output/sports-story-output.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  const assets = await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 300;
    const context = canvas.getContext("2d");
    const gradient = context.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#0b63ce");
    gradient.addColorStop(1, "#e2001a");
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/png");
    const logoCanvas = document.createElement("canvas");
    logoCanvas.width = 320;
    logoCanvas.height = 120;
    const logoContext = logoCanvas.getContext("2d");
    logoContext.fillStyle = "#003366";
    logoContext.fillRect(0, 0, 320, 120);
    logoContext.fillStyle = "#fff";
    logoContext.font = "bold 72px Arial";
    logoContext.fillText("SLZB", 24, 88);
    const logo = new Image();
    logo.src = logoCanvas.toDataURL("image/png");
    await logo.decode();
    _slzbLogo = logo;
    window._slzbLogo = logo;
    window.SLZB_DB = { getSportart: () => null };
    window.ladeMontserrat = async () => {};
    window.ladeLogo = async () => logo;
    return { photo };
  });
  const profile = {
    id: "p1",
    name: "Katherine Alexandria Champion von Hohenstein-Wittgenstein",
    sportart: "Schwimmen",
    klasse: "U18",
    kader: "Landeskader"
  };
  const rows = [
    {
      id: "result-1", competition_id: "event", result_type: "individual",
      discipline: "100 m Freistil", round: "Finale", placement: 1, medal: "Gold",
      result_text: "12,34 s", source_data: { _import: { category: "U18", result_status: "OK" } },
      participants: [{ athlete_profile_id: "p1", participant_role: "athlete", profile }]
    },
    {
      id: "result-2", competition_id: "event", result_type: "individual",
      discipline: "200 m Freistil", round: "Finale", placement: 2, medal: "Silber",
      result_text: "24,68 s", source_data: { _import: { category: "U18", result_status: "OK" } },
      participants: [{ athlete_profile_id: "p1", participant_role: "athlete", profile }]
    }
  ];
  const competition = {
    id: "event",
    name: "Berliner Meisterschaft",
    location: "Berlin",
    participants: [profile],
    results: rows
  };
  await page.setViewportSize({ width: 540, height: 675 });
  await page.evaluate(async ({ profile, photo }) => {
    const image = new Image();
    image.src = photo;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 540;
    canvas.height = 675;
    await zeichneAthletQuadrat(canvas.getContext("2d"), 540, 675, {
      name: profile.name,
      sportart: profile.sportart,
      klasse: profile.klasse,
      kader: profile.kader,
      veranstaltung: "Berliner Meisterschaft",
      ort: "Berlin",
      erfolge: ["1. Platz · 100 m Freistil · U18 · Finale · 12,34 s", "2. Platz · 200 m Freistil · U18 · Finale · 24,68 s"],
      bild: image,
      akzent: "blau"
    });
    document.documentElement.style.cssText = "width:100%;height:100%;margin:0";
    document.body.style.cssText = "width:100%;height:100%;margin:0;background:#000";
    canvas.id = "original-athlete-preview";
    canvas.style.cssText = "display:block;width:100vw;height:100vh";
    document.body.replaceChildren(canvas);
  }, { profile, photo: assets.photo });
  await expect(page.locator("#original-athlete-preview")).toHaveJSProperty("width", 540);
  await expect(page.locator("#original-athlete-preview")).toHaveJSProperty("height", 675);
  await page.screenshot({ path: testInfo.outputPath("a-original-athlete-preview.png") });

  const renderFormat = async (format, width, height, screenshotName) => {
    const output = await page.evaluate(async ({ format, rows, competition, photo }) => {
      const base = createSportsStoryViewModel({
        storyType: "athlete-selected-results",
        resultIds: rows.map(row => row.id),
        profileId: "p1",
        format,
        theme: "slzb-default",
        media: { mode: "auto" },
        motion: { enabled: false }
      }, rows, competition, { approvedProfileMediaById: { p1: photo } });
      const originalRenderer = window.zeichneAthletQuadrat;
      const calls = [];
      window.zeichneAthletQuadrat = async (context, renderWidth, renderHeight, options) => {
        calls.push({
          width: renderWidth,
          height: renderHeight,
          showHeader: options.showHeader,
          cardTopRatio: options.cardTopRatio
        });
        return originalRenderer(context, renderWidth, renderHeight, options);
      };
      try {
        return {
          html: await createSportsStoryScreenOutputHtml(base),
          calls,
          profileId: base.athlete.id
        };
      } finally {
        window.zeichneAthletQuadrat = originalRenderer;
      }
    }, { format, rows, competition, photo: assets.photo });
    expect(output.profileId).toBe("p1");
    expect(output.calls).toEqual([{
      width,
      height,
      showHeader: format !== "reel-9x16",
      cardTopRatio: format === "reel-9x16" ? 0.33 : 0.35
    }]);
    const screen = await page.context().newPage();
    await screen.setViewportSize({ width, height });
    const pageErrors = [];
    screen.on("pageerror", error => pageErrors.push(error.message));
    await screen.setContent(output.html);
    const rendered = screen.locator(".athlete-output-image");
    await expect(rendered, pageErrors.join("\n")).toHaveCount(1);
    screen.removeAllListeners("pageerror");
    await expect(rendered).toHaveJSProperty("naturalWidth", width);
    await expect(rendered).toHaveJSProperty("naturalHeight", height);
    await expect(screen.locator(".brand, .story-label, .broadcast-wipe, .wipe-logo, .wipe-fallback")).toHaveCount(0);
    await screen.setViewportSize({ width: width * 0.8, height: height * 0.8 });
    await screen.waitForFunction(() =>
      document.querySelector(".story-screen").style.transform.includes("scale(0.8)")
    );
    const scaledOutput = await screen.evaluate(() => {
      const screenElement = document.querySelector(".story-screen");
      const { x, y, width, height } = screenElement.getBoundingClientRect();
      return {
        viewport: [innerWidth, innerHeight],
        transform: screenElement.style.transform,
        bounds: { x, y, width, height }
      };
    });
    expect(scaledOutput).toMatchObject({
      viewport: [width * 0.8, height * 0.8],
      bounds: {
        x: 0,
        y: 0,
        width: width * 0.8,
        height: height * 0.8
      }
    });
    await expect(rendered).toHaveCSS("object-fit", "contain");
    await screen.setViewportSize({ width, height });
    if (format === "reel-9x16") {
      await expect(rendered).toHaveJSProperty("alt", "Athletenvorstellung · Seite 1 von 1");
      const box = await rendered.boundingBox();
      expect(box).toMatchObject({ x: 0, y: 0, width, height });
    }
    await screen.screenshot({ path: testInfo.outputPath(screenshotName) });
    await screen.close();
  };

  await renderFormat("screen-16x9", 1920, 1080, "b-monitor-full.png");
  await renderFormat("screen-split", 1080, 1215, "c-monitor-split.png");
  await renderFormat("reel-9x16", 1080, 1920, "d-reel-no-header-final.png");

  await page.emulateMedia({ reducedMotion: "reduce" });
  const reducedMotionRows = [
    ...rows,
    {
      ...rows[0],
      id: "result-3",
      discipline: "400 m Freistil",
      result_text: "48,00 s"
    }
  ];
  const reducedMotionHtml = await page.evaluate(async ({ rows, competition, photo }) => {
    const model = createSportsStoryViewModel({
      storyType: "athlete-selected-results",
      resultIds: rows.map(row => row.id),
      profileId: "p1",
      format: "screen-split",
      theme: "slzb-default",
      media: { mode: "auto" },
      motion: { enabled: true }
    }, rows, competition, { approvedProfileMediaById: { p1: photo } });
    return createSportsStoryScreenOutputHtml(model);
  }, { rows: reducedMotionRows, competition, photo: assets.photo });
  const movingAthletePage = await page.context().newPage();
  await movingAthletePage.setContent(reducedMotionHtml.replaceAll(
    "dataset.duration='5000'",
    "dataset.duration='1800'"
  ));
  await expect(movingAthletePage.locator(".broadcast-wipe, .wipe-logo, .wipe-fallback")).toHaveCount(0);
  await movingAthletePage.evaluate(() => {
    const root = document.querySelector("#story-scenes");
    const activePhase = () => root.querySelector(".scene.active")?.dataset.phase || null;
    window.__activeSceneSequence = [activePhase()];
    new MutationObserver(() => {
      const phase = activePhase();
      if (phase && window.__activeSceneSequence.at(-1) !== phase) {
        window.__activeSceneSequence.push(phase);
      }
    }).observe(root, { subtree: true, attributes: true, attributeFilter: ["class"] });
  });
  await movingAthletePage.waitForFunction(() =>
    window.__activeSceneSequence.length >= 3, null, { timeout: 5000 }
  );
  expect(await movingAthletePage.evaluate(() => window.__activeSceneSequence.slice(0, 3)))
    .toEqual(["results-page-1", "results-page-2", "results-page-1"]);
  await movingAthletePage.close();

  const reducedMotionPage = await page.context().newPage();
  await reducedMotionPage.emulateMedia({ reducedMotion: "reduce" });
  await reducedMotionPage.setContent(reducedMotionHtml);
  await expect(reducedMotionPage.locator(".scene")).toHaveCount(2);
  await expect(reducedMotionPage.locator('.scene[data-page="1"]')).toHaveClass(/active/);
  await reducedMotionPage.waitForTimeout(3800);
  await expect(reducedMotionPage.locator('.scene[data-page="1"]')).toHaveClass(/active/);
  await expect(reducedMotionPage.locator('.scene[data-page="2"]')).not.toHaveClass(/active/);
  await reducedMotionPage.close();
});
