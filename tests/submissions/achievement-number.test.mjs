import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import vm from 'node:vm';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const backendSource = await readFile(resolve(root, 'slzb-v3/backend.js'), 'utf8');
const schemaSource = await readFile(
  resolve(root, 'supabase/migrations/20261130154835_remote_schema.sql'),
  'utf8'
);
const sequenceMigrationSource = await readFile(
  resolve(root, 'supabase/migrations/20261221170000_fix_achievement_number_sequence.sql'),
  'utf8'
);
const groupReportSource = await readFile(
  resolve(root, 'supabase/migrations/20261216093000_core_001b3_group_reports.sql'),
  'utf8'
);
const messageManagementSource = await readFile(
  resolve(root, 'slzb-v3/features/editorial/message-management.js'),
  'utf8'
);

function createBackendContext({ insertError = null, omitReturnedNumber = false } = {}) {
  const calls = [];
  const context = vm.createContext({
    window: {},
    console,
    APP: {},
    SLZB_DB: {
      getSportart: () => null,
      getWettbewerb: () => null
    },
    calls,
    insertError,
    omitReturnedNumber
  });
  vm.runInContext(backendSource, context);
  vm.runInContext(`
    Auth._session = { user: { id: 'user-1' } };
    Auth._profile = { active: true, role: 'trainer', display_name: 'Trainer' };
    DB.protokolliere = async () => {};
    let nextNo = 1;
    let nextId = 1;
    Backend.client = {
      rpc: async () => {
        throw new Error('RPC numbering must not be used');
      },
      from(table) {
        return {
          insert(rows) {
            calls.push({ table, rows });
            if (table === 'achievements') {
              if (insertError) {
                return {
                  select() {
                    return { single: async () => ({ data: null, error: insertError }) };
                  }
                };
              }
              const saved = {
                ...rows[0],
                id: 'achievement-' + nextId++,
                ...(omitReturnedNumber ? {} : {
                  achievement_no: 'ERF-' + String(nextNo++).padStart(8, '0')
                })
              };
              return {
                select() {
                  return { single: async () => ({ data: saved, error: null }) };
                }
              };
            }
            return Promise.resolve({ error: null });
          }
        };
      }
    };
  `, context);
  return { context, calls };
}

const achievement = (extra = {}) => ({
  titel: 'Meldung',
  sportartText: 'Schwimmen',
  wettbewerbId: 'competition-1',
  datum: '2026-06-01',
  ...extra
});

test('new individual and team reports use the database-returned number', async () => {
  const { context, calls } = createBackendContext();
  const single = await vm.runInContext(
    'DB.erstelleErfolg(input)',
    Object.assign(context, { input: achievement({ erfolgNr: 'ERF-OLD' }) })
  );
  const team = await vm.runInContext(
    'DB.erstelleErfolg(input, participants)',
    Object.assign(context, {
      input: achievement({ titel: 'Mannschaftsmeldung' }),
      participants: [{ schuelerId: 'student-1', anzeigename: 'Teammitglied' }]
    })
  );
  const achievementRows = calls.filter(call => call.table === 'achievements');

  assert.deepEqual([single.nr, team.nr], ['ERF-00000001', 'ERF-00000002']);
  assert.ok(achievementRows.every(call => !Object.hasOwn(call.rows[0], 'achievement_no')));
  assert.equal(calls.find(call => call.table === 'achievement_participants').rows[0].achievement_id, team.id);
  assert.equal(calls.find(call => call.table === 'achievement_participants').rows[0].student_id, 'student-1');
});

test('concurrent report inserts use distinct database-assigned numbers', async () => {
  const { context, calls } = createBackendContext();
  context.inputA = achievement({ titel: 'Meldung A' });
  context.inputB = achievement({ titel: 'Meldung B' });
  const results = await vm.runInContext(
    'Promise.all([DB.erstelleErfolg(inputA), DB.erstelleErfolg(inputB)])',
    context
  );

  assert.deepEqual(
    Array.from(results, result => result.nr).sort(),
    ['ERF-00000001', 'ERF-00000002']
  );
  assert.equal(calls.filter(call => call.table === 'achievements').length, 2);
});

