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
    Auth: { canDo: () => true },
    APP: {},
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
  assert.match(html, /Meldung erstellen/);
  assert.match(html, /Sammelmeldung erstellen/);
  assert.match(html, /Vorhandene Meldungen anzeigen/);
  assert.match(html, /competitionWorkspaceOpen\('message-create','event-1'\)/);
  assert.match(html, /competitionWorkspaceOpen\('message-new','event-1'\)/);
  for (const [area, label] of [
    ["participants", "Teilnehmende verwalten"],
    ["starts", "Starts verwalten"],
    ["result-new", "Ergebnis erfassen"]
  ]) {
    assert.match(html, new RegExp(`competitionWorkspaceOpen\\('${area}','event-1'\\)`));
    assert.ok(html.includes(label));
  }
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
  workspace._competitionsVerwaltung = [{ id: "event-1" }];
  workspace.navigateTo = (page, context) => {
    events.push("navigate");
    assert.equal(page, "broadcast");
    assert.equal(context.competitionId, "event-1");
    assert.equal(context.returnToCompetitionWorkspace, true);
  };

  await workspace.competitionWorkspaceOpen("outputs", "event-1");

  assert.deepEqual(events, ["overlay-closed", "navigate"]);
});

test("the active router defines every workspace helper it calls", () => {
  const workspace = loadWorkspace();
  const router = workspace.competitionWorkspaceOpen.toString();
  const helperCalls = [
    ...router.matchAll(/\b(competitionWorkspace\w+)\s*\(/g)
  ].map(match => match[1]);

  assert.equal(
    typeof workspace.competitionWorkspaceEnsureCompetition,
    "function"
  );
  assert.ok(helperCalls.length > 0);
  for (const helper of helperCalls) {
    assert.equal(typeof workspace[helper], "function", `${helper} must be defined`);
  }
});

test("competition lookup reuses loaded state and normalizes IDs", async () => {
  const workspace = loadWorkspace();
  const loaded = { id: 42, name: "Geladene Veranstaltung" };
  let loaderCalls = 0;
  workspace._competitionsVerwaltung = [loaded];
  workspace.ladeCompetitionVerwaltung = async () => {
    loaderCalls += 1;
  };

  assert.equal(
    await workspace.competitionWorkspaceEnsureCompetition(42),
    loaded
  );
  assert.equal(loaderCalls, 0);
});

test("competition lookup loads missing state and matches competition.id only", async () => {
  const workspace = loadWorkspace();
  const expected = {
    id: "event-stable-id",
    name: "Gleichnamige Veranstaltung"
  };
  let loaderCalls = 0;
  workspace._competitionsVerwaltung = undefined;
  workspace.ladeCompetitionVerwaltung = async () => {
    loaderCalls += 1;
    workspace._competitionsVerwaltung = [
      { id: "different-id", name: expected.name },
      expected
    ];
  };

  assert.equal(
    await workspace.competitionWorkspaceEnsureCompetition("event-stable-id"),
    expected
  );
  assert.equal(loaderCalls, 1);
});

test("unknown competitions return null without reloading existing state", async () => {
  const workspace = loadWorkspace();
  let loaderCalls = 0;
  workspace._competitionsVerwaltung = [];
  workspace.ladeCompetitionVerwaltung = async () => {
    loaderCalls += 1;
  };

  assert.equal(
    await workspace.competitionWorkspaceEnsureCompetition("missing"),
    null
  );
  assert.equal(loaderCalls, 0);
});

test("all active workspace areas route without ReferenceError", async () => {
  const cases = [
    ["participants", "participants"],
    ["starts", "starts"],
    ["result-new", "ergebnis-erfassen"],
    ["result-import", "result-import"],
    ["message-create", "neue-meldung"],
    ["message-new", "neue-meldung"],
    ["messages", "meine-meldungen"],
    ["outputs", "broadcast"],
    ["output-team", "broadcast"],
    ["output-starts", "broadcast"],
    ["output-schedule", "broadcast"],
    ["output-results", "broadcast"]
  ];

  for (const [area, expected] of cases) {
    const events = [];
    const workspace = loadWorkspace();
    workspace.Auth = { canDo: () => true };
    workspace.APP = {};
    workspace._competitionsVerwaltung = [{ id: "event-1" }];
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
    workspace.toast = message => events.push(`toast:${message}`);
    workspace.zeigeCompetitionDetail = id => events.push(`participants:${id}`);
    workspace.startsVerwaltungOeffnen = async id => events.push(`starts:${id}`);
    workspace.zeigeErgebnisImport = id => events.push(`result-import:${id}`);
    workspace.navigateTo = (page, context) => {
      events.push(`navigate:${page}`);
      assert.equal(context.competitionId, "event-1");
      assert.equal(context.returnToCompetitionWorkspace, true);

      const expectedAction = {
        "output-team": "team",
        "output-starts": "starts",
        "output-schedule": "day",
        "output-results": "results"
      }[area];
      assert.equal(context.broadcastAction, expectedAction);
      if (area === "message-new") {
        assert.equal(workspace.APP.selectedMeldungsart, "Sammelmeldung");
      }
    };

    await workspace.competitionWorkspaceOpen(area, "event-1");

    if (expected === "participants" || expected === "starts" ||
        expected === "result-import") {
      assert.deepEqual(events, [`${expected}:event-1`], area);
    } else {
      assert.deepEqual(
        events,
        ["overlay-closed", `navigate:${expected}`],
        area
      );
    }
  }
});

test("router handles an unknown competition and loader errors visibly", async () => {
  const unknown = loadWorkspace();
  const warnings = [];
  unknown._competitionsVerwaltung = [];
  unknown.toast = message => warnings.push(message);

  await unknown.competitionWorkspaceOpen("participants", "missing");

  assert.deepEqual(warnings, ["Veranstaltung konnte nicht geladen werden."]);

  const failed = loadWorkspace();
  const errors = [];
  failed._competitionsVerwaltung = undefined;
  failed.ladeCompetitionVerwaltung = async () => {
    throw new Error("loader failed");
  };
  failed.console.error = (...args) => errors.push(args);
  failed.toast = message => warnings.push(message);

  await failed.competitionWorkspaceOpen("participants", "event-1");

  assert.equal(errors.length, 1);
  assert.equal(
    warnings.at(-1),
    "Veranstaltungsdaten konnten nicht geladen werden."
  );
});
