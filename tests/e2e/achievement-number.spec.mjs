import { expect, test } from "@playwright/test";

test("browser report creation omits achievement numbers and uses the inserted numbers", async ({ page }) => {
  await page.setContent("<main>Achievement number browser test</main>");
  await page.addScriptTag({ path: "slzb-v3/backend.js" });
  await page.evaluate(() => {
    window.APP = {};
    window.SLZB_DB = { getWettbewerb: () => null };
    Auth._session = { user: { id: "user-1" } };
    Auth._profile = { active: true, role: "trainer", display_name: "Trainer" };
    DB.protokolliere = async () => {};
    window.databaseRows = [];
    let nextNo = 1;
    let nextId = 1;
    Backend.client = {
      rpc: async () => {
        throw new Error("RPC numbering must not be used");
      },
      from(table) {
        return {
          insert(rows) {
            if (table === "achievements") {
              window.databaseRows.push(rows[0]);
              const saved = {
                ...rows[0],
                id: `achievement-${nextId++}`,
                achievement_no: `ERF-${String(nextNo++).padStart(8, "0")}`
              };
              return {
                select: () => ({
                  single: async () => ({ data: saved, error: null })
                })
              };
            }
            return Promise.resolve({ error: null });
          }
        };
      }
    };
  });

  const result = await page.evaluate(async () => {
    const reports = await Promise.all([
      DB.erstelleErfolg({
        titel: "Einzelmeldung",
        sportartText: "Schwimmen",
        wettbewerbId: "competition-1",
        datum: "2026-06-01"
      }),
      DB.erstelleErfolg({
        titel: "Mannschaftsmeldung",
        sportartText: "Schwimmen",
        wettbewerbId: "competition-1",
        datum: "2026-06-01"
      }, [{ schuelerId: "student-1", anzeigename: "Teammitglied" }])
    ]);
    return { reports, rows: window.databaseRows };
  });

  expect(result.reports.map(report => report.nr).sort()).toEqual([
    "ERF-00000001",
    "ERF-00000002"
  ]);
  expect(result.rows.every(row => !Object.hasOwn(row, "achievement_no"))).toBe(true);
});
