import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync("slzb-v3/features/events/start-management.js", "utf8");
const VERSION = "2026-01-02T03:04:05.123456+00:00";

function setup({ editing = "e1", failUpdate = false, failNetwork = false, version = VERSION } = {}) {
  const entry = {
    id: "e1", competition_id: "c1", athlete_profile_id: "p1",
    entry_type: "individual", discipline: "Alt", status: "bestaetigt",
    updated_at: version, source_type: "lenex", source_data: { imported: true },
    entry_participants: [{ athlete_profile_id: "p1", position: 2, is_reserve: true, profile: { name: "Testperson" } }]
  };
  const stored = structuredClone(entry);
  const before = structuredClone(entry);
  const calls = [];
  const messages = [];
  const rendered = [];
  const values = { "start-discipline": "Neu" };
  const sandbox = {
    console: { error() {} },
    document: {
      getElementById: id => values[id] === undefined ? null : { value: values[id] },
      createElement: () => ({
        style: {}, children: [],
        appendChild(child) { this.children.push(child); },
        querySelector() { return null; }
      }),
      body: { appendChild(element) { rendered.push(element); } }
    },
    toast: (message, level) => messages.push({ message, level }),
    Backend: { client: { from(table) {
      calls.push(table);
      assert.equal(table, "competition_entries", "no participant writes are safe here");
      return { update(payload) {
        calls.push(structuredClone(payload));
        const filters = {};
        return {
          eq(column, value) { filters[column] = value; return this; },
          async select() {
            calls.push(structuredClone(filters));
            if (failUpdate) return { error: { message: "synthetischer Updatefehler" } };
            if (Object.entries(filters).some(([column, value]) => stored[column] !== value)) return { data: [], error: null };
            Object.assign(stored, structuredClone(payload));
            if (failNetwork) throw new Error("synthetischer Netzwerkfehler");
            return { data: [{ id: stored.id }], error: null };
          }
        };
      } };
    } } }
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox);
  sandbox._startManagementState = {
    competition: { id: "c1" }, entries: [entry], editingEntryId: editing,
    editingEntryVersion: version
  };
  sandbox._competitionsVerwaltung = [{ id: "c1", name: "Testveranstaltung" }];
  sandbox.startManagementDatenLaden = async () => {};
  sandbox.startManagementRender = () => {};
  return { sandbox, entry, stored, before, calls, messages, rendered };
}

async function save(t) {
  await t.sandbox.startManagementSpeichern({ preventDefault() {} });
}

test("unchanged assignments allow a version-guarded update without resetting imported metadata", async () => {
  const t = setup();
  await save(t);
  assert.equal(t.stored.discipline, "Neu");
  assert.equal(t.stored.status, t.before.status);
  assert.equal(t.stored.source_type, t.before.source_type);
  assert.deepEqual(t.stored.source_data, t.before.source_data);
  assert.deepEqual(t.stored.entry_participants, t.before.entry_participants);
  assert.equal(t.calls[2].updated_at, VERSION);
  assert.notEqual(t.stored.updated_at, VERSION);
  assert.equal(t.messages.at(-1).level, "success");
});

test("concurrent update is not overwritten and user is asked to reload", async () => {
  const t = setup();
  t.sandbox.startManagementFormOeffnen("e1");
  t.stored.updated_at = "2026-01-02T03:05:00Z";
  t.stored.discipline = "Anderer Stand";
  t.stored.status = "gestartet";
  t.entry.updated_at = t.stored.updated_at;
  const concurrent = structuredClone(t.stored);
  await save(t);
  assert.deepEqual(t.stored, concurrent);
  assert.equal(t.calls[2].updated_at, VERSION);
  assert.match(t.messages.at(-1).message, /zwischenzeitlich geändert.*neu laden/);
  assert.equal(t.messages.at(-1).level, "danger");
});

test("missing, null and invalid original versions fail closed", async () => {
  for (const version of [null, "", "ungültig", "1"]) {
    const t = setup({ version });
    await save(t);
    assert.deepEqual(t.calls, []);
    assert.deepEqual(t.stored, t.before);
    assert.match(t.messages.at(-1).message, /Versionsstand.*neu laden/);
  }
  const t = setup();
  delete t.sandbox._startManagementState.editingEntryVersion;
  await save(t);
  assert.deepEqual(t.calls, []);
  assert.match(t.messages.at(-1).message, /Versionsstand.*neu laden/);
});

test("failed update preserves old assignments and metadata and reports an error", async () => {
  const t = setup({ failUpdate: true });
  await save(t);
  assert.deepEqual(t.stored, t.before);
  assert.match(t.messages.at(-1).message, /Updatefehler.*neu laden/);
  assert.equal(t.messages.at(-1).level, "danger");
});

test("ambiguous network failure preserves assignments and metadata and asks for reload", async () => {
  const t = setup({ failNetwork: true });
  await save(t);
  assert.equal(t.stored.discipline, "Neu");
  assert.equal(t.stored.status, t.before.status);
  assert.deepEqual(t.stored.source_data, t.before.source_data);
  assert.deepEqual(t.stored.entry_participants, t.before.entry_participants);
  assert.match(t.messages.at(-1).message, /Speicherstatus unklar.*neu laden/);
});

test("new entry cannot open a form or write a partial row", async () => {
  const t = setup({ editing: null });
  t.sandbox.startManagementFormOeffnen();
  await save(t);
  assert.deepEqual(t.rendered, []);
  assert.deepEqual(t.calls, []);
  assert.deepEqual(t.stored, t.before);
  assert.match(t.messages.at(-1).message, /nicht sicher gespeichert/);
});

test("creation is disabled and edit form displays type and people without editable inputs", async () => {
  const t = setup();
  await t.sandbox.startsVerwaltungOeffnen("c1");
  const listHtml = t.rendered[0].children[0].innerHTML;
  assert.match(listHtml, /<button[^>]*disabled[^>]*>[\s\S]*?\+ Start \(derzeit nicht verfügbar\)/);
  t.sandbox.startManagementFormOeffnen("e1");
  const formHtml = t.rendered[1].children[0].innerHTML;
  assert.match(formHtml, /Einzelstart/);
  assert.match(formHtml, /Testperson/);
  assert.doesNotMatch(formHtml, /start-entry-type|start-participant/);
  assert.match(formHtml, /id="start-discipline"/);
  assert.match(formHtml, /type="submit"\s+class="btn btn-primary"\s*>/);
});

test("form disables saving when originally loaded version is null", () => {
  const t = setup({ version: null });
  t.sandbox.startManagementFormOeffnen("e1");
  const html = t.rendered[0].children[0].innerHTML;
  assert.match(html, /Versionsstand fehlt/);
  assert.match(html, /type="submit"\s+class="btn btn-primary"\s+disabled/);
  assert.match(html, /id="start-discipline"/);
});

test("an existing start without participant links can still be edited", async () => {
  const t = setup();
  t.entry.entry_participants = [];
  t.entry.athlete_profile_id = null;
  t.stored.entry_participants = [];
  t.stored.athlete_profile_id = null;
  t.sandbox.startManagementFormOeffnen("e1");
  assert.match(t.rendered[0].children[0].innerHTML, /Keine Person zugeordnet/);
  await save(t);
  assert.equal(t.stored.discipline, "Neu");
  assert.deepEqual(t.stored.entry_participants, []);
});
