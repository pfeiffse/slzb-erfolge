import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const formsSource = await readFile(
  resolve(root, 'slzb-v3/features/submissions/forms.js'),
  'utf8'
);
const helperSource = await readFile(
  resolve(root, 'slzb-v3/features/submissions/form-helpers.js'),
  'utf8'
);
const backendSource = await readFile(
  resolve(root, 'slzb-v3/backend.js'),
  'utf8'
);
const overviewSource = await readFile(
  resolve(root, 'slzb-v3/features/editorial/overview.js'),
  'utf8'
);
const competitionManagementSource = await readFile(
  resolve(root, 'slzb-v3/features/events/competition-management.js'),
  'utf8'
);

function createBackendContext({ linkSchemaError = null, linkInsertError = null } = {}) {
  const calls = [];
  const context = vm.createContext({
    window: {},
    console,
    APP: {
      resultId: 'result-b',
      resultPrefill: { id: 'result-b' }
    },
    calls,
    linkSchemaError,
    linkInsertError
  });
  vm.runInContext(backendSource, context);
  vm.runInContext(`
    Auth._session = { user: { id: 'user-1' } };
    Auth._profile = { active: true, role: 'trainer' };
    DB.unmapErfolg = async data => data;
    DB.protokolliere = async () => {};
    Backend.client = {
    from(table) {
      return {
        insert(rows) {
          calls.push({ table, rows });
          if (table === 'achievements') {
            return {
              select() {
                return {
                  single: async () => ({
                    data: { id: 'achievement-1', achievement_no: 'ERF-00000041' },
                    error: null
                  })
                };
              }
            };
          }
          return Promise.resolve({ error: linkInsertError });
        },
        select() {
          return {
            limit: async () => ({
              data: [],
              error: globalThis.linkSchemaError
            })
          };
        }
      };
    }
    };
  `, context);
  return { context, calls };
}

test('event selection keeps distinct canonical IDs even when names match', () => {
  const context = vm.createContext({
    APP: { competitionId: 'event-b' },
    window: {
      _competitionsVerwaltung: [
        { id: 'event-a', name: 'Berliner Meisterschaft' },
        { id: 'event-b', name: 'Berliner Meisterschaft' }
      ]
    },
    Auth: { canDo: () => true },
    esc: value => String(value),
    document: { getElementById: () => null }
  });
  vm.runInContext(formsSource, context);
  const html = vm.runInContext('competitionMessageEventField()', context);
  assert.match(html, /value="event-a"/);
  assert.match(html, /value="event-b"[^>]*selected/);
  assert.match(html, /Berliner Meisterschaft · event-b/);
});

test('result context preselects and locks its exact event ID', () => {
  const context = vm.createContext({
    APP: {
      competitionId: 'event-a',
      resultId: 'result-1',
      resultPrefill: { id: 'result-1', competition_id: 'event-b' }
    },
    window: {
      _competitionsVerwaltung: [
        { id: 'event-a', name: 'Berliner Meisterschaft' },
        { id: 'event-b', name: 'Berliner Meisterschaft' }
      ]
    },
    Auth: { canDo: () => true },
    esc: value => String(value),
    document: { getElementById: () => null }
  });
  vm.runInContext(formsSource, context);
  const html = vm.runInContext('competitionMessageEventField()', context);
  assert.match(html, /<select id="f-wettbewerb-id"[^>]*disabled>/);
  assert.match(html, /value="event-b"[^>]*selected/);
  assert.doesNotMatch(html, /value="event-a"[^>]*selected/);
});

test('form data reads the selected event ID rather than matching its display name', () => {
  const fields = {
    'f-sportart-text': { value: 'Schwimmen' },
    'f-wettbewerb-id': {
      value: 'event-b',
      selectedOptions: [{ textContent: 'Berliner Meisterschaft' }]
    },
    'f-wettbewerb-text': { value: '' }
  };
  const context = vm.createContext({
    document: { getElementById: id => fields[id] || null },
    SLZB_DB: { sportarten: [], wettbewerbe: [] }
  });
  vm.runInContext(helperSource, context);
  const data = vm.runInContext(
    'leseDatenAusFormular("Einzelerfolg")',
    context
  );
  assert.equal(data.wettbewerbId, 'event-b');
  assert.equal(data.wettbewerbText, 'Berliner Meisterschaft');
});

test('result entry carries exact result, event, and participant IDs into the shared form', () => {
  const result = {
    id: 'result-b',
    competition_id: 'event-b',
    result_type: 'relay',
    participants: [
      { athlete_profile_id: 'profile-a', profile: { name: 'Same Name' } },
      { athlete_profile_id: 'profile-b', profile: { name: 'Same Name' } }
    ]
  };
  const navigations = [];
  const context = vm.createContext({
    Auth: { canDo: () => true },
    APP: {},
    document: {
      getElementById: () => ({ _competitionResult: result }),
      querySelectorAll: () => [{ remove() {} }]
    },
    navigateTo: (page, params) => navigations.push({ page, params }),
    toast() {}
  });
  vm.runInContext(competitionManagementSource, context);
  vm.runInContext(
    "competitionResultMeldungErstellen('event-b', 'result-b')",
    context
  );
  const { page, params } = navigations[0];
  assert.equal(page, 'neue-meldung');
  assert.equal(params.competitionId, 'event-b');
  assert.equal(params.resultId, 'result-b');
  assert.equal(params.resultPrefill.participants[0].athlete_profile_id, 'profile-a');
  assert.equal(params.resultPrefill.participants[1].athlete_profile_id, 'profile-b');
  assert.equal(params.resultReturnContext.resultId, 'result-b');
});

