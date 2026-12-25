import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadScriptsOnce } from "./windows-e2e-helpers.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const outputDir = path.join(root, ".diagnostics", "windows-e2e");
const expectedBasisCommit = "df0e63aa8dc0cea67306dff4d07510a28b123e55";
const expectedBasisBranch = "agent/OUTPUT-006B7c1e-windows-suite-isolation";
const runId = `${new Date().toISOString().replace(/[:.]/g, "-")}-${crypto.randomBytes(4).toString("hex")}`;
const runDir = path.join(outputDir, "runs", runId);
const browserProbeDir = path.join(runDir, "probe");
const testOutputDir = path.join(runDir, "playwright");

const basisCheck = spawnSync("git", [
  "merge-base",
  "--is-ancestor",
  expectedBasisCommit,
  "HEAD"
], { cwd: root });
if (basisCheck.status !== 0) {
  console.error(`STOP: HEAD does not contain required base ${expectedBasisCommit}.`);
  process.exit(2);
}

const cases = [
  {
    id: "00-full-podium-suite",
    title: "complete PODIUM E2E suite",
    project: "podium-workspace",
    grep: false,
    category: "full-suite"
  },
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

await fsp.mkdir(browserProbeDir, { recursive: true });
await fsp.mkdir(testOutputDir, { recursive: true });

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function runPlaywright(testCase) {
  return new Promise(resolve => {
    const playwrightArgs = [
      "test",
      ...(testCase.file ? [testCase.file] : []),
      `--project=${testCase.project || "podium-workspace"}`,
      ...(testCase.grep === false || !testCase.title
        ? []
        : [`--grep=${escapeRegex(testCase.title)}`]),
      "--reporter=json",
      `--output=${path.join(testOutputDir, testCase.id)}`
    ];
    const args = [
      path.join(root, "node_modules", "@playwright", "test", "cli.js"),
      ...playwrightArgs
    ];
    const start = Date.now();
    const child = spawn(process.execPath, args, {
      cwd: root,
      env: { ...process.env, CI: "1" },
      shell: false
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", data => { stdout += data.toString(); });
    child.stderr.on("data", data => { stderr += data.toString(); });
    child.on("error", error => {
      resolve({
        exitCode: 1,
        durationMs: Date.now() - start,
        stdout,
        stderr: `${stderr}\n${error.stack || error.message}`,
        json: null
      });
    });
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

async function probeBrowser(baseUrl) {
  let playwright;
  try {
    playwright = await import("@playwright/test");
  } catch (error) {
    return { error: `Playwright konnte nicht geladen werden: ${error.message}` };
  }
  let browser;
  let context;
  let page;
  let tracingStarted = false;
  const events = {
    console: [],
    pageErrors: [],
    requestFailures: [],
    httpErrors: [],
    scripts: [],
    requests: [],
    cleanupErrors: []
  };
  try {
    browser = await playwright.chromium.launch({ headless: true });
    context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      deviceScaleFactor: 1,
      locale: "de-DE",
      timezoneId: "Europe/Berlin",
      serviceWorkers: "block"
    });
    await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
    tracingStarted = true;
    const captureEvents = target => {
      target.on("console", message => events.console.push({
        type: message.type(),
        text: message.text()
      }));
      target.on("pageerror", error => events.pageErrors.push(error.message));
      target.on("requestfailed", request => events.requestFailures.push({
        url: request.url(),
        failure: request.failure()?.errorText || null
      }));
      target.on("request", request => events.requests.push(request.url()));
      target.on("response", response => {
        if (response.status() >= 400) events.httpErrors.push({
          status: response.status(),
          url: response.url()
        });
      });
    };
    page = await context.newPage();
    captureEvents(page);
    await page.goto(`${baseUrl}/tests/e2e/blank.html`);
    const scriptLoading = await loadScriptsOnce(page, [
      "slzb-v3/features/media/image-crop.js",
      "slzb-v3/features/athletes/athlete-renderers.js",
      "slzb-v3/features/events/competition-result-view-model.js",
      "slzb-v3/features/output/podium-output.js",
      "slzb-v3/features/output/sports-story-output.js",
      "slzb-v3/features/output/dynamic-result-presentation.js"
    ]);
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

    const parent = await context.newPage();
    captureEvents(parent);
    await parent.goto(`${baseUrl}/tests/e2e/blank.html`);
    const broadcastHandshake = await parent.evaluate(() => new Promise(resolve => {
      const manifestId = `diagnostic-${Date.now()}`;
      const frame = document.createElement("iframe");
      const timeout = setTimeout(() => finish({ status: "timeout" }), 10000);
      const finish = result => {
        clearTimeout(timeout);
        window.removeEventListener("message", onMessage);
        resolve(result);
      };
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
          finish({ status: event.data.type, manifestId });
        }
      };
      window.addEventListener("message", onMessage);
      frame.src = `/slzb-v3/sports-broadcast.html?mode=manifest&transport=message&manifestId=${encodeURIComponent(manifestId)}`;
      document.body.append(frame);
    }));
    const broadcastProbe = await parent.evaluate(handshake => {
      const frame = document.querySelector("iframe");
      const child = frame?.contentWindow;
      return {
        ...handshake,
        url: frame?.src || null,
        rootPresent: Boolean(frame?.contentDocument?.querySelector("#root")),
        rootText: frame?.contentDocument?.querySelector("#root")?.textContent || "",
        loadedFunctions: {
          broadcastDynamicStandaloneHtml: typeof child?.broadcastDynamicStandaloneHtml,
          renderOriginalAthleteOutput: typeof child?.renderOriginalAthleteOutput,
          loadBroadcastManifestMode: typeof child?.loadBroadcastManifestMode,
          ausgabeSzenenSteuerung: typeof child?.ausgabeSzenenSteuerung,
          _nativeSceneController: typeof child?._nativeSceneController
        }
      };
    }, broadcastHandshake);
    implementation.scriptLoading = scriptLoading;
    implementation.broadcastProbe = broadcastProbe;
    events.scripts = await page.evaluate(() =>
      performance.getEntriesByType("resource")
        .map(entry => entry.name)
        .filter(name => /\.(js|css|png|woff2)(?:$|\?)/.test(name))
    );
    return { implementation, events };
  } catch (error) {
    return { error: error.stack || error.message, events };
  } finally {
    if (page) {
      try {
        await page.screenshot({ path: path.join(browserProbeDir, "probe.png"), fullPage: true });
      } catch (error) {
        events.cleanupErrors.push(`Screenshot: ${error.message}`);
      }
    }
    if (context && tracingStarted) {
      try {
        await context.tracing.stop({ path: path.join(browserProbeDir, "probe.trace.zip") });
      } catch (error) {
        events.cleanupErrors.push(`Trace: ${error.message}`);
      }
    }
    if (context) {
      try {
        await context.close();
      } catch (error) {
        events.cleanupErrors.push(`Browser context: ${error.message}`);
      }
    }
    if (browser) {
      try {
        await browser.close();
      } catch (error) {
        events.cleanupErrors.push(`Browser: ${error.message}`);
      }
    }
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
  const tests = specs.flatMap(spec => spec.tests || []);
  const results = tests.flatMap(test => test.results || []);
  const errors = [
    ...results.flatMap(result => result.errors || []),
    ...(run.json.errors || [])
  ]
    .map(error => error.message || error.value || String(error));
  const rawStatuses = tests.flatMap(test => (test.results || [])
    .map(result => result.status || test.status));
  const status = run.exitCode === 0 && (
    rawStatuses.length
      ? rawStatuses.every(value => value === "expected" || value === "passed")
      : true
  ) ? "passed" : "failed";
  const output = `${run.stdout}\n${run.stderr}`;
  const actualMatch = output.match(/Expected:.*\n.*Received: ([^\n]+)/i);
  return {
    reproduced: status !== "passed",
    status,
    durationMs: results.reduce((total, result) => total + (result.duration || 0), 0) || run.durationMs,
    errors,
    expected: actualMatch?.[1] || null,
    actual: actualMatch?.[1] || null
  };
}

function startProbeServer() {
  const server = spawn(process.execPath, ["scripts/e2e/server.mjs"], {
    cwd: root,
    env: { ...process.env, PORT: "0" },
    stdio: ["ignore", "pipe", "pipe"]
  });
  return new Promise((resolve, reject) => {
    let output = "";
    let settled = false;
    const timeout = setTimeout(() => {
      if (settled) return;
      settled = true;
      server.kill();
      reject(new Error(`E2E test server did not start: ${output}`));
    }, 15000);
    server.stdout.on("data", data => {
      output += data.toString();
      const match = output.match(/E2E server listening on (http:\/\/127\.0\.0\.1:\d+)/);
      if (match && !settled) {
        settled = true;
        clearTimeout(timeout);
        resolve({ child: server, url: match[1] });
      }
    });
    server.stderr.on("data", data => { output += data.toString(); });
    server.on("error", error => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(error);
    });
    server.on("close", code => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(new Error(`E2E test server exited (${code}): ${output}`));
    });
  });
}

async function stopProbeServer(server) {
  if (!server || server.child.exitCode !== null) return;
  await new Promise(resolve => {
    server.child.once("close", resolve);
    server.child.kill();
  });
}

const testRuns = [];
const selfTest = {
  id: "00-diagnostic-selftest",
  title: "diagnostic harness self-tests",
  file: "tests/e2e/windows-e2e-diagnostics.spec.mjs",
  project: "windows-e2e-diagnostics",
  category: "diagnostic-selftest",
  grep: false
};
const selfTestRun = await runPlaywright(selfTest);
testRuns.push({
  ...selfTest,
  ...summarizeTest(selfTestRun),
  exitCode: selfTestRun.exitCode,
  commandOutput: path.join(runDir, `${selfTest.id}.log.txt`)
});
await fsp.writeFile(
  path.join(runDir, `${selfTest.id}.log.txt`),
  `stdout:\n${selfTestRun.stdout}\n\nstderr:\n${selfTestRun.stderr}\n`
);
for (const testCase of cases) {
  const run = await runPlaywright(testCase);
  testRuns.push({
    ...testCase,
    ...summarizeTest(run),
    exitCode: run.exitCode,
    commandOutput: path.join(runDir, `${testCase.id}.log.txt`)
  });
  await fsp.writeFile(
    path.join(runDir, `${testCase.id}.log.txt`),
    `stdout:\n${run.stdout}\n\nstderr:\n${run.stderr}\n`
  );
}

let probe = null;
let probeServer = null;
try {
  probeServer = await startProbeServer();
  probe = await probeBrowser(probeServer.url);
} catch (error) {
  probe = { error: error.stack || error.message };
} finally {
  await stopProbeServer(probeServer);
}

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
const probeEvents = probe?.events;
const browserProbePassed =
  probe?.implementation?.broadcastProbe?.status === "slzb-broadcast-accepted" &&
  probe?.implementation?.scriptLoading?.loaded?.length === 6 &&
  probeEvents?.pageErrors?.length === 0 &&
  probeEvents?.requestFailures?.length === 0 &&
  probeEvents?.httpErrors?.length === 0 &&
  probeEvents?.console?.every(message => message.type !== "error") &&
  probeEvents?.cleanupErrors?.length === 0;

const summary = {
  status: testRuns.every(testCase => testCase.status === "passed") && browserProbePassed
    ? "ALL_PLAYWRIGHT_CASES_PASSED"
    : "E2E_FAILURES_RECORDED",
  runId,
  generatedAt: new Date().toISOString(),
  repository: "pfeiffse/slzb-erfolge",
  basisBranch: expectedBasisBranch,
  targetBranch: "agent/OUTPUT-006B7c1e-windows-suite-isolation",
  expectedBasisCommit,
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
    podiumCanonicalPhases: fs.readFileSync(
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
- Basis branch: ${summary.basisBranch}
- Target branch: ${summary.targetBranch}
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

## Diagnostic self-test, complete PODIUM suite and targeted E2E cases

| ID | Test | Status | Duration | Category | Reproduction |
|---|---|---|---:|---|---|
${caseRows}

## Browser probe

Browser console, page errors, failed requests and HTTP errors are stored in \`diagnostics-summary.json\`.
The valid parent/iframe handshake status is \`${summary.browserProbe?.implementation?.broadcastProbe?.status || "unavailable"}\`.
The browser trace is \`runs/${runId}/probe/probe.trace.zip\` and the screenshot is \`runs/${runId}/probe/probe.png\`.

## Implementation evidence

- Canonical PODIUM phases: ${summary.staticImplementation.podiumCanonicalPhases ? "present" : "not found"}
- Manifest message transport: ${summary.staticImplementation.podiumManifestMessageMode ? "present" : "not found"}
- Native scene controller: ${summary.staticImplementation.podiumSceneController ? "present" : "not found"}
- Sports-story validation: ${summary.staticImplementation.sportsStoryValidationPresent ? "present" : "not found"}
- Athlete renderer: ${summary.staticImplementation.athleteRendererPresent ? "present" : "not found"}

## Fixture hashes

${fixtures.map(item => `- \`${item.file}\`: ${item.sha256 || "missing"} (${item.size ?? 0} bytes)`).join("\n")}

## Classification

This report separates confirmed reproduction from implementation evidence. A passing test does not prove an implementation cause; a failing test does not automatically prove a Windows-specific product defect.

## Complete logs

Per-test logs and Playwright traces are stored under \`runs/${runId}/\`; prior runs are retained.
`;

await fsp.writeFile(path.join(outputDir, "diagnostics-report.md"), report);

const failed = testRuns.filter(testCase => testCase.status !== "passed").length +
  (browserProbePassed ? 0 : 1);
console.log(`Diagnostics report: ${path.join(outputDir, "diagnostics-report.md")}`);
console.log(`Diagnostics summary: ${path.join(outputDir, "diagnostics-summary.json")}`);
console.log(`Status: ${summary.status}; failures: ${failed}`);
process.exitCode = failed > 0 ? 1 : 0;
