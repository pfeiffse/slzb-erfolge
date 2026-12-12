import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const workspaceSource = fs.readFileSync(
  "slzb-v3/features/events/workspace.js",
  "utf8"
);

function loadWorkspace() {
  const sandbox = {
    console: { warn() {} },
    esc(value) {
      return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[character]);
    }
  };
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  vm.runInContext(
    `${workspaceSource}\nglobalThis.dashboardHtmlUnderTest = competitionWorkspaceDashboardHtml;`,
    context
  );
  return context;
}

test("canonical workspace dashboard renders with all direct helpers defined", () => {
  const workspace = loadWorkspace();
  const directlyUsedHelpers = [
    "competitionWorkspacePhase",
    "competitionWorkspaceVisibleActions",
    "competitionWorkspaceMetricHtml",
    "competitionWorkspacePhaseHtml",
    "competitionWorkspaceActionHtml",
    "competitionWorkspaceOutputHtml"
  ];

  for (const helper of directlyUsedHelpers) {
    assert.equal(typeof workspace[helper], "function", `${helper} must be defined`);
  }
  assert.doesNotMatch(
    workspaceSource,
    /\bcompetitionWorkspaceMetricActionHtml\b/,
    "the removed dashboard helper must not be referenced"
  );

  const html = workspace.dashboardHtmlUnderTest({
    competition: {
      id: "event-1",
      name: "Testveranstaltung",
      start_date: "2030-06-01"
    },
    quality: {
      participants: {
        total: 3,
        missing: 1,
        matched: 2,
        status: "partial"
      },
      starts: {
        total: 2,
        withoutTime: 1,
        status: "partial"
      },
      results: {
        total: 1,
        status: "ready"
      },
      achievements: {
        total: 2,
        status: "ready"
      },
      outputs: {
        team: { status: "ready", reason: "Bereit" },
        starts: { status: "ready", reason: "Bereit" },
        schedule: { status: "partial", reason: "Teilweise" },
        results: { status: "ready", reason: "Bereit" },
        review: { status: "blocked", reason: "Noch nicht verfügbar" }
      },
      actions: [
        {
          area: "participants",
          level: "warning",
          title: "Zuordnungen prüfen",
          text: "Eine Zuordnung ist offen."
        }
      ]
    }
  });

  assert.match(html, /Testveranstaltung/);
  assert.match(html, /Kommunikation/);
  assert.match(html, /Wettkampf/);
  assert.match(html, /Medien &amp; Meldungen/);
  assert.match(html, /competitionWorkspaceOpen\('message-new','event-1'\)/);
});

test("broadcast actions close the workspace overlay before navigating", async () => {
  const events = [];
  const workspace = loadWorkspace();
  workspace.document = {
    querySelectorAll() {
      return [{
        querySelector() {
          return true;
        },
        remove() {
          events.push("overlay-closed");
        }
      }];
    }
  };
  workspace.competitionWorkspaceEnsureCompetition = async id => ({ id });
  workspace.navigateTo = (page, context) => {
    events.push("navigate");
    assert.equal(page, "broadcast");
    assert.equal(context.competitionId, "event-1");
    assert.equal(context.returnToCompetitionWorkspace, true);
  };

  await workspace.competitionWorkspaceOpen("outputs", "event-1");

  assert.deepEqual(events, ["overlay-closed", "navigate"]);
});
