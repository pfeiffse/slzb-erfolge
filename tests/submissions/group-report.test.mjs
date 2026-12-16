import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const source = await readFile(
  resolve(root, 'slzb-v3/features/submissions/bulk-submission.js'),
  'utf8'
);
const backendSource = await readFile(resolve(root, 'slzb-v3/backend.js'), 'utf8');
const migrationSource = await readFile(
  resolve(root, 'supabase/migrations/20261216093000_core_001b3_group_reports.sql'),
  'utf8'
);
const outputMigrationSource = await readFile(
  resolve(root, 'supabase/migrations/20261216110000_output_006_single_achievement_result_links.sql'),
  'utf8'
);
const context = vm.createContext({
  window: {},
  document: {
    getElementById: () => null,
    querySelector: () => null
  },
  toast: () => {},
  console
});
vm.runInContext(source, context);

function queryResponse(response) {
  let orderBy = null;
  const query = {
    select() { return this; },
    eq() { return this; },
    in() { return this; },
    is() { return this; },
    not() { return this; },
    order(column) {
      orderBy = column;
      return this;
    },
    then(resolve, reject) {
      const orderedResponse = orderBy && Array.isArray(response.data)
        ? { ...response, data: [...response.data].sort((a, b) => (a[orderBy] ?? 0) - (b[orderBy] ?? 0)) }
        : response;
      return Promise.resolve(orderedResponse).then(resolve, reject);
    }
  };
  return query;
}

function backendWithResponses(responses) {
  const backendContext = vm.createContext({
    window: {},
    SLZB_DB: { getSportart: () => null },
    console,
    rpcStub: async () => ({ data: null, error: null }),
    queryResponse,
    responses
  });
  vm.runInContext(backendSource, backendContext);
  vm.runInContext(`Backend.client = {
    from(table) {
      return queryResponse(responses[table] || { data: [], error: null });
    },
    rpc: rpcStub
  }`, backendContext);
  return backendContext;
}

function result(id, competitionId, profiles = ['profile-1'], discipline = '100 m') {
  return {
    id,
    competition_id: competitionId,
    discipline,
    participants: profiles.map(profileId => ({
      athlete_profile_id: profileId,
      profile: { id: profileId, name: profileId }
    }))
  };
}

test('validates unique selected result IDs, participants, and event membership', () => {
  const valid = [result('r1', 'event-1')];
  assert.equal(
    context.validiereSammelmeldungAuswahl({
      competitionId: 'event-1',
      title: 'Gemeinsamer Bericht',
      grouping: 'person',
      resultIds: ['r1'],
      results: valid
    }).length,
    0
  );
  assert.ok(context.validiereSammelmeldungAuswahl({
    competitionId: 'event-1',
    title: 'Bericht',
    grouping: 'person',
    resultIds: ['r1', 'r1'],
    results: [valid[0], valid[0]]
  }).some(error => error.includes('Doppelte')));
  assert.ok(context.validiereSammelmeldungAuswahl({
    competitionId: 'event-1',
    title: 'Bericht',
    grouping: 'person',
    resultIds: ['r2'],
    results: [result('r2', 'event-2')]
  }).some(error => error.includes('gehören')));
  assert.ok(context.validiereSammelmeldungAuswahl({
    competitionId: 'event-1',
    title: 'Bericht',
    grouping: 'person',
    resultIds: ['r3'],
    results: [result('r3', 'event-1', [])]
  }).some(error => error.includes('Person')));
  assert.ok(context.validiereSammelmeldungAuswahl({
    competitionId: 'event-1',
    title: 'Bericht',
    grouping: null,
    resultIds: ['r1'],
    results: valid
  }).some(error => error.includes('Gruppierung')));
  assert.ok(context.validiereSammelmeldungAuswahl({
    competitionId: 'event-1',
    title: 'Bericht',
    grouping: 'person',
    resultIds: [null],
    results: []
  }).some(error => error.includes('leer')));
});

test('groups selected results by canonical profile ID or discipline', () => {
  const selected = [
    result('r1', 'event-1', ['profile-1', 'profile-2'], '100 m'),
    result('r2', 'event-1', ['profile-1'], '200 m')
  ];
  const byPerson = context.sammelergebnisGruppen(selected, 'person');
  const byDiscipline = context.sammelergebnisGruppen(selected, 'discipline');

  assert.equal(byPerson.get('profile-1').length, 2);
  assert.equal(byPerson.get('profile-2').length, 1);
  assert.deepEqual([...byDiscipline.keys()], ['100 m', '200 m']);
});

