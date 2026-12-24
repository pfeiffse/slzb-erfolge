import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outputDir = path.join(root, ".diagnostics", "windows-e2e");
const browserProbeDir = path.join(outputDir, "probe");
const testOutputDir = path.join(outputDir, "playwright");

const cases = [
  {
    id: "01-social-reel-a3",
    title: "social, reel and A3 output layouts render without clipping",
    file: "tests/e2e/output-layout-polish.spec.mjs",
    category: "layout"
  },
  {
    id: "02-event-athlete-preview",
    title: "event previews, monitor HTML and result broadcast reuse the same layouts",
    file: "tests/e2e/output-layout-polish.spec.mjs",
    category: "manifest-athlete"
  },
  {
    id: "03-original-athlete-pixel",
    title: "full, split, and reel stages reuse the original athlete PNG without overlays",
    file: "tests/e2e/output-layout-polish.spec.mjs",
    category: "pixel"
  },
  {
    id: "04-podium-multiformat",
    title: "multiformat previews, downloads and print use the canonical podium",
    file: "tests/e2e/podium-workspace.spec.mjs",
    category: "podium"
  },
  {
    id: "05-podium-standalone",
    title: "PODIUM standalone download embeds branding and remains asset-independent",
    file: "tests/e2e/podium-workspace.spec.mjs",
    category: "manifest-podium"
  },
  {
    id: "06-trainer-podium-desktop",
    title: "Trainer erstellt ein Podium aus der Veranstaltungsübersicht (Desktop)",
    file: "tests/e2e/podium-workspace.spec.mjs",
    category: "branding"
  },
  {
    id: "07-trainer-podium-small-desktop",
    title: "Trainer erstellt ein Podium aus der Veranstaltungsübersicht (Kleiner Desktop)",
    file: "tests/e2e/podium-workspace.spec.mjs",
    category: "branding"
  },
  {
    id: "08-trainer-podium-mobile",
    title: "Trainer erstellt ein Podium aus der Veranstaltungsübersicht (Mobil)",
    file: "tests/e2e/podium-workspace.spec.mjs",
    category: "branding"
  },
  {
    id: "09-sports-story-preview-export",
    title: "sports-story formats render representative previews and standalone exports",
    file: "tests/e2e/podium-workspace.spec.mjs",
    category: "sports-story"
  },
  {
    id: "10-sports-story-overflow",
    title: "single-result overflow and conflicting categories block sports-story exports",
    file: "tests/e2e/podium-workspace.spec.mjs",
    category: "sports-story-validation"
  }
];

await fsp.rm(outputDir, { recursive: true, force: true });
await fsp.mkdir(browserProbeDir, { recursive: true });
await fsp.mkdir(testOutputDir, { recursive: true });

const command = process.platform === "win32"
  ? (process.env.ComSpec || "cmd.exe")
  : process.execPath;
