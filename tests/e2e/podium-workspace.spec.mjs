import { expect, test } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

for (const [device, viewport] of [
  ["Desktop", { width: 1280, height: 800 }],
  ["Mobil", { width: 390, height: 844 }]
]) {
test(`Trainer erstellt ein Podium aus der Veranstaltungsübersicht (${device})`, async ({ page }) => {
  await page.setViewportSize(viewport);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.hostname === "127.0.0.1" ? route.continue() : route.abort();
  });
  await page.goto("/tests/e2e/blank.html");
  await page.setContent('<!doctype html><html lang="de"><head></head><body><main id="main-page"></main></body></html>');
  await page.addStyleTag({ path: path.join(root, "slzb-v3/style.css") });
  for (const script of [
    "slzb-v3/app.js",
    "slzb-v3/features/events/competition-result-view-model.js",
    "slzb-v3/features/events/workspace.js",
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/broadcast-studio.js"
  ]) {
    await page.addScriptTag({ path: path.join(root, script) });
  }
  await page.evaluate(async () => {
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
    window.Auth = { rolle: () => "trainer", id: () => "synthetic-trainer" };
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
  await expect(page.locator("#podium-output-format")).toHaveValue("feed-4x5");
  await expect(page.locator("#podium-output-media")).toHaveValue("auto");
  await expect(page.locator(".modal-overlay")).not.toContainText(/Renderer|View Model|Result-ID|JSON|feed-4x5|screen-16x9/);
  await expect(page.locator("#podium-motion-setting")).toBeHidden();
  await page.getByLabel("Fotos").selectOption({ label: "Ohne Fotos" });
  await page.getByRole("button", { name: "Vorschau", exact: true }).click();
  await expect(page.getByLabel("Instagram-Podiumvorschau")).toBeVisible();
  const feedDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Erstellen", exact: true }).click();
  expect((await feedDownload).suggestedFilename()).toBe("slzb-podium-instagram.png");

  await page.locator("#podium-output-format").selectOption({ label: "Schulmonitor" });
  await expect(page.getByRole("button", { name: "Erstellen", exact: true })).toBeDisabled();
  await expect(page.locator("#podium-motion-setting")).toBeVisible();
  await page.getByLabel("Bewegung auf dem Schulmonitor").uncheck();
  await page.getByRole("button", { name: "Vorschau", exact: true }).click();
  await expect(page.getByTitle("Vorschau des dynamischen Schulmonitor-Podiums")).toBeVisible();
  const screenDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Erstellen", exact: true }).click();
  expect((await screenDownload).suggestedFilename()).toBe("slzb-podium-schulmonitor.html");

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