test('reorders selected result IDs without changing their identities', () => {
  context.window._sammelAuswahl = ['result-a', 'result-b', 'result-c'];
  context.sammelErgebnisVerschieben('result-c', -1);
  assert.deepEqual(Array.from(context.window._sammelAuswahl), ['result-a', 'result-c', 'result-b']);
});

test('saves one ordered report through the atomic RPC and preserves its retry ID', async () => {
  const calls = [];
  const backendContext = vm.createContext({
    window: {},
    crypto: { randomUUID: () => 'stable-report-id' },
    rpcStub: async (name, payload) => {
      calls.push({ name, payload });
      return { data: payload.p_report_id, error: null };
    }
  });
  vm.runInContext(backendSource, backendContext);
  vm.runInContext('Backend.client = { rpc: rpcStub }', backendContext);

  backendContext.saveInput = {
    titel: 'Bericht',
    wettbewerbId: 'event-1',
    datum: '2026-06-01',
    gruppierung: 'person',
    erwarteteVersion: null,
    ergebnisIds: ['result-b', 'result-a']
  };
  const first = await vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext);
  backendContext.saveInput = {
    meldungId: first.id,
    titel: 'Bericht bearbeitet',
    wettbewerbId: 'event-1',
    datum: '2026-06-01',
    gruppierung: 'discipline',
    erwarteteVersion: 4,
    ergebnisIds: ['result-a', 'result-b']
  };
  const retry = await vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext);

  assert.equal(first.id, 'stable-report-id');
  assert.equal(retry.id, first.id);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].name, 'save_achievement_group_report');
  assert.equal(calls[0].payload.p_expected_version, null);
  assert.deepEqual(Array.from(calls[0].payload.p_result_ids), ['result-b', 'result-a']);
  assert.equal(calls[1].payload.p_report_id, first.id);
  assert.equal(calls[1].payload.p_expected_version, 4);
});

test('rejects invalid IDs, missing fields, and propagates save failures without success fallback', async () => {
  let rpcCalls = 0;
  const backendContext = vm.createContext({
    window: {},
    crypto: { randomUUID: () => 'stable-report-id' },
    rpcStub: async () => {
      rpcCalls++;
      return { data: null, error: { message: 'permission denied' } };
    }
  });
  vm.runInContext(backendSource, backendContext);
  vm.runInContext('Backend.client = { rpc: rpcStub }', backendContext);
  const valid = {
    titel: 'Bericht',
    wettbewerbId: 'event-1',
    datum: '2026-06-01',
    gruppierung: 'person',
    ergebnisIds: ['result-a', 'result-a']
  };

  backendContext.saveInput = valid;
  await assert.rejects(vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext), /Doppelte Ergebnis-IDs/);
  assert.equal(rpcCalls, 0);
  for (const invalidInput of [
    { ...valid, ergebnisIds: [null] },
    { ...valid, ergebnisIds: [] },
    { ...valid, gruppierung: null },
    { ...valid, datum: null },
    { ...valid, wettbewerbId: null },
    { ...valid, titel: ' ' }
  ]) {
    backendContext.saveInput = invalidInput;
    await assert.rejects(vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext));
  }
  assert.equal(rpcCalls, 0);
  backendContext.saveInput = {
    ...valid,
    ergebnisIds: ['result-a']
  };
  await assert.rejects(vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext), /permission denied/);
  assert.equal(rpcCalls, 1);
});