const commandArgs = process.platform === "win32"
  ? (process.env.npm_execpath ? [""] : ["/d", "/s", "/c", "npx.cmd"])
  : [path.join(root, "node_modules", "@playwright", "test", "cli.js")];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function runPlaywright(testCase) {
  return new Promise(resolve => {
    const args = process.platform === "win32"
      ? ["/d", "/s", "/c", "npx.cmd", "playwright", "test", testCase.file,
        "--project=podium-workspace", `--grep=${escapeRegex(testCase.title)}`,
        "--reporter=json", `--output=${path.join(testOutputDir, testCase.id)}`]
      : [path.join(root, "node_modules", "@playwright", "test", "cli.js"),
        "test", testCase.file, "--project=podium-workspace",
        `--grep=${escapeRegex(testCase.title)}`, "--reporter=json",
        `--output=${path.join(testOutputDir, testCase.id)}`];
    const start = Date.now();
    const child = spawn(command, args, {
      cwd: root,
      env: { ...process.env, CI: "1" },
      shell: false
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", data => { stdout += data.toString(); });
    child.stderr.on("data", data => { stderr += data.toString(); });
    child.on("close", exitCode => {
      let json = null;
      try { json = JSON.parse(stdout); } catch {}
      resolve({
        exitCode,
        durationMs: Date.now() - start,
        stdout,
        stderr,
        json
      });
    });
  });
}

async function sha256(file) {
  const hash = crypto.createHash("sha256");
  hash.update(await fsp.readFile(file));
  return hash.digest("hex");
}

async function probeBrowser() {
  let playwright;
  try {
    playwright = await import("@playwright/test");
  } catch (error) {
    return { error: `Playwright konnte nicht geladen werden: ${error.message}` };
  }
  let browser;
  const events = {
    console: [],
    pageErrors: [],
    requestFailures: [],
    httpErrors: [],
    scripts: [],
    requests: []
  };
  try {
    browser = await playwright.chromium.launch({ headless: true });
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 1,
      locale: "de-DE",
      timezoneId: "Europe/Berlin"
    });
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    const page = await context.newPage();
    page.on("console", message => events.console.push({ type: message.type(), text: message.text() }));
    page.on("pageerror", error => events.pageErrors.push(error.message));
    page.on("requestfailed", request => events.requestFailures.push({
      url: request.url(),
      failure: request.failure()?.errorText || null
    }));
    page.on("request", request => events.requests.push(request.url()));
    page.on("response", response => {
      if (response.status() >= 400) events.httpErrors.push({
        status: response.status(), url: response.url()
      });
    });
    await page.goto("http://127.0.0.1:4173/slzb-v3/index.html");
    for (const script of [
      "slzb-v3/features/events/competition-result-view-model.js",
      "slzb-v3/features/media/image-crop.js",
      "slzb-v3/features/output/podium-output.js",
      "slzb-v3/features/output/dynamic-result-presentation.js",
      "slzb-v3/features/output/sports-story-output.js",
      "slzb-v3/features/athletes/athlete-renderers.js"
    ]) {
      await page.addScriptTag({ path: path.join(root, script) });
    }
    const implementation = await page.evaluate(async () => {
      const logoResponse = await fetch("/slzb-v3/slzb-logo.png");
      let logo = null;
      if (logoResponse.ok) {
        const image = new Image();
        image.src = "/slzb-v3/slzb-logo.png";
        await image.decode();
        logo = {
          complete: image.complete,
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight
        };
      }
      let podium = null;
      if (typeof createPodiumScreenHtml === "function") {
        const html = createPodiumScreenHtml({
          format: "screen-16x9",
          motion: { enabled: true },
          competition: { name: "Diagnose" },
          discipline: { name: "500 m" },
          results: [1, 2, 3].map(placement => ({
            placement,
            participants: [{ name: `Athlete ${placement}` }],
            resultText: `${placement}:00`
          }))
        });
        const parsed = new DOMParser().parseFromString(html, "text/html");
        const sceneData = parsed.querySelector("#scene-data");
        podium = {
          sceneDataPresent: Boolean(sceneData),
          sceneData: sceneData ? JSON.parse(sceneData.textContent) : null,
          scenesInHtml: parsed.querySelectorAll(".scene").length
        };
      }
      const athleteFormats = typeof PODIUM_FORMATS === "object" ? PODIUM_FORMATS : null;
      return {
        logo,
        podium,
        athleteFormats,
        loadedFunctions: {
          createPodiumScreenHtml: typeof window.createPodiumScreenHtml,
          broadcastDynamicStandaloneHtml: typeof window.broadcastDynamicStandaloneHtml,
          createSportsStoryViewModel: typeof window.createSportsStoryViewModel,
          createSportsStoryScreenHtml: typeof window.createSportsStoryScreenHtml,
          athletAusgabeAlsBild: typeof window.athletAusgabeAlsBild,
          zeichneAthletQuadrat: typeof window.zeichneAthletQuadrat,
          renderOriginalAthleteOutput: typeof window.renderOriginalAthleteOutput,
          loadBroadcastManifestMode: typeof window.loadBroadcastManifestMode
        }
      };
    });
    await page.goto("http://127.0.0.1:4173/slzb-v3/sports-broadcast.html?mode=manifest&transport=message&manifestId=diagnostic");
    const broadcastProbe = await page.evaluate(() => ({
      url: location.href,
      manifestId: new URLSearchParams(location.search).get("manifestId"),
      transport: new URLSearchParams(location.search).get("transport"),
      rootPresent: Boolean(document.querySelector("#root")),
      loadedFunctions: {
        broadcastDynamicStandaloneHtml: typeof window.broadcastDynamicStandaloneHtml,
        renderOriginalAthleteOutput: typeof window.renderOriginalAthleteOutput,
        loadBroadcastManifestMode: typeof window.loadBroadcastManifestMode,
        ausgabeSzenenSteuerung: typeof window.ausgabeSzenenSteuerung,
        _nativeSceneController: typeof window._nativeSceneController
      }
    }));
    implementation.broadcastProbe = broadcastProbe;
    events.scripts = await page.evaluate(() =>
      performance.getEntriesByType("resource")
        .map(entry => entry.name)
        .filter(name => /\.(js|css|png|woff2)(?:$|\?)/.test(name))
    );
    await page.screenshot({ path: path.join(browserProbeDir, "probe.png"), fullPage: true });
    await context.tracing.stop({ path: path.join(browserProbeDir, "probe.trace.zip") });
    await browser.close();
    return { implementation, events };
  } catch (error) {
    if (browser) await browser.close();
    return { error: error.stack || error.message, events };
  }
}

