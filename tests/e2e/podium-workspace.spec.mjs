import { expect, test } from "@playwright/test";
import { mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

test("full-screen motion respects reduced-motion changes", async ({ page }) => {
  await page.goto("/slzb-v3/index.html");
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/podium-output.js") });
  const html = await page.evaluate(() => window.createPodiumScreenHtml({
    format: "screen-16x9",
    motion: { enabled: true },
    competition: { name: "Synthetic event" },
    discipline: { name: "500 m" },
    results: [1, 2, 3].map(placement => ({
      placement,
      participants: [{ name: `Athlete ${placement}` }],
      resultText: `${placement}:00`
    }))
  }));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent(html);
  const activePhase = () => page.locator(".scene.active").getAttribute("data-phase");
  await expect.poll(activePhase).toBe("podium");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(activePhase).toBe("intro");
  await expect.poll(activePhase, { timeout: 3500 }).toBe("place-3");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(activePhase).toBe("podium");
});

test("crop controls isolate image state, update zoom and position, and reset on image changes", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/media/image-crop.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/media/result-media-schema.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/media/image-position-editor.js") });
  const state = await page.evaluate(async () => {
    window.ladeBild = async () => ({ width: 200, height: 100 });
    window.drawCover = () => {};
    const writes = [];
    window.Backend = {
      client: {
        from(table) {
          return {
            select() {
              return { limit: async () => ({ error: null }) };
            },
            update(values) {
              writes.push({ table, values });
              return { eq: async (_column, id) => ({ error: null, id }) };
            }
          };
        }
      }
    };
    const first = {
      id: "result-one",
      participants: [{ name: "Alex" }],
      selectedMedia: {
        source: "event-result",
        mediaId: "00000000-0000-4000-8000-000000000001",
        cropSettings: {
          "screen-16x9": { x: 0.4, y: 0.2, zoom: 1.2 },
          "feed-4x5": { x: 0.65, y: 0.4, zoom: 1.4 }
        },
        url: "data:image/png;base64,ONE"
      },
      mediaChoices: [
        {
          source: "event-result",
          mediaId: "00000000-0000-4000-8000-000000000001",
          url: "data:image/png;base64,ONE"
        },
        { source: "profile", profileId: "profile-one", url: "data:image/png;base64,TWO" }
      ],
      mediaSelection: "auto",
      crop: undefined
    };
    const second = {
      id: "result-two",
      participants: [{ name: "Jordan" }],
      selectedMedia: { source: "profile", profileId: "profile-two", url: "data:image/png;base64,THREE" },
      crop: { x: 0.25, y: 0.75, zoom: 2 }
    };
    const changes = [];
    const container = document.createElement("div");
    document.body.append(container);
    await outputBildCropControls(container, [first, second], "feed-4x5", (result, crop, options = {}) => {
      changes.push({ id: result.id, crop: { ...crop }, mediaChanged: Boolean(options.mediaChanged) });
    });
    const firstFieldset = container.querySelector("fieldset");
    const loaded = { ...first.crop };
    const [zoom, x, y] = firstFieldset.querySelectorAll('input[type="range"]');
    zoom.value = "150";
    zoom.dispatchEvent(new Event("input", { bubbles: true }));
    x.value = "75";
    x.dispatchEvent(new Event("input", { bubbles: true }));
    y.value = "35";
    y.dispatchEvent(new Event("input", { bubbles: true }));
    const adjusted = { ...first.crop };
    const otherBeforeReset = { ...second.crop };
    const save = [...firstFieldset.querySelectorAll("button")]
      .find(button => button.textContent.includes("Social 4:5"));
    save.click();
    await new Promise(resolve => setTimeout(resolve, 0));
    const saved = writes[0];
    firstFieldset.querySelector('button').click();
    const reset = { ...first.crop };
    const source = firstFieldset.querySelector("select");
    source.value = "profile";
    source.dispatchEvent(new Event("change", { bubbles: true }));
    return {
      adjusted,
      loaded,
      otherBeforeReset,
      reset,
      selectedSource: first.selectedMedia.source,
      switchedCrop: first.crop,
      otherAfterSwitch: second.crop,
      lastChange: changes.at(-1),
      saved
    };
  });
  expect(state.adjusted).toEqual({ x: 0.75, y: 0.35, zoom: 1.5 });
  expect(state.loaded).toEqual({ x: 0.65, y: 0.4, zoom: 1.4 });
  expect(state.otherBeforeReset).toEqual({ x: 0.25, y: 0.75, zoom: 2 });
  expect(state.reset).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
  expect(state.selectedSource).toBe("profile");
  expect(state.switchedCrop).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
  expect(state.otherAfterSwitch).toEqual({ x: 0.25, y: 0.75, zoom: 2 });
  expect(state.lastChange).toMatchObject({ id: "result-one", mediaChanged: true });
  expect(state.saved.table).toBe("competition_result_media");
  expect(state.saved.values).toEqual({
    crop_settings: {
      "screen-16x9": { x: 0.4, y: 0.2, zoom: 1.2 },
      "feed-4x5": { x: 0.75, y: 0.35, zoom: 1.5 }
    }
  });
});

test("broadcast photo choices require exact result links and channel-approved individual profiles", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/broadcast-studio.js") });
  const choices = await page.evaluate(async () => {
    const calls = [];
    window.podiumResultViewModel = result => ({
      isTeam: result.isTeam,
      participants: result.participants.map(profileId => ({ profileId }))
    });
    window.podiumApprovedOutputMedia = async (definition, options, channel, competition) => {
      calls.push({ definition, options, channel, competitionId: competition.id });
      return {
        eventMediaByResultId: {
          linked: {
            resultId: "linked",
            mediaId: "media-linked",
            url: "approved-event-photo"
          },
          wrong: {
            resultId: "another-result",
            mediaId: "media-wrong",
            url: "unlinked-photo"
          }
        },
        profileMediaById: {
          "profile-one": "approved-profile-photo",
          "profile-two": "team-member-photo"
        }
      };
    };
    const competition = {
      id: "competition-one",
      results: []
    };
    const linked = {
      id: "linked",
      media: [{
        id: "media-linked",
        result_id: "linked",
        storage_path: "result/photo.jpg",
        media_type: "image"
      }],
      participants: ["profile-one"]
    };
    const wrongLink = {
      id: "wrong",
      media: [{
        id: "media-wrong",
        result_id: "different-result",
        storage_path: "result/wrong.jpg",
        media_type: "image"
      }],
      participants: ["profile-one"]
    };
    const team = {
      id: "team",
      isTeam: true,
      participants: ["profile-one", "profile-two"]
    };
    const approved = await broadcastErgebnisFreigegebeneFotosLaden(
      { competition, result: linked },
      "social"
    );
    const rejectedLink = await broadcastErgebnisFreigegebeneFotosLaden(
      { competition, result: wrongLink },
      "events"
    );
    const teamChoices = await broadcastErgebnisFreigegebeneFotosLaden(
      { competition, result: team },
      "events"
    );
    return { approved, rejectedLink, teamChoices, calls };
  });
  expect(choices.approved.map(({ key, source }) => ({ key, source }))).toEqual([
    { key: "event-result:media-linked", source: "event-result" },
    { key: "profile:profile-one", source: "profile" }
  ]);
  expect(choices.rejectedLink).toEqual([
    { key: "profile:profile-one", source: "profile", label: "Freigegebenes Einzel-Profilfoto", url: "approved-profile-photo", profileId: "profile-one" }
  ]);
  expect(choices.teamChoices).toEqual([]);
  expect(choices.calls.map(call => call.channel)).toEqual(["social", "events", "events"]);
});