test('single report saves the exact canonical result ID through the existing relation', async () => {
  const { context, calls } = createBackendContext();
  const result = await vm.runInContext(
    'DB.erstelleErfolg({ titel: "Erfolg", sportartText: "Schwimmen", datum: "2026-06-01" })',
    context
  );
  const linkCall = calls.find(call => call.table === 'achievement_result_links');
  assert.equal(result.ok, true);
  assert.equal(result.nr, 'ERF-00000041');
  assert.equal(linkCall.rows[0].result_id, 'result-b');
  assert.equal(linkCall.rows[0].achievement_id, 'achievement-1');
});

test('single report without a result reference does not write a link row', async () => {
  const { context, calls } = createBackendContext();
  context.APP.resultId = null;
  context.APP.resultPrefill = null;
  const result = await vm.runInContext(
    'DB.erstelleErfolg({ titel: "Erfolg", sportartText: "Schwimmen", datum: "2026-06-01" })',
    context
  );
  assert.equal(result.ok, true);
  assert.ok(calls.every(call => call.table !== 'achievement_result_links'));
});

test('missing link migration fails before creating a report with a result reference', async () => {
  const { context, calls } = createBackendContext({
    linkSchemaError: {
      code: 'PGRST205',
      message: 'table absent from schema cache'
    }
  });
  await assert.rejects(
    vm.runInContext(
      'DB.erstelleErfolg({ titel: "Erfolg", sportartText: "Schwimmen", datum: "2026-06-01" })',
      context
    ),
    /Ergebnisreferenz nicht verfügbar; die Meldung wurde nicht gespeichert: Die optionale Datenbankmigration für Ergebnisreferenzen ist nicht installiert/
  );
  assert.ok(calls.every(call => call.table !== 'achievements'));
});

test('failed result-link insert is surfaced as a failed save', async () => {
  const { context } = createBackendContext({
    linkInsertError: { message: 'permission denied' }
  });
  await assert.rejects(
    vm.runInContext(
      'DB.erstelleErfolg({ titel: "Erfolg", sportartText: "Schwimmen", datum: "2026-06-01" })',
      context
    ),
    /Meldung wurde gespeichert, aber die Ergebnisverknüpfung konnte nicht gespeichert/
  );
});

test('saving from the message overview returns to that overview filter', () => {
  const navigations = [];
  const context = vm.createContext({
    APP: {
      selectedMeldungsart: 'Einzelerfolg',
      competitionId: 'event-1',
      messageReturnContext: {
        kind: 'overview',
        competitionId: 'event-1',
        returnToCompetitionWorkspace: true
      }
    },
    Auth: { canDo: () => true },
    window: {},
    document: { getElementById: () => null },
    navigateTo: (page, params) => navigations.push({ page, params })
  });
  vm.runInContext(formsSource, context);
  vm.runInContext('competitionMessageNachSpeichern()', context);
  assert.equal(navigations[0].page, 'meine-meldungen');
  assert.equal(navigations[0].params.competitionId, 'event-1');
  assert.equal(navigations[0].params.returnToCompetitionWorkspace, true);
});

test('event message overview shows all RLS-visible reports for only that event', async () => {
  const context = vm.createContext({
    APP: { competitionId: 'event-1' },
    window: {
      _competitionsVerwaltung: [
        { id: 'event-1', name: 'Veranstaltung A' }
      ]
    },
    Auth: {
      rolle: () => 'trainer',
      id: () => 'current-user',
      canDo: () => false
    },
    ladeErfolge: async () => [
      {
        id: 'visible-report',
        melderId: 'another-user',
        wettbewerbId: 'event-1',
        titel: 'Meldung aus Veranstaltung A',
        status: 'Eingereicht'
      },
      {
        id: 'other-event-report',
        melderId: 'another-user',
        wettbewerbId: 'event-2',
        titel: 'Meldung aus Veranstaltung B',
        status: 'Eingereicht'
      }
    ],
    esc: value => String(value ?? ''),
    fmt: () => '',
    fmtDT: () => '',
    sportartFarbe: () => '',
    statusBadge: () => '',
    statusBadgeTrainer: () => ''
  });
  vm.runInContext(overviewSource, context);
  const html = await vm.runInContext('renderMeineMeldungen()', context);
  assert.match(html, /Meldung aus Veranstaltung A/);
  assert.doesNotMatch(html, /Meldung aus Veranstaltung B/);
});

test('report creation still enforces the existing role permissions', async () => {
  const { context, calls } = createBackendContext();
  vm.runInContext("Auth._profile.role = 'viewer'", context);
  await assert.rejects(
    vm.runInContext(
      'DB.erstelleErfolg({ titel: "Erfolg", sportartText: "Schwimmen", datum: "2026-06-01" })',
      context
    ),
    /nicht berechtigt/
  );
  assert.equal(calls.length, 0);
});
