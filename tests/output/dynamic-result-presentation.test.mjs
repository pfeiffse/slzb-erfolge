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

test('presentation model rejects mismatched IDs, team results and non-monitor outputs', () => {
  assert.throws(
    () => createDynamicResultPresentationModel(result, competition, { ...athlete, id: 'profile-2' }, output),
    /Einzelergebnis/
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
    /Einzelergebnis/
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
