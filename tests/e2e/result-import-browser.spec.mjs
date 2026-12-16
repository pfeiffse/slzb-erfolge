import { expect, test } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);

async function openImportDialog(page) {
  await page.goto("/tests/e2e/blank.html");
  await page.addScriptTag({
    content: 'const Auth = { id: () => window.syntheticUserId };'
  });
  await page.addScriptTag({
    path: path.join(
      root,
      "slzb-v3/features/events/result-import-universal.js"
    )
  });
  await page.evaluate(() => {
    window.esc = value => {
      const element = document.createElement("span");
      element.textContent = String(value ?? "");
      return element.innerHTML;
    };
    window.toast = () => {};
    window.schutzeModalVorAussenklick = () => {};
    window.syntheticUserId = "synthetic-browser-user";
    window._competitionsVerwaltung = [
      { id: "SYNTHETIC", name: "Synthetic Competition" }
    ];
    window._syntheticProfiles = [
      {
        id: "00000000-0000-4000-8000-000000000001",
        name: "Alice Athlete",
        aktiv: true
      },
      {
        id: "00000000-0000-4000-8000-000000000002",
        name: "Bob Athlete",
        aktiv: true
      }
    ];
    window.resultImportRpcCalls = [];
    window.resultImportReadRpcCalls = [];
    window.Backend = {
      client: {
        from() {
          const query = {
            select() { return this; },
            eq() { return this; },
            order() { return this; },
            limit() {
              return Promise.resolve({
                data: window._syntheticProfiles,
                error: null
              });
            }
          };
          return query;
        },
        async rpc(name, args) {
          if (name === "result_import_profile_identity_metadata") {
            return {
              data: {
                schema: {
                  external_ids: false,
                  name_aliases: false,
                  birth_year: false,
                  club: false
                },
                profiles: window._syntheticProfiles.map(profile => ({
                  id: profile.id,
                  external_ids: {},
                  name_aliases: []
                }))
              },
              error: null
            };
          }
          if (name === "result_import_lookup_participant_identities") {
            window.resultImportReadRpcCalls.push({ name, args });
            return {
              data: args.p_identities.map(identity => ({
                ...identity,
                match_kind: identity.external_id ? "SOURCE_ID" : "SOURCE_ALIAS",
                candidate_profile_ids: []
              })),
              error: null
            };
          }
          if (name !== "import_competition_results_batch_with_identities") {
            throw new Error(`Unexpected RPC: ${name}`);
          }
          window.resultImportRpcCalls.push(args);
          return {
            data: {
              batch_id: args.p_batch_id,
              items: args.p_items.map(item => ({
                row_number: item.row_number,
                source_external_id: item.source_external_id,
                result_id: `00000000-0000-4000-8000-${String(item.row_number).padStart(12, "0")}`,
                status: args.p_dry_run ? "new" : "inserted",
                message: "synthetic preview"
              }))
            },
            error: null
          };
        }
      }
    };
    window.resultImportUniversalOpen("SYNTHETIC");
  });
  await expect(page.locator(".modal")).toBeVisible();
  await page.waitForFunction(
    () => window._resultImportUniversalState?.profiles.length === 2
  );
}

async function pasteTable(page, text) {
  await page.locator("#result-import-universal-paste").fill(text);
  await page.getByRole("button", { name: "Eingefügte Tabelle analysieren" }).click();
}

test("global const Auth allows an authenticated server preview without window.Auth", async ({ page }) => {
  await openImportDialog(page);
  expect(await page.evaluate(() => ({
    userId: Auth.id(),
    windowAuth: typeof window.Auth
  }))).toEqual({ userId: "synthetic-browser-user", windowAuth: "undefined" });
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\n" +
      "ranking\tsummary\tEvent One\t2026-12-05\t1"
  );

  await page.getByRole("button", { name: "Vorschau für 1 gültige Zeilen prüfen" }).click();
  await expect(page.getByText(/Vorschau abgeschlossen/)).toBeVisible();
  await expect(page.getByText(/Anmeldung erforderlich/)).toHaveCount(0);
  expect(await page.evaluate(() => window.resultImportRpcCalls)).toMatchObject([
    { p_dry_run: true, p_items: [{ row_number: 2 }] }
  ]);
});

