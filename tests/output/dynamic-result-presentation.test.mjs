import assert from 'node:assert/strict';
import test from 'node:test';
import { createDynamicResultPresentationModel } from '../../slzb-v3/features/output/dynamic-result-presentation.js';

const output = {
  width: 1920,
  height: 1080,
  dataUrl: 'data:image/png;base64,fixture'
};
const competition = { id: 'event-1', name: 'Berliner Meisterschaften', location: 'Berlin' };
const athlete = {
  id: 'profile-1',
  name: 'Ada Beispiel',
  sportart: 'Schwimmen',
  klasse: 'U18',
  kader: 'Landeskader'
};
const result = {
  id: 'result-1',
  competition: { id: 'event-1' },
  resultType: 'individual',
  discipline: '100 m Freistil',
  category: 'U18',
  round: 'Finale',
  placement: 1,
  medal: 'Gold',
  value: { text: '58,42 s', number: 58.42, unit: 's' },
  sportingStatus: 'OK',
  participants: [{
    profileId: 'profile-1',
    name: 'Ada Beispiel',
    role: 'athlete',
    isReserve: false
  }]
};

test('presentation model retains canonical result and profile IDs and orders monitor scenes', () => {
  const model = createDynamicResultPresentationModel(
    result,
    competition,
    athlete,
    output
  );

  assert.equal(model.resultId, 'result-1');
  assert.equal(model.competitionId, 'event-1');
  assert.equal(model.profileId, 'profile-1');
  assert.equal(model.result.placement, 1);
  assert.equal(model.result.performance, '58,42 s');
  assert.equal(model.motionEnabled, true);
  assert.equal(model.athleteOutput.dataUrl, output.dataUrl);
  assert.deepEqual(result, {
    id: 'result-1',
    competition: { id: 'event-1' },
    resultType: 'individual',
    discipline: '100 m Freistil',
    category: 'U18',
    round: 'Finale',
    placement: 1,
    medal: 'Gold',
    value: { text: '58,42 s', number: 58.42, unit: 's' },
    sportingStatus: 'OK',
    participants: [{
      profileId: 'profile-1',
      name: 'Ada Beispiel',
      role: 'athlete',
      isReserve: false
    }]
  });
});

test('presentation model reports each invalid result assignment without exposing profile IDs', () => {
  const invalidCases = [
    [{ ...result, resultType: 'relay' }, /100 m Freistil.*keine eindeutig individuelle Wertung/],
    [{ ...result, participants: [] }, /100 m Freistil.*genau eine beteiligte Person/],
    [{ ...result, participants: [result.participants[0], result.participants[0]] }, /100 m Freistil.*genau eine beteiligte Person/],
    [{ ...result, participants: [{ ...result.participants[0], profileId: '' }] }, /100 m Freistil.*keinem Athletenprofil/],
    [{ ...result, participants: [{ ...result.participants[0], profileId: 'profile-2' }] }, /100 m Freistil.*gehört nicht zum ausgewählten Athletenprofil/],
    [{ ...result, participants: [{ ...result.participants[0], isReserve: true }] }, /100 m Freistil.*Reserve/]
  ];

  for (const [invalidResult, expected] of invalidCases) {
    assert.throws(
      () => createDynamicResultPresentationModel(invalidResult, competition, athlete, output),
      error => {
        assert.match(error.message, expected);
        assert.doesNotMatch(error.message, /profile-[0-9]|Ada Beispiel/);
        return true;
      }
    );
  }
});

test('presentation model rejects mismatched event IDs and non-monitor outputs', () => {
  assert.throws(
    () => createDynamicResultPresentationModel(result, competition, { ...athlete, id: 'profile-2' }, output),
    /gehört nicht zum ausgewählten Athletenprofil/
  );
  assert.throws(
    () => createDynamicResultPresentationModel(result, { ...competition, id: 'event-2' }, athlete, output),
    /ausgewählten Veranstaltung/
  );
  assert.throws(
    () => createDynamicResultPresentationModel(
      { ...result, resultType: 'relay' },
      competition,
      athlete,
      output
    ),
    /keine eindeutig individuelle Wertung/
  );
  assert.throws(
    () => createDynamicResultPresentationModel(result, competition, athlete, {
      ...output,
      width: 1080
    }),
    /Monitorformat/
  );
});

