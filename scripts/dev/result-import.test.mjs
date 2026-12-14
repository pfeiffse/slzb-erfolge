import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';

const root = new URL('../../', import.meta.url);
const importerSource = await readFile(
  new URL('slzb-v3/features/events/result-import-universal.js', root),
  'utf8'
);
const viewModelSource = await readFile(
  new URL('slzb-v3/features/events/competition-result-view-model.js', root),
  'utf8'
);
const fixture = await readFile(
  new URL('../../tests/fixtures/sport-import-d-cup.tsv', import.meta.url),
  'utf8'
);
const correctionFixture = await readFile(
  new URL('../../tests/fixtures/sport-import-d-cup-correction.tsv', import.meta.url),
  'utf8'
);

function createBrowserContext() {
  const elements = new Map();
  const context = {
    console: { error() {}, warn() {}, log() {} },
    crypto: webcrypto,
    TextEncoder,
    Uint8Array,
    Date,
    Map,
    Set,
    JSON,
    Number,
    String,
    Array,
    Object,
    Error,
    RegExp,
    Math,
    document: {
      getElementById: id => elements.get(id) || null,
      querySelectorAll: () => []
    },
    esc: value => String(value ?? ''),
    toast: () => {}
  };
  context.window = context;
  context._elements = elements;
  vm.createContext(context);
  vm.runInContext(importerSource, context);
  vm.runInContext(viewModelSource, context);
  return context;
}

const profiles = [
  ['Maria Hübner', '00000000-0000-4000-8000-000000000001'],
  ['Nele Pechstein', '00000000-0000-4000-8000-000000000002'],
  ['Helena Unterdörfel', '00000000-0000-4000-8000-000000000003'],
  ['Alexandra Sauer', '00000000-0000-4000-8000-000000000004'],
  ['Samuel Zschätzsch', '00000000-0000-4000-8000-000000000005']
].map(([name, id]) => ({ name, id, aktiv: true }));

async function prepareFixture(context, source = fixture) {
  const rows = context.resultImportUniversalParseDelimited(source);
  const header = context.resultImportUniversalFindHeader(rows);
  const headers = rows[header.index].map(value => String(value).trim());
  const state = {
    competitionId: 'SYNTHETIC-DCUP',
    batchId: '00000000-0000-4000-8000-000000000099',
    rows,
    headers,
    headerIndex: header.index,
    mapping: context.resultImportUniversalSuggestedMapping(headers),
    familyDefault: '',
    profiles,
    profileSelections: {},
    crossContextIdentitySelections: new Map(),
    profileMatches: {},
    sourceIdentityMatches: {},
    prepared: [],
    selectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  await context.resultImportUniversalPrepareRows();
  for (let offset = state.headerIndex + 1; offset < rows.length; offset++) {
    for (const identity of context.resultImportUniversalParticipantSourceInputs(
      rows[offset],
      state,
      offset + 1
    )) {
      const profile = profiles.find(candidate =>
        context.resultImportUniversalProfileNameKey(candidate.name) ===
        context.resultImportUniversalProfileNameKey(identity.sourceName)
      );
      if (profile) state.profileSelections[identity.selectionKey] = profile.id;
    }
  }
  await context.resultImportUniversalPrepareRows();
  state.selectedRows = new Set(
    state.prepared
      .filter(row => !row.errors.length)
      .map(row => row.rowNumber)
  );
  return state;
}

function keyFor(item, competitionId = 'SYNTHETIC-DCUP') {
  return `${competitionId}/${item.source_type}/${item.source_external_id}`;
}

function selectProfileForParticipant(context, state, rowNumber, participantIndex, profileId) {
  const identity = context.resultImportUniversalParticipantSourceInputs(
    state.rows[rowNumber - 1],
    state,
    rowNumber
  )[participantIndex];
  state.profileSelections[identity.selectionKey] = profileId;
  return identity;
}

function installIdentityLookup(context, candidatesByIdentity = {}) {
  context.Backend = {
    client: {
      async rpc(name, args) {
        assert.equal(name, 'result_import_lookup_participant_identities');
        return {
          data: args.p_identities.map(identity => ({
            ...identity,
            match_kind: identity.external_id ? 'SOURCE_ID' : 'SOURCE_ALIAS',
            candidate_profile_ids:
              candidatesByIdentity[
                `${identity.source_namespace}:${identity.external_id || identity.normalized_source_name}`
              ] || []
          })),
          error: null
        };
      }
    }
  };
}

function canonicalItemPayload(context, item) {
  const result = { ...item.result };
  delete result.status;
  delete result.short_info;
  const importData = item.source_data._import || {};
  return context.resultImportUniversalStableStringify({
    result,
    participants: [...item.participants].sort((a, b) =>
      Number(a.position || Number.MAX_SAFE_INTEGER) -
        Number(b.position || Number.MAX_SAFE_INTEGER) ||
      String(a.athlete_profile_id).localeCompare(String(b.athlete_profile_id))
    ),
    participant_identities: item.participants
      .filter(participant =>
        participant.source_external_id || participant.source_name_normalized
      )
      .map(participant => ({
        athlete_profile_id: participant.athlete_profile_id,
        position: participant.position,
        source_namespace: participant.source_namespace,
        external_participant_id: participant.source_external_id || null,
        normalized_source_name: participant.source_name_normalized || null,
        identity_context_key: participant.identity_context_key,
        identity_confirmed: participant.identity_confirmed === true
      }))
      .sort((a, b) => a.position - b.position),
    import: {
      family: importData.family || null,
      result_status: importData.result_status || null,
      value_kind: importData.value_kind || null,
      components: importData.components || [],
      entry_id: importData.entry_id || null,
      category: importData.category || null,
      source_classification: importData.source_classification || null,
      achievement: importData.achievement || null,
      source_event_id: importData.source_event_id || null,
      source_result_id: importData.source_result_id || null,
      source_team_id: importData.source_team_id || null
    },
    source_context: item.source_data.source_context || {}
  });
}

function installTransactionalRpc(context, { failAtPosition = null } = {}) {
  const database = {
    records: new Map(),
    batches: [],
    calls: []
  };
  context.Auth = { id: () => 'synthetic-user' };
  context.confirm = () => true;
  context.Backend = {
    client: {
      rpc: async (name, args) => {
        database.calls.push({ name, args });
        if (name !== 'import_competition_results_batch_with_identities') {
          return { data: null, error: { message: 'Unexpected RPC' } };
        }
        if (args.p_dry_run === null || args.p_dry_run === undefined) {
          return {
            data: null,
            error: { message: 'dry-run flag must be true or false' }
          };
        }

        const staged = new Map(database.records);
        const items = [];
        let nextId = database.records.size;
        try {
          for (const item of args.p_items) {
            const key = keyFor(item, args.p_competition_id);
            const current = staged.get(key);
            let status;
            let resultId = current?.resultId || null;
            if (current) {
              status = current.payload === canonicalItemPayload(context, item)
                ? 'unchanged'
                : 'conflict';
            } else if (!item.selected) {
              status = 'skipped';
            } else if (args.p_dry_run) {
              status = 'new';
            } else {
              status = 'inserted';
              resultId = `result-${++nextId}`;
              for (const participant of item.participants) {
                if (participant.position === failAtPosition) {
                  throw new Error('simulated participant insert failure');
                }
              }
              staged.set(key, {
                resultId,
                payload: canonicalItemPayload(context, item),
                participantCount: item.participants.length
              });
            }
            items.push({
              row_number: item.row_number,
              source_external_id: item.source_external_id,
              result_id: resultId,
              status,
              message: status
            });
          }
        } catch (error) {
          return { data: null, error: { message: error.message } };
        }

        if (!args.p_dry_run) {
          database.records = staged;
          database.batches.push(args.p_batch_id);
        }
        return {
          data: {
            batch_id: args.p_batch_id,
            dry_run: args.p_dry_run,
            items
          },
          error: null
        };
      }
    }
  };
  return database;
}

test('CSV/TSV parser preserves quoted cells and rejects malformed/oversized input', () => {
  const context = createBrowserContext();
  const csv = context.resultImportUniversalParseDelimited(
    'Name;Result;Note\r\n"Example; Athlete";1,23;"line one\nline ""two"""'
  );
  assert.deepEqual(JSON.parse(JSON.stringify(csv)), [
    ['Name', 'Result', 'Note'],
    ['Example; Athlete', '1,23', 'line one\nline "two"']
  ]);
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.resultImportUniversalParseDelimited(
      'D-Cup Winter Final\nRaceFamily\tResultKind\tPlace\nranking\tsummary\t1'
    ))),
    [
      ['D-Cup Winter Final'],
      ['RaceFamily', 'ResultKind', 'Place'],
      ['ranking', 'summary', '1']
    ]
  );
  assert.throws(
    () => context.resultImportUniversalParseDelimited('A;B\n"unfinished;1'),
    /nicht geschlossen/
  );
  assert.throws(
    () => context.resultImportUniversalParseDelimited(
      ['header', ...Array(1001).fill('row')].join('\n')
    ),
    /1000 Datenzeilen/
  );
});