test('existing achievement numbers map unchanged and both insert mappers omit numbers', async () => {
  const { context } = createBackendContext();
  const mapped = vm.runInContext(
    'DB._mapErfolg({ id: "existing", achievement_no: "ERF-00000421" })',
    context
  );
  const asyncRow = await vm.runInContext('DB.unmapErfolg(input)', Object.assign(context, {
    input: achievement({ erfolgNr: 'ERF-00000421' })
  }));
  const legacyRow = vm.runInContext(
    'DB._unmapErfolg(input)',
    Object.assign(context, { input: achievement({ erfolgNr: 'ERF-00000421' }) })
  );

  assert.equal(mapped.erfolgNr, 'ERF-00000421');
  assert.ok(!Object.hasOwn(asyncRow, 'achievement_no'));
  assert.ok(!Object.hasOwn(legacyRow, 'achievement_no'));
});

test('database defaults number new individual and group reports with the canonical sequence', () => {
  const achievementColumn = schemaSource.match(/"achievement_no" "text" DEFAULT ([^\n]+)/)?.[1];
  const groupInsertColumns = groupReportSource.match(
    /INSERT INTO public\.achievements\s*\(([\s\S]*?)\)\s*VALUES/
  )?.[1];

  assert.match(achievementColumn || '', /public"\."achievement_no_seq/);
  assert.ok(groupInsertColumns, 'group-report INSERT column list should exist');
  assert.doesNotMatch(groupInsertColumns, /\bachievement_no\b/);
});

test('sequence synchronization is repeatable, monotonic, and serializes inserts', () => {
  assert.match(sequenceMigrationSource, /LOCK TABLE public\.achievements IN ACCESS EXCLUSIVE MODE/);
  assert.match(sequenceMigrationSource, /v_max > v_last OR \(v_max = v_last AND NOT v_is_called\)/);
  assert.match(sequenceMigrationSource, /setval\([\s\S]*?'public\.achievement_no_seq'/);
  assert.match(sequenceMigrationSource, /SELECT public\.sync_achievement_no_seq\(\)/);
  assert.match(sequenceMigrationSource, /REVOKE ALL ON FUNCTION public\.sync_achievement_no_seq\(\) FROM PUBLIC/);
  assert.doesNotMatch(sequenceMigrationSource, /ALTER\s+SEQUENCE[\s\S]*?RESTART|RESTART\s+WITH/i);
  assert.match(schemaSource, /ADD CONSTRAINT "achievements_achievement_no_key" UNIQUE \("achievement_no"\)/);
});

test('duplicate-report inserts omit the number and read it from the stored row', () => {
  const duplicateFlow = messageManagementSource.slice(
    messageManagementSource.indexOf('async function dupliziereMeldung'),
    messageManagementSource.indexOf('// ═══ UX-VERBESSERUNGEN')
  );

  assert.match(duplicateFlow, /\.select\('id, achievement_no'\)/);
  assert.match(duplicateFlow, /if \(!neu\?\.achievement_no\)/);
  assert.doesNotMatch(duplicateFlow, /achievement_no\s*:/);
});

test('insert errors propagate and missing returned numbers are not reported as success', async () => {
  const failed = createBackendContext({
    insertError: {
      code: '23505',
      message: 'duplicate key value violates unique constraint "achievements_achievement_no_key"'
    }
  });
  await assert.rejects(
    vm.runInContext('DB.erstelleErfolg(input)', Object.assign(failed.context, {
      input: achievement()
    })),
    /achievements_achievement_no_key/
  );
  assert.equal(failed.calls.filter(call => call.table === 'achievements').length, 1);

  const missingNumber = createBackendContext({ omitReturnedNumber: true });
  await assert.rejects(
    vm.runInContext('DB.erstelleErfolg(input)', Object.assign(missingNumber.context, {
      input: achievement()
    })),
    /keine Meldungsnummer zurückgegeben/
  );
});