function gitValue(args) {
  const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

function summarizeTest(run) {
  if (!run.json?.suites) {
    const output = `${run.stdout}\n${run.stderr}`;
    const failed = /failed|error|timeout|timed out/i.test(output) || run.exitCode !== 0;
    return {
      reproduced: failed,
      status: run.exitCode === 0 ? "passed" : "failed",
      durationMs: run.durationMs,
      errors: output.trim().split("\n").filter(Boolean).slice(-20),
      expected: null,
      actual: null
    };
  }
  const suites = run.json.suites;
  const specs = [];
  const walk = suite => {
    for (const spec of suite.specs || []) specs.push(spec);
    for (const child of suite.suites || []) walk(child);
  };
  for (const suite of suites) walk(suite);
  const spec = specs.find(item => item.tests?.some(test => test.status));
  const test = spec?.tests?.[0];
  const result = test?.results?.[0];
  const errors = (result?.errors || []).map(error => error.message || error.value || String(error));
  const rawStatus = result?.status || test?.status;
  const status = rawStatus === "expected" || rawStatus === "passed" ||
    (!rawStatus && run.exitCode === 0)
    ? "passed"
    : rawStatus === "unexpected"
      ? "failed"
      : rawStatus || (run.exitCode === 0 ? "passed" : "failed");
  const output = `${run.stdout}\n${run.stderr}`;
  const actualMatch = output.match(/Expected:.*\n.*Received: ([^\n]+)/i);
  return {
    reproduced: status !== "passed",
    status,
    durationMs: result?.duration ?? run.durationMs,
    errors,
    expected: actualMatch?.[1] || null,
    actual: actualMatch?.[1] || null
  };
}

function startProbeServer() {
  const server = spawn(process.execPath, ["scripts/e2e/server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: "4173" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  return server;
}

async function waitForServer(timeoutMs = 15000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    try {
      const response = await fetch("http://127.0.0.1:4173/");
      if (response.ok) return true;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return false;
}

const testRuns = [];
for (const testCase of cases) {
  const run = await runPlaywright(testCase);
  testRuns.push({
    ...testCase,
    ...summarizeTest(run),
    exitCode: run.exitCode,
    commandOutput: path.join(outputDir, `${testCase.id}.log.txt`)
  });
  await fsp.writeFile(
    path.join(outputDir, `${testCase.id}.log.txt`),
    `stdout:\n${run.stdout}\n\nstderr:\n${run.stderr}\n`
  );
}

const probeServer = startProbeServer();
await waitForServer();
const probe = await probeBrowser();
if (!probeServer.killed) probeServer.kill();

const fixtureFiles = [
  "tests/output/fixtures/athlete-006b1b-reference.png",
  "slzb-v3/slzb-logo.png",
  "slzb-v3/features/output/podium-output.js",
  "slzb-v3/features/output/sports-story-output.js",
  "slzb-v3/features/athletes/athlete-renderers.js"
];
const fixtures = [];
for (const file of fixtureFiles) {
  const absolute = path.join(root, file);
  fixtures.push({
    file,
    exists: fs.existsSync(absolute),
    sha256: fs.existsSync(absolute) ? await sha256(absolute) : null,
    size: fs.existsSync(absolute) ? (await fsp.stat(absolute)).size : null
  });
}

const staticSources = Object.fromEntries([
  "slzb-v3/features/output/podium-output.js",
  "slzb-v3/features/output/sports-story-output.js",
  "slzb-v3/features/athletes/athlete-renderers.js",
  "slzb-v3/sports-broadcast.html"
].map(file => [
  file,
  fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), "utf8") : ""
]));

const podiumSource = staticSources["slzb-v3/features/output/podium-output.js"];
const sportsSource = staticSources["slzb-v3/features/output/sports-story-output.js"];
const athleteSource = staticSources["slzb-v3/features/athletes/athlete-renderers.js"];
const broadcastSource = staticSources["slzb-v3/sports-broadcast.html"];

const summary = {
  status: testRuns.every(testCase => testCase.status === "passed")
    ? "ALL_PLAYWRIGHT_CASES_PASSED"
    : "E2E_FAILURES_RECORDED",
  generatedAt: new Date().toISOString(),
  repository: "pfeiffse/slzb-erfolge",
  expectedBasisCommit: "29c9db0542034f152589c8e796889a2f08ed8a87",
  headCommit: gitValue(["rev-parse", "HEAD"]),
  branch: gitValue(["branch", "--show-current"]),
  workingTree: gitValue(["status", "--porcelain"]),
  environment: {
    node: process.version,
    platform: process.platform,
    release: os.release(),
    arch: process.arch,
    locale: process.env.LANG || process.env.LC_ALL || null,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    playwrightPackage: (() => {
      try { return JSON.parse(fs.readFileSync(path.join(root, "node_modules/@playwright/test/package.json"), "utf8")).version; }
      catch { return null; }
    })()
  },
  staticImplementation: {
      podumCanonicalPhases: fs.readFileSync(
        path.join(root, "tests/e2e/podium-workspace.spec.mjs"),
        "utf8"
      ).includes('["intro", "place-3", "place-2", "place-1", "podium"]'),
    podiumManifestMessageMode: podiumSource.includes("mode=manifest&transport=message") ||
      podiumSource.includes("transport=message"),
    podiumSceneController: broadcastSource.includes("_nativeSceneController"),
    sportsStoryValidationPresent: sportsSource.includes("sportsStory"),
    athleteRendererPresent: athleteSource.includes("athletAusgabeAlsBild"),
    athleteFormatsPresent: athleteSource.includes("1920") &&
      athleteSource.includes("1080") &&
      athleteSource.includes("1215")
  },
  fixtures,
  browserProbe: probe,
  cases: testRuns
};

await fsp.writeFile(
  path.join(outputDir, "diagnostics-summary.json"),
  JSON.stringify(summary, null, 2)
);

const caseRows = testRuns.map(testCase =>
  `| ${testCase.id} | ${testCase.title} | ${testCase.status} | ${testCase.durationMs} ms | ${testCase.category} | ${testCase.reproduced ? "Reproduziert" : "Nicht reproduziert"} |`
).join("\n");

const report = `# Windows E2E Diagnostics

- Generated: ${summary.generatedAt}
- Repository: ${summary.repository}
- Branch: ${summary.branch || "unknown"}
- HEAD: ${summary.headCommit || "unknown"}
- Expected basis: ${summary.expectedBasisCommit}
- Status: ${summary.status}

## Environment

- Node: ${summary.environment.node}
- Playwright: ${summary.environment.playwrightPackage || "unknown"}
- OS: ${summary.environment.platform} ${summary.environment.release} (${summary.environment.arch})
- Locale: ${summary.environment.locale || "unknown"}
- Timezone: ${summary.environment.timezone}

## Ten reproduced cases

| ID | Test | Status | Duration | Category | Reproduction |
|---|---|---|---:|---|---|
${caseRows}

## Browser probe

Browser console, page errors, failed requests and HTTP errors are stored in \`diagnostics-summary.json\`.
The browser trace is \`probe/probe.trace.zip\` and the screenshot is \`probe/probe.png\`.

## Implementation evidence

- Canonical PODIUM phases: ${summary.staticImplementation.podumCanonicalPhases ? "present" : "not found"}
- Manifest message transport: ${summary.staticImplementation.podiumManifestMessageMode ? "present" : "not found"}
- Native scene controller: ${summary.staticImplementation.podiumSceneController ? "present" : "not found"}
- Sports-story validation: ${summary.staticImplementation.sportsStoryValidationPresent ? "present" : "not found"}
- Athlete renderer: ${summary.staticImplementation.athleteRendererPresent ? "present" : "not found"}

## Fixture hashes

${fixtures.map(item => `- \`${item.file}\`: ${item.sha256 || "missing"} (${item.size ?? 0} bytes)`).join("\n")}

## Classification

This report separates confirmed reproduction from implementation evidence. A passing test does not prove an implementation cause; a failing test does not automatically prove a Windows-specific product defect.

## Complete logs

Per-test logs are stored next to this report; Playwright traces and screenshots remain in \`playwright/<case-id>/\`.
`;

await fsp.writeFile(path.join(outputDir, "diagnostics-report.md"), report);

const failed = testRuns.filter(testCase => testCase.status !== "passed").length;
console.log(`Diagnostics report: ${path.join(outputDir, "diagnostics-report.md")}`);
console.log(`Diagnostics summary: ${path.join(outputDir, "diagnostics-summary.json")}`);
console.log(`Status: ${summary.status}; failures: ${failed}`);
process.exitCode = failed > 0 ? 1 : 0;