test('result normalization keeps statuses, localized numbers and families deterministic', () => {
  const context = createBrowserContext();
  assert.equal(context.resultImportUniversalDate('05.12.2026'), '2026-12-05');
  assert.equal(context.resultImportUniversalDate('31.02.2026'), null);
  assert.equal(context.resultImportUniversalNumber('1.234,56').value, 1234.56);
  assert.equal(context.resultImportUniversalNumber('1:02,30').value, null);
  assert.equal(context.resultImportUniversalFamily('Zeit / Geschwindigkeit'), 'time-speed');
  assert.equal(context.resultImportUniversalParseStatus('Nicht angetreten').value, 'DNS');
  assert.equal(context.resultImportUniversalParseStatus('Ausgeschieden').value, 'DNF');
  assert.equal(context.resultImportUniversalParseStatus('Disqualifiziert').value, 'DSQ');
  assert.equal(context.resultImportUniversalParseStatus('Zurückgezogen').value, 'WDR');
  assert.equal(context.resultImportUniversalParseStatus('Vorläufig').value, 'PROVISIONAL');
  assert.match(context.resultImportUniversalParseStatus('UNKNOWN').error, /Unbekannter/);
});

test('achievement codes and free labels parse independently from sporting status', () => {
  const context = createBrowserContext();
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.resultImportUniversalAchievement('NJR Jun B', '', ''))),
    { value: { type: 'NJR', label: 'Jun B' }, error: null }
  );
  for (const type of ['PB', 'SB', 'NR', 'NJR', 'SR', 'CR', 'OTHER']) {
    const parsed = context.resultImportUniversalAchievement(`${type} local label`, '', '');
    assert.equal(parsed.value.type, type);
    assert.equal(parsed.value.label, 'local label');
  }
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.resultImportUniversalAchievement('', '', 'Freie Ehrung'))),
    { value: { type: 'OTHER', label: 'Freie Ehrung' }, error: null }
  );
  assert.match(context.resultImportUniversalAchievement('', 'WORLD_RECORD', '').error, /Auszeichnungstyp/);
});

test('compound source result IDs use versioned lossless encoding', () => {
  const context = createBrowserContext();
  const first = context.resultImportUniversalSourceResultKey('event:one', 'result');
  const second = context.resultImportUniversalSourceResultKey('event', 'one:result');
  assert.notEqual(first, second);
  assert.match(first, /^v1:/);
  assert.deepEqual(JSON.parse(first.slice(3)), ['event:one', 'result']);
  assert.deepEqual(JSON.parse(second.slice(3)), ['event', 'one:result']);
});

test('fallback fingerprints include external source IDs and normalized source names', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tAthlete ID\tSource System\n' +
    'ranking\tindividual\t500 m\t2026-12-05\t1\tMaria   Hübner\tathlete-1\tprovider-a\n' +
    'ranking\tindividual\t500 m\t2026-12-05\t1\tmaria hübner\tathlete-2\tprovider-a\n' +
    'ranking\tindividual\t500 m\t2026-12-05\t1\tMaria Hübner\tathlete-1\tprovider-a'
  );
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    familyDefault: '',
    profiles,
    profileSelections: {},
    participantSourceIdentities: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    prepared: [],
    selectedRows: new Set([2, 3, 4]),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  for (const rowNumber of [2, 3, 4]) {
    selectProfileForParticipant(context, state, rowNumber, 0, profiles[0].id);
  }
  await context.resultImportUniversalPrepareRows();
  assert.ok(state.prepared.every(row => row.errors.length === 0));
  assert.equal(
    state.prepared[0].fingerprint.participants[0].source_identity.source_name_normalized,
    'maria hubner'
  );
  const items = await context.resultImportUniversalBuildItems();
  assert.equal(items.length, 2);
  assert.notEqual(items[0].source_external_id, items[1].source_external_id);
  assert.equal(state.prepared[0].sourceExternalId, state.prepared[2].sourceExternalId);
});

test('synthetic D-Cup fixture contains the requested placements and one two-person relay result', async () => {
  const context = createBrowserContext();
  const state = await prepareFixture(context);
  const rows = state.prepared;
  assert.equal(rows.length, 9);
  const byId = new Map(rows.map(row => [row.sourceResultId, row]));
  assert.deepEqual(
    ['dcup-500-maria', 'dcup-500-nele', 'dcup-500-helena'].map(id =>
      [byId.get(id).result.discipline, byId.get(id).result.placement,
        byId.get(id).participants[0].athlete_profile_id]
    ),
    [
      ['500 m', 1, profiles[0].id],
      ['500 m', 2, profiles[1].id],
      ['500 m', 3, profiles[2].id]
    ]
  );
  for (const id of ['dcup-500-maria', 'dcup-500-nele', 'dcup-500-helena']) {
    assert.equal(byId.get(id).sourceData._import.category, 'Junioren B');
  }
  assert.equal(byId.get('dcup-1500-maria').result.placement, 1);
  assert.equal(byId.get('dcup-1500-maria').participants[0].athlete_profile_id, profiles[0].id);
  assert.equal(byId.get('dcup-3000-alexandra').result.placement, 1);
  assert.equal(byId.get('dcup-3000-alexandra').participants[0].athlete_profile_id, profiles[3].id);

  const relay = byId.get('dcup-mixed-relay-junioren-ab');
  assert.equal(relay.result.result_type, 'relay');
  assert.equal(relay.result.title, 'Mixed Relay Junioren A/B');
  assert.equal(relay.result.placement, 2);
  assert.equal(relay.sourceData._import.category, 'Junioren A/B');
  assert.equal(relay.sourceData._import.source_classification, 'Mixed');
  assert.deepEqual(
    JSON.parse(JSON.stringify(relay.sourceData._import.achievement)),
    { type: 'NJR', label: 'Jun B' }
  );
  assert.equal(relay.sourceData._import.result_status, 'OK');
  assert.deepEqual(
    JSON.parse(JSON.stringify(relay.participants.map(participant => participant.athlete_profile_id))),
    [profiles[0].id, profiles[4].id]
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(relay.participants.map(participant => participant.position))),
    [1, 2]
  );

  const dns = byId.get('dcup-1000-dns');
  assert.equal(dns.sourceData._import.result_status, 'DNS');
  assert.equal(dns.result.placement, null);
  assert.equal(dns.result.result_text, null);
  assert.equal(dns.result.result_value, null);

  const unknown = rows.find(row => row.sourceResultId === 'dcup-500-unknown');
  assert.match(unknown.errors.join(' '), /manuell zugeordnet/);
  assert.equal(unknown.participants.length, 0);
  assert.match(
    context.resultImportUniversalParticipantSelectors(unknown),
    /Kein Namensabgleich/
  );
  assert.equal(rows.filter(row => row.sourceResultId === 'dcup-500-maria').length, 2);
});