test("server preview blocks an unauthenticated user before the import RPC", async ({ page }) => {
  await openImportDialog(page);
  await page.evaluate(() => { window.syntheticUserId = null; });
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\n" +
      "ranking\tsummary\tEvent One\t2026-12-05\t1"
  );

  await page.getByRole("button", { name: "Vorschau für 1 gültige Zeilen prüfen" }).click();
  await expect(page.getByText("Anmeldung erforderlich. Bitte anmelden und erneut prüfen.")).toBeVisible();
  expect(await page.evaluate(() => window.resultImportRpcCalls)).toEqual([]);
});

test("photo action appears only after a saved result returns a canonical result ID", async ({ page }) => {
  await openImportDialog(page);
  await page.evaluate(() => {
    window.confirm = () => true;
    window.mediaActions = [];
    window.broadcastResultMediaOeffnenFuerResult = resultId => {
      window.mediaActions.push(resultId);
    };
  });
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\n" +
      "ranking\tsummary\tSynthetic Event\t2026-12-05\t1"
  );

  await page.getByRole("button", { name: "Vorschau für 1 gültige Zeilen prüfen" }).click();
  await expect(page.getByText(/Vorschau abgeschlossen/)).toBeVisible();
  await expect(page.getByRole("button", { name: "📷 Foto hinzufügen" })).toHaveCount(0);

  await page.getByRole("button", { name: "1 bestätigte Ergebnisse importieren" }).click();
  const photoAction = page.getByRole("button", { name: "📷 Foto hinzufügen" });
  await expect(photoAction).toBeVisible();
  await photoAction.click();
  expect(await page.evaluate(() => window.mediaActions)).toEqual([
    "00000000-0000-4000-8000-000000000002"
  ]);
});

test("profile gallery follows only stable profile/result links and deduplicates storage references", async ({ page }) => {
  await page.goto("/tests/e2e/blank.html");
  await page.addScriptTag({
    path: path.join(root, "slzb-v3/features/media/result-media-schema.js")
  });
  await page.addScriptTag({
    path: path.join(root, "slzb-v3/features/athletes/profiles.js")
  });
  const gallery = await page.evaluate(async () => {
    const profileId = "00000000-0000-4000-8000-000000000001";
    const resultOne = "00000000-0000-4000-8000-000000000101";
    const resultTwo = "00000000-0000-4000-8000-000000000102";
    const filters = [];
    const individual = {
      id: resultOne,
      competition_id: "synthetic-event",
      event_date: "2026-12-05",
      discipline: "100 m",
      result_type: "individual",
      competitions: { name: "Synthetic Meet" }
    };
    const team = {
      id: resultTwo,
      competition_id: "synthetic-event",
      event_date: "2026-12-06",
      discipline: "4 × 100 m",
      result_type: "relay",
      competitions: { name: "Synthetic Relay Meet" }
    };
    const media = [
      { id: "media-one", result_id: resultOne, storage_bucket: "achievement-media", storage_path: "synthetic/one.webp", media_type: "image", caption: "Individual action", alt_text: "Laufbahn", creator: "Synthetic Photographer", source: "Synthetic Archive", copyright_holder: "Synthetic Rights Holder" },
      { id: "media-one-duplicate", result_id: resultOne, storage_bucket: "achievement-media", storage_path: "synthetic/one.webp", media_type: "image", caption: "Duplicate reference" },
      { id: "media-team", result_id: resultTwo, storage_bucket: "achievement-media", storage_path: "synthetic/team.webp", media_type: "image", caption: "Relay action" }
    ];
    const rowsFor = table => ({
      select() { return this; },
      eq(column, value) {
        filters.push({ table, column, value });
        this.filters.push({ column, value });
        return this;
      },
      in(column, value) { this.filters.push({ column, value }); return this; },
      order() { return this; },
      limit() { return Promise.resolve({ error: null }); },
      then(resolve, reject) {
        let data = [];
        const byColumn = column => this.filters.find(filter => filter.column === column);
        if (table === "competition_results") {
          const ids = byColumn("id")?.value;
          data = ids
            ? [individual, team].filter(item => ids.includes(item.id))
            : [individual];
        } else if (table === "competition_result_participants") {
          data = byColumn("athlete_profile_id")
            ? [{ result_id: resultTwo }]
            : [
                { result_id: resultTwo, athlete_profile_id: profileId },
                { result_id: resultTwo, athlete_profile_id: "00000000-0000-4000-8000-000000000002" }
              ];
        } else if (table === "competition_result_media") {
          const ids = byColumn("result_id")?.value || [];
          data = media.filter(item => ids.includes(item.result_id));
        }
        return Promise.resolve({ data, error: null }).then(resolve, reject);
      }
    });
    window.esc = value => {
      const element = document.createElement("span");
      element.textContent = String(value ?? "");
      return element.innerHTML;
    };
    window.Backend = {
      client: {
        from(table) {
          return Object.assign(rowsFor(table), { filters: [] });
        },
        storage: {
          from(bucket) {
            return {
              async createSignedUrl(path) {
                return { data: { signedUrl: `signed://${bucket}/${path}` }, error: null };
              }
            };
          }
        }
      }
    };
    const container = document.createElement("div");
    container.id = "synthetic-profile-gallery";
    container.dataset.profileImage = "";
    document.body.append(container);
    await window.ladeUndZeigeProfilMedien(profileId, container.id);
    return {
      html: container.innerHTML,
      filters
    };
  });

  expect(gallery.filters).toEqual([
    { table: "competition_results", column: "athlete_profile_id", value: "00000000-0000-4000-8000-000000000001" },
    { table: "competition_result_participants", column: "athlete_profile_id", value: "00000000-0000-4000-8000-000000000001" },
    { table: "competition_result_media", column: "media_type", value: "image" }
  ]);
  expect(gallery.html).toContain("<img ");
  expect((gallery.html.match(/<img /g) || []).length).toBe(2);
  expect(gallery.html).toContain("Synthetic Meet");
  expect(gallery.html).toContain("Team-/Staffelfoto");
  expect(gallery.html).toContain("Fotograf/Urheber: Synthetic Photographer");
  expect(gallery.html).toContain("Bildquelle: Synthetic Archive");
  expect(gallery.html).toContain("Copyright-Inhaber: Synthetic Rights Holder");
  expect(gallery.html).toContain("Alternativtext: Laufbahn");
});

