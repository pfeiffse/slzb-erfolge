import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';

const matcherSource = await readFile(
  new URL('../../slzb-v3/features/events/lenex-matcher.js', import.meta.url),
  'utf8'
);

test('existing LENEX matcher loads profile identity fields directly and preserves matching', async () => {
  const profiles = [
    {
      id: 'profile-lenex-id',
      name: 'Existing Profile',
      vorname: 'Alice',
      nachname: 'Profile',
      sportart: 'Schwimmen',
      birth_year: 2011,
      club: 'Wasserfreunde',
      external_ids: { lenex_athlete_id: 'LENEX-101' },
      name_aliases: [],
      aktiv: true
    },
    {
      id: 'profile-alias',
      name: 'Maria Beispiel',
      vorname: 'Maria',
      nachname: 'Beispiel',
      sportart: 'Schwimmen',
      birth_year: 2012,
      club: 'Delfin Club',
      external_ids: {},
      name_aliases: ['Maria Muster'],
      aktiv: true
    }
  ];
  let selectedColumns = '';
  let rpcCalls = 0;
  const query = {
    select(columns) {
      selectedColumns = columns;
      return this;
    },
    eq() {
      return this;
    },
    ilike() {
      return this;
    },
    async order() {
      return { data: profiles, error: null };
    }
  };
  const context = vm.createContext({
    Backend: {
      client: {
        from(table) {
          assert.equal(table, 'athleten_profile');
          return query;
        },
        rpc() {
          rpcCalls += 1;
          throw new Error('The established LENEX path must not require a new RPC.');
        }
      }
    }
  });
  vm.runInContext(matcherSource, context);

  const result = await context.lenexMatchProfiles({
    individualResults: [
      {
        athlete: {
          athleteId: 'LENEX-101',
          firstname: 'Unbekannt',
          lastname: 'Import'
        }
      },
      {
        athlete: {
          athleteId: 'LENEX-202',
          firstname: 'Maria',
          lastname: 'Muster',
          birthdate: '2012-04-03',
          clubName: 'Delfin Club'
        }
      }
    ],
    relayResults: []
  });

  assert.equal(
    selectedColumns,
    'id,name,vorname,nachname,sportart,birth_year,club,external_ids,name_aliases,aktiv'
  );
  assert.equal(rpcCalls, 0);
  assert.equal(result.counts.secure, 2);
  assert.equal(
    result.matchByAthleteId.get('LENEX-101').best.profile.id,
    'profile-lenex-id'
  );
  assert.ok(
    result.matchByAthleteId.get('LENEX-101').best.reasons.includes('LENEX-ID')
  );
  assert.equal(
    result.matchByAthleteId.get('LENEX-202').best.profile.id,
    'profile-alias'
  );
  assert.ok(
    result.matchByAthleteId.get('LENEX-202').best.reasons.includes('Geburtsjahr')
  );
  assert.equal(result.relevantIndividualResults.length, 2);
});