test("multiformat previews, downloads and print use the canonical podium", async ({ page }, testInfo) => {
  test.setTimeout(60000);
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1200, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/tests/e2e/blank.html");
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = "/slzb-v3/";
    document.head.append(base);
  });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/events/competition-result-view-model.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/media/image-crop.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/poster.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/a3-print-renderer.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/a3-layout-renderers.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/podium-output.js") });
  await page.evaluate(() => {
    const competition = {
      id: "multiformat", name: "Synthetische Meisterschaft", location: "Berlin",
      starts_on: "2026-12-10",
      results: [1, 2, 3].map(placement => ({
        id: `result-${placement}`, competition_id: "multiformat",
        result_type: placement === 1 ? "team" : "individual",
        discipline: "500 m", round: "Finale", placement,
        result_text: `${placement}:02,34`, status: "bestaetigt",
        source_data: { _import: { category: "Mixed", result_status: "OK" } },
        participants: (placement === 1 ? ["Alexandria Strongfield", "Maximilian Independent"] : [
          placement === 2 ? "Katherine Champion With A Long Name" : "Christopher Marathon"
        ]).map((name, index) => ({
          athlete_profile_id: `profile-${placement}-${index}`, position: index + 1,
          profile: {
            id: `profile-${placement}-${index}`, name,
            bild_url: placement === 1 && index === 0
              ? "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII="
              : null
          }
        }))
      }))
    };
    window._competitionsVerwaltung = [competition];
    window.SLZB_DB = { getSportart: () => null };
    const renderA3 = window.zeichneA3Vollbild;
    window.zeichneA3Vollbild = async (canvasId, entity) => {
      window.__lastPodiumA3Entity = entity;
      return renderA3(canvasId, entity);
    };
    window.esc = value => String(value ?? "");
    window.toast = () => {};
    window.pruefeDatenschutzKanal = async names => ({
      allowed: true, decisions: names.map(name => ({
        name, nameBlocked: false, photoBlocked: false,
        entry: { foto_social: false, foto_events: false, foto_print: false }
      }))
    });
    window.ladeLogo = async () => {
      const image = new Image();
      image.src = new URL("/slzb-v3/slzb-logo.png", location.origin).href;
      await image.decode();
      return image;
    };
    window.openPodiumOutput(competition.id);
  });
  const select = page.locator("#podium-output-format");
  const previewButton = page.locator("#podium-preview-button");
  const create = page.locator("#podium-create-button");
  let phaseIndex = 0;
  const preview = async format => {
    await select.selectOption(format);
    await previewButton.click();
    try {
      await expect(create).toBeEnabled();
    } catch (error) {
      throw new Error(`${error.message}\n${await page.locator("#podium-output-error").textContent()}`);
    }
    phaseIndex = 0;
  };
  const readDynamicSequence = frame => frame.evaluate(node => {
    const html = node.contentWindow.broadcastDynamicStandaloneHtml();
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const data = JSON.parse(parsed.querySelector("#scene-data").textContent);
    return {
      phases: data.phases,
      durations: data.durations,
      scenes: data.scenes.map(markup => {
        const document = new DOMParser().parseFromString(markup, "text/html");
        return {
          text: document.querySelector(".scene")?.textContent || "",
          markup: document.body.innerHTML
        };
      })
    };
  });
  const showPhase = async (frame, phase) => {
    const sequence = await readDynamicSequence(frame);
    const activeScene = frame.contentFrame().locator("#root .scene");
    const targetIndex = sequence.phases.indexOf(phase);
    expect(targetIndex, `missing ${phase} in ${sequence.phases}`).toBeGreaterThanOrEqual(0);
    const steps = (targetIndex - phaseIndex + sequence.phases.length) % sequence.phases.length;
    for (let index = 0; index < steps; index += 1) {
      const state = await frame.evaluate(element => {
        const view = element.contentWindow;
        const before = view.eval("teamSceneIndex");
        view._nativeSceneController.next();
        return {
          before,
          after: view.eval("teamSceneIndex"),
          sceneCount: element.contentDocument.querySelectorAll("#root > .scene").length
        };
      });
      expect(state.sceneCount, JSON.stringify({ state, pageErrors })).toBe(1);
      const activeIndex = (phaseIndex + index + 1) % sequence.phases.length;
      await expect(activeScene).toBeVisible();
      await expect(activeScene).toContainText(sequence.scenes[activeIndex].text);
    }
    phaseIndex = targetIndex;
    await expect(activeScene).toBeVisible();
    await frame.evaluate(element => element.contentDocument.getAnimations()
      .filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
      .forEach(animation => animation.finish()));
  };
  await preview("screen-split");
  let frame = page.getByTitle("Vorschau des dynamischen PODIUM Monitor Split");
  const splitSequence = await readDynamicSequence(frame);
  expect(splitSequence.phases).toEqual(["intro", "place-3", "place-2", "place-1", "podium"]);
  expect(splitSequence.durations).toEqual([2000, 3000, 3000, 4000, 6000]);
  expect(splitSequence.scenes[3].text).toContain("Alexandria Strongfield");
  expect(splitSequence.scenes[3].text).toContain("Maximilian Independent");
  expect(splitSequence.scenes[4].text).toContain("Christopher Marathon");
  await showPhase(frame, "place-1");
  await expect(frame.contentFrame().locator("#root .photo")).toHaveCount(0);
  await frame.screenshot({ path: testInfo.outputPath("split-place-1.png") });
  await showPhase(frame, "podium");
  await frame.screenshot({ path: testInfo.outputPath("split-podium.png") });

  await preview("screen-16x9");
  frame = page.getByTitle("Vorschau des dynamischen PODIUM Monitor Full");
  const monitorSequence = await readDynamicSequence(frame);
  expect(monitorSequence.phases).toEqual(["intro", "place-3", "place-2", "place-1", "podium"]);
  expect(monitorSequence.durations).toEqual([2000, 3000, 3000, 4000, 6000]);
  await showPhase(frame, "place-1");
  await frame.screenshot({ path: testInfo.outputPath("monitor-place-1.png") });

  await preview("reel-9x16");
  frame = page.getByTitle("Vorschau des dynamischen PODIUM Reel");
  const reelSequence = await readDynamicSequence(frame);
  expect(reelSequence.phases).toEqual([
    "intro", "place-3", "place-2", "place-1", "podium", "outro"
  ]);
  expect(reelSequence.durations).toEqual([2000, 3000, 3000, 4000, 4000, 2000]);
  expect(reelSequence.scenes[5].text).toContain("#SLZBerlin");
  expect(await frame.evaluate(node => node.clientWidth / node.clientHeight)).toBeCloseTo(9 / 16, 2);
  await showPhase(frame, "place-1");
  await frame.screenshot({ path: testInfo.outputPath("reel-place-1.png") });
  await showPhase(frame, "podium");
  await frame.screenshot({ path: testInfo.outputPath("reel-podium.png") });
  const reelDownload = page.waitForEvent("download");
  await create.click();
  const reel = await reelDownload;
  const reelPath = testInfo.outputPath("reel.html");
  await reel.saveAs(reelPath);
  const reelHtml = await readFile(reelPath, "utf8");
  expect(reel.suggestedFilename()).toBe("slzb-podium-reel.html");
  expect(reelHtml).toContain("data:image/png;base64,");
  expect(reelHtml).not.toMatch(/slzb-logo\.png|slzb-v3\//);
  const timeline = await page.context().newPage();
  await timeline.setContent(reelHtml);
  const reelTimeline = reelSequence.phases.map((phase, index) => [
    phase, reelSequence.durations[index]
  ]);
  for (let index = 0; index < reelTimeline.length; index += 1) {
    const [phase, duration] = reelTimeline[index];
    await expect(timeline.locator(".dynamic-standalone-scene.active")).toHaveAttribute("data-phase", phase);
    const startedAt = Date.now();
    const nextPhase = reelTimeline[(index + 1) % reelTimeline.length][0];
    await expect(timeline.locator(".dynamic-standalone-scene.active"))
      .toHaveAttribute("data-phase", nextPhase, { timeout: duration + 1500 });
    const elapsed = Date.now() - startedAt;
    expect(elapsed).toBeGreaterThanOrEqual(duration - 350);
    expect(elapsed).toBeLessThan(duration + 1500);
  }
  await timeline.close();
  const standalone = await page.context().newPage();
  const offlineRequests = [];
  standalone.on("request", request => offlineRequests.push(request.url()));
  await standalone.route("**/*", route => route.abort());
  await standalone.emulateMedia({ reducedMotion: "reduce" });
  await standalone.setContent(reelHtml);
  await expect(standalone.locator('.dynamic-standalone-scene.active[data-phase="intro"]')).toBeVisible();
  await expect(standalone.locator(".dynamic-standalone-scene")).toHaveCount(6);
  await expect(standalone.locator(".podium-brand .brand-logo")).toHaveAttribute("src", /^data:image\/png;base64,/);
  await expect.poll(() => standalone.locator(".brand-logo").evaluate(logo => logo.naturalWidth)).toBeGreaterThan(0);
  expect(offlineRequests.filter(url => /^https?:/.test(url))).toEqual([]);
  expect(reelHtml).not.toMatch(/<script[^>]+src=|<(?:img|link)[^>]+(?:src|href)="https?:/i);
  await standalone.close();

  await page.evaluate(() => {
    window.ladeMontserrat = () => new Promise(resolve => { window.releasePodiumFont = resolve; });
  });
  await select.selectOption("feed-4x5");
  await previewButton.click();
  await expect(create).toBeDisabled();
  await expect(page.getByLabel("Instagram-Podiumvorschau")).toBeHidden();
  await expect.poll(() => page.evaluate(() => typeof window.releasePodiumFont)).toBe("function");
  await page.evaluate(() => window.releasePodiumFont());
  await expect(create).toBeEnabled();
  const canvas = page.getByLabel("Instagram-Podiumvorschau");
  await expect(canvas).toBeVisible();
  await canvas.screenshot({ path: testInfo.outputPath("social.png") });
  const socialDownload = page.waitForEvent("download");
  await create.click();
  const social = await socialDownload;
  const socialPath = testInfo.outputPath("social.png.download");
  await social.saveAs(socialPath);
  const png = await readFile(socialPath);
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
  await page.evaluate(() => { window.ladeMontserrat = async () => {}; });

  await preview("print-a3-landscape");
  const a3Preview = page.locator('canvas[title="Vorschau A3 quer"]');
  await expect(a3Preview).toBeVisible();
  const a3Dimensions = await a3Preview.evaluate(canvas => [canvas.width, canvas.height]);
  expect(a3Dimensions).toEqual([1587, 1123]);
  const a3Entity = await page.evaluate(() => window.__lastPodiumA3Entity);
  expect(a3Entity.beteiligte.map(person => person.anzeigename).sort()).toEqual([
    "Christopher Marathon",
    "Katherine Champion With A Long Name",
    "Alexandria Strongfield",
    "Maximilian Independent"
  ].sort());
  expect(a3Entity.wettbewerbText).toBe("Synthetische Meisterschaft");
  expect(a3Entity.disziplin).toBe("500 m · Mixed · Finale");
  expect(a3Entity.ergebnisText).toContain("Platz 1: 1:02,34");
  expect(a3Entity.ergebnisText).toContain("Platz 3: 3:02,34");
  await a3Preview.screenshot({ path: testInfo.outputPath("a3.png") });
  await page.evaluate(() => {
    const open = window.open;
    window.open = (...args) => {
      const popup = open(...args);
      popup.print = () => { popup.document.body.dataset.printed = "yes"; };
      return popup;
    };
  });
  const printPopupPromise = page.waitForEvent("popup");
  await create.click();
  const printPage = await printPopupPromise;
  await expect.poll(() => printPage.locator("body").getAttribute("data-printed")).toBe("yes");
  const printImage = printPage.locator("body img");
  await expect(printImage).toHaveAttribute("src", /^data:image\/png;base64,/);
  await expect.poll(() => printImage.evaluate(image => [image.complete, image.naturalWidth, image.naturalHeight]))
    .toEqual([true, 1587, 1123]);
  await printPage.close();
});

test("long mixed teams remain visible in every static podium", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/podium-output.js") });
  const outputs = await page.evaluate(() => {
    const data = {
      format: "screen-split", motion: { enabled: false },
      competition: { name: "Synthetic Competition", location: "Berlin" },
      discipline: { name: "Mixed Relay", category: "U18", round: "Finale" },
      results: [1, 2, 3].map(placement => ({
        placement, resultText: "Official result 1:02,34 · " + "Relay result ".repeat(10), participants: [
          "Alexandria Strongfield", "Maximilian Independent",
          "Katherine Champion", "Christopher Marathon"
        ].map(name => ({ name }))
      }))
    };
    return Object.fromEntries(["screen-split", "screen-16x9", "reel-9x16", "print-a3-landscape"]
      .map(format => {
        data.format = format;
        return [format, format === "print-a3-landscape"
          ? window.createPodiumPrintHtml(data) : window.createPodiumScreenHtml(data)];
      }));
  });
  for (const [format, width, height] of [
    ["screen-split", 960, 1080], ["screen-16x9", 1920, 1080],
    ["reel-9x16", 1080, 1920], ["print-a3-landscape", 1260, 891]
  ]) {
    const output = await page.context().newPage();
    await output.setViewportSize({ width, height });
    await output.setContent(outputs[format]);
    const names = output.locator(format === "print-a3-landscape" ? ".place .names" : ".scene.active .name");
    await expect(names).toHaveCount(3);
    for (const name of await names.all()) {
      await expect(name).toContainText("Alexandria Strongfield");
      await expect(name).toContainText("Christopher Marathon");
      const fits = await name.evaluate(node => {
        const stage = node.closest(".poster, .scene").getBoundingClientRect();
        const rect = node.getBoundingClientRect();
        return node.scrollWidth <= node.clientWidth + 1 &&
          rect.top >= stage.top - 1 && rect.bottom <= stage.bottom + 1 &&
          rect.left >= stage.left - 1 && rect.right <= stage.right + 1;
      });
      expect(fits, `${format}: ${await name.textContent()}`).toBe(true);
    }
    const values = output.locator(format === "print-a3-landscape" ? ".place .result" : ".scene.active .value");
    for (const value of await values.all()) {
      await expect(value).toContainText("Official result 1:02,34");
      const fits = await value.evaluate(node => {
        const stage = node.closest(".poster, .scene").getBoundingClientRect();
        const rect = node.getBoundingClientRect();
        return node.scrollWidth <= node.clientWidth + 1 &&
          rect.top >= stage.top - 1 && rect.bottom <= stage.bottom + 1;
      });
      expect(fits, `${format}: long result`).toBe(true);
    }
    if (format !== "print-a3-landscape") {
      await output.evaluate(() => {
        document.querySelectorAll(".scene").forEach(scene =>
          scene.classList.toggle("active", scene.dataset.phase === "place-1"));
      });
      for (const item of await output.locator(".scene.active .name, .scene.active .value").all()) {
        const fits = await item.evaluate(node => {
          const scene = node.closest(".scene").getBoundingClientRect();
          const rect = node.getBoundingClientRect();
          return node.scrollWidth <= node.clientWidth + 1 &&
            rect.top >= scene.top - 1 && rect.bottom <= scene.bottom + 1;
        });
        expect(fits, `${format}: individual long content`).toBe(true);
      }
    }
    await output.close();
  }
});