test('one manual D-Cup person match covers the same unambiguous athlete across source categories and relay', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(fixture);
  const header = context.resultImportUniversalFindHeader(rows);
  const headers = rows[header.index].map(value => String(value).trim());
  const state = {
    competitionId: 'SYNTHETIC-DCUP',
    batchId: '00000000-0000-4000-8000-000000000099',
    rows,
    headers,
    headerIndex: header.index,
    headerNeedsMapping: header.needsMapping,
    mapping: context.resultImportUniversalSuggestedMapping(headers),
    familyDefault: '',
    profiles,
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    prepared: [],
    selectedRows: new Set(),
    deselectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null,
    mappingExpanded: null
  };
  context._resultImportUniversalState = state;
  installIdentityLookup(context);
  await context.resultImportUniversalResolveSourceIdentities();
  await context.resultImportUniversalPrepareRows();

  const mariaOccurrences = [2, 5, 7, 10].map(rowNumber =>
    context.resultImportUniversalParticipantSourceInputs(
      rows[rowNumber - 1],
      state,
      rowNumber
    )[0]
  );
  assert.equal(new Set(mariaOccurrences.map(identity => identity.selectionKey)).size, 3);
  assert.equal(mariaOccurrences[0].selectionKey, mariaOccurrences[3].selectionKey);
  const relayIdentity = context.resultImportUniversalParticipantSourceInputs(
    rows[6],
    state,
    7
  )[0];
  assert.equal(relayIdentity.externalId, '');
  assert.equal(relayIdentity.sourceNamespace, 'dcup-fixture');

  const firstMariaIdentity = mariaOccurrences[0];
  await context.resultImportUniversalSetProfile(
    firstMariaIdentity.selectionKey,
    profiles[0].id
  );
  assert.equal(state.prepared.find(row => row.rowNumber === 2).errors.length, 0);
  assert.ok(state.prepared.find(row => row.rowNumber === 5).errors.length > 0);
  assert.ok(state.prepared.find(row => row.rowNumber === 7).errors.length > 0);

  const crossContextControl = context.resultImportUniversalParticipantSelectors(
    state.prepared.find(row => row.rowNumber === 2)
  );
  assert.match(crossContextControl, /data-result-import-cross-context=/);
  assert.match(crossContextControl, /Junioren B/);
  assert.match(crossContextControl, /Juniorinnen/);
  assert.match(crossContextControl, /Junioren A\/B/);
  await context.resultImportUniversalSetCrossContextIdentity(
    firstMariaIdentity.crossContextSelectionKey,
    true
  );

  for (const rowNumber of [2, 5, 10]) {
    const row = state.prepared.find(item => item.rowNumber === rowNumber);
    assert.equal(row.errors.length, 0, row.errors.join('; '));
    assert.equal(row.participants[0].athlete_profile_id, profiles[0].id);
    assert.equal(
      state.participantSourceIdentities[rowNumber][0].identity_confirmed,
      true
    );
  }
  const relay = state.prepared.find(item => item.rowNumber === 7);
  assert.equal(relay.participants[0].athlete_profile_id, profiles[0].id);
  assert.ok(relay.errors.some(error => error.includes('Samuel Zschätzsch')));

  const samuel = context.resultImportUniversalParticipantSourceInputs(
    rows[6],
    state,
    7
  )[1];
  await context.resultImportUniversalSetProfile(samuel.selectionKey, profiles[4].id);
  const completedRelay = state.prepared.find(item => item.rowNumber === 7);
  assert.deepEqual(
    JSON.parse(JSON.stringify(completedRelay.participants.map(person => person.athlete_profile_id))),
    [profiles[0].id, profiles[4].id]
  );
  assert.equal(completedRelay.errors.length, 0, completedRelay.errors.join('; '));
  assert.ok(
    state.prepared.find(item => item.rowNumber === 9).errors.some(error =>
      error.includes('Unbekannter Name')
    )
  );

  const mapping = context.resultImportUniversalMappingHtml();
  assert.doesNotMatch(mapping, /data-result-import-advanced-mapping[^>]*\sopen>/);
});

test('one exact profile name does not silently merge distinct source people across contexts', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tCategory\tSource System\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t1\tAlex Same\tJunior B\tprovider-a\n' +
    'ranking\tindividual\t200 m\t2026-12-05\t2\tAlex Same\tJuniorinnen\tprovider-a'
  );
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles: [{ ...profiles[0], name: 'Alex Same' }],
    profileSelections: {},
    crossContextIdentitySelections: new Map(),
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set(),
    deselectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  installIdentityLookup(context);
  await context.resultImportUniversalResolveSourceIdentities();
  await context.resultImportUniversalPrepareRows();

  const first = context.resultImportUniversalParticipantSourceInputs(rows[1], state, 2)[0];
  const second = context.resultImportUniversalParticipantSourceInputs(rows[2], state, 3)[0];
  assert.notEqual(first.selectionKey, second.selectionKey);
  await context.resultImportUniversalSetProfile(first.selectionKey, state.profiles[0].id);
  assert.equal(state.prepared[0].errors.length, 0);
  assert.ok(state.prepared[1].errors.length > 0);
  assert.equal(state.crossContextIdentitySelections.size, 0);
  const control = context.resultImportUniversalParticipantSelectors(state.prepared[0]);
  assert.match(control, /alle Vorkommen von „Alex Same“/);
  assert.match(control, /Junior B/);
  assert.match(control, /Juniorinnen/);
  assert.doesNotMatch(control, /aria-label="[^"]+"\s+checked(?:\s|>)/);
});

test('cross-context confirmation is invalidated on remapping and restores saved local matches', async () => {
  const context = createBrowserContext();
  const source = [
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tCategory\tSource System\tSource Result ID\tAlternate Result ID',
    'ranking\tindividual\t100 m\t2026-12-05\t1\tAlex Same\tJunior B\tprovider-a\tresult-1\talt-1',
    'ranking\tindividual\t200 m\t2026-12-05\t2\tAlex Same\tJuniorinnen\tprovider-a\tresult-2\talt-2',
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tCategory\tSource System\tSource Result ID\tAlternate Result ID',
    'ranking\tindividual\t300 m\t2026-12-05\t3\tAlex Same\tJunior A\tprovider-a\tresult-3\talt-3'
  ].join('\n');
  const rows = context.resultImportUniversalParseDelimited(source);
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles: [{ ...profiles[0], name: 'Alex Same' }, profiles[1]],
    profileSelections: {},
    crossContextIdentitySelections: new Map(),
    activeCrossContextIdentityKeys: new Set(),
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set(),
    deselectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  installIdentityLookup(context);
  await context.resultImportUniversalResolveSourceIdentities();
  await context.resultImportUniversalPrepareRows();

  const first = context.resultImportUniversalParticipantSourceInputs(rows[1], state, 2)[0];
  const second = context.resultImportUniversalParticipantSourceInputs(rows[2], state, 3)[0];
  state.profileSelections[first.contextSelectionKey] = state.profiles[0].id;
  await context.resultImportUniversalPrepareRows();
  await context.resultImportUniversalSetCrossContextIdentity(
    first.crossContextSelectionKey,
    true
  );
  assert.equal(state.prepared.find(row => row.rowNumber === 5).errors.length, 0);
  assert.equal(state.profileSelections[first.contextSelectionKey], state.profiles[0].id);

  const additionalOccurrence = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tCategory\tSource System\tSource Result ID\tAlternate Result ID\n' +
    'ranking\tindividual\t400 m\t2026-12-05\t4\tAlex Same\tJunior A/B\tprovider-a\tresult-4\talt-4'
  );
  state.rows.push(additionalOccurrence[1]);
  await context.resultImportUniversalPrepareRows();
  assert.equal(state.crossContextIdentitySelections.size, 0);
  assert.ok(state.prepared.find(row => row.rowNumber === 6).errors.length > 0);

  await context.resultImportUniversalSetCrossContextIdentity(
    first.crossContextSelectionKey,
    true
  );
  await context.resultImportUniversalSetProfile(
    first.crossContextSelectionKey,
    profiles[1].id
  );
  await context.resultImportUniversalSetCrossContextIdentity(
    first.crossContextSelectionKey,
    false
  );
  assert.equal(state.profileSelections[first.contextSelectionKey], state.profiles[0].id);
  assert.equal(state.profileSelections[second.contextSelectionKey], undefined);
  assert.equal(state.prepared.find(row => row.rowNumber === 2).participants[0].athlete_profile_id, state.profiles[0].id);
  assert.ok(state.prepared.find(row => row.rowNumber === 3).errors.length > 0);

  await context.resultImportUniversalSetCrossContextIdentity(
    first.crossContextSelectionKey,
    true
  );
  const selectors = Object.entries(state.mapping).map(([field, index]) => ({
    dataset: { resultImportMap: field },
    value: String(field === 'source_result_id' ? 9 : index)
  }));
  context.document.querySelectorAll = () => selectors;
  context.document.getElementById = () => null;
  await context.resultImportUniversalMappingChanged();
  assert.equal(state.crossContextIdentitySelections.size, 0);
  assert.equal(state.profileSelections[first.crossContextSelectionKey], undefined);
  assert.equal(state.profileSelections[first.contextSelectionKey], state.profiles[0].id);
  assert.ok(state.prepared.find(row => row.rowNumber === 3).errors.length > 0);
  assert.ok(state.prepared.find(row => row.rowNumber === 5).errors.length > 0);
  assert.ok(state.prepared.find(row => row.rowNumber === 6).errors.length > 0);

  await context.resultImportUniversalSetCrossContextIdentity(
    first.crossContextSelectionKey,
    true
  );
  await context.resultImportUniversalHeaderChanged('3');
  assert.equal(state.crossContextIdentitySelections.size, 0);
  assert.equal(state.prepared.length, 2);
  assert.ok(state.prepared.every(row => row.errors.length > 0));
});