test("valid selected rows can be previewed while another row is invalid", async ({ page }) => {
  await openImportDialog(page);
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\tStatus\n" +
      "ranking\tsummary\tEvent One\t2026-12-05\t1\tOK\n" +
      "ranking\tsummary\tEvent Two\t2026-12-05\t2\tOK\n" +
      "ranking\tsummary\tBroken Event\t2026-12-05\t3\tUNKNOWN"
  );

  await expect(page.getByText(/1 mit Problemen/)).toBeVisible();
  const preview = page.getByRole("button", {
    name: "Vorschau für 2 gültige Zeilen prüfen"
  });
  await expect(preview).toBeVisible();
  await preview.click();
  await expect.poll(() =>
    page.evaluate(() => window.resultImportRpcCalls.length)
  ).toBe(1);
  expect(await page.evaluate(
    () => window.resultImportRpcCalls[0].p_items.length
  )).toBe(2);
});

test("confirmed person assignments select newly valid rows before preview", async ({ page }) => {
  await openImportDialog(page);
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\tName\n" +
      "ranking\tindividual\tEvent One\t2026-12-05\t1\tAlice Athlete\n" +
      "ranking\tindividual\tEvent Two\t2026-12-05\t2\tBob Athlete"
  );

  const alice = page.locator("[data-result-import-name]").nth(0);
  await expect(alice).toBeVisible();
  await alice.selectOption("00000000-0000-4000-8000-000000000001");
  await expect(page.getByLabel("Zeile 2 importieren")).toBeChecked();

  const bob = page.locator("[data-result-import-name]").nth(1);
  await expect(bob).toBeVisible();
  await bob.selectOption("00000000-0000-4000-8000-000000000002");
  await expect(page.getByLabel("Zeile 3 importieren")).toBeChecked();

  await page.getByRole("button", { name: "Neue Zeilen auswählen" }).click();
  const preview = page.getByRole("button", {
    name: "Vorschau für 2 gültige Zeilen prüfen"
  });
  await expect(preview).toBeVisible();
  await preview.click();
  await expect.poll(() =>
    page.evaluate(() => window.resultImportRpcCalls.length)
  ).toBe(1);
  expect(await page.evaluate(
    () => window.resultImportRpcCalls[0].p_items.length
  )).toBe(2);
});