async function assertBroadcastFrameFits(frame) {
  await expect.poll(() => frame.evaluate(element =>
    Boolean(element.contentDocument.querySelector("#root > .scene"))
  )).toBe(true);
  const layout = await frame.evaluate(element => {
    const view = element.contentWindow;
    const document = view.document;
    const scene = document.querySelector("#root > .scene");
    const rect = scene.getBoundingClientRect();
    return {
      viewport: { width: view.innerWidth, height: view.innerHeight },
      stage: {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height
      },
      scroll: {
        documentWidth: document.documentElement.scrollWidth,
        documentClientWidth: document.documentElement.clientWidth,
        bodyWidth: document.body.scrollWidth,
        bodyClientWidth: document.body.clientWidth
      }
    };
  });

  expect(layout.stage.width).toBe(layout.viewport.width);
  expect(layout.stage.height).toBe(layout.viewport.height);
  expect(layout.stage.x).toBeGreaterThanOrEqual(-1);
  expect(layout.stage.y).toBeGreaterThanOrEqual(-1);
  expect(layout.stage.x + layout.stage.width).toBeLessThanOrEqual(layout.viewport.width + 1);
  expect(layout.stage.y + layout.stage.height).toBeLessThanOrEqual(layout.viewport.height + 1);
  expect(layout.scroll.documentWidth).toBeLessThanOrEqual(layout.scroll.documentClientWidth);
  expect(layout.scroll.bodyWidth).toBeLessThanOrEqual(layout.scroll.bodyClientWidth);
  return layout;
}

async function assertVisibleSceneContentFits(frame, sceneSelector) {
  const layout = await frame.evaluate((element, selector) => {
    element.contentDocument.getAnimations().forEach(animation => {
      if (Number.isFinite(animation.effect?.getComputedTiming().endTime)) animation.finish();
    });
    const stage = element.contentDocument.querySelector("#root > .scene").getBoundingClientRect();
    const scene = element.contentDocument.querySelector(selector);
    const nodes = [scene, ...scene.querySelectorAll("*")];
    const overflow = nodes.flatMap(node => {
      const rect = node.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0 ||
          rect.left >= stage.left - 1 &&
          rect.top >= stage.top - 1 &&
          rect.right <= stage.right + 1 &&
          rect.bottom <= stage.bottom + 1) return [];
      return [{
        className: typeof node.className === "string" ? node.className : node.tagName,
        text: node.textContent?.trim().slice(0, 60),
        rect: [rect.left, rect.top, rect.right, rect.bottom],
        parentRect: node.parentElement
          ? (() => {
            const parent = node.parentElement.getBoundingClientRect();
            return [parent.left, parent.top, parent.right, parent.bottom];
          })()
          : null,
        gridColumns: getComputedStyle(node).gridTemplateColumns,
        stage: [stage.left, stage.top, stage.right, stage.bottom]
      }];
    });
    return { fits: overflow.length === 0, overflow };
  }, sceneSelector);
  expect(layout.fits, JSON.stringify(layout.overflow)).toBe(true);
}

async function assertNoHorizontalPageOverflow(page) {
  const layout = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    overflowing: [...document.querySelectorAll("body *")]
      .map(element => ({
        tag: element.tagName,
        id: element.id,
        className: typeof element.className === "string" ? element.className : "",
        left: element.getBoundingClientRect().left,
        right: element.getBoundingClientRect().right,
        width: element.getBoundingClientRect().width
      }))
      .filter(element =>
        element.left < -1 || element.right > document.documentElement.clientWidth + 1
      )
      .slice(0, 10)
  }));
  expect(layout.scrollWidth, JSON.stringify(layout)).toBeLessThanOrEqual(layout.clientWidth);
}