test('a relay with two people manually assigned to the same profile is blocked', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tPosition\tSource System\n' +
    'team-relay\trelay\tMixed Relay\t2026-12-05\t2\tMaria Hübner|Nele Pechstein\t1|2\tdcup-fixture'
  );
  const state = {
    competitionId: 'SYNTHETIC-DCUP',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles,
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set([2]),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  installIdentityLookup(context);
  await context.resultImportUniversalResolveSourceIdentities();
  const first = context.resultImportUniversalParticipantSourceInputs(rows[1], state, 2);
  state.profileSelections[first[0].selectionKey] = profiles[0].id;
  state.profileSelections[first[1].selectionKey] = profiles[0].id;
  await context.resultImportUniversalPrepareRows();

  assert.ok(state.prepared[0].errors.some(error =>
    error.includes('Ein Profil ist in derselben Ergebniszeile mehrfach zugeordnet')
  ));
  assert.deepEqual(
    JSON.parse(JSON.stringify(
      state.prepared[0].participants.map(person => person.athlete_profile_id)
    )),
    [profiles[0].id, profiles[0].id]
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(await context.resultImportUniversalBuildItems())),
    []
  );
});

test('a repeated relay name without external IDs is separately assignable and never auto-propagated', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tSource System\n' +
    'team-relay\trelay\tMixed Relay\t2026-12-05\t2\tMaria Hübner|Maria Hübner\tprovider-a'
  );
  const duplicateProfiles = [
    profiles[0],
    { ...profiles[0], id: '00000000-0000-4000-8000-000000000099' }
  ];
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles: duplicateProfiles,
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set(),
    deselectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  installIdentityLookup(context, {
    'provider-a:maria hubner': [duplicateProfiles[0].id]
  });
  await context.resultImportUniversalResolveSourceIdentities();
  await context.resultImportUniversalPrepareRows();

  const people = context.resultImportUniversalParticipantSourceInputs(rows[1], state, 2);
  assert.equal(people[0].duplicateNameInRow, true);
  assert.equal(people[1].duplicateNameInRow, true);
  assert.notEqual(people[0].selectionKey, people[1].selectionKey);
  assert.ok(state.prepared[0].errors.some(error =>
    error.includes('jede Position muss manuell zugeordnet werden')
  ));
  assert.equal(state.prepared[0].participants.length, 0);
  const selectors = context.resultImportUniversalParticipantSelectors(state.prepared[0]);
  assert.equal((selectors.match(/data-result-import-name=/g) || []).length, 2);
  assert.match(selectors, /Wiederholter Name/);

  await context.resultImportUniversalSetProfile(people[0].selectionKey, duplicateProfiles[0].id);
  assert.equal(state.prepared[0].errors.length > 0, true);
  assert.equal(state.prepared[0].participants.length, 1);
  await context.resultImportUniversalSetProfile(people[1].selectionKey, duplicateProfiles[1].id);
  assert.equal(state.prepared[0].errors.length, 0, state.prepared[0].errors.join('; '));
  assert.deepEqual(
    JSON.parse(JSON.stringify(
      state.prepared[0].participants.map(person => person.athlete_profile_id)
    )),
    duplicateProfiles.map(profile => profile.id)
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(
      state.participantSourceIdentities[2].map(identity => identity.identity_confirmed)
    )),
    [false, false]
  );
});

test('manual matching classifies EXACT, SUGGESTED, AMBIGUOUS and UNMATCHED without auto-linking', () => {
  const context = createBrowserContext();
  assert.equal(
    context.resultImportUniversalProfileMatch('Maria Hübner', profiles).status,
    'EXACT'
  );
  assert.equal(
    context.resultImportUniversalProfileMatch('Maria Hübnerx', profiles).status,
    'SUGGESTED'
  );
  assert.equal(
    context.resultImportUniversalProfileMatch('Maria Hübner', [
      profiles[0],
      { ...profiles[0], id: '00000000-0000-4000-8000-000000000099' }
    ]).status,
    'AMBIGUOUS'
  );
  assert.equal(
    context.resultImportUniversalProfileMatch('Maria Hübner', [
      { ...profiles[0], klasse: 'Junior A' },
      {
        ...profiles[0],
        id: '00000000-0000-4000-8000-000000000098',
        klasse: 'Junior B'
      }
    ], { category: 'Junior B' }).status,
    'CONTEXT'
  );
  assert.equal(
    context.resultImportUniversalProfileMatch('Completely Unknown Person', profiles).status,
    'UNMATCHED'
  );
  assert.equal(
    context.resultImportUniversalProfileNameKey('Müller'),
    context.resultImportUniversalProfileNameKey('Muller')
  );
});

test('known external IDs and confirmed aliases precede exact names and fuzzy suggestions', () => {
  const context = createBrowserContext();
  const profile = {
    ...profiles[0],
    external_ids: { lenex_athlete_id: 'lenex-42' },
    name_aliases: ['Mia Hübner']
  };
  assert.equal(
    context.resultImportUniversalProfileMatch(
      'Unrelated spelling',
      [profile],
      {},
      { sourceNamespace: 'lenex', externalId: 'lenex-42' }
    ).status,
    'EXTERNAL_ID'
  );
  assert.equal(
    context.resultImportUniversalProfileMatch('Mia Hubner', [profile]).status,
    'ALIAS'
  );
  const exactNameProfile = {
    ...profiles[1],
    name: 'Mia Hübner',
    name_aliases: []
  };
  const aliasPriority = context.resultImportUniversalProfileMatch(
    'Mia Hubner',
    [profile, exactNameProfile]
  );
  assert.equal(aliasPriority.status, 'ALIAS');
  assert.equal(aliasPriority.candidates[0].id, profile.id);
  assert.equal(
    context.resultImportUniversalProfileMatch('Mia Hubner', [profile], {}, {
      sourceKind: 'SOURCE_ALIAS',
      sourceCandidates: [profile.id]
    }).status,
    'SOURCE_ALIAS'
  );
  assert.equal(
    context.resultImportUniversalProfileMatch('Mia Hubner', [profile], {}, {
      sourceNamespace: 'lenex',
      externalId: 'lenex-42',
      sourceCandidates: ['00000000-0000-4000-8000-000000000099']
    }).status,
    'AMBIGUOUS'
  );
});

test('source namespaces are strictly validated without lossy normalization', async () => {
  const context = createBrowserContext();
  assert.equal(
    context.resultImportUniversalSourceNamespace('Acme.Results'),
    ''
  );
  assert.equal(
    context.resultImportUniversalSourceNamespace('Acme/Results'),
    ''
  );
  assert.equal(
    context.resultImportUniversalSourceNamespace('acme_results'),
    'acme_results'
  );
  assert.equal(
    context.resultImportUniversalSourceNamespace(`a${'c'.repeat(50)}`),
    ''
  );

  const state = await prepareFixture(context);
  const sourceSystemIndex = state.headers.length;
  state.headers.push('Source system');
  state.mapping.source_system = sourceSystemIndex;
  state.rows[state.headerIndex + 1].push('Acme.Results');
  state.rows[state.headerIndex + 2].push('Acme/Results');
  await context.resultImportUniversalPrepareRows();

  for (const rowNumber of [
    state.headerIndex + 2,
    state.headerIndex + 3
  ]) {
    const prepared = state.prepared.find(row => row.rowNumber === rowNumber);
    assert.ok(
      prepared.errors.some(error => error.includes('Quell-Namespace')),
      `row ${rowNumber} should fail namespace validation`
    );
  }
});

