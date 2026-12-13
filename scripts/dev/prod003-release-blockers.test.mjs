import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const read = path => fs.readFileSync(path, "utf8");
const migration = read("supabase/migrations/20261213130000_prod003_release_blockers.sql");
const workspace = read("slzb-v3/features/events/workspace.js");

test("B-01 workspace actions are visible and E2E opens them with real clicks", () => {
  const source = read("slzb-v3/features/events/workspace.js");
  const e2e = read("tests/e2e/staging-helpers.mjs");
  for (const label of ["Teilnehmende verwalten", "Starts verwalten", "Ergebnis erfassen"]) {
    assert.ok(source.includes(label));
    assert.ok(e2e.includes(label));
  }
  assert.doesNotMatch(e2e, /window\.competitionWorkspaceOpen/);
});

test("B-02 start import fails closed both in UI and direct handlers", async () => {
  const startManagement = read("slzb-v3/features/events/start-management.js");
  const source = read("slzb-v3/features/events/start-import.js");
  assert.match(startManagement, /id="start-management-import"[\s\S]{0,180}disabled/);

  const messages = [];
  const sandbox = { toast: message => messages.push(message) };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  await sandbox.startImportOeffnen();
  await sandbox.startImportSave();
  assert.equal(messages.length, 2);
  assert.ok(messages.every(message => /atomaren Serverpfad.*gesperrt/.test(message)));
});

test("B-03 anon only has published achievement columns needed by the widget", () => {
  assert.match(migration, /REVOKE ALL ON TABLE public\.achievements FROM anon/);
  const grant = migration.match(/GRANT SELECT \(([^)]+)\) ON TABLE public\.achievements TO anon/)?.[1] || "";
  for (const column of ["id", "title", "report_type", "event_date", "status", "deleted_at", "article_text"]) {
    assert.ok(grant.includes(column), `public widget column ${column} is missing`);
  }
  for (const column of ["ai_draft", "consent_checked", "duplicate_note"]) {
    assert.ok(!grant.includes(column), `${column} must remain private`);
  }
});

test("B-04 every athlete-profile policy requires an active application user", () => {
  for (const operation of ["select", "insert", "update", "delete"]) {
    const policy = migration
      .split(";")
      .find(statement => statement.includes(`CREATE POLICY prod003_athleten_profile_${operation}`));
    assert.ok(policy, `missing ${operation} policy`);
    assert.match(policy, /slzb_user_active\(\)/);
  }
  assert.match(migration, /DROP POLICY IF EXISTS ap_select ON public\.athleten_profile/);
});

test("B-05 participant writes require ownership or an elevated role on the parent entry", () => {
  const policies = migration.split("CREATE POLICY competition_entry_participants_").slice(1);
  assert.equal(policies.length, 3);
  for (const policy of policies) {
    assert.match(policy, /FROM public\.competition_entries e/);
    assert.match(policy, /e\."created_by" = auth\.uid\(\)/);
    assert.match(policy, /'redaktion', 'oea', 'admin'/);
    assert.match(policy, /slzb_user_active\(\)/);
  }
});