test("manual person matching propagates into relay participants without selecting unresolved rows", async ({ page }) => {
  await openImportDialog(page);
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\tName\n" +
      "ranking\tindividual\t100 m\t2026-12-05\t1\tAlice Athlete\n" +
      "team-relay\trelay\tMixed Relay\t2026-12-05\t2\tAlice Athlete|Bob Athlete"
  );

  const participants = page.locator("[data-result-import-name]");
  await expect(participants).toHaveCount(3);
  await participants.nth(0).selectOption("00000000-0000-4000-8000-000000000001");
  await expect(page.getByLabel("Zeile 2 importieren")).toBeChecked();
  await expect(page.getByLabel("Zeile 3 importieren")).not.toBeChecked();

  await expect(participants.nth(1)).toHaveValue("00000000-0000-4000-8000-000000000001");
  await participants.nth(2).selectOption("00000000-0000-4000-8000-000000000002");
  await expect(page.getByLabel("Zeile 3 importieren")).toBeChecked();
  expect(await page.evaluate(() =>
    window._resultImportUniversalState.prepared.map(row =>
      row.participants.map(participant => participant.athlete_profile_id)
    )
  )).toEqual([
    ["00000000-0000-4000-8000-000000000001"],
    [
      "00000000-0000-4000-8000-000000000001",
      "00000000-0000-4000-8000-000000000002"
    ]
  ]);
});

test("cross-context matching requires an explicit confirmation of shared identity", async ({ page }) => {
  await openImportDialog(page);
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tCategory\tSource System\n" +
      "ranking\tindividual\t100 m\t2026-12-05\t1\tAlice Athlete\tJunior B\tprovider-a\n" +
      "ranking\tindividual\t200 m\t2026-12-05\t2\tAlice Athlete\tJuniorinnen\tprovider-a"
  );

  const personSelectors = page.locator("[data-result-import-name]");
  await expect(personSelectors).toHaveCount(2);
  await personSelectors.nth(0).selectOption("00000000-0000-4000-8000-000000000001");
  await expect(page.getByLabel("Zeile 2 importieren")).toBeChecked();
  await expect(page.getByLabel("Zeile 3 importieren")).not.toBeChecked();

  const crossContextConfirmation = page.getByRole("checkbox", {
    name: /alle Vorkommen von „Alice Athlete“.*Junior B.*Juniorinnen/
  });
  await expect(crossContextConfirmation).toBeVisible();
  await expect(crossContextConfirmation).not.toBeChecked();
  await crossContextConfirmation.check();
  await expect(page.getByLabel("Zeile 3 importieren")).toBeChecked();
  expect(await page.evaluate(() => ({
    linkedContexts: window._resultImportUniversalState.crossContextIdentitySelections.size,
    profileIds: window._resultImportUniversalState.prepared.map(row =>
      row.participants[0]?.athlete_profile_id
    )
  }))).toEqual({
    linkedContexts: 1,
    profileIds: [
      "00000000-0000-4000-8000-000000000001",
      "00000000-0000-4000-8000-000000000001"
    ]
  });
});

test("header row can be selected after a title row with unknown column labels", async ({ page }) => {
  await openImportDialog(page);
  await pasteTable(
    page,
    "D-Cup Winter Final\n" +
      "RaceFamily\tResultKind\tEventLabel\tRaceDay\tFinishPlace\tResultKey\tSource System\n" +
      "ranking\tsummary\t500 m\t2026-12-05\t1\tresult-1\tdcup-browser"
  );

  const header = page.locator("[data-result-import-header]");
  await expect(header).toBeVisible();
  await header.selectOption("1");
  await page.evaluate(async () => {
    const mapping = {
      family: 0,
      result_type: 1,
      discipline: 2,
      event_date: 3,
      placement: 4,
      source_result_id: 5,
      source_system: 6
    };
    for (const [field, index] of Object.entries(mapping)) {
      const selector = document.querySelector(`[data-result-import-map="${field}"]`);
      selector.value = String(index);
    }
    await resultImportUniversalMappingChanged();
  });

  const preview = page.getByRole("button", {
    name: "Vorschau für 1 gültige Zeilen prüfen"
  });
  await expect(preview).toBeVisible();
  await preview.click();
  await expect.poll(() =>
    page.evaluate(() => window.resultImportRpcCalls.length)
  ).toBe(1);
  expect(await page.evaluate(
    () => window.resultImportRpcCalls[0].p_items.length
  )).toBe(1);
});

test("external IDs cannot preview with an implicit generic namespace", async ({ page }) => {
  await openImportDialog(page);
  await pasteTable(
    page,
    "Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tResultKey\tAthlete ID\n" +
      "ranking\tindividual\t100 m\t2026-12-05\t1\tAlice Athlete\tresult-42\t42"
  );

  await expect(page.getByText(/Externe Ergebnis- oder Beteiligten-IDs benötigen/))
    .toBeVisible();
  await expect(page.getByText(/1 mit Problemen/)).toBeVisible();
  expect(await page.evaluate(
    () => window.resultImportRpcCalls.length
  )).toBe(0);
});