test("PODIUM standalone download embeds branding and remains asset-independent", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 960, height: 1080 });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
  await page.goto("/tests/e2e/blank.html");
  await page.setContent('<!doctype html><html lang="de"><head></head><body><main id="main-page"></main></body></html>');
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = "/slzb-v3/";
    document.head.append(base);
  });
  for (const script of [
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/media/image-crop.js",
    "slzb-v3/features/output/podium-output.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  await page.evaluate(() => {
    const competition = {
      id: "standalone-download-event",
      name: "Synthetische Monitor-Veranstaltung",
      location: "Berlin",
      starts_on: "2026-12-10",
      results: [1, 2, 3].map(placement => ({
        id: `standalone-result-${placement}`,
        competition_id: "standalone-download-event",
        result_type: "individual",
        event_date: "2026-12-10",
        discipline: "500 m",
        round: "Finale",
        placement,
        result_text: `1:0${placement},00`,
        status: "bestaetigt",
        source_data: { _import: { category: "Junioren B", result_status: "OK" } },
        participants: placement === 1 ? [
          {
            athlete_profile_id: "standalone-profile-1a",
            participant_role: "athlete",
            position: 1,
            profile: {
              id: "standalone-profile-1a",
              name: "Alexandria Strongfield",
              bild_url: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII="
            }
          },
          {
            athlete_profile_id: "standalone-profile-1b",
            participant_role: "athlete",
            position: 2,
            profile: { id: "standalone-profile-1b", name: "Maximilian Independent" }
          }
        ] : [{
          athlete_profile_id: `standalone-profile-${placement}`,
          participant_role: "athlete",
          position: 1,
          profile: {
            id: `standalone-profile-${placement}`,
            name: placement === 2
              ? "Katherine Champion With A Deliberately Long Name"
              : "Christopher Marathon"
          }
        }]
      }))
    };
    window._competitionsVerwaltung = [competition];
    window.esc = value => String(value ?? "");
    window.toast = () => {};
    window.pruefeDatenschutzKanal = async names => ({
      allowed: true,
      decisions: names.map(name => ({
        name,
        nameBlocked: false,
        photoBlocked: false,
        entry: { foto_social: false, foto_events: false, foto_print: false }
      }))
    });
    window.ladeLogo = async () => {
      const image = new Image();
      image.src = new URL("/slzb-v3/slzb-logo.png", location.origin).href;
      await image.decode();
      return image;
    };
    window.__podiumManifestTransferCount = 0;
    window.openPodiumOutput(competition.id);
  });

  const manifestRoute = "**/sports-broadcast.html?mode=manifest&transport=message**";
  await page.route(manifestRoute, route => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><script>
      const manifestId=new URLSearchParams(location.search).get('manifestId');
      addEventListener('message',event=>{
        if(event.data?.type==='slzb-broadcast-manifest'){
          parent.__podiumManifestTransferCount++;
        }
      });
      parent.postMessage({type:'wrong-type',manifestId},location.origin);
      parent.postMessage({type:'slzb-broadcast-ready',manifestId:'wrong'},location.origin);
      setTimeout(()=>parent.postMessage({
        type:'slzb-broadcast-ready',manifestId
      },location.origin),250);
    <\/script>`
  }));
  await page.locator("#podium-output-format").selectOption("screen-split");
  await page.locator("#podium-preview-button").click();
  await expect(page.locator("#podium-create-button")).toBeDisabled();
  await page.locator("#podium-output-close").click();
  await expect(page.locator(".modal-overlay")).toHaveCount(0);
  await page.waitForTimeout(350);
  expect(await page.evaluate(() => window.__podiumManifestTransferCount)).toBe(0);
  await page.unroute(manifestRoute);
  await page.evaluate(() => window.openPodiumOutput("standalone-download-event"));

  await page.locator("#podium-output-format").selectOption("screen-split");
  await page.getByRole("button", { name: "Vorschau", exact: true }).click();
  const preview = page.getByTitle("Vorschau des dynamischen PODIUM Monitor Split");
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate(frame =>
    Boolean(frame.contentDocument.querySelector("#root .scene"))
  )).toBe(true);
  const previewRatio = await preview.evaluate(frame =>
    frame.getBoundingClientRect().width / frame.getBoundingClientRect().height
  );
  expect(previewRatio).toBeCloseTo(8 / 9, 2);
  const previewLayout = await preview.evaluate(frame => {
    const document = frame.contentDocument;
    const scene = document.querySelector("#root .scene");
    const rect = scene.getBoundingClientRect();
    const standalone = new DOMParser().parseFromString(
      frame.contentWindow.broadcastDynamicStandaloneHtml(), "text/html"
    );
    const sequence = JSON.parse(standalone.querySelector("#scene-data").textContent);
    return {
      sceneCount: document.querySelectorAll("#root > .scene").length,
      viewport: [frame.contentWindow.innerWidth, frame.contentWindow.innerHeight],
      stage: [rect.width, rect.height],
      phases: sequence.phases,
      durations: sequence.durations,
      logo: document.querySelector(".brand-logo")?.src || ""
    };
  });
  expect(previewLayout.sceneCount).toBe(1);
  expect(previewLayout.stage).toEqual(previewLayout.viewport);
  expect(previewLayout.stage[0] / previewLayout.stage[1]).toBeCloseTo(8 / 9, 2);
  expect(previewLayout.phases).toEqual(["intro", "place-3", "place-2", "place-1", "podium"]);
  expect(previewLayout.durations).toEqual([2000, 3000, 3000, 4000, 6000]);
  expect(previewLayout.logo).toMatch(/^data:image\/png;base64,/);
  await expect(page.locator("#podium-create-button")).toBeEnabled();

  const downloadPromise = page.waitForEvent("download");
  await page.locator("#podium-create-button").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("slzb-podium-schulmonitor.html");
  expect(await download.failure()).toBeNull();

  const downloadDirectory = testInfo.outputPath("podium-standalone-download");
  await mkdir(downloadDirectory, { recursive: true });
  const downloadedFile = path.join(downloadDirectory, download.suggestedFilename());
  await download.saveAs(downloadedFile);
  const downloadedStats = await stat(downloadedFile);
  expect(downloadedStats.size).toBeGreaterThan(0);

  const standaloneHtml = await readFile(downloadedFile, "utf8");
  expect(standaloneHtml).toMatch(/data:image\/png;base64,[A-Za-z0-9+/]+=*/);
  expect(standaloneHtml).toContain("podium-brand");
  expect(standaloneHtml).toContain("dynamic-standalone-scene");
  expect(standaloneHtml).toContain("Alexandria Strongfield");
  expect(standaloneHtml).toContain("Katherine Champion With A Deliberately Long Name");
  expect(standaloneHtml).toContain("#SLZBerlin");
  expect(standaloneHtml).not.toMatch(/slzb-logo\.png|slzb-v3\/|<script[^>]+src=|<(?:img|link)[^>]+(?:src|href)="https?:/i);

  const sequence = await page.evaluate(html => {
    const document = new DOMParser().parseFromString(html, "text/html");
    const data = JSON.parse(document.querySelector("#scene-data").textContent);
    return { phases: data.phases, durations: data.durations };
  }, standaloneHtml);
  expect(sequence.phases).toEqual(["intro", "place-3", "place-2", "place-1", "podium"]);
  expect(sequence.durations).toEqual([2000, 3000, 3000, 4000, 6000]);
  const standalonePage = await page.context().newPage();
  const offlineRequests = [];
  const browserErrors = [];
  standalonePage.on("request", request => offlineRequests.push(request.url()));
  standalonePage.on("pageerror", error => browserErrors.push(error.message));
  await standalonePage.route("**/*", route => route.abort());
  await standalonePage.clock.install();
  await standalonePage.setContent(standaloneHtml);
  const activeScene = standalonePage.locator(".dynamic-standalone-scene.active");
  for (const [index, [phase, duration]] of [
    ["intro", 2000], ["place-3", 3000], ["place-2", 3000],
    ["place-1", 4000], ["podium", 6000]
  ].entries()) {
    await expect(activeScene).toHaveAttribute("data-phase", phase);
    await expect(activeScene).toHaveAttribute("data-duration", String(duration));
    if (phase === "place-1") {
      await expect(activeScene).toContainText("Alexandria Strongfield");
      await expect(activeScene).toContainText("Maximilian Independent");
    }
    if (phase === "podium") {
      await expect(activeScene).toContainText("Christopher Marathon");
      await expect(activeScene).toContainText("Katherine Champion With A Deliberately Long Name");
    }
    await standalonePage.clock.runFor(duration + (index < 4 ? 480 : 0));
  }
  await expect(activeScene).toHaveAttribute("data-phase", "intro");
  await expect.poll(() => standalonePage.locator(".brand-logo").evaluate(logo => logo.naturalWidth))
    .toBeGreaterThan(0);
  expect(offlineRequests.filter(url => /^https?:/.test(url))).toEqual([]);
  expect(browserErrors).toEqual([]);
  await standalonePage.close();

  const reducedMotionPage = await page.context().newPage();
  await reducedMotionPage.emulateMedia({ reducedMotion: "reduce" });
  await reducedMotionPage.setContent(standaloneHtml);
  await expect(reducedMotionPage.locator('.dynamic-standalone-scene.active[data-phase="intro"]')).toBeVisible();
  await expect(reducedMotionPage.locator("#next")).toBeVisible();
  await reducedMotionPage.locator("#next").click();
  await expect(reducedMotionPage.locator('.dynamic-standalone-scene.active[data-phase="place-3"]')).toBeVisible();
  await reducedMotionPage.close();

});

for (const [device, viewport] of [
  ["Desktop", { width: 1280, height: 800 }],
  ["Kleiner Desktop", { width: 960, height: 800 }],
  ["Mobil", { width: 390, height: 844 }]
]) {
test(`Trainer erstellt ein Podium aus der Veranstaltungsübersicht (${device})`, async ({ page }, testInfo) => {
  await page.setViewportSize(viewport);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
  await page.goto("/tests/e2e/blank.html");
  await page.setContent('<!doctype html><html lang="de"><head></head><body><main id="main-page"></main></body></html>');
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = "/slzb-v3/";
    document.head.append(base);
  });
  await page.addStyleTag({ path: path.join(root, "slzb-v3/style.css") });
  for (const script of [
    "slzb-v3/app.js",
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/events/workspace.js",
    "slzb-v3/features/media/image-crop.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js",
    "slzb-v3/features/output/broadcast-studio.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  await page.evaluate(async () => {
    window.ladeLogo = async () => {
      const image = new Image();
      image.src = new URL("/slzb-v3/slzb-logo.png", location.origin).href;
      await image.decode();
      window._slzbLogo = image;
      return image;
    };
    window.drawLogo = (context, x, y, maxHeight) => {
      const logo = window._slzbLogo;
      const width = maxHeight * logo.width / logo.height;
      context.drawImage(logo, x, y, width, maxHeight);
      return width;
    };
    const competition = {
      id: "synthetic-event",
      name: "Synthetische Veranstaltung",
      location: "Berlin",
      starts_on: "2026-12-10",
      participants: [],
      results: [1, 2, 3].map(placement => ({
        id: `result-${placement}`,
        competition_id: "synthetic-event",
        result_type: "individual",
        event_date: "2026-12-10",
        discipline: "500 m",
        round: "Finale",
        placement,
        result_text: `1:0${placement},00`,
        status: "bestaetigt",
        source_data: { _import: { category: "Junioren B", result_status: "OK" } },
        participants: [{
          athlete_profile_id: `profile-${placement}`,
          participant_role: "athlete",
          position: 1,
          profile: { id: `profile-${placement}`, name: `Synthetisch ${placement}` }
        }]
      }))
    };
    window._competitionsVerwaltung = [
      competition,
      { id: "empty-event", name: "Andere Veranstaltung", participants: [], results: [] }
    ];
    window.ladeCompetitionVerwaltung = async () => {};
    window.pruefeDatenschutzKanal = async names => ({
      allowed: true,
      decisions: names.map(name => ({ name, nameBlocked: false, photoBlocked: false }))
    });
    window.Auth = { rolle: () => "trainer", id: () => "synthetic-trainer", canDo: () => true };
    window.SLZB_DB = { erfolge: [] };
    for (const name of [
      "renderNeueMeldung", "renderErgebnisErfassung", "renderMeineMeldungen",
      "renderRueckfragen", "renderRedaktion", "renderErfolgDetail", "renderEinwilligungen",
      "renderDatenschutzImport", "renderAusgaben", "renderHighlightsSeite",
      "renderNachwuchswahlSeite", "renderCountdownSeite", "renderKalender",
      "renderVeranstaltungen", "zeigeAthletenProfileVerwaltung", "renderJubilaeumSeite",
      "renderSchulnachrichtenSeite", "renderArchiv", "renderStammdaten", "renderImport",
      "renderNutzerverwaltung", "renderMeinProfil", "renderVotingVerwaltung",
      "renderJahreschronik", "renderDiagnose", "renderPapierkorb"
    ]) window[name] = () => "";
    competitionWorkspaceQualityLoad = async () => ({
      competition,
      quality: {
        participants: { total: 3, missing: 0, matched: 3, status: "ready" },
        starts: { total: 3, withoutTime: 0, status: "ready" },
        results: { total: 3, status: "ready" },
        achievements: { total: 0, status: "blocked" },
        outputs: {
          team: { status: "ready", reason: "Bereit" },
          starts: { status: "ready", reason: "Bereit" },
          schedule: { status: "ready", reason: "Bereit" },
          results: { status: "ready", reason: "Bereit" },
          review: { status: "blocked", reason: "Noch nicht verfügbar" }
        },
        actions: []
      }
    });
    await competitionWorkspaceDashboardTest(competition.id);
  });

  await expect(page.getByRole("heading", { name: "Veranstaltungsübersicht" })).toBeVisible();
  await page.getByRole("button", { name: "Ausgaben öffnen" }).click();
  await expect(page.locator("#broadcast-competition")).toHaveValue("synthetic-event");
  await expect(page.getByRole("button", { name: "Podium", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Podium", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ausgaben erstellen · Podium" })).toBeVisible();
  await expect(page.locator("#podium-output-group")).toContainText("500 m · Junioren B · Finale");
  await expect(page.locator("#podium-output-format")).toHaveValue("screen-16x9");
  await page.locator("#podium-output-format").selectOption("feed-4x5");
  await expect(page.locator("#podium-output-media")).toHaveValue("auto");
  await expect(page.locator(".modal-overlay")).not.toContainText(/Renderer|View Model|Result-ID|JSON|feed-4x5|screen-16x9/);
  await expect(page.locator("#podium-motion-setting")).toBeHidden();
  await page.getByLabel("Fotos").selectOption({ label: "Ohne Fotos" });
  await page.getByRole("button", { name: "Vorschau", exact: true }).click();
  const feedPreview = page.getByLabel("Instagram-Podiumvorschau");
  await expect(feedPreview).toBeVisible();
  const feedPixels = await feedPreview.evaluate(canvas => {
    const context = canvas.getContext("2d");
    const sample = (x, y) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3);
    const text = context.getImageData(72, 157, 800, 60).data;
    let brightTextPixels = 0;
    for (let index = 0; index < text.length; index += 4) {
      if (text[index] > 220 && text[index + 1] > 220 && text[index + 2] > 220) {
        brightTextPixels += 1;
      }
    }
    return {
      top: sample(1050, 100),
      topEdge: sample(1050, 0),
      early: sample(1050, Math.round(canvas.height * 0.68)),
      lower: sample(1050, Math.round(canvas.height * 0.92)),
      brightTextPixels
    };
  });
  expect(feedPixels.topEdge[2]).toBeGreaterThan(feedPixels.topEdge[0] + 10);
  expect(feedPixels.topEdge[0]).toBeLessThan(20);
  expect(feedPixels.top[2]).toBeGreaterThan(feedPixels.top[0] + 10);
  expect(feedPixels.early[0]).toBeGreaterThan(feedPixels.early[2]);
  expect(feedPixels.lower[0]).toBeGreaterThan(feedPixels.lower[2] + 8);
  expect(feedPixels.lower[0]).toBeGreaterThan(feedPixels.early[0] + 8);
  expect(feedPixels.brightTextPixels).toBeGreaterThan(100);
  const feedDownload = page.waitForEvent("download");
  await page.locator("#podium-create-button").click();
  expect((await feedDownload).suggestedFilename()).toBe("slzb-podium-instagram.png");

  await page.locator("#podium-output-format").selectOption("screen-16x9");
  await expect(page.locator("#podium-create-button")).toBeDisabled();
  await expect(page.locator("#podium-motion-setting")).toBeVisible();
  await page.getByLabel("Bewegung auf dem Schulmonitor").uncheck();
  await page.getByRole("button", { name: "Vorschau", exact: true }).click();
  const screenFrame = page.getByTitle("Vorschau des dynamischen PODIUM Monitor Full");
  await expect(screenFrame).toBeVisible();
  await expect.poll(() => screenFrame.evaluate(frame =>
    Boolean(frame.contentDocument.querySelector("#root > .scene"))
  )).toBe(true);
  const screenBranding = await screenFrame.evaluate(frame => {
    const document = frame.contentDocument;
    const logo = document.querySelector(".brand-logo");
    const standalone = new DOMParser().parseFromString(
      frame.contentWindow.broadcastDynamicStandaloneHtml(), "text/html"
    );
    const sequence = JSON.parse(standalone.querySelector("#scene-data").textContent);
    return {
      logoLoaded: Boolean(logo?.complete && logo.naturalWidth > 0),
      logoSrc: logo?.src || "",
      fallbackHidden: document.querySelector(".brand-text")?.hidden || false,
      phase: document.querySelector("#root > .scene")?.className || "",
      phases: sequence.phases,
      durations: sequence.durations
    };
  });
  expect(screenBranding.logoLoaded).toBe(true);
  expect(screenBranding.logoSrc).toMatch(/^data:image\/png;base64,/);
  expect(screenBranding.fallbackHidden).toBe(true);
  expect(screenBranding.phases).toEqual(["intro", "place-3", "place-2", "place-1", "podium"]);
  expect(screenBranding.durations).toEqual([2000, 3000, 3000, 4000, 6000]);
  const initialLayout = await assertBroadcastFrameFits(screenFrame);
  await assertNoHorizontalPageOverflow(page);
  if (device === "Mobil") {
    await screenFrame.screenshot({ path: testInfo.outputPath("trainer-podium-mobile.png") });
  }
  await expect(screenFrame.contentFrame().locator("#root > .scene")).toContainText("PODIUM");
  await assertVisibleSceneContentFits(screenFrame, "#root > .scene");

  const resizedViewport = {
    width: Math.min(600, Math.max(370, viewport.width - 80)),
    height: viewport.height
  };
  await page.setViewportSize(resizedViewport);
  await expect.poll(() => screenFrame.evaluate(frame =>
    frame.contentWindow.innerWidth
  )).toBeGreaterThan(0);
  const resizedLayout = await assertBroadcastFrameFits(screenFrame);
  expect(resizedLayout.viewport.width).toBeLessThan(initialLayout.viewport.width);
  await assertNoHorizontalPageOverflow(page);

  const screenDownload = page.waitForEvent("download");
  await page.locator("#podium-create-button").click();
  const downloadedScreen = await screenDownload;
  expect(downloadedScreen.suggestedFilename()).toBe("slzb-podium-schulmonitor.html");
  const standaloneHtml = await readFile(await downloadedScreen.path(), "utf8");
  expect(standaloneHtml).toContain(screenBranding.logoSrc);
  expect(standaloneHtml).not.toMatch(/slzb-logo\.png|slzb-v3\//);
  const standalonePage = await page.context().newPage();
  await standalonePage.setViewportSize({ width: 1920, height: 1080 });
  await standalonePage.setContent(standaloneHtml);
  await expect.poll(() => standalonePage.locator(".brand-logo").evaluate(logo =>
    [logo.complete, logo.naturalWidth > 0, logo.src]
  )).toEqual([true, true, screenBranding.logoSrc]);
  await expect(standalonePage.locator(".brand-text")).toBeHidden();
  await expect(standalonePage.locator(".dynamic-standalone-scene")).toHaveCount(5);
  await standalonePage.close();

  await page.getByLabel("Bewegung auf dem Schulmonitor").check();
  await page.getByRole("button", { name: "Vorschau", exact: true }).click();
  await assertBroadcastFrameFits(screenFrame);
  await expect.poll(() => screenFrame.evaluate(frame => {
    const logo = frame.contentDocument.querySelector(".brand-logo");
    return [logo.complete && logo.naturalWidth > 0, logo.src];
  })).toEqual([true, screenBranding.logoSrc]);
  await expect(screenFrame.contentFrame().locator("#root > .scene")).toContainText("Synthetische Veranstaltung");
  await frameSequenceAdvance(screenFrame, 4, 5);
  await expect(screenFrame.contentFrame().locator("#root > .scene")).toContainText("Synthetisch 3");
  await assertVisibleSceneContentFits(screenFrame, "#root > .scene");
  if (device === "Mobil") {
    await screenFrame.screenshot({ path: testInfo.outputPath("trainer-podium-mobile-finish.png") });
  }
  await frameSequenceAdvance(screenFrame, 1, 5);
  await expect(screenFrame.contentFrame().locator("#root > .scene")).toContainText("Synthetisch");
  await assertVisibleSceneContentFits(screenFrame, "#root > .scene");
  const activeSceneCount = await screenFrame.contentFrame().locator("#root > .scene").count();
  expect(activeSceneCount).toBe(1);
  async function frameSequenceAdvance(frame, count, sceneCount) {
    for (let index = 0; index < count; index += 1) {
      await frame.evaluate(element => element.contentWindow._nativeSceneController.next());
      await expect(frame.contentFrame().locator("#root > .scene")).toBeVisible();
    }
  }

  await page.locator(".modal-overlay").getByRole("button", { name: "Schließen" }).click();
  await page.getByRole("button", { name: "Medaillen", exact: true }).click();
  await expect(page.locator("#broadcast-result-modal")).toBeVisible();
  await expect(page.locator("#broadcast-result-modal")).toContainText("Medaillen");
  await expect(page.locator("#broadcast-result-modal").getByRole("button", { name: "Broadcast starten" })).toBeVisible();
  await page.locator("#broadcast-result-modal").getByRole("button", { name: "Abbrechen" }).click();
  await page.locator("#broadcast-competition").selectOption("empty-event");
  await page.getByRole("button", { name: "Podium", exact: true }).click();
  await expect(page.getByText("Für diese Veranstaltung sind keine vollständigen Podiumsergebnisse vorhanden.")).toBeVisible();
  await page.locator("#broadcast-competition").selectOption("");
  await page.getByRole("button", { name: "Podium", exact: true }).click();
  await expect(page.locator(".alert-warning").getByText("Bitte zuerst eine Veranstaltung auswählen.")).toBeVisible();
  expect(errors).toEqual([]);
});
}

test("sports-story formats render representative previews and standalone exports", async ({ page }, testInfo) => {
  test.setTimeout(90000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    window.addEventListener("message", event => {
      if (event.data?.type === "slzb-broadcast-manifest") {
        window.syntheticManifestSize = JSON.stringify(unpackBroadcastManifest(event.data.payload)).length;
        window.syntheticTransferSize = JSON.stringify(event.data.payload).length;
      }
    });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/tests/e2e/blank.html");
  await page.setContent('<!doctype html><html lang="de"><head></head><body><main id="main-page"></main></body></html>');
  await page.addScriptTag({ path: path.join(root, "slzb-v3/app.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/events/competition-result-view-model.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/events/workspace.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/media/image-crop.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/podium-output.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/vendor/jszip.min.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/athletes/athlete-renderers.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/a3-print-renderer.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/a3-layout-renderers.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/social-poster-renderer.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/dynamic-result-presentation.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/broadcast-studio.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/sports-story-output.js") });
  await page.evaluate(() => { window.ladeMontserrat = async () => {}; });
  await page.evaluate(async () => {
    const makePortrait = (background, shirt) => {
      const canvas = document.createElement("canvas");
      canvas.width = 180;
      canvas.height = 240;
      const context = canvas.getContext("2d");
      context.fillStyle = background;
      context.fillRect(0, 0, 180, 240);
      context.fillStyle = shirt;
      context.fillRect(40, 135, 100, 105);
      context.fillStyle = "#e7b994";
      context.beginPath();
      context.arc(90, 75, 38, 0, Math.PI * 2);
      context.fill();
      return canvas.toDataURL();
    };
    const photos = { p1: makePortrait("#5387b3", "#f0d454"), p2: makePortrait("#40745d", "#8acbea") };
    const participants = (ids, names, roles = []) => ids.map((id, index) => ({
      athlete_profile_id: id,
      participant_role: roles[index] || "athlete",
      position: index + 1,
      is_reserve: roles[index] === "Reserve",
      profile: {
        id,
        name: names[index],
        bild_url: photos[id] || null
      }
    }));
    const rows = [
      {
        id: "story-r1", competition_id: "story-event", athlete_profile_id: "p1",
        result_type: "individual", discipline: "1000 m", round: "Finale",
        placement: 1, result_text: "12,34 s", status: "bestaetigt",
        source_data: { _import: { category: "U18", result_status: "OK" } },
        participants: participants(["p1"], ["Alex Strongfield"])
      },
      {
        id: "story-r2", competition_id: "story-event", athlete_profile_id: "p1",
        result_type: "individual", discipline: "Mehrkampf 500 m/1500 m/1000 m/3000 m", round: "Finale",
        placement: 2, medal: "Silber", result_text: null, status: "bestaetigt",
        source_data: { _import: { category: "U18", result_status: "DNF" } },
        participants: participants(["p1"], ["Alex Strongfield"])
      },
      {
        id: "story-r3", competition_id: "story-event", athlete_profile_id: "p2",
        result_type: "individual", discipline: "500 m", round: "Finale",
        placement: 3, result_text: "58,90 s", status: "bestaetigt",
        source_data: { _import: { category: "U18", result_status: "OK" } },
        participants: participants(["p2"], ["Jordan Strongfield"])
      },
      {
        id: "story-r4", competition_id: "story-event", athlete_profile_id: null,
        result_type: "relay", discipline: "4 × 100 m", round: "Finale",
        placement: null, result_text: "49,20 s", status: "bestaetigt",
        source_data: { _import: { category: "U18", result_status: "OK" } },
        participants: participants(
          ["p2", "p3"],
          ["Jordan Strongfield", "Taylor Relay"],
          ["Startläufer", "Schlussläufer"]
        )
      }
    ];
    for (let index = 5; index <= 10; index += 1) {
      rows.push({
        id: `story-r${index}`,
        competition_id: "story-event",
        athlete_profile_id: "p1",
        result_type: "individual",
        discipline: `${100 + index} m`,
        round: "Finale",
        placement: index,
        result_text: `${12 + index},00 s`,
        status: "bestaetigt",
        source_data: { _import: { category: "U18", result_status: "OK" } },
        participants: participants(["p1"], ["Alex Strongfield"])
      });
    }
    const competition = {
      id: "story-event",
      name: "Berliner Nachwuchsmeisterschaften",
      location: "Berlin",
      starts_on: "2026-12-10",
      ends_on: "2026-12-11",
      results: rows
    };
    window._competitionsVerwaltung = [competition];
    window.toast = () => {};
    window.ladeMontserrat = async () => {};
    window.ladeLogo = async () => null;
    window.ladeBild = async () => null;
    window.zeichneErsatzbild = () => {};
    window.zeichneSlzbHintergrund = () => {};
    window.zeichneSlzbDeko = () => {};
    window.zeichneSlzbHeader = () => {};
    window.zeichneSlzbKarte = () => {};
    window.zeichneSlzbFooterNeu = () => {};
    window.SLZB_DB = { getSportart: () => null, erfolge: [] };
    window.Auth = { rolle: () => "trainer", id: () => "synthetic-trainer", canDo: () => true };
    window.ladeCompetitionVerwaltung = async () => {};
    for (const name of [
      "renderNeueMeldung", "renderErgebnisErfassung", "renderMeineMeldungen",
      "renderRueckfragen", "renderRedaktion", "renderErfolgDetail", "renderEinwilligungen",
      "renderDatenschutzImport", "renderAusgaben", "renderHighlightsSeite",
      "renderNachwuchswahlSeite", "renderCountdownSeite", "renderKalender",
      "renderVeranstaltungen", "zeigeAthletenProfileVerwaltung", "renderJubilaeumSeite",
      "renderSchulnachrichtenSeite", "renderArchiv", "renderStammdaten", "renderImport",
      "renderNutzerverwaltung", "renderMeinProfil", "renderVotingVerwaltung",
      "renderJahreschronik", "renderDiagnose", "renderPapierkorb"
    ]) window[name] = () => "";
    window.zeichneSocialFormat = async canvasId => {
      const canvas = document.getElementById(canvasId);
      if (!canvas) return;
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#003366";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    window.zeichneA3Vollbild = async canvasId => {
      const canvas = document.getElementById(canvasId);
      if (!canvas) return;
      canvas.width = 1587;
      canvas.height = 1123;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    window.pruefeDatenschutzKanal = async names => ({
      allowed: true,
      decisions: names.map(name => ({
        name, nameBlocked: false, photoBlocked: false,
        entry: { foto_social: false, foto_events: false, foto_print: false }
      }))
    });
    window.ladeLogo = async () => null;
    competitionWorkspaceQualityLoad = async () => ({
      competition,
      quality: {
        participants: { total: 3, missing: 0, matched: 3, status: "ready" },
        starts: { total: 3, withoutTime: 0, status: "ready" },
        results: { total: rows.length, status: "ready" },
        achievements: { total: 0, status: "blocked" },
        outputs: Object.fromEntries(["team", "starts", "schedule", "results", "review"]
          .map(key => [key, { status: "ready", reason: "Bereit" }])),
        actions: []
      }
    });
    await competitionWorkspaceDashboardTest(competition.id);
  });

  await expect(page.getByRole("heading", { name: "Veranstaltungsübersicht" })).toBeVisible();
  await page.getByRole("button", { name: "Ausgaben öffnen" }).click();
  await expect(page.locator("#broadcast-competition")).toHaveValue("story-event");
  await page.getByRole("button", { name: "Ausgewählte Event-Ergebnisse", exact: true }).click();
  const type = page.locator("#sports-story-type");
  const format = page.locator("#sports-story-format");
  const result = id => page.locator(`#sports-story-results input[value="${id}"]`);
  const preview = async (formatValue, motionOff = false) => {
    await format.selectOption(formatValue);
    const motion = page.locator("#sports-story-motion");
    if (await motion.isVisible()) {
      if (motionOff) await motion.uncheck();
      else await motion.check();
    }
    await page.locator("#sports-story-preview-button").click();
    await expect(page.locator("#sports-story-create-button")).toBeEnabled({ timeout: 15000 });
  };
  const screenshotFrame = async (title, filename) => {
    const frame = page.getByTitle(title);
    await expect(frame).toBeVisible();
    if (title.startsWith("Vorschau der dynamischen") || title.startsWith("Vorschau des dynamischen")) {
      const child = await frame.elementHandle().then(handle => handle.contentFrame());
      await expect(child.locator(".athlete-photo.crop-photo")).toHaveCSS("background-image", /data:image/);
    }
    await frame.screenshot({ path: testInfo.outputPath(filename) });
    return frame;
  };
  const verifyOffline = async (expectedName, screenshot = null) => {
    const download = page.waitForEvent("download");
    await page.locator("#sports-story-create-button").click();
    const html = await readFile(await (await download).path(), "utf8");
    expect(html).not.toMatch(/https?:\/\/|localStorage|supabase/i);
    const offline = await page.context().newPage();
    await offline.route("**/*", route => route.abort());
    await offline.emulateMedia({ reducedMotion: "reduce" });
    await offline.setContent(html);
    await expect(offline.locator("body")).toContainText(expectedName);
    await expect(offline.locator(".athlete-photo.crop-photo")).toHaveCSS("background-image", /data:image/);
    if (screenshot === "athlete-dnf-standalone.png") {
      const root = offline.locator("#root");
      for (let attempt = 0; attempt < 12; attempt += 1) {
        if ((await root.innerText()).includes("DNF")) break;
        await offline.evaluate(() => document.querySelector("#next").click());
      }
      await expect(root).toContainText("DNF");
      await expect(root).not.toContainText("2. Platz");
      await expect(root).not.toContainText("Silber");
    }
    if (screenshot) await offline.screenshot({ path: testInfo.outputPath(screenshot) });
    await offline.close();
  };

  await page.evaluate(() => {
    localStorage.setItem("synthetic-existing-data", "x".repeat(5 * 1024 * 1024 - 1024));
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key, value) {
      if (key.startsWith("slzb_story_preview_") || key.startsWith("slzb_team_result_preview_")) {
        throw new Error("Dynamic preview must not write a storage manifest");
      }
      return setItem.call(this, key, value);
    };
  });
  await expect(page.locator("#sports-story-type")).toHaveValue("selected-event-results");
  await type.selectOption("single-result");
  await result("story-r1").check();
  for (const screen of ["screen-16x9", "screen-split", "reel-9x16"]) {
    await preview(screen, true);
    if (screen === "screen-16x9") {
      await screenshotFrame("Vorschau des dynamischen Einzelergebnisses", "single-full.png");
    }
    const singleChild = await page.getByTitle("Vorschau des dynamischen Einzelergebnisses")
      .elementHandle().then(handle => handle.contentFrame());
    expect(await singleChild.evaluate(() => teamScenes.filter(scene => scene.type === "intro")
      .map(scene => scene.results[0].id))).toEqual(["story-r1"]);
    await verifyOffline(
      "Alex Strongfield",
      screen === "screen-16x9" ? "single-full-standalone.png" : null
    );
  }
  await preview("screen-split", true);
  const split = await screenshotFrame("Vorschau des dynamischen Einzelergebnisses", "single-split.png");
  expect((await split.evaluate(frame => frame.contentDocument.body.innerText)).toLocaleLowerCase("de")).toContain("alex strongfield");
  const splitDownload = page.waitForEvent("download");
  await page.locator("#sports-story-create-button").click();
  const splitStandalone = await splitDownload;
  expect(splitStandalone.suggestedFilename()).toBe("slzb-sports-story-single-result-monitor.html");

  await type.selectOption("single-result");
  await result("story-r1").check();
  await preview("feed-4x5");
  await page.getByLabel("Social Sports-Story-Vorschau").first().screenshot({
    path: testInfo.outputPath("single-social.png")
  });

  await type.selectOption("athlete-selected-results");
  await page.locator("#sports-story-profile").selectOption("p1");
  await result("story-r1").check();
  await result("story-r2").check();
  for (const id of ["story-r5", "story-r6", "story-r7", "story-r8"]) {
    await result(id).check();
  }
  for (const screen of ["screen-16x9", "screen-split"]) {
    await preview(screen, true);
    if (screen === "screen-16x9") {
      await screenshotFrame("Vorschau der dynamischen Athleten-Ergebnisse", "athlete-full.png");
      const dnfFrame = await page.getByTitle("Vorschau der dynamischen Athleten-Ergebnisse")
        .elementHandle().then(handle => handle.contentFrame());
      const root = dnfFrame.locator("#root");
      for (let attempt = 0; attempt < 12; attempt += 1) {
        if ((await root.innerText()).includes("DNF")) break;
        await dnfFrame.evaluate(() => window._nativeSceneController.next());
      }
      await expect(root).toContainText("DNF");
      await expect(root).not.toContainText("2. Platz");
      await expect(root).not.toContainText("Silber");
      await page.getByTitle("Vorschau der dynamischen Athleten-Ergebnisse")
        .screenshot({ path: testInfo.outputPath("athlete-dnf-preview.png") });
    }
    await verifyOffline(
      "Alex Strongfield",
      screen === "screen-split" ? "athlete-dnf-standalone.png" : null
    );
  }
  await preview("reel-9x16", false);
  const reel = await screenshotFrame("Vorschau der dynamischen Athleten-Ergebnisse", "athlete-reel.png");
  const reelText = await reel.evaluate(frame => frame.contentDocument.body.textContent.toLocaleLowerCase("de"));
  expect(reelText).toContain("alex strongfield");
  await expect(page.getByTitle("Vorschau der dynamischen Athleten-Ergebnisse")
    .contentFrame().locator("#root header")).toHaveCount(0);
  const reelFrame = await reel.elementHandle().then(handle => handle.contentFrame());
  const reelIds = await reelFrame.evaluate(() =>
    teamScenes.flatMap(scene => scene.results || []).map(result => String(result.id || result.resultId || "")).filter(Boolean)
  );
  expect([...new Set(reelIds)]).toEqual(["story-r1", "story-r2", "story-r5", "story-r6", "story-r7", "story-r8"]);
  const reelDownload = page.waitForEvent("download");
  await page.locator("#sports-story-create-button").click();
  const standaloneReel = await reelDownload;
  expect(standaloneReel.suggestedFilename()).toBe(
    "slzb-sports-story-athlete-selected-results-reel.html"
  );
  const standaloneHtml = await readFile(await standaloneReel.path(), "utf8");
  expect(standaloneHtml).not.toMatch(/https?:\/\/|slzb-v3\//);
  expect(standaloneHtml).toContain("data:image/png;base64,");
  const standalonePage = await page.context().newPage();
  await standalonePage.route("**/*", route => route.abort());
  await standalonePage.emulateMedia({ reducedMotion: "reduce" });
  await standalonePage.setContent(standaloneHtml);
  await expect(standalonePage.locator("body")).toContainText("Alex Strongfield");
  await standalonePage.close();

  await preview("print-a3-landscape");
  const print = await screenshotFrame("Vorschau Sports Story A3 quer", "athlete-a3.png");

  await type.selectOption("selected-event-results");
  for (const id of ["story-r1", "story-r2", "story-r3"]) await result(id).check();
  for (const screen of ["screen-16x9", "screen-split", "reel-9x16"]) {
    await preview(screen, true);
    const eventFrame = await screenshotFrame(
      "Vorschau der dynamischen ausgewählten Event-Ergebnisse", `three-${screen}.png`
    );
    const child = await eventFrame.elementHandle().then(handle => handle.contentFrame());
    const details = await child.evaluate(() => ({
      ids: teamScenes.filter(scene => scene.type === "summary")
        .map(scene => scene.presentation.resultId),
      photos: teamScenes.filter(scene => scene.type === "athlete")
        .map(scene => ({ id: scene.athlete.id, photo: scene.athlete.bild_url }))
    }));
    expect(details.ids).toEqual(["story-r1", "story-r2", "story-r3"]);
    expect(details.photos.map(item => item.id)).toEqual(["p1", "p2"]);
    expect(details.photos[0].photo).not.toBe(details.photos[1].photo);
    expect(details.photos.every(item => item.photo.startsWith("data:image/"))).toBe(true);
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#sports-story-create-button").click();
    const file = await downloadPromise;
    const html = await readFile(await file.path(), "utf8");
    expect(html).not.toMatch(/https?:\/\/|localStorage|supabase/i);
    const offline = await page.context().newPage();
    await offline.route("**/*", route => route.abort());
    await offline.emulateMedia({ reducedMotion: "reduce" });
    await offline.setContent(html);
    const sceneData = await offline.locator("#scene-data").textContent();
    const standaloneData = JSON.parse(sceneData);
    const scenes = standaloneData.scenes;
    expect(scenes.length).toBe(5);
    expect(standaloneData.durations).toEqual(await child.evaluate(() =>
      teamScenes.map(broadcastTeamSceneDuration)
    ));
    expect(scenes.filter(scene => scene.includes("Alex Strongfield")).length).toBeGreaterThan(0);
    expect(scenes.filter(scene => scene.includes("Jordan Strongfield")).length).toBeGreaterThan(0);
    if (screen === "screen-16x9") {
      await expect(offline.locator(".athlete-photo.crop-photo")).toHaveCSS("background-image", /data:image/);
      await offline.screenshot({ path: testInfo.outputPath("three-offline.png") });
      await offline.locator("#next").click();
      await expect(offline.locator(".result-standalone-scene.active")).toContainText("1000 m");
      await offline.screenshot({ path: testInfo.outputPath("three-offline-result.png") });
    }
    await offline.close();
    if (screen === "screen-16x9") {
      await child.evaluate(() => renderTeamScene(teamScenes[6]));
      await expect(child.locator(".athlete-photo.crop-photo")).toHaveCSS("background-image", /data:image/);
      await eventFrame.screenshot({ path: testInfo.outputPath("three-second-person.png") });
      await child.evaluate(() => renderTeamScene(teamScenes[1]));
      await eventFrame.screenshot({ path: testInfo.outputPath("three-result-scene.png") });
    }
  }
  await page.evaluate(() => {
    const makePhoto = seed => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1000;
      const context = canvas.getContext("2d");
      const pixels = context.createImageData(1000, 1000);
      for (let index = 0; index < pixels.data.length; index += 4) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        pixels.data[index] = seed >>> 24;
        pixels.data[index + 1] = seed >>> 16 & 255;
        pixels.data[index + 2] = seed >>> 8 & 255;
        pixels.data[index + 3] = 255;
      }
      context.putImageData(pixels, 0, 0);
      return canvas.toDataURL("image/png");
    };
    const photos = { p1: makePhoto(1), p2: makePhoto(2) };
    window.originalSyntheticPhotos = [];
    for (const row of window._competitionsVerwaltung[0].results) {
      for (const participant of row.participants) {
        if (!photos[participant.athlete_profile_id]) continue;
        window.originalSyntheticPhotos.push([participant, participant.profile.bild_url]);
        participant.profile.bild_url = photos[participant.athlete_profile_id];
      }
    }
  });
  await preview("screen-16x9", true);
  const largeFrame = await page.getByTitle("Vorschau der dynamischen ausgewählten Event-Ergebnisse")
    .elementHandle().then(handle => handle.contentFrame());
  const [manifestSize, transferSize] = await largeFrame.evaluate(() =>
    [window.syntheticManifestSize, window.syntheticTransferSize]
  );
  expect(manifestSize).toBeGreaterThan(5 * 1024 * 1024);
  expect(transferSize).toBeLessThan(manifestSize);
  console.log(`Synthetic three-result manifest: ${manifestSize} characters; packed: ${transferSize}`);
  const largeDownload = page.waitForEvent("download");
  await page.locator("#sports-story-create-button").click();
  const largeHtml = await readFile(await (await largeDownload).path(), "utf8");
  expect(largeHtml.length).toBeGreaterThan(5 * 1024 * 1024);
  expect(largeHtml).not.toMatch(/https?:\/\/|localStorage|supabase/i);
  await page.evaluate(() => {
    for (const [participant, url] of window.originalSyntheticPhotos) participant.profile.bild_url = url;
  });
  for (const id of ["story-r1", "story-r2", "story-r3"]) await result(id).uncheck();
  await result("story-r4").check();
  await result("story-r1").check();
  await preview("screen-16x9", true);
  const mixedDownload = page.waitForEvent("download");
  await page.locator("#sports-story-create-button").click();
  const mixedHtml = await readFile(await (await mixedDownload).path(), "utf8");
  expect(mixedHtml).toContain("Taylor Relay");
  expect(mixedHtml).toContain("Alex Strongfield");
  expect(mixedHtml).toContain('id="wipe"');
  await type.selectOption("relay-result");
  await result("story-r4").check();
  for (const screen of ["screen-16x9", "screen-split", "reel-9x16"]) {
    await preview(screen, false);
    const relay = await page.getByTitle("Vorschau der dynamischen Staffelausgabe")
      .elementHandle().then(handle => handle.contentFrame());
    expect(await relay.evaluate(() => teamScenes.map(scene => scene.type)))
      .toEqual(["intro", "athlete", "athlete", "summary"]);
    if (screen === "screen-16x9") {
      expect(await relay.evaluate(() => {
        window._resultWipe.show(1);
        return document.querySelector("#wipe").classList.contains("go");
      })).toBe(true);
    }
    const downloadRelay = page.waitForEvent("download");
    await page.locator("#sports-story-create-button").click();
    const relayHtml = await readFile(await (await downloadRelay).path(), "utf8");
    expect(relayHtml).toContain("Taylor Relay");
    expect(relayHtml).not.toMatch(/https?:\/\/|localStorage|supabase/i);
  }
  await type.selectOption("selected-event-results");
  for (let index = 1; index <= 10; index += 1) {
    await result(`story-r${index}`).check();
  }
  await preview("screen-split", true);
  const splitPages = page.getByTitle("Vorschau der dynamischen ausgewählten Event-Ergebnisse");
  await expect(splitPages).toBeVisible();
  const splitFrame = await splitPages.elementHandle().then(handle => handle.contentFrame());
  const splitIds = await splitFrame.evaluate(() =>
    teamScenes.flatMap(scene => scene.results || []).map(result => String(result.id || result.resultId || "")).filter(Boolean)
  );
  expect(splitIds.length).toBeGreaterThanOrEqual(10);
  await splitPages.evaluate(frame => window._nativeSceneController?.next());

  await preview("screen-16x9", true);
  const full = await screenshotFrame("Vorschau der dynamischen ausgewählten Event-Ergebnisse", "event-full.png");
  const fullText = await full.evaluate(frame => frame.contentDocument.body.textContent.toLocaleLowerCase("de"));
  expect(fullText).toContain("alex strongfield");
  const fullFrame = await full.elementHandle().then(handle => handle.contentFrame());
  expect(await fullFrame.evaluate(() => teamScenes.length)).toBeGreaterThanOrEqual(10);

  await preview("feed-4x5");
  await expect(page.locator("#sports-story-preview canvas")).toHaveCount(4);
  await page.getByLabel("Social Sports-Story-Vorschau").first().screenshot({
    path: testInfo.outputPath("event-social.png")
  });
  const download = page.waitForEvent("download");
  await page.locator("#sports-story-create-button").click();
  const standalone = await download;
  expect(standalone.suggestedFilename()).toBe("slzb-sports-story-selected-event-results.zip");
  const archiveBytes = await readFile(await standalone.path());
  const archiveEntries = await page.evaluate(async bytes => {
    const archive = await window.JSZip.loadAsync(new Uint8Array(bytes));
    const names = Object.keys(archive.files).sort();
    const signatures = await Promise.all(names.map(async name =>
      (await archive.file(name).async("base64")).slice(0, 12)
    ));
    return { names, signatures };
  }, [...archiveBytes]);
  expect(archiveEntries.names).toEqual([
    "slzb-ergebnisse-01.png",
    "slzb-ergebnisse-02.png",
    "slzb-ergebnisse-03.png",
    "slzb-ergebnisse-04.png"
  ]);
  expect(archiveEntries.signatures).toEqual(Array(4).fill("iVBORw0KGgoA"));

  await preview("print-a3-landscape");
  const multiPagePrint = page.getByTitle("Vorschau Sports Story A3 quer").first();
  await expect(multiPagePrint).toBeVisible();
  await expect(page.locator("#sports-story-create-button")).toBeEnabled();
  expect(await page.getByTitle("Vorschau Sports Story A3 quer").count()).toBe(2);
  const printSizes = await page.getByTitle("Vorschau Sports Story A3 quer").evaluateAll(canvases =>
    canvases.map(canvas => [canvas.width, canvas.height])
  );
  expect(printSizes).toEqual([[1587, 1123], [1587, 1123]]);
  expect(await page.evaluate(() => localStorage.getItem("synthetic-existing-data").length))
    .toBe(5 * 1024 * 1024 - 1024);

  await page.route("**/sports-broadcast.html?mode=manifest&transport=message**", route =>
    route.fulfill({ contentType: "text/html", body: `<!doctype html><script>
      const manifestId=new URLSearchParams(location.search).get('manifestId');
      parent.postMessage({type:'slzb-broadcast-accepted',manifestId},location.origin);
      parent.postMessage({type:'slzb-broadcast-ready',manifestId:'wrong'},location.origin);
    </script>` })
  );
  await format.selectOption("screen-16x9");
  await page.locator("#sports-story-preview-button").click();
  await expect(page.getByTitle("Vorschau der dynamischen ausgewählten Event-Ergebnisse")).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page.locator("#sports-story-create-button")).toBeDisabled();
  await format.selectOption("screen-split");
  await expect(page.getByTitle("Vorschau der dynamischen ausgewählten Event-Ergebnisse")).toHaveCount(0);
  await page.locator("#sports-story-preview-button").click();
  await expect(page.locator("#sports-story-error")).toContainText(
    "Die dynamische Vorschau konnte nicht geladen werden", { timeout: 18000 }
  );
  await expect(page.locator("#sports-story-create-button")).toBeDisabled();
  await page.locator("[data-story-close]").click();
  await page.unroute("**/sports-broadcast.html?mode=manifest&transport=message**");
  await page.evaluate(() => window.openSportsStoryOutput("story-event", "single-result"));
  await result("story-r1").check();
  await preview("screen-16x9", true);
  expect(errors).toEqual([]);
});