test('external result and participant IDs require a non-generic source namespace', async () => {
  const context = createBrowserContext();
  const source = [
    'Source result ID\tFamily\tResult Type\tDiscipline\tDate\tName\tAthlete ID',
    'result-42\tranking\tindividual\t100 m\t2026-12-05\tAlice Athlete\t42'
  ].join('\n');
  const state = await prepareFixture(context, source);
  const prepared = state.prepared[0];
  assert.ok(prepared.errors.some(error =>
    error.includes('Externe Ergebnis- oder Beteiligten-IDs')
  ));
  assert.equal(prepared.sourceType, 'generic_csv');

  const explicitContext = createBrowserContext();
  const explicitlyNamespaced = await prepareFixture(
    explicitContext,
    `${source.split('\n')[0]}\tSource System\n` +
      `${source.split('\n')[1]}\tprovider-a`
  );
  assert.equal(explicitlyNamespaced.prepared[0].sourceType, 'provider-a');
  assert.ok(
    !explicitlyNamespaced.prepared[0].errors.some(error =>
      error.includes('generic_csv ist dafür gesperrt')
    )
  );
});

test('manual assignments isolate same-name people across distinct class contexts', async () => {
  const context = createBrowserContext();
  const duplicateProfiles = [
    { ...profiles[0], name: 'Alex Same', klasse: 'Junior A' },
    {
      ...profiles[0],
      name: 'Alex Same',
      id: '00000000-0000-4000-8000-000000000099',
      klasse: 'Junior B'
    }
  ];
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tCategory\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t1\tAlex Same\tJunior A\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t2\tAlex Same\tJunior B'
  );
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles: duplicateProfiles,
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  await context.resultImportUniversalPrepareRows();
  const rowTwoIdentity = context.resultImportUniversalParticipantSourceInputs(
    rows[1], state, 2
  )[0];
  const rowThreeIdentity = context.resultImportUniversalParticipantSourceInputs(
    rows[2], state, 3
  )[0];
  assert.notEqual(rowTwoIdentity.selectionKey, rowThreeIdentity.selectionKey);
  assert.equal(state.prepared[0].errors.length > 0, true);
  assert.equal(state.prepared[1].errors.length > 0, true);

  state.profileSelections[rowTwoIdentity.selectionKey] = duplicateProfiles[0].id;
  await context.resultImportUniversalPrepareRows();
  assert.equal(state.prepared[0].errors.length, 0);
  assert.equal(state.prepared[1].errors.length > 0, true);

  state.profileSelections[rowThreeIdentity.selectionKey] = duplicateProfiles[1].id;
  await context.resultImportUniversalPrepareRows();
  assert.deepEqual(JSON.parse(JSON.stringify(
    state.prepared.map(row => row.errors.length)
  )), [0, 0]);
  assert.deepEqual(
    JSON.parse(JSON.stringify(
      state.prepared.map(row => row.participants[0].athlete_profile_id)
    )),
    [duplicateProfiles[0].id, duplicateProfiles[1].id]
  );

  const collisionRows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tCategory\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t1\tAlex Same\tJunior A\n' +
    'ranking\tindividual\t200 m\t2026-12-05\t2\tAlex Same\tJunior A'
  );
  const collisionState = {
    ...state,
    rows: collisionRows,
    headerIndex: 0,
    mapping: context.resultImportUniversalSuggestedMapping(collisionRows[0])
  };
  const collisionKeys = collisionRows.slice(1).map((row, index) =>
    context.resultImportUniversalParticipantSourceInputs(
      row,
      collisionState,
      index + 2
    )[0].selectionKey
  );
  assert.notEqual(collisionKeys[0], collisionKeys[1]);
});

test('manual matches propagate through a namespaced external ID across rows and relay participants', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tAthlete ID\tSource System\tCategory\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t1\tNele Pechstein\tperson-77\tprovider-a\tJunior B\n' +
    'team-relay\trelay\tMixed Relay\t2026-12-05\t2\tNele Pechstein|Maria Hübner\tperson-77|person-1\tprovider-a\tJunior B\n' +
    'ranking\tindividual\t1500 m\t2026-12-05\t3\tNele Pechstein (corrected spelling)\tperson-77\tprovider-a\tJunior A'
  );
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles,
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set(),
    deselectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  installIdentityLookup(context);
  await context.resultImportUniversalResolveSourceIdentities();
  await context.resultImportUniversalPrepareRows();

  const relayPeople = context.resultImportUniversalParticipantSourceInputs(
    rows[2], state, 3
  );
  const firstResultPerson = context.resultImportUniversalParticipantSourceInputs(
    rows[1], state, 2
  )[0];
  assert.equal(relayPeople[0].selectionKey, firstResultPerson.selectionKey);
  assert.notEqual(relayPeople[0].selectionKey, relayPeople[1].selectionKey);

  state.profileSelections[relayPeople[0].selectionKey] = profiles[1].id;
  state.profileSelections[relayPeople[1].selectionKey] = profiles[0].id;
  await context.resultImportUniversalPrepareRows();

  assert.deepEqual(
    JSON.parse(JSON.stringify(state.prepared.map(row => row.errors.length))),
    [0, 0, 0]
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(
      state.prepared.map(row => row.participants.map(person => person.athlete_profile_id))
    )),
    [[profiles[1].id], [profiles[1].id, profiles[0].id], [profiles[1].id]]
  );
  assert.equal(state.participantSourceIdentities[2][0].identity_confirmed, true);
  assert.equal(state.participantSourceIdentities[3][0].identity_confirmed, true);
  assert.equal(state.participantSourceIdentities[4][0].identity_confirmed, true);
  assert.equal(
    state.participantSourceIdentities[4][0].source_name_normalized,
    'nele pechstein corrected spelling'
  );
});

test('name-based manual matches propagate only within matching namespace and identity context', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tSource System\tCategory\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t1\tNo Profile\tprovider-a\tJunior A\n' +
    'ranking\tindividual\t200 m\t2026-12-05\t2\tNo Profile\tprovider-a\tJunior A\n' +
    'ranking\tindividual\t300 m\t2026-12-05\t3\tNo Profile\tprovider-a\tJunior B\n' +
    'ranking\tindividual\t400 m\t2026-12-05\t4\tNo Profile\tprovider-b\tJunior A'
  );
  const duplicateProfiles = [
    { ...profiles[0], name: 'Alex Same', klasse: 'Junior A' },
    { ...profiles[1], name: 'Alex Same', klasse: 'Junior B' }
  ];
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles: duplicateProfiles,
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  const identities = rows.slice(1).map((row, index) =>
    context.resultImportUniversalParticipantSourceInputs(row, state, index + 2)[0]
  );
  assert.equal(identities[0].selectionKey, identities[1].selectionKey);
  assert.notEqual(identities[0].selectionKey, identities[2].selectionKey);
  assert.notEqual(identities[0].selectionKey, identities[3].selectionKey);

  state.profileSelections[identities[0].selectionKey] = duplicateProfiles[0].id;
  state.profileSelections[identities[2].selectionKey] = duplicateProfiles[1].id;
  state.profileSelections[identities[3].selectionKey] = duplicateProfiles[0].id;
  await context.resultImportUniversalPrepareRows();
  assert.deepEqual(
    JSON.parse(JSON.stringify(state.prepared.map(row => row.errors.length))),
    [0, 0, 0, 0]
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(
      state.prepared.map(row => row.participants[0].athlete_profile_id)
    )),
    [
      duplicateProfiles[0].id,
      duplicateProfiles[0].id,
      duplicateProfiles[1].id,
      duplicateProfiles[0].id
    ]
  );
});

test('server-confirmed participant identities are reused and retain confirmation provenance', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\tAthlete ID\tSource System\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t1\tProvider spelling\tconfirmed-1\tprovider-a'
  );
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles,
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  installIdentityLookup(context, {
    'provider-a:confirmed-1': [profiles[2].id]
  });
  await context.resultImportUniversalResolveSourceIdentities();
  await context.resultImportUniversalPrepareRows();

  assert.equal(state.prepared[0].errors.length, 0, state.prepared[0].errors.join('; '));
  assert.equal(state.prepared[0].participants[0].athlete_profile_id, profiles[2].id);
  assert.equal(state.participantSourceIdentities[2][0].identity_confirmed, true);
  assert.equal(state.profileSelections[
    context.resultImportUniversalParticipantSourceInputs(rows[1], state, 2)[0].selectionKey
  ], undefined);
});