test('missing RPC and version conflicts remain explicit save failures', async () => {
  const backendContext = vm.createContext({
    window: {},
    crypto: { randomUUID: () => 'stable-report-id' },
    rpcStub: async () => ({
      data: null,
      error: { code: 'PGRST202', message: 'Could not find function save_achievement_group_report' }
    })
  });
  vm.runInContext(backendSource, backendContext);
  vm.runInContext('Backend.client = { rpc: rpcStub }', backendContext);
  backendContext.saveInput = {
    titel: 'Bericht',
    wettbewerbId: 'event-1',
    datum: '2026-06-01',
    gruppierung: 'person',
    ergebnisIds: ['result-a']
  };
  await assert.rejects(
    vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext),
    /Could not find function/
  );
  backendContext.rpcStub = async () => ({
    data: null,
    error: { code: 'P0001', message: 'Versionskonflikt: Bitte neu laden.' }
  });
  vm.runInContext('Backend.client = { rpc: rpcStub }', backendContext);
  await assert.rejects(
    vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext),
    /Versionskonflikt/
  );
  backendContext.rpcStub = async () => ({ data: null, error: null });
  vm.runInContext('Backend.client = { rpc: rpcStub }', backendContext);
  await assert.rejects(
    vm.runInContext('DB.speichereSammelmeldung(saveInput)', backendContext),
    /keine Meldungs-ID zurückgegeben/
  );
});

test('loads existing achievements when the optional link table is absent', async () => {
  const backendContext = backendWithResponses({
    achievements: {
      data: [
        { id: 'legacy-single', report_type: 'Einzelerfolg', title: 'Alt', status: 'Veröffentlicht' },
        { id: 'legacy-team', report_type: 'Teamerfolg', title: 'Team', status: 'Freigegeben' },
        { id: 'legacy-group', report_type: 'Sammelmeldung', title: 'Gruppe', status: 'Eingereicht' }
      ],
      error: null
    },
    achievement_result_links: {
      data: null,
      error: { code: 'PGRST205', message: 'table absent from schema cache' }
    }
  });
  const rows = await vm.runInContext('DB.getErfolge()', backendContext);

  assert.equal(rows.length, 3);
  assert.deepEqual(Array.from(rows, row => row.id), [
    'legacy-single',
    'legacy-team',
    'legacy-group'
  ]);
  assert.ok(rows.every(row => row.achievementResults.length === 0));
  assert.ok(rows.every(row => row.ergebnisVerknuepfungenStatus === 'erweiterung_fehlt'));
  assert.ok(rows.every(row => /optionale Datenbankerweiterung fehlt/.test(row.ergebnisVerknuepfungenHinweis)));
});

test('keeps missing permissions distinct from an absent optional table', async () => {
  const backendContext = backendWithResponses({
    achievements: { data: [{ id: 'report-1', report_type: 'Einzelerfolg' }], error: null },
    achievement_result_links: {
      data: null,
      error: { code: '42501', message: 'permission denied' }
    }
  });
  const rows = await vm.runInContext('DB.getErfolge()', backendContext);

  assert.equal(rows.length, 1);
  assert.equal(rows[0].ergebnisVerknuepfungenStatus, 'berechtigung_fehlt');
  assert.match(rows[0].ergebnisVerknuepfungenHinweis, /Leseberechtigung fehlt/);
  assert.doesNotMatch(rows[0].ergebnisVerknuepfungenHinweis, /Erweiterung fehlt/);
});

test('loads stable result IDs in stored order while keeping unlinked single reports valid', async () => {
  const backendContext = backendWithResponses({
    achievements: {
      data: [
        { id: 'single-linked', report_type: 'Einzelerfolg' },
        { id: 'single-unlinked', report_type: 'Einzelerfolg' },
        { id: 'group-linked', report_type: 'Sammelmeldung' }
      ],
      error: null
    },
    achievement_result_links: {
      data: [
        { achievement_id: 'group-linked', result_id: 'result-b', sort_order: 1, grouping_mode: 'person' },
        { achievement_id: 'single-linked', result_id: 'result-a', sort_order: 0, grouping_mode: 'discipline' },
        { achievement_id: 'group-linked', result_id: 'result-a', sort_order: 0, grouping_mode: 'person' }
      ],
      error: null
    },
    competition_results: {
      data: [
        { id: 'result-a', title: 'Stable A', athlete_profile_id: 'profile-a' },
        { id: 'result-b', title: 'Stable B', athlete_profile_id: 'profile-b' }
      ],
      error: null
    },
    competition_result_participants: { data: [], error: null },
    athleten_profile: {
      data: [
        { id: 'profile-a', name: 'Same display name' },
        { id: 'profile-b', name: 'Same display name' }
      ],
      error: null
    }
  });
  const rows = await vm.runInContext('DB.getErfolge()', backendContext);
  const byId = new Map(rows.map(row => [row.id, row]));

  assert.equal(byId.get('single-linked').achievementResults[0].id, 'result-a');
  assert.equal(byId.get('single-linked').ergebnisVerknuepfungenStatus, 'verfuegbar');
  assert.deepEqual(
    Array.from(byId.get('group-linked').achievementResults, linked => linked.id),
    ['result-a', 'result-b']
  );
  assert.equal(byId.get('single-unlinked').achievementResults.length, 0);
  assert.equal(byId.get('single-unlinked').ergebnisVerknuepfungenStatus, 'verfuegbar');
});