test("broadcast manifest handshake rejects wrong source, origin, id and malformed payload", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  await page.evaluate(() => {
    window.received = [];
    window.addEventListener("message", event => window.received.push(event.data));
    const frame = document.createElement("iframe");
    frame.id = "receiver";
    frame.src = "/slzb-v3/sports-broadcast.html?mode=manifest&transport=message&manifestId=expected";
    document.body.append(frame);
  });
  await expect.poll(() => page.evaluate(() => window.received.some(message =>
    message?.type === "slzb-broadcast-ready" && message.manifestId === "expected"
  ))).toBe(true);
  const frame = await page.locator("#receiver").elementHandle().then(handle => handle.contentFrame());
  await page.evaluate(() => {
    const target = document.querySelector("#receiver").contentWindow;
    target.postMessage({ type: "slzb-broadcast-manifest", manifestId: "wrong", payload: {} }, location.origin);
    target.postMessage({ type: "wrong-type", manifestId: "expected", payload: {} }, location.origin);
    const sibling = document.createElement("iframe");
    sibling.srcdoc = `<script>parent.document.querySelector('#receiver').contentWindow.postMessage(
      {type:'slzb-broadcast-manifest',manifestId:'expected',payload:{}},location.origin
    )<\/script>`;
    document.body.append(sibling);
  });
  await frame.evaluate(() => window.dispatchEvent(new MessageEvent("message", {
    origin: "https://untrusted.invalid",
    source: window.parent,
    data: { type: "slzb-broadcast-manifest", manifestId: "expected", payload: {} }
  })));
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.received.map(message => message?.type)))
    .toEqual(["slzb-broadcast-ready"]);
  await page.evaluate(() => document.querySelector("#receiver").contentWindow.postMessage({
    type: "slzb-broadcast-manifest", manifestId: "expected",
    payload: { manifest: { $slzbImageRef: 4 }, images: [] }
  }, location.origin));
  await expect.poll(() => page.evaluate(() => window.received.at(-1)?.type))
    .toBe("slzb-broadcast-rejected");
  await page.evaluate(() => document.querySelector("#receiver").contentWindow.postMessage({
    type: "slzb-broadcast-manifest", manifestId: "expected", payload: {}
  }, location.origin));
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.received.map(message => message?.type)))
    .toEqual(["slzb-broadcast-ready", "slzb-broadcast-rejected"]);

  await page.evaluate(() => {
    window.validResponses = [];
    const frame = document.createElement("iframe");
    frame.id = "delayed-receiver";
    frame.src = "/slzb-v3/sports-broadcast.html?mode=manifest&transport=message&manifestId=delayed";
    window.addEventListener("message", event => {
      if (event.source === frame.contentWindow) window.validResponses.push(event.data);
    });
    document.body.append(frame);
  });
  await expect.poll(() => page.evaluate(() =>
    window.validResponses.some(message =>
      message?.type === "slzb-broadcast-ready" && message.manifestId === "delayed"
    )
  )).toBe(true);
  await page.waitForTimeout(100);
  await page.evaluate(() => {
    const frame = document.querySelector("#delayed-receiver");
    const message = {
      type: "slzb-broadcast-manifest",
      manifestId: "delayed",
      payload: {
        manifest: {
          mode: "program",
          competition: { id: "synthetic", name: "Delayed synthetic event" },
          entries: [{ discipline: "500 m", athlete_name: "Delayed synthetic athlete" }]
        },
        images: []
      }
    };
    frame.contentWindow.postMessage(message, location.origin);
    frame.contentWindow.postMessage(message, location.origin);
  });
  await expect.poll(() => page.evaluate(() =>
    window.validResponses.filter(message => message?.type === "slzb-broadcast-accepted").length
  )).toBe(1);
  await expect(page.frameLocator("#delayed-receiver").locator("#root")).toContainText("500 m");
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.validResponses.map(message => message?.type)))
    .toEqual(["slzb-broadcast-ready", "slzb-broadcast-accepted"]);
});