test('manual reassignment propagates and never reselects rows explicitly deselected by the trainer', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tName\n' +
    'ranking\tindividual\t100 m\t2026-12-05\t1\tAlex Same\n' +
    'ranking\tindividual\t200 m\t2026-12-05\t2\tAlex Same'
  );
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headerIndex: 0,
    headers: rows[0],
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles: [{ ...profiles[0], name: 'Alex Same' }, profiles[1]],
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set([3]),
    deselectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  context._resultImportUniversalState = state;
  const identity = context.resultImportUniversalParticipantSourceInputs(rows[1], state, 2)[0];
  state.profileSelections[identity.selectionKey] = profiles[0].id;
  await context.resultImportUniversalPrepareRows();
  state.selectedRows = new Set([2, 3]);
  context.resultImportUniversalToggleRow(3, false);

  await context.resultImportUniversalSetProfile(identity.selectionKey, profiles[1].id);
  assert.deepEqual([...state.selectedRows], [2]);
  assert.equal(state.prepared[0].participants[0].athlete_profile_id, profiles[1].id);
  assert.equal(state.prepared[1].participants[0].athlete_profile_id, profiles[1].id);
  assert.equal(state.deselectedRows.has(3), true);

  await context.resultImportUniversalSetProfile(identity.selectionKey, profiles[0].id);
  assert.deepEqual([...state.prepared.map(row => row.participants[0].athlete_profile_id)], [
    profiles[0].id,
    profiles[0].id
  ]);
  assert.deepEqual([...state.selectedRows], [2]);
});

test('advanced mapping is compact by default and opens automatically for missing mappings', () => {
  const context = createBrowserContext();
  const host = { innerHTML: '', querySelector: () => null };
  context.document.getElementById = id =>
    id === 'result-import-universal-preview' ? host : null;
  const baseState = {
    rows: [['Family', 'Result Type', 'Discipline', 'Date', 'Placement']],
    headers: ['Family', 'Result Type', 'Discipline', 'Date', 'Placement'],
    headerIndex: 0,
    headerNeedsMapping: false,
    mapping: {
      family: 0,
      result_type: 1,
      discipline: 2,
      event_date: 3,
      placement: 4
    },
    familyDefault: '',
    prepared: [],
    selectedRows: new Set(),
    profiles: [],
    profileSelections: {},
    serverPreview: null
  };
  context._resultImportUniversalState = baseState;
  assert.doesNotMatch(
    context.resultImportUniversalMappingHtml(),
    /data-result-import-advanced-mapping[^>]*\sopen>/
  );

  baseState.mapping = {};
  baseState.headerNeedsMapping = true;
  assert.match(
    context.resultImportUniversalMappingHtml(),
    /data-result-import-advanced-mapping[^>]*\sopen>/
  );

  baseState.mapping = {
    family: 0,
    result_type: 1,
    discipline: 2,
    event_date: 3,
    placement: 4
  };
  baseState.headerNeedsMapping = false;
  baseState.mappingExpanded = null;
  baseState.mapping.participant_names = 0;
  assert.match(
    context.resultImportUniversalMappingHtml(),
    /data-result-import-advanced-mapping[^>]*\sopen>/
  );
});

test('preview summary reports ready, open-person, problem, and selected counts compactly', () => {
  const context = createBrowserContext();
  const host = { innerHTML: '', querySelector: () => null };
  context.document.getElementById = id =>
    id === 'result-import-universal-preview' ? host : null;
  const makeRow = (rowNumber, errors = []) => ({
    rowNumber,
    result: {
      result_type: 'summary',
      discipline: rowNumber === 2 ? '500 m' : '1000 m',
      event_date: '2026-12-05',
      placement: rowNumber === 2 ? 1 : 2,
      result_text: null,
      result_value: null,
      result_unit: null,
      title: null
    },
    participants: [],
    sourceData: { _import: { family: 'ranking', result_status: 'OK' } },
    errors,
    state: errors.length ? 'invalid' : 'ready'
  });
  context._resultImportUniversalState = {
    rows: [[], []],
    headers: [],
    mapping: {},
    profiles: [],
    profileSelections: {},
    prepared: [
      makeRow(2),
      makeRow(3, ['Beteiligte Person „Alex“ muss manuell zugeordnet werden.'])
    ],
    selectedRows: new Set([2]),
    serverPreview: null
  };
  context.resultImportUniversalRender();

  const summaryHtml = host.innerHTML.match(
    /<div class="alert alert-info">([\s\S]*?)<\/div>/
  )?.[1];
  assert.ok(summaryHtml);
  assert.equal(
    summaryHtml.replace(/\s+/g, ' ').trim(),
    '2 Zeilen · 1 bereit · 1 mit offener Personenzuordnung · 1 mit Problemen · 0 unverändert · 0 Konflikte · 1 ausgewählt'
  );
  assert.match(host.innerHTML, /Zeile 2: 500 m/);
  assert.match(host.innerHTML, /Rang 1/);
});

test('advanced mapping retains every field and corrections preserve provenance fields', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tPlacement\tSource Result ID\tSource System\tCategory\tSource Classification\tAchievement Type\tAchievement Label\tEntry ID\tSource URL\tCorrected Discipline\n' +
    'ranking\tsummary\t500 m\t2026-12-05\t1\tresult-1\tprovider-a\tJunior B\tMixed\tNJR\tJun B\tentry-1\thttps://example.test/500\t500 m corrected'
  );
  const headers = rows[0];
  const state = {
    competitionId: 'SYNTHETIC',
    rows,
    headers,
    headerIndex: 0,
    headerNeedsMapping: false,
    mapping: context.resultImportUniversalSuggestedMapping(headers),
    familyDefault: '',
    profiles: [],
    profileSelections: {},
    profileMatches: {},
    sourceIdentityMatches: {},
    participantSourceIdentities: {},
    prepared: [],
    selectedRows: new Set([2]),
    deselectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null,
    mappingExpanded: null
  };
  context._resultImportUniversalState = state;
  const allFields = vm.runInContext('Object.keys(RESULT_IMPORT_FIELDS)', context);
  const mappingHtml = context.resultImportUniversalMappingHtml();
  for (const field of allFields) {
    assert.ok(
      mappingHtml.includes(`data-result-import-map="${field}"`),
      `advanced mapping should retain ${field}`
    );
  }

  const selectors = Object.entries(state.mapping).map(([field, index]) => ({
    dataset: { resultImportMap: field },
    value: String(index)
  }));
  selectors.find(select => select.dataset.resultImportMap === 'discipline').value = '13';
  context.document.querySelectorAll = () => selectors;
  context.document.getElementById = () => null;
  await context.resultImportUniversalMappingChanged();

  const [prepared] = state.prepared;
  assert.equal(prepared.result.discipline, '500 m corrected');
  assert.equal(prepared.sourceData._import.source_result_id, 'result-1');
  assert.equal(prepared.sourceData._import.entry_id, 'entry-1');
  assert.equal(prepared.sourceData._import.category, 'Junior B');
  assert.equal(prepared.sourceData._import.source_classification, 'Mixed');
  assert.deepEqual(
    JSON.parse(JSON.stringify(prepared.sourceData._import.achievement)),
    { type: 'NJR', label: 'Jun B' }
  );
  assert.equal(prepared.result.source_url, 'https://example.test/500');
  assert.deepEqual(
    {
      sourceResultId: state.mapping.source_result_id,
      category: state.mapping.category,
      sourceClassification: state.mapping.source_classification,
      achievementType: state.mapping.achievement_type,
      achievementLabel: state.mapping.achievement_label,
      entryId: state.mapping.entry_id,
      sourceUrl: state.mapping.source_url
    },
    {
      sourceResultId: 5,
      category: 7,
      sourceClassification: 8,
      achievementType: 9,
      achievementLabel: 10,
      entryId: 11,
      sourceUrl: 12
    }
  );
});