test('keeps a report visible and marks an unavailable linked result without inventing a match', async () => {
  const backendContext = backendWithResponses({
    achievements: { data: [{ id: 'report-1', report_type: 'Teamerfolg' }], error: null },
    achievement_result_links: {
      data: [{ achievement_id: 'report-1', result_id: 'missing-result', sort_order: 0, grouping_mode: 'discipline' }],
      error: null
    },
    competition_results: { data: [], error: null },
    competition_result_participants: { data: [], error: null }
  });
  const rows = await vm.runInContext('DB.getErfolge()', backendContext);

  assert.equal(rows.length, 1);
  assert.deepEqual(Array.from(rows[0].achievementResults), []);
  assert.equal(rows[0].ergebnisVerknuepfungenStatus, 'nicht_verfuegbar');
  assert.match(rows[0].ergebnisVerknuepfungenHinweis, /derzeit nicht verfügbar/);
});

test('maps the persisted achievement version for edits', () => {
  const backendContext = vm.createContext({
    window: {},
    SLZB_DB: { getSportart: () => null }
  });
  vm.runInContext(backendSource, backendContext);
  const mapped = vm.runInContext(
    'DB._mapErfolg({ id: "report-1", version: 7, report_type: "Sammelmeldung" })',
    backendContext
  );
  assert.equal(mapped.version, 7);
});

test('formats selected results for existing outputs without exposing participant names', () => {
  const outputContext = vm.createContext({ window: {} });
  vm.runInContext(backendSource, outputContext);
  const output = vm.runInContext(
    `formatiereSammelergebnisseFuerAusgabe(${JSON.stringify([
      {
        grouping_mode: 'person',
        discipline: '100 m',
        placement: 1,
        medal: 'Gold',
        participants: [
          { athlete_profile_id: 'profile-1', profile: { name: 'Private Athlete Name' } }
        ]
      },
      {
        grouping_mode: 'discipline',
        discipline: '200 m',
        placement: 2,
        medal: 'Silber',
        participants: []
      }
    ])})`,
    outputContext
  );
  assert.match(output, /Personengruppe 1 – 100 m – 1\. Platz – Gold/);
  assert.match(output, /200 m – 2\. Platz – Silber/);
  assert.doesNotMatch(output, /Private Athlete Name/);
});