test("legacy storage manifests remain readable and remove only their own key", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  await page.evaluate(() => {
    localStorage.setItem("other-application-data", "unchanged");
    localStorage.setItem("legacy-synthetic-manifest", JSON.stringify({
      mode: "program",
      competition: { name: "Synthetic event", location: "Berlin" },
      entries: [{ discipline: "500 m", athlete_name: "Synthetic athlete" }]
    }));
  });
  await page.goto("/slzb-v3/sports-broadcast.html?mode=manifest&manifestId=legacy-synthetic-manifest");
  await expect(page.locator("#root")).toContainText("500 m");
  expect(await page.evaluate(() => [
    localStorage.getItem("legacy-synthetic-manifest"),
    localStorage.getItem("other-application-data")
  ])).toEqual([null, "unchanged"]);
});

test("Broadcast Studio separates result and editorial sources and blocks unapproved or conflicting reports", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  await page.setContent('<!doctype html><html lang="de"><head></head><body><main id="main-page"></main></body></html>');
  for (const script of [
    "slzb-v3/app.js",
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js",
    "slzb-v3/features/output/broadcast-studio.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  await page.evaluate(async () => {
    const reports = [
      {
        id: "pending-report",
        titel: "Noch nicht freigegeben",
        status: "Eingereicht",
        meldungsart: "Einzelerfolg",
        achievementResults: []
      },
      {
        id: "conflicting-report",
        titel: "Abweichende Platzierung",
        status: "Freigegeben",
        meldungsart: "Einzelerfolg",
        platzierung: 2,
        achievementResults: [{
          id: "canonical-1",
          discipline: "100 m",
          placement: 1,
          result_text: "12,34 s",
          participants: []
        }]
      },
      {
        id: "group-report",
        titel: "Sammelmeldung",
        status: "Freigegeben",
        meldungsart: "Sammelmeldung",
        achievementResults: [
          { id: "canonical-2", sort_order: 0, discipline: "100 m", placement: 1, result_text: "12,34 s", participants: [] },
          { id: "canonical-3", sort_order: 1, discipline: "200 m", placement: 2, result_text: "25,67 s", participants: [] }
        ]
      }
    ];
    window._competitionsVerwaltung = [];
    window.ladeCompetitionVerwaltung = async () => {};
    window.Auth = { canDo: () => true };
    window.DB = {
      getErfolge: async () => reports,
      getErfolgById: async id => reports.find(report => report.id === id) || null
    };
    window.outputCalls = [];
    window.zeigeA3Vorschau = async id => window.outputCalls.push(id);
    document.querySelector("#main-page").innerHTML = await renderBroadcastStudio();
  });

  await expect(page.locator("#broadcast-source")).toHaveValue("results");
  await page.locator("#broadcast-source").selectOption("achievements");
  await expect(page.locator("#broadcast-achievement option")).toHaveCount(4);
  await page.locator("#broadcast-achievement").selectOption("pending-report");
  await expect(page.locator("#broadcast-achievement-output button").first()).toBeDisabled();
  await page.locator("#broadcast-achievement").selectOption("conflicting-report");
  await expect(page.locator("#broadcast-achievement-status")).toContainText("Platzierung");
  await expect(page.locator("#broadcast-achievement-output button").first()).toBeDisabled();
  await page.locator("#broadcast-achievement").selectOption("group-report");
  await expect(page.locator("#broadcast-achievement-status")).toContainText("100 m");
  await expect(page.locator("#broadcast-achievement-status")).toContainText("200 m");
  await expect(page.locator("#broadcast-achievement-output button").nth(1)).toBeEnabled();
  await page.locator("#broadcast-achievement-output button").nth(1).click();
  await expect.poll(() => page.evaluate(() => window.outputCalls)).toEqual(["group-report"]);
});