test('file and paste inputs share parsing, readiness, and preview preparation', async () => {
  const source = [
    'Family\tResult Type\tDiscipline\tDate\tPlacement',
    'ranking\tsummary\t500 m\t2026-12-05\t1'
  ].join('\n');
  const makeContext = () => {
    const context = createBrowserContext();
    context._resultImportUniversalState = {
      competitionId: 'SYNTHETIC',
      batchId: 'synthetic-batch',
      profiles: [],
      profileSelections: {},
      profileMatches: {},
      sourceIdentityMatches: {},
      prepared: [],
      selectedRows: new Set(),
      deselectedRows: new Set(),
      serverPreview: null,
      confirmedSelection: null
    };
    return context;
  };

  const fileContext = makeContext();
  await fileContext.resultImportUniversalFileChosen({
    name: 'results.tsv',
    size: source.length,
    text: async () => source
  });
  const fileState = fileContext._resultImportUniversalState;

  const pasteContext = makeContext();
  pasteContext.document.getElementById = id => id === 'result-import-universal-paste'
    ? { value: source }
    : null;
  await pasteContext.resultImportUniversalPaste();
  const pasteState = pasteContext._resultImportUniversalState;

  assert.deepEqual(
    JSON.parse(JSON.stringify(fileState.mapping)),
    JSON.parse(JSON.stringify(pasteState.mapping))
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(fileState.prepared.map(row => ({
      result: row.result,
      errors: row.errors
    })))),
    JSON.parse(JSON.stringify(pasteState.prepared.map(row => ({
      result: row.result,
      errors: row.errors
    }))))
  );
  assert.deepEqual([...fileState.selectedRows], [...pasteState.selectedRows]);
  assert.equal(fileState.prepared[0].errors.length, 0);
});

test('first/last-name headers map to one participant; unknown headers remain manually mappable', async () => {
  const context = createBrowserContext();
  const namesRows = context.resultImportUniversalParseDelimited(
    'Ergebnisfamilie\tErgebnistyp\tDisziplin\tDatum\tRang\tStatus\tVorname\tNachname\tQuell-ID\n' +
    'ranking\tindividual\t500 m\t2026-12-05\t1\tGewertet\tMaria\tHübner\tmanual-1'
  );
  const header = context.resultImportUniversalFindHeader(namesRows);
  const mapping = context.resultImportUniversalSuggestedMapping(namesRows[header.index]);
  assert.equal(mapping.participant_first_names, 6);
  assert.equal(mapping.participant_last_names, 7);

  context._resultImportUniversalState = {
    competitionId: 'SYNTHETIC',
    rows: namesRows,
    headers: namesRows[0],
    headerIndex: 0,
    mapping,
    profiles,
    profileSelections: {},
    prepared: [],
    selectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  selectProfileForParticipant(context, context._resultImportUniversalState, 2, 0, profiles[0].id);
  const [prepared] = await context.resultImportUniversalPrepareRows();
  assert.equal(prepared.errors.length, 0, prepared.errors.join('; '));
  assert.equal(prepared.participants[0].athlete_profile_id, profiles[0].id);

  const unknownHeaders = context.resultImportUniversalParseDelimited(
    'Sportcode\tEventLabel\tRaceDay\tFinishPlace\tPersonGiven\tPersonFamily\tResultKey\n' +
    'speed\t500m\t2026-12-05\t1\tMaria\tHübner\tmanual-2'
  );
  const fallback = context.resultImportUniversalFindHeader(unknownHeaders);
  assert.equal(fallback.index, 0);
  assert.equal(fallback.needsMapping, true);

  const unknownMappingState = {
    ...context._resultImportUniversalState,
    rows: unknownHeaders,
    headers: unknownHeaders[0],
    headerIndex: 0,
    mapping: {},
    familyDefault: 'ranking',
    prepared: [],
    selectedRows: new Set([2]),
    profileSelections: {}
  };
  context._resultImportUniversalState = unknownMappingState;
  const mapFields = {
    discipline: 1,
    event_date: 2,
    placement: 3,
    participant_first_names: 4,
    participant_last_names: 5,
    source_result_id: 6,
    source_system: 0,
    family: 0
  };
  Object.assign(
    unknownMappingState.mapping,
    Object.fromEntries(Object.entries(mapFields).map(([field, index]) => [field, index]))
  );
  selectProfileForParticipant(
    context,
    unknownMappingState,
    2,
    0,
    profiles[0].id
  );
  context.Backend = {
    client: {
      async rpc(name, args) {
        assert.equal(name, 'result_import_lookup_participant_identities');
        return {
          data: args.p_identities.map(identity => ({
            ...identity,
            match_kind: identity.external_id ? 'SOURCE_ID' : 'SOURCE_ALIAS',
            candidate_profile_ids: []
          })),
          error: null
        };
      }
    }
  };
  const selectors = Object.entries(mapFields).map(([field, index]) => ({
    dataset: { resultImportMap: field },
    value: String(index)
  }));
  context.document.querySelectorAll = () => selectors;
  context.document.getElementById = () => null;
  await context.resultImportUniversalMappingChanged();
  assert.equal(unknownMappingState.prepared[0].errors.length, 0,
    unknownMappingState.prepared[0].errors.join('; '));
  assert.deepEqual([...unknownMappingState.selectedRows], [2]);
});

test('partially populated profile-ID columns still permit per-person manual assignment', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tResult Type\tDiscipline\tDate\tResult\tName\tProfile IDs\n' +
    'team-relay\trelay\tMixed Relay\t2026-12-05\tP2\tMaria Hübner|Nele Pechstein\t' +
    `${profiles[0].id}|`
  );
  const header = context.resultImportUniversalFindHeader(rows);
  context._resultImportUniversalState = {
    competitionId: 'SYNTHETIC',
    rows,
    headers: rows[header.index],
    headerIndex: header.index,
    mapping: context.resultImportUniversalSuggestedMapping(rows[header.index]),
    profiles,
    profileSelections: {},
    prepared: [],
    selectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  selectProfileForParticipant(context, context._resultImportUniversalState, 2, 1, profiles[1].id);
  const [prepared] = await context.resultImportUniversalPrepareRows();
  assert.equal(prepared.errors.length, 0, prepared.errors.join('; '));
  const selectors = context.resultImportUniversalParticipantSelectors(prepared);
  assert.match(selectors, /data-result-import-name/);
  assert.match(selectors, /Nele Pechstein/);
  assert.match(selectors, /Profil-ID bestätigt: Maria Hübner/);
  assert.match(selectors, /Exakter Namensabgleich/);
  assert.equal(prepared.participants[0].athlete_profile_id, profiles[0].id);
  assert.equal(prepared.participants[1].athlete_profile_id, profiles[1].id);
});

test('unmapped people cannot silently become personless summary results', async () => {
  const context = createBrowserContext();
  const rows = context.resultImportUniversalParseDelimited(
    'Family\tDiscipline\tDate\tPlacement\n' +
    'time-speed\t500 m\t2026-12-05\t1'
  );
  const header = context.resultImportUniversalFindHeader(rows);
  context._resultImportUniversalState = {
    competitionId: 'SYNTHETIC',
    rows,
    headers: rows[0],
    headerIndex: header.index,
    mapping: context.resultImportUniversalSuggestedMapping(rows[0]),
    profiles,
    profileSelections: {},
    prepared: [],
    selectedRows: new Set(),
    serverPreview: null,
    confirmedSelection: null
  };
  const [prepared] = await context.resultImportUniversalPrepareRows();
  assert.equal(prepared.result.result_type, 'summary');
  assert.match(prepared.errors.join(' '), /Beteiligte fehlen/);
});

test('manual row selection survives remapping; edits invalidate the server preview', async () => {
  const context = createBrowserContext();
  const state = await prepareFixture(context);
  installIdentityLookup(context);
  state.selectedRows = new Set([2, 3]);
  state.serverPreview = new Map([[2, { status: 'new' }]]);
  state.confirmedSelection = new Set([2]);
  const selectors = Object.entries(state.mapping).map(([field, index]) => ({
    dataset: { resultImportMap: field },
    value: String(index)
  }));
  context.document.querySelectorAll = () => selectors;
  context.document.getElementById = () => null;
  await context.resultImportUniversalMappingChanged();
  assert.deepEqual([...state.selectedRows], [2, 3]);
  assert.equal(state.serverPreview, null);
  assert.equal(state.confirmedSelection, null);
});