test("B-07 login is email-based and anonymous username lookup is revoked", () => {
  assert.match(read("slzb-v3/backend.js"), /auth\.signInWithPassword\(\{\s*email,/);
  assert.match(read("slzb-v3/index.html"), /id="login-email"[^>]*type="email"/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.email_for_username\(text\) FROM anon/);
  assert.match(migration, /REVOKE ALL ON FUNCTION public\.email_for_username\(text\) FROM authenticated/);
  assert.doesNotMatch(read("slzb-v3/backend.js"), /email_for_username/);
});

test("B-08 public voting keeps campaign and candidate visibility but hides voter tokens", () => {
  assert.match(migration, /"status" = ANY \(ARRAY\['aktiv', 'beendet'\]\)/);
  assert.match(migration, /c\."status" = 'aktiv'/);
  assert.match(migration, /c\.start_at IS NULL OR c\.start_at <= now\(\)/);
  assert.match(migration, /c\.end_at IS NULL OR c\.end_at >= now\(\)/);
  assert.match(migration, /candidate\.campaign_id = c\.id/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.voting_votes FROM anon/);
  assert.match(migration, /GRANT SELECT \("campaign_id", "candidate_id"\)[\s\S]*TO anon/);
  assert.doesNotMatch(migration, /GRANT SELECT \([^)]*voter_token/);
  assert.doesNotMatch(read("slzb-v3/features/voting/voting.js"), /eq\('voter_token'/);
  assert.match(read("slzb-v3/features/voting/voting.js"), /select\('candidate_id', \{ count: 'exact', head: true \}\)/);
  const publicVote = read("slzb-v3/vote.html");
  assert.doesNotMatch(publicVote, /eq\('voter_token'/);
  assert.match(publicVote, /getVotedCandidate\(kampagneId\)/);
  assert.match(publicVote, /slzb_voted_campaign_\$\{kampagneId\}/);
  assert.match(publicVote, /select: \['campaign_id', 'candidate_id'\]/);
});

test("B-06 campaign deletion is one atomic parent delete with database cascades", () => {
  const source = read("slzb-v3/features/voting/voting-output.js");
  assert.match(source, /from\('voting_campaigns'\)[\s\S]*?\.delete\(\)[\s\S]*?\.select\('id'\)/);
  assert.doesNotMatch(source, /from\('voting_votes'\)\.delete|from\('voting_candidates'\)\.delete/);
  const schema = read("supabase/migrations/20261130154835_remote_schema.sql");
  assert.match(schema, /voting_candidates_campaign_id_fkey[\s\S]*?ON DELETE CASCADE/);
  assert.match(schema, /voting_votes_campaign_id_fkey[\s\S]*?ON DELETE CASCADE/);
});

test("B-09 notification requires an active role and ownership of an eligible submitted meldung", () => {
  const source = read("supabase/functions/notify-new-meldung/index.ts");
  assert.match(source, /admin\.auth\.getUser\(token\)/);
  assert.match(source, /\.eq\('active', true\)/);
  assert.match(source, /erfolg\.reporter_id !== authData\.user\.id/);
  assert.match(source, /erfolg\.status !== 'Eingereicht'/);
  assert.match(source, /body\?\.erfolgId/);
});

test("B-10 athlete draft saving reports success only after localStorage readback", () => {
  const messages = [];
  const stored = new Map();
  const inputs = {
    "av-veranstaltung": { value: "Weltcup" },
    "av-ort": { value: "Berlin" },
    "av-sportart": { value: "Eisschnelllauf" },
    "av-format": { value: "carousel" },
    "av-vorname-1": { value: "Ada" },
    "av-nachname-1": { value: "Muster" },
    "av-kader-1": { value: "" },
    "av-erfolge-1": { value: "" },
    "av-starts-1": { value: "" },
  };
  const sandbox = {
    console: { warn() {} },
    document: { getElementById: id => inputs[id] || null },
    localStorage: {
      setItem(key, value) { stored.set(key, value); },
      getItem(key) { return stored.get(key) ?? null; },
    },
    toast: (message, type) => messages.push({ message, type }),
    window: {},
  };
  vm.createContext(sandbox);
  vm.runInContext(workspace, sandbox);
  assert.equal(sandbox.speichereAthletenVorstellungDaten(), true);
  assert.equal(messages.at(-1).type, "success");

  sandbox.localStorage.setItem = () => { throw new Error("quota"); };
  assert.equal(sandbox.speichereAthletenVorstellungDaten(), false);
  assert.equal(messages.at(-1).type, "danger");
  assert.match(messages.at(-1).message, /nicht sicher gespeichert/);
});

test("B-10 saved presentations require a successful Supabase insert confirmation", async () => {
  const messages = [];
  let insertResult = { data: { id: "stored-id" }, error: null };
  const sandbox = {
    Backend: {
      client: {
        from(table) {
          assert.equal(table, "veranstaltungs_workspace");
          return {
            insert(rows) {
              assert.equal(rows[0].erstellt_von, "active-user");
              return {
                select(columns) {
                  assert.equal(columns, "id");
                  return { single: async () => insertResult };
                }
              };
            }
          };
        }
      }
    },
    Auth: { id: () => "active-user" },
    localStorage: { setItem() {} },
    toast: (message, type) => messages.push({ message, type }),
    window: {},
  };
  sandbox.window = sandbox;
  sandbox._avOptsBase = { veranstaltung: "Weltcup", ort: "Berlin", sportart: "Eisschnelllauf" };
  sandbox._avAthleten = [{ vorname: "Ada", nachname: "Muster", name: "Ada Muster" }];
  vm.createContext(sandbox);
  vm.runInContext(workspace, sandbox);

  await sandbox.avSpeichereWorkspace();
  assert.equal(messages.at(-1).type, "success");

  insertResult = { data: null, error: { message: "Speicherung verweigert" } };
  await sandbox.avSpeichereWorkspace();
  assert.equal(messages.at(-1).type, "danger");
  assert.match(messages.at(-1).message, /Speicherung verweigert/);
});

test("release report records each blocker once and confirms voting as a V1 core feature", () => {
  const report = read("docs/technical/PROD-003_RELEASE_BLOCKER_FIX.md");
  for (let number = 1; number <= 10; number++) {
    const id = `B-${String(number).padStart(2, "0")}`;
    assert.equal((report.match(new RegExp(`\\| ${id} \\|`, "g")) || []).length, 1);
  }
  assert.match(report, /VOTING_V1_CORE_FEATURE: YES/);
  assert.match(report, /Sportler-des-Monats-Wahl bleibt Bestandteil von SLZB Erfolge 1\.0\./);
});