test('presentation model uses canonical numeric performance when no text value exists', () => {
  const model = createDynamicResultPresentationModel({
    ...result,
    value: { text: '', number: 0, unit: 'Punkte' }
  }, competition, athlete, output, { motionEnabled: false });

  assert.equal(model.result.performance, '0 Punkte');
  assert.equal(model.motionEnabled, false);
});

test('presentation models retain two and three distinct results for the same athlete', () => {
  const additional = [
    { ...result, id: 'result-2', discipline: '200 m Freistil', placement: 2, medal: 'Silber',
      value: { text: '2:04,10 min', number: 124.1, unit: 'min' } },
    { ...result, id: 'result-3', discipline: '400 m Freistil', placement: 3, medal: 'Bronze',
      value: { text: '4:21,55 min', number: 261.55, unit: 'min' } }
  ];
  const models = [result, ...additional].map(item =>
    createDynamicResultPresentationModel(item, competition, athlete, output)
  );

  assert.deepEqual(models.map(model => model.resultId), ['result-1', 'result-2', 'result-3']);
  assert.deepEqual(models.map(model => model.result.placement), [1, 2, 3]);
  assert.ok(models.every(model => model.profileId === 'profile-1'));
});

test('presentation model accepts an identified individual multi-event result', () => {
  const model = createDynamicResultPresentationModel({
    ...result,
    id: 'combined-result',
    discipline: 'Mehrkampf 500m/1500m/1000m/3000m',
    value: { text: '170,228', number: 170.228, unit: '' }
  }, competition, athlete, output);

  assert.equal(model.resultId, 'combined-result');
  assert.equal(model.result.discipline, 'Mehrkampf 500m/1500m/1000m/3000m');
  assert.equal(model.result.performance, '170,228');
});

test('combined ranking is one individual result with its existing components and total', () => {
  const combined = {
    ...result, id: 'combined-1', resultType: 'ranking', family: 'combined',
    resultTitle: 'Mehrkampf', discipline: '', components: ['500 m', '1500 m', '1000 m', '3000 m'],
    placement: 2, value: { text: '170,228', number: 170.228, unit: '' }
  };
  const models = [result, combined, { ...combined, id: 'combined-2' }].map(item =>
    createDynamicResultPresentationModel(item, competition, athlete, output)
  );
  assert.deepEqual(models.map(model => model.resultId), ['result-1', 'combined-1', 'combined-2']);
  assert.equal(models[1].result.discipline, 'Mehrkampf · 500 m / 1500 m / 1000 m / 3000 m');
  assert.equal(models[1].result.performance, '170,228');
  assert.equal(models[1].result.placement, 2);
  assert.equal(createDynamicResultPresentationModel({
    ...combined, family: 'ranking', discipline: 'Mehrkampf 1500 m',
    resultTitle: '', components: ['500 m', '1500 m']
  }, competition, athlete, output).result.discipline, 'Mehrkampf 1500 m · 500 m');
});

test('combined results do not relax identity, team, relay or reserve validation', () => {
  const combined = { ...result, resultType: 'ranking', family: 'combined' };
  const invalid = [
    { ...combined, id: '' },
    { ...combined, resultType: 'team' },
    { ...combined, resultType: 'relay' },
    { ...combined, resultType: 'summary' },
    { ...combined, family: 'ranking' },
    { ...combined, family: 'team-relay' },
    { ...combined, sourceTeamId: 'team-1' },
    { ...combined, participants: [...combined.participants, combined.participants[0]] },
    { ...combined, participants: [{ ...combined.participants[0], profileId: '' }] },
    { ...combined, participants: [{ ...combined.participants[0], profileId: 'profile-2' }] },
    { ...combined, participants: [{ ...combined.participants[0], role: 'team_member' }] },
    { ...combined, participants: [{ ...combined.participants[0], isReserve: true }] },
    { ...combined, directProfileId: 'profile-2' },
    { ...combined, competition: { id: 'event-2' } }
  ];
  for (const item of invalid) {
    assert.throws(() => createDynamicResultPresentationModel(item, competition, athlete, output),
      error => !/profile-[0-9]/.test(error.message));
  }
});