test('invalid paste clears the old source, selection and server preview', async () => {
  const context = createBrowserContext();
  const state = await prepareFixture(context);
  state.serverPreview = new Map([[2, { status: 'new' }]]);
  state.confirmedSelection = new Set([2]);
  context.document.getElementById = id => id === 'result-import-universal-paste'
    ? { value: 'A;B\n"unterminated;value' }
    : null;
  await context.resultImportUniversalPaste();
  assert.equal(state.rows.length, 0);
  assert.equal(state.prepared.length, 0);
  assert.equal(state.serverPreview, null);
  assert.equal(state.confirmedSelection, null);
});

test('preview and commit send only selected valid rows; same-file exact duplicates collapse once', async () => {
  const context = createBrowserContext();
  const state = await prepareFixture(context);
  const db = installTransactionalRpc(context);
  state.selectedRows.add(9);
  await context.resultImportUniversalCheck();
  const previewCall = db.calls.at(-1);
  assert.equal(previewCall.args.p_dry_run, true);
  assert.equal(previewCall.args.p_items.length, 7);
  assert.equal(
    previewCall.args.p_items.filter(    item => item.source_external_id.includes('dcup-500-maria')).length,
    1
  );
  assert.equal(state.confirmedSelection.size, 7);
  assert.equal(state.prepared.find(row => row.rowNumber === 10).state, 'unchanged');

  const expectedRows = JSON.parse(JSON.stringify([...state.confirmedSelection]));
  await context.resultImportUniversalCommit();
  const commitCall = db.calls.at(-1);
  assert.equal(commitCall.args.p_dry_run, false);
  assert.deepEqual(
    JSON.parse(JSON.stringify(commitCall.args.p_items.map(item => item.row_number))),
    expectedRows
  );
  assert.equal(db.records.size, 7);
  assert.equal(db.records.get(
    'SYNTHETIC-DCUP/dcup-fixture/v1:["dcup-mixed-relay","dcup-mixed-relay-junioren-ab"]'
  ).participantCount, 2);
});

test('repeat is unchanged and the same result key with corrected data is a conflict', async () => {
  const context = createBrowserContext();
  const db = installTransactionalRpc(context);
  let state = await prepareFixture(context);
  await context.resultImportUniversalCheck();
  await context.resultImportUniversalCommit();
  assert.equal(db.records.size, 7);
  const firstMaria = db.records.get(
    'SYNTHETIC-DCUP/dcup-fixture/v1:["dcup-500","dcup-500-maria"]'
  );
  const originalId = firstMaria.resultId;
  const originalPayload = firstMaria.payload;

  state = await prepareFixture(context, fixture);
  await context.resultImportUniversalCheck();
  const repeatStatuses = [...state.serverPreview.values()].map(item => item.status);
  assert.equal(repeatStatuses.length, 7);
  assert.ok(repeatStatuses.every(status => status === 'unchanged'));
  await context.resultImportUniversalCommit();
  assert.equal(db.records.size, 7);
  assert.equal(db.records.get(
    'SYNTHETIC-DCUP/dcup-fixture/v1:["dcup-500","dcup-500-maria"]'
  ).resultId, originalId);

  state = await prepareFixture(context, correctionFixture);
  await context.resultImportUniversalCheck();
  assert.equal([...state.serverPreview.values()][0].status, 'conflict');
  assert.equal(db.records.get(
    'SYNTHETIC-DCUP/dcup-fixture/v1:["dcup-500","dcup-500-maria"]'
  ).payload, originalPayload);
  const callsBeforeCommit = db.calls.length;
  await context.resultImportUniversalCommit();
  assert.equal(db.calls.length, callsBeforeCommit);
  assert.equal(db.records.size, 7);
});

test('achievement and source classification round-trip and changes conflict without overwriting', async () => {
  const context = createBrowserContext();
  const db = installTransactionalRpc(context);
  let state = await prepareFixture(context);
  await context.resultImportUniversalCheck();
  await context.resultImportUniversalCommit();
  const relayKey =
    'SYNTHETIC-DCUP/dcup-fixture/v1:["dcup-mixed-relay","dcup-mixed-relay-junioren-ab"]';
  const originalRelay = db.records.get(relayKey);
  const originalPayload = originalRelay.payload;
  assert.match(originalPayload, /"achievement":\{"label":"Jun B","type":"NJR"\}/);
  assert.ok(originalPayload.includes('"category":"Junioren A/B"'));
  assert.match(originalPayload, /"source_classification":"Mixed"/);

  const correctedAward = fixture.replace(
    '\tJunioren A/B\tMixed\tNJR Jun B',
    '\tJunioren A/B\tMixed\tNJR Jun C'
  );
  state = await prepareFixture(context, correctedAward);
  await context.resultImportUniversalCheck();
  assert.equal(state.serverPreview.get(7).status, 'conflict');
  assert.equal(db.records.get(relayKey).payload, originalPayload);
});

test('selection changes require a fresh preview and failed RPC leaves the test store unchanged', async () => {
  const context = createBrowserContext();
  const state = await prepareFixture(context);
  const db = installTransactionalRpc(context, { failAtPosition: 2 });
  state.selectedRows = new Set([7]);
  await context.resultImportUniversalCheck();
  assert.equal(state.confirmedSelection.size, 1);
  context.resultImportUniversalToggleRow(7, false);
  context.resultImportUniversalToggleRow(7, true);
  assert.equal(state.serverPreview, null);
  assert.equal(state.confirmedSelection, null);
  const countBefore = db.calls.length;
  await context.resultImportUniversalCommit();
  assert.equal(db.calls.length, countBefore);

  await context.resultImportUniversalCheck();
  assert.deepEqual(JSON.parse(JSON.stringify([...state.confirmedSelection])), [7]);
  await context.resultImportUniversalCommit();
  assert.equal(db.records.size, 0);
  assert.equal(db.batches.length, 0);
});

test('a successful save followed by a reload error is not reported as rollback', async () => {
  const context = createBrowserContext();
  const state = await prepareFixture(context, correctionFixture);
  const db = installTransactionalRpc(context);
  const messages = [];
  context.resultImportUniversalStatus = (message, type) => messages.push({ message, type });
  context.ladeCompetitionVerwaltung = async () => {
    throw new Error('reload rejected');
  };
  await context.resultImportUniversalCheck();
  await context.resultImportUniversalCommit();
  assert.equal(db.records.size, 1);
  assert.ok(messages.at(-1).message.includes('Import wurde gespeichert'));
  assert.ok(!messages.at(-1).message.includes('Transaktion zurückgerollt'));
});

test('the canonical view-model is a read-only projection of stored result facts', () => {
  const context = createBrowserContext();
  const vmResult = context.competitionResultToViewModel({
    id: 'result-uuid',
    competition_id: 'competition-uuid',
    result_type: 'relay',
    event_date: '2026-12-05',
    discipline: 'Mixed Relay Junioren A/B',
    placement: 2,
    result_text: '',
    result_value: null,
    status: 'vorlaeufig',
    source_data: {
      _import: {
        family: 'team-relay',
        result_status: 'OK',
        category: 'Junioren A/B',
        source_classification: 'Mixed',
        source_result_id: 'relay-source-id',
        achievement: { type: 'NJR', label: 'Jun B' }
      }
    },
    participants: [
      { athlete_profile_id: 'profile-2', participant_role: 'relay_member', position: 2, profile: { name: 'Samuel Zschätzsch' } },
      { athlete_profile_id: 'profile-1', participant_role: 'relay_member', position: 1, profile: { name: 'Maria Hübner' } }
    ]
  });
  assert.equal(vmResult.id, 'result-uuid');
  assert.equal(vmResult.placement, 2);
  assert.equal(vmResult.category, 'Junioren A/B');
  assert.equal(vmResult.sourceClassification, 'Mixed');
  assert.equal(vmResult.provenance.sourceRecordId, 'relay-source-id');
  assert.deepEqual(
    JSON.parse(JSON.stringify(vmResult.achievement)),
    { type: 'NJR', label: 'Jun B' }
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(vmResult.participants.map(item => item.name))),
    ['Maria Hübner', 'Samuel Zschätzsch']
  );
  assert.equal('editorial' in vmResult, false);
});