test("single-result overflow and conflicting categories block sports-story exports", async ({ page }) => {
  const athleteName = "Alexandria Wilhelmine Maximiliane von Hohenstein-Beispiel-Athletin";
  const overflowText = Array.from(
    { length: 24 },
    (_, index) => `Leistungsgruppe ${index + 1} der Berliner Meisterschaft`
  ).join(" ");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/tests/e2e/blank.html");
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/events/competition-result-view-model.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/media/image-crop.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/podium-output.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/poster.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/athletes/athlete-renderers.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/dynamic-result-presentation.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/broadcast-studio.js") });
  await page.addScriptTag({ path: path.join(root, "slzb-v3/features/output/sports-story-output.js") });
  await page.evaluate(() => { window.ladeMontserrat = async () => {}; });
  await page.evaluate(({ athleteName, overflowText }) => {
    const participants = [{
      athlete_profile_id: "individual-profile",
      participant_role: "athlete",
      position: 1,
      profile: { id: "individual-profile", name: athleteName }
    }];
    window._competitionsVerwaltung = [{
      id: "overflow-event",
      name: `Synthetic Individual Championship ${overflowText}`,
      location: `Berlin ${overflowText}`,
      results: [{
        id: "large-individual",
        competition_id: "overflow-event",
        result_type: "individual",
        discipline: `Individuelle 100 m Freistil ${overflowText}`,
        round: `Finale ${overflowText}`,
        placement: 1,
        result_text: "49,20 s",
        status: "bestaetigt",
        source_data: { _import: { category: `U18 ${overflowText}`, result_status: "OK" } },
        participants
      }]
    }];
    window.toast = () => {};
    window.pruefeDatenschutzKanal = async athleteNames => ({
      allowed: true,
      decisions: athleteNames.map(name => ({
        name, nameBlocked: false, photoBlocked: false
      }))
    });
    window.ladeLogo = async () => null;
    window.openSportsStoryOutput("overflow-event", "single-result");
  }, { athleteName, overflowText });

  await page.locator('#sports-story-results input[value="large-individual"]').check();
  await page.locator("#sports-story-format").selectOption("screen-16x9");
  const motion = page.locator("#sports-story-motion");
  const create = page.locator("#sports-story-create-button");
  const error = page.locator("#sports-story-error");
  const previewButton = page.locator("#sports-story-preview-button");
  const frame = page.getByTitle("Vorschau des dynamischen Einzelergebnisses");
  for (const motionEnabled of [true, false]) {
    if (motionEnabled) await motion.check();
    else await motion.uncheck();
    await previewButton.click();
    await expect(error).toBeVisible();
    await expect(error).toContainText("passen nicht vollständig in die Szenen");
    await expect(create).toBeDisabled();
    await expect(frame).toBeVisible();
    const output = await frame.evaluate((element, expected) => {
      const child = element.contentWindow;
      const scene = child.eval(`({
        athlete: teamScenes[1].athletes[0].name,
        event: teamScenes[1].competition.name,
        location: teamScenes[1].competition.location,
        discipline: teamScenes[1].presentation.result.discipline,
        category: teamScenes[1].presentation.result.category,
        round: teamScenes[1].presentation.result.round,
        performance: teamScenes[1].presentation.result.performance
      })`);
      return {
        complete: scene.athlete === expected.athleteName &&
          scene.event.includes(expected.overflowText) &&
          scene.location.includes(expected.overflowText) &&
          scene.discipline.includes(expected.overflowText) &&
          scene.category.includes(expected.overflowText) &&
          scene.round.includes(expected.overflowText) &&
          scene.performance === "49,20 s",
        overflow: child.broadcastResultScenesHaveOverflow()
      };
    }, { athleteName, overflowText });
    expect(output.complete).toBe(true);
    expect(output.overflow).toBe(true);
  }

  await test.step("relay result is rejected for the individual story", async () => {
    await page.locator("[data-story-close]").click();
    await page.evaluate(() => {
      const competition = window._competitionsVerwaltung[0];
      competition.results = [{
        id: "invalid-relay",
        competition_id: competition.id,
        result_type: "relay",
        discipline: "4 × 100 m",
        round: "Finale",
        placement: 1,
        result_text: "49,20 s",
        status: "bestaetigt",
        source_data: { _import: { category: "U18", result_status: "OK" } },
        participants: [
          { athlete_profile_id: "runner-1", participant_role: "Läufer", position: 1, profile: { id: "runner-1", name: "Alex Strongfield" } },
          { athlete_profile_id: "runner-2", participant_role: "Läufer", position: 2, profile: { id: "runner-2", name: "Sam Strongfield" } }
        ]
      }];
      window.openSportsStoryOutput(competition.id, "single-result");
    });
    await page.locator('#sports-story-results input[value="invalid-relay"]').check();
    await page.locator("#sports-story-format").selectOption("screen-16x9");
    await previewButton.click();
    await expect(error).toBeVisible();
    await expect(error).toContainText("keine eindeutig individuelle Wertung");
    await expect(create).toBeDisabled();
  });

  await page.locator("[data-story-close]").click();
  await page.evaluate(() => {
    const competition = window._competitionsVerwaltung[0];
    const base = {
      id: "conflicting-category-result",
      competition_id: competition.id,
      athlete_profile_id: "conflict-profile",
      result_type: "individual",
      discipline: "100 m",
      round: "Finale",
      placement: 1,
      result_text: "12,34 s",
      status: "bestaetigt",
      participants: [{
        athlete_profile_id: "conflict-profile",
        participant_role: "athlete",
        position: 1,
        profile: { id: "conflict-profile", name: "Alex Strongfield" }
      }]
    };
    competition.results = ["U18", "U20"].map(category => ({
      ...base,
      source_data: { _import: { category, result_status: "OK" } }
    }));
    window.openSportsStoryOutput(competition.id, "single-result");
  });
  await page.locator('#sports-story-results input[value="conflicting-category-result"]').first().check();
  await page.locator("#sports-story-format").selectOption("screen-16x9");
  await previewButton.click();
  await expect(error).toBeVisible();
  await expect(error).toContainText(
    "Die kanonischen Daten zur Ergebnis-ID conflicting-category-result sind widersprüchlich."
  );
  await expect(create).toBeDisabled();
});