test('migration keeps result links on existing achievements and retains row-level edit/view rules', () => {
  const rpcBody = migrationSource.slice(migrationSource.indexOf('CREATE OR REPLACE FUNCTION public.save_achievement_group_report'));
  assert.match(migrationSource, /REFERENCES public\.achievements\(id\) ON DELETE CASCADE/);
  assert.match(migrationSource, /REFERENCES public\.competition_results\(id\) ON DELETE RESTRICT/);
  assert.match(migrationSource, /PRIMARY KEY \(achievement_id, result_id\)/);
  assert.doesNotMatch(migrationSource, /UNIQUE\s*\(\s*result_id\s*\)/);
  assert.match(migrationSource, /UNIQUE \(achievement_id, sort_order\)/);
  assert.match(migrationSource, /ALTER TABLE public\.achievement_result_links ENABLE ROW LEVEL SECURITY/);
  assert.match(migrationSource, /slzb_can_view_achievement\(achievement_id\)/);
  assert.match(migrationSource, /slzb_can_edit_achievement\(achievement_id\)/);
  assert.match(rpcBody, /LANGUAGE plpgsql\s+SECURITY INVOKER/);
  assert.match(migrationSource, /p_expected_version integer/);
  assert.match(migrationSource, /version = p_expected_version/);
  assert.match(rpcBody, /p_expected_version IS NULL[\s\S]*Version der bestehenden Sammelmeldung fehlt/);
  assert.match(rpcBody, /p_grouping_mode NOT IN \('person', 'discipline'\)/);
  assert.match(rpcBody, /cardinality\(p_result_ids\) = 0/);
  assert.match(migrationSource, /array_position\(p_result_ids, NULL::uuid\)/);
  assert.match(migrationSource, /count\(DISTINCT ids\.result_id\)/);
  assert.match(migrationSource, /p_grouping_mode IS NULL/);
  assert.match(migrationSource, /result\.competition_id = p_competition_id/);
  assert.match(migrationSource, /participant\.athlete_profile_id IS NOT NULL/);
  assert.match(migrationSource, /public\.slzb_can_edit_achievement\(p_report_id\)/);
  assert.match(rpcBody, /Keine Berechtigung zum Bearbeiten dieser Sammelmeldung/);
  assert.match(migrationSource, /Versionskonflikt/);
  assert.ok(rpcBody.indexOf('UPDATE public.achievements') < rpcBody.indexOf('DELETE FROM public.achievement_result_links'));
  assert.ok(rpcBody.indexOf('IF NOT FOUND THEN') < rpcBody.indexOf('DELETE FROM public.achievement_result_links'));
  assert.match(migrationSource, /Andere bestehende Schreibwege erhöhen achievements\.version teilweise nicht/);
  assert.match(migrationSource, /GRANT EXECUTE ON FUNCTION public\.save_achievement_group_report[\s\S]*TO authenticated/);
  assert.doesNotMatch(migrationSource, /SECURITY DEFINER|UPDATE public\.competition_results|INSERT INTO public\.competition_results/i);
});

test('OUTPUT-006 migration changes only the existing invoker validation function', () => {
  assert.match(outputMigrationSource, /CREATE OR REPLACE FUNCTION public\.validate_achievement_result_link/);
  assert.match(outputMigrationSource, /LANGUAGE plpgsql\s+SECURITY INVOKER/);
  assert.match(outputMigrationSource, /'Sammelmeldung', 'Einzelerfolg', 'Teamerfolg'/);
  assert.match(outputMigrationSource, /v_report_type IS NULL/);
  assert.match(outputMigrationSource, /v_result_competition_id IS DISTINCT FROM v_report_competition_id/);
  assert.match(outputMigrationSource, /participant\.athlete_profile_id IS NOT NULL/);
  assert.match(outputMigrationSource, /existing\.achievement_id = NEW\.achievement_id/);
  assert.match(outputMigrationSource, /existing\.result_id <> NEW\.result_id/);
  assert.match(outputMigrationSource, /TG_OP <> 'UPDATE' OR existing\.result_id <> OLD\.result_id/);
  assert.doesNotMatch(outputMigrationSource, /CREATE TABLE|DROP TABLE|ALTER TABLE|CREATE POLICY|GRANT .*authenticated|SECURITY DEFINER|UPDATE public\.competition_results|INSERT INTO public\.competition_results|Veröffentlicht|Freigegeben/i);
});

test('new report defaults and group saves do not automatically publish', async () => {
  const backendContext = vm.createContext({
    window: {},
    Auth: { id: () => 'user-1', name: () => 'Reporter' },
    SLZB_DB: { getSportart: () => null, getWettbewerb: () => null }
  });
  vm.runInContext(backendSource, backendContext);
  const row = await vm.runInContext(
    'DB.unmapErfolg({ titel: "Bericht", wettbewerbId: "event-1", datum: "2026-06-01" })',
    backendContext
  );
  assert.equal(row.status, 'Entwurf');
  assert.match(migrationSource, /'Eingereicht', auth\.uid\(\), v_reporter_name/);
  assert.doesNotMatch(migrationSource, /'Veröffentlicht'|'Freigegeben'/);
});

test('OUTPUT-006 documentation fixes the OUTPUT-006B design without implementing it here', async () => {
  const designDoc = await readFile(
    resolve(root, 'docs/technical/OUTPUT-006_UNIFIED_PUBLISHING.md'),
    'utf8'
  );
  assert.match(designDoc, /OUTPUT-006B design decision/);
  assert.match(designDoc, /Veranstaltungen → Athlet vorstellen/);
  assert.match(designDoc, /Reel.*without a header|Reel uses the same design system without a header/i);
  assert.match(designDoc, /not\s+implemented in OUTPUT-006A/i);
});
