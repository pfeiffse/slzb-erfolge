import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.ausgabeSzenenSteuerung = require('../../slzb-v3/features/athletes/athlete-renderers.js').ausgabeSzenenSteuerung;
require('../../slzb-v3/features/events/competition-result-view-model.js');
require('../../slzb-v3/features/output/dynamic-result-presentation.js');
const podium = require('../../slzb-v3/features/output/podium-output.js');
const {
  SPORTS_STORY_FORMATS,
  SPORTS_STORY_LABELS,
  sportsStoryInitialSelection,
  createSportsStoryViewModel,
  createSportsStoryScreenHtml,
  createSportsStoryPrintHtml,
  paginateStoryResults,
  sportsStoryOriginalEntity,
  sportsStoryApprovedMediaViewModel,
  sportsStoryDynamicPresentations,
  sportsStorySelectedDynamicManifest
} = require('../../slzb-v3/features/output/sports-story-output.js');

const competition = {
  id: 'event-1',
  name: 'Berliner Meisterschaft',
  location: 'Berlin',
  starts_on: '2026-12-10',
  ends_on: '2026-12-11'
};

function result(id, options = {}) {
  const participants = options.participants || [{
    athlete_profile_id: options.profileId || `profile-${id}`,
    participant_role: 'athlete',
    position: 1,
    is_reserve: false,
    profile: {
      id: options.profileId || `profile-${id}`,
      name: options.name || `Person ${id}`,
      bild_url: options.photo || null
    }
  }];
  return {
    id,
    competition_id: options.competitionId || competition.id,
    athlete_profile_id: options.directProfileId || null,
    result_type: options.resultType || (participants.length > 1 ? 'relay' : 'individual'),
    discipline: options.discipline || '100 m',
    round: options.round || 'Finale',
    placement: options.placement ?? 1,
    medal: options.medal || null,
    result_text: options.resultText ?? '12,34 s',
    result_value: options.resultValue ?? null,
    result_unit: options.resultUnit || '',
    status: options.publicationStatus || 'bestaetigt',
    source_data: {
      _import: {
        category: options.category || 'U18',
        result_status: options.sportingStatus || 'OK'
      }
    },
    participants
  };
}

test('broadcast context selects results by stable IDs and never by duplicate names', () => {
  const options = [
    { id: 'result-one', result: { participants: [{ profileId: 'profile-one', name: 'Alex' }] } },
    { id: 'result-two', result: { participants: [{ profileId: 'profile-two', name: 'Alex' }] } }
  ];

  assert.deepEqual(
    sportsStoryInitialSelection(options, 'single-result', {
      resultId: 'result-two',
      profileId: 'profile-two'
    }),
    {
      storyType: 'single-result',
      profileId: 'profile-two',
      resultIds: ['result-two']
    }
  );
  assert.throws(
    () => sportsStoryInitialSelection(options, 'single-result', {
      resultId: 'missing-result'
    }),
    /nicht mehr verfügbar/
  );
  assert.throws(
    () => sportsStoryInitialSelection(options, 'single-result', {
      resultId: 'result-one',
      profileId: 'profile-two'
    }),
    /gehört nicht zum gewählten Sportlerprofil/
  );
});

function definition(storyType, resultIds, overrides = {}) {
  return {
    storyType,
    resultIds,
    profileId: overrides.profileId || null,
    format: overrides.format || 'screen-16x9',
    media: overrides.media || { mode: 'auto' },
    motion: overrides.motion || { enabled: false }
  };
}

const eventResults = [
  result('r1', { profileId: 'p1', directProfileId: 'p1', name: 'Alex Strongfield' }),
  result('r2', { profileId: 'p1', name: 'Alex Strongfield', discipline: '200 m' }),
  result('r3', { profileId: 'p2', name: 'Jordan Strongfield', placement: 2 })
];

test('original entity assigns each multi-result discipline to its own placement and performance', () => {
  const rows = [
    result('1000m', {
      profileId: 'p1',
      name: 'Helena Unterdörfel',
      discipline: '1000 m',
      placement: 1,
      resultText: ''
    }),
    result('mehrkampf', {
      profileId: 'p1',
      name: 'Helena Unterdörfel',
      discipline: 'Mehrkampf 500m/1500m/1000m/3000m',
      placement: 2,
      resultText: '170,228'
    }),
    result('3000m', {
      profileId: 'p1',
      name: 'Helena Unterdörfel',
      discipline: '3000 m',
      placement: 3,
      resultText: '4:56,78 min'
    }),
    result('long-discipline', {
      profileId: 'p1',
      name: 'Helena Unterdörfel',
      discipline: 'Individueller Mehrkampf mit langer Disziplinbezeichnung',
      placement: 4,
      resultText: '184,275'
    })
  ];
  const event = {
    ...competition,
    participants: [{ id: 'p1', name: 'Helena Unterdörfel', sportart: 'Eisschnelllauf' }]
  };
  const expectedLines = [
    '1000 m · 1. Platz',
    'Mehrkampf 500m/1500m/1000m/3000m · 2. Platz · 170,228',
    '3000 m · 3. Platz · 4:56,78 min',
    'Individueller Mehrkampf mit langer Disziplinbezeichnung · 4. Platz · 184,275'
  ];

  for (let count = 1; count <= rows.length; count += 1) {
    const story = createSportsStoryViewModel(
      definition('athlete-selected-results', rows.slice(0, count).map(row => row.id), {
        profileId: 'p1'
      }),
      rows,
      event
    );
    const entity = sportsStoryOriginalEntity(story);
    assert.equal(entity.sportartText, 'Eisschnelllauf');
    assert.equal(
      entity.ergebnisText,
      count === 1 ? '1. Platz' : expectedLines.slice(0, count).join(' | ')
    );
  }
});

test('multi-result entity omits missing fields without inventing labels or separators', () => {
  const entity = sportsStoryOriginalEntity({
    results: [
      { discipline: '', placement: null, resultText: 'stored performance' },
      { discipline: '1000 m', placement: null, resultText: '' },
      { discipline: '500 m', placement: 3, resultText: '' }
    ]
  });

  assert.equal(entity.ergebnisText, 'stored performance | 1000 m | 500 m · 3. Platz');
});

test('athlete monitor presentation accepts one result and multiple results', () => {
  const story = createSportsStoryViewModel(
    definition('athlete-selected-results', ['r1'], { profileId: 'p1', format: 'screen-16x9' }),
    eventResults,
    competition
  );
  assert.deepEqual(story.resultIds, ['r1']);
  const multi = createSportsStoryViewModel(
    definition('athlete-selected-results', ['r1', 'r2', 'r1'], { profileId: 'p1', format: 'screen-16x9' }),
    eventResults,
    competition
  );
  assert.deepEqual(multi.resultIds, ['r1', 'r2']);
  assert.equal(multi.results.length, 2);
});

test('dynamic team and relay stories retain canonical result IDs and stored member order', () => {
  const members = [
    { athlete_profile_id: 'p2', participant_role: 'Startläufer', position: 1, profile: { id: 'p2', name: 'Zoe Zweite' } },
    { athlete_profile_id: 'p1', participant_role: 'Schlussläufer', position: 2, profile: { id: 'p1', name: 'Alex Erste' } }
  ];
  const rows = [
    { ...result('team-result', { resultType: 'team', participants: members }), title: 'SLZB Team' },
    { ...result('relay-result', { resultType: 'relay', participants: members }), title: '4 × 100 m Staffel' }
  ];

  for (const [storyType, resultId, label] of [
    ['team-result', 'team-result', 'SLZB Team'],
    ['relay-result', 'relay-result', '4 × 100 m Staffel']
  ]) {
    const story = createSportsStoryViewModel(
      definition(storyType, [resultId]),
      rows,
      competition
    );
    assert.deepEqual(story.resultIds, [resultId]);
    assert.equal(story.results[0].teamName, label);
    assert.deepEqual(
      story.results[0].participants.map(person => [person.profileId, person.name, person.position]),
      [['p2', 'Zoe Zweite', 1], ['p1', 'Alex Erste', 2]]
    );
  }

  assert.throws(
    () => createSportsStoryViewModel(definition('team-result', ['relay-result']), rows, competition),
    /kanonisches Mannschaftsergebnis/
  );
  assert.throws(
    () => createSportsStoryViewModel(definition('relay-result', ['team-result']), rows, competition),
    /kanonisches Staffelergebnis/
  );
});

test('single, athlete and selected-event stories use neutral labels and canonical IDs', () => {
  const single = createSportsStoryViewModel(
    definition('single-result', ['r1']),
    eventResults,
    competition
  );
  const athlete = createSportsStoryViewModel(
    definition('athlete-selected-results', ['r1', 'r2'], { profileId: 'p1' }),
    eventResults,
    competition
  );
  const selectedEvent = createSportsStoryViewModel(
    definition('selected-event-results', ['r1', 'r3']),
    eventResults,
    competition
  );

  assert.equal(single.family, 'sports-story');
  assert.equal(single.storyLabel, 'Ergebnis');
  assert.deepEqual(single.resultIds, ['r1']);
  assert.equal(athlete.storyLabel, 'Ausgewählte Ergebnisse');
  assert.equal(athlete.profileId, 'p1');
  assert.deepEqual(athlete.resultIds, ['r1', 'r2']);
  assert.equal(selectedEvent.storyLabel, 'Ausgewählte SLZB-Ergebnisse');
  assert.deepEqual(selectedEvent.resultIds, ['r1', 'r3']);
  for (const model of [single, athlete, selectedEvent]) {
    assert.doesNotMatch(model.storyLabel, /alle|gesamt|vollständig|Meisterschaft/i);
    assert.equal(model.competition.id, competition.id);
  }
  assert.deepEqual(SPORTS_STORY_LABELS, {
    'single-result': 'Ergebnis',
    'athlete-selected-results': 'Ausgewählte Ergebnisse',
    'selected-event-results': 'Ausgewählte SLZB-Ergebnisse',
    'team-result': 'Mannschaftsergebnis',
    'relay-result': 'Staffelergebnis'
  });
});

test('result IDs deduplicate repeated direct and participant paths without merging names', () => {
  const duplicate = result('same-result', {
    profileId: 'p1',
    directProfileId: 'p1',
    name: 'Alex Strongfield'
  });
  const otherSameName = result('other-result', {
    profileId: 'p2',
    name: 'Alex Strongfield',
    discipline: '200 m'
  });
  const model = createSportsStoryViewModel(
    definition('selected-event-results', ['same-result', 'same-result', 'other-result']),
    [duplicate, { ...duplicate }, otherSameName],
    competition
  );
  assert.deepEqual(model.resultIds, ['same-result', 'other-result']);

  const identicalDuplicate = createSportsStoryViewModel(
    definition('single-result', ['same-result']),
    [duplicate, { ...duplicate }],
    competition
  );
  assert.deepEqual(identicalDuplicate.resultIds, ['same-result']);
  assert.equal(identicalDuplicate.results.length, 1);

  const conflictingCategory = result('same-result', {
    profileId: 'p1',
    directProfileId: 'p1',
    name: 'Alex Strongfield',
    category: 'U20'
  });
  assert.throws(
    () => createSportsStoryViewModel(
      definition('single-result', ['same-result']),
      [duplicate, conflictingCategory],
      competition
    ),
    /Ergebnis-ID same-result sind widersprüchlich/
  );

  assert.throws(
    () => createSportsStoryViewModel(
      definition('athlete-selected-results', ['same-result', 'other-result'], { profileId: 'p1' }),
      [duplicate, otherSameName],
      competition
    ),
    /dieselbe identifizierte Person/
  );
  assert.throws(
    () => createSportsStoryViewModel(
      definition('selected-event-results', ['same-result', 'same-result']),
      [duplicate, result('same-result', { profileId: 'p2', name: 'Different person' })],
      competition
    ),
    /widersprüchlich/
  );
});

test('athlete identity uses canonical IDs and fills only a missing single-participant assignment', () => {
  const direct = result('direct', {
    directProfileId: 'p1',
    name: 'Shared Name'
  });
  direct.participants = [{
    athlete_profile_id: null,
    participant_role: 'athlete',
    position: 1,
    is_reserve: false,
    profile: { name: 'Shared Name' }
  }];
  const participant = result('participant', {
    profileId: 'p1',
    name: 'Shared Name',
    discipline: '200 m'
  });
  const model = createSportsStoryViewModel(
    definition('athlete-selected-results', ['direct', 'participant'], { profileId: 'p1' }),
    [direct, participant],
    competition
  );
  assert.deepEqual(model.resultIds, ['direct', 'participant']);
  assert.equal(model.results[0].participants[0].profileId, 'p1');

  const conflicting = result('conflicting', {
    profileId: 'p2',
    directProfileId: 'p1',
    name: 'Shared Name'
  });
  assert.throws(
    () => createSportsStoryViewModel(
      definition('athlete-selected-results', ['conflicting'], { profileId: 'p1' }),
      [conflicting],
      competition
    ),
    /dieselbe identifizierte Person/
  );
});

test('selected results must belong to the exact event ID', () => {
  const otherEvent = result('elsewhere', {
    competitionId: 'event-2',
    profileId: 'p2',
    name: 'Jordan Strongfield'
  });
  assert.throws(
    () => createSportsStoryViewModel(
      definition('selected-event-results', ['r1', 'elsewhere']),
      [eventResults[0], otherEvent],
      competition
    ),
    /gewählten Veranstaltung/
  );
  assert.throws(
    () => createSportsStoryViewModel(
      definition('single-result', ['no-event']),
      [{ ...eventResults[0], id: 'no-event', competition_id: null }],
      competition
    ),
    /gewählten Veranstaltung/
  );
});

test('team and relay members preserve order, roles, positions and reserve markers', () => {
  const relay = result('relay', {
    resultType: 'relay',
    placement: 2,
    participants: [
      {
        athlete_profile_id: 'p2',
        participant_role: 'Schlussläufer',
        position: 2,
        is_reserve: true,
        profile: { id: 'p2', name: 'Relay Member B' }
      },
      {
        athlete_profile_id: 'p1',
        participant_role: 'Startläufer',
        position: 1,
        is_reserve: false,
        profile: { id: 'p1', name: 'Relay Member A' }
      }
    ]
  });
  const model = createSportsStoryViewModel(
    definition('single-result', ['relay']),
    [relay],
    competition
  );
  assert.equal(model.results[0].isTeam, true);
  assert.deepEqual(model.results[0].participants.map(person => ({
    name: person.name,
    role: person.role,
    position: person.position,
    isReserve: person.isReserve
  })), [
    { name: 'Relay Member A', role: 'Startläufer', position: 1, isReserve: false },
    { name: 'Relay Member B', role: 'Schlussläufer', position: 2, isReserve: true }
  ]);
  const html = createSportsStoryPrintHtml(model);
  assert.match(html, /Startläufer/);
  assert.match(html, /Position 2 · Schlussläufer · Reserve/);
  assert.match(html, /Team \/ Staffel/);
});

test('A3 team members keep canonical order, separators and complete long names', () => {
  const names = [
    'Katherine Champion With A Deliberately Long Relay Name',
    'Alexandria Strongfield With Another Long Relay Name',
    'Maximilian Independent With One More Long Relay Name'
  ];
  const relay = result('a3-relay', {
    resultType: 'relay',
    participants: [
      {
        athlete_profile_id: 'p3',
        participant_role: 'Schlussläufer',
        position: 3,
        profile: { id: 'p3', name: names[2] }
      },
      {
        athlete_profile_id: 'p1',
        participant_role: 'Startläufer',
        position: 1,
        profile: { id: 'p1', name: names[0] }
      },
      {
        athlete_profile_id: 'p2',
        participant_role: 'Läufer',
        position: 2,
        profile: { id: 'p2', name: names[1] }
      }
    ]
  });
  const story = createSportsStoryViewModel(
    definition('single-result', ['a3-relay'], { format: 'print-a3-landscape' }),
    [relay],
    competition
  );
  const orderedNames = [names[0], names[1], names[2]];
  assert.deepEqual(story.results[0].participants.map(person => person.name), orderedNames);

  const html = createSportsStoryPrintHtml(story);
  const namesMarkup = html.match(/<div class="names">([\s\S]*?)<\/div>/)?.[1];
  assert.equal(namesMarkup, story.results[0].participants
    .map(person => `<span class="person">${person.name} · Position ${person.position} · ${person.role}</span>`)
    .join(' · '));
});

test('non-finishing result statuses suppress stale places and medals in story outputs', () => {
  for (const status of ['DNS', 'DNF', 'DSQ', 'WDR', 'ABORTED']) {
    const row = result(`status-${status}`, {
      sportingStatus: status,
      placement: 1,
      medal: 'Gold'
    });
    const model = createSportsStoryViewModel(
      definition('single-result', [row.id]),
      [row],
      competition
    );
    assert.equal(model.results[0].placement, null);
    assert.equal(model.results[0].medal, null);
    assert.equal(model.results[0].resultText, '12,34 s');
    assert.match(createSportsStoryPrintHtml(model), new RegExp(status));
    const screenHtml = createSportsStoryScreenHtml(model);
    assert.match(screenHtml, new RegExp(status));
    assert.doesNotMatch(screenHtml, /1\. Platz|Gold/);
  }

  for (const [placement, medal] of [[1, 'Gold'], [2, 'Silber'], [3, 'Bronze']]) {
    const row = result(`regular-place-${placement}`, { placement, medal });
    const model = createSportsStoryViewModel(
      definition('single-result', [row.id]),
      [row],
      competition
    );
    assert.equal(model.results[0].placement, placement);
    assert.equal(model.results[0].medal, medal);
  }

  const missingStatus = {
    ...result('missing-status', { placement: 1, medal: 'Gold' }),
    source_data: { _import: { category: 'U18' } }
  };
  const missingStatusModel = createSportsStoryViewModel(
    definition('single-result', [missingStatus.id]),
    [missingStatus],
    competition
  );
  assert.equal(missingStatusModel.results[0].sportingStatus, 'OK');
  assert.equal(missingStatusModel.results[0].placement, 1);
  assert.equal(missingStatusModel.results[0].medal, 'Gold');
});

test('only explicitly approved profile media enters the story model', async () => {
  const original = globalThis.podiumApprovedProfileMedia;
  const seen = [];
  globalThis.podiumApprovedProfileMedia = async (base, config, channel, event) => {
    seen.push({ ids: base.resultIds, mode: config.media.mode, channel, eventId: event.id });
    return { p1: 'data:image/png;base64,UE5H' };
  };
  const competitionWithResults = { ...competition, results: eventResults };
  try {
    const config = definition('single-result', ['r1'], { format: 'feed-4x5' });
    const base = createSportsStoryViewModel(config, eventResults, competition);
    const approved = await sportsStoryApprovedMediaViewModel(
      base, config, competitionWithResults, config.format
    );
    assert.deepEqual(seen, [{
      ids: ['r1'],
      mode: 'auto',
      channel: 'social',
      eventId: competition.id
    }]);
    assert.equal(approved.results[0].participants[0].profileMedia, 'data:image/png;base64,UE5H');

    const print = definition('single-result', ['r1'], {
      format: 'print-a3-landscape'
    });
    await sportsStoryApprovedMediaViewModel(
      createSportsStoryViewModel(print, eventResults, competition),
      print,
      competitionWithResults,
      print.format
    );
    assert.equal(seen[1].channel, 'print');

    const without = definition('single-result', ['r1'], {
      format: 'screen-16x9',
      media: { mode: 'none' }
    });
    const noMedia = await sportsStoryApprovedMediaViewModel(
      createSportsStoryViewModel(without, eventResults, competition),
      without,
      competitionWithResults,
      without.format
    );
    assert.equal(noMedia.results[0].participants[0].profileMedia, null);
    assert.equal(seen[2].mode, 'none');
    assert.equal(seen[2].channel, 'events');
  } finally {
    if (original === undefined) delete globalThis.podiumApprovedProfileMedia;
    else globalThis.podiumApprovedProfileMedia = original;
  }
});

test('dynamic presentations use each result profile’s approved photo and preserve its crop', async () => {
  const original = globalThis.broadcastErgebnisPresentationBauen;
  const calls = [];
  globalThis.broadcastErgebnisPresentationBauen = async (selection, photo, crop, motionEnabled) => {
    calls.push({ resultId: selection.result.id, photo, crop, motionEnabled });
    return {
      athleteOutput: {
        width: 1920,
        height: 1080,
        dataUrl: 'data:image/png;base64,UE5H'
      },
      athlete: { bild_url: photo?.url || '', image_crop: crop }
    };
  };
  const rows = [
    result('same-name-one', {
      profileId: 'p1',
      name: 'Alex Same',
      photo: 'https://unapproved.example/p1.jpg'
    }),
    result('same-name-two', {
      profileId: 'p2',
      name: 'Alex Same',
      photo: 'https://unapproved.example/p2.jpg'
    })
  ];
  const event = {
    ...competition,
    results: rows,
    participants: [
      { id: 'p1', name: 'Alex Same', bild_url: 'https://unapproved.example/p1.jpg' },
      { id: 'p2', name: 'Alex Same', bild_url: 'https://unapproved.example/p2.jpg' }
    ]
  };
  const story = createSportsStoryViewModel(
    definition('selected-event-results', ['same-name-one', 'same-name-two']),
    rows,
    event,
    {
      approvedProfileMediaById: {
        p1: 'data:image/png;base64,UE5HMQ==',
        p2: 'data:image/png;base64,UE5HMg=='
      },
      approvedEventMediaByResultId: {
        'same-name-one': {
          resultId: 'same-name-one',
          mediaId: 'event-photo',
          url: 'data:image/png;base64,RVZFTlQ='
        }
      }
    }
  );
  story.results[0].crop = { x: 0.2, y: 0.3, zoom: 1.4 };
  story.results[1].crop = { x: 0.8, y: 0.6, zoom: 1.7 };

  try {
    const presentations = await sportsStoryDynamicPresentations(story, event);
    assert.deepEqual(presentations.map(item => item.resultId), ['same-name-one', 'same-name-two']);
    assert.deepEqual(calls.map(call => call.photo), [
      { source: 'profile', profileId: 'p1', url: 'data:image/png;base64,UE5HMQ==' },
      { source: 'profile', profileId: 'p2', url: 'data:image/png;base64,UE5HMg==' }
    ]);
    assert.deepEqual(calls.map(call => call.crop), [
      { x: 0.2, y: 0.3, zoom: 1.4 },
      { x: 0.8, y: 0.6, zoom: 1.7 }
    ]);
    assert.deepEqual(presentations.map(item => item.athlete.bild_url), [
      'data:image/png;base64,UE5HMQ==',
      'data:image/png;base64,UE5HMg=='
    ]);
    assert.deepEqual(presentations.map(item => item.athlete.image_crop), [
      { x: 0.2, y: 0.3, zoom: 1.4 },
      { x: 0.8, y: 0.6, zoom: 1.7 }
    ]);
    assert.ok(calls.every(call => call.motionEnabled === false));
  } finally {
    if (original === undefined) delete globalThis.broadcastErgebnisPresentationBauen;
    else globalThis.broadcastErgebnisPresentationBauen = original;
  }
});

test('selected event manifests preserve interleaved results and stable profile IDs', async () => {
  const original = globalThis.broadcastErgebnisPresentationBauen;
  const calls = [];
  globalThis.broadcastErgebnisPresentationBauen = async (selection, photo, crop) => {
    calls.push({
      resultId: selection.result.id,
      profileId: photo?.profileId || null,
      photo: photo?.url || null,
      crop
    });
    return {
      athleteOutput: {
        width: 1920,
        height: 1080,
        dataUrl: 'data:image/png;base64,UE5H'
      },
      athlete: { bild_url: photo?.url || '', image_crop: crop }
    };
  };
  const rows = [
    result('selected-one', { profileId: 'p1', name: 'Helena Unterdörfel' }),
    result('selected-two', {
      profileId: 'p2',
      name: 'Alexandra Sauer',
      discipline: '500 m'
    }),
    result('selected-three', {
      profileId: 'p1',
      name: 'Helena Unterdörfel',
      discipline: 'Mehrkampf 500m/1500m/1000m/3000m'
    })
  ];
  const event = {
    ...competition,
    results: rows,
    participants: [
      { id: 'p1', name: 'Helena Unterdörfel', sportart: 'Eisschnelllauf' },
      { id: 'p2', name: 'Alexandra Sauer', sportart: 'Eisschnelllauf' }
    ]
  };
  const media = {
    p1: 'data:image/png;base64,UE5HMQ==',
    p2: 'data:image/png;base64,UE5HMg=='
  };
  try {
    const story = createSportsStoryViewModel(
      definition('selected-event-results', rows.map(row => row.id), {
        format: 'screen-16x9'
      }),
      rows,
      event,
      { approvedProfileMediaById: media }
    );
    story.results.forEach((item, index) => {
      item.crop = { x: 0.2 + index * 0.2, y: 0.3, zoom: 1 + index * 0.1 };
    });
    const manifest = await sportsStorySelectedDynamicManifest(story, event);

    assert.deepEqual(manifest.blocks.map(block => block.presentation.resultId), [
      'selected-one',
      'selected-two',
      'selected-three'
    ]);
    assert.deepEqual(manifest.blocks.map(block => block.presentation.profileId), [
      'p1',
      'p2',
      'p1'
    ]);
    assert.deepEqual(calls.map(call => [call.resultId, call.profileId, call.photo]), [
      ['selected-one', 'p1', media.p1],
      ['selected-two', 'p2', media.p2],
      ['selected-three', 'p1', media.p1]
    ]);
    assert.deepEqual(calls.map(call => call.crop), story.results.map(item => item.crop));
    assert.equal(manifest.blocks[2].presentation.result.discipline,
      'Mehrkampf 500m/1500m/1000m/3000m');
  } finally {
    if (original === undefined) delete globalThis.broadcastErgebnisPresentationBauen;
    else globalThis.broadcastErgebnisPresentationBauen = original;
  }
});

test('dynamic athlete stories retain their approved story profile photo', async () => {
  const original = globalThis.broadcastErgebnisPresentationBauen;
  const photos = [];
  globalThis.broadcastErgebnisPresentationBauen = async (_selection, photo, crop) => {
    photos.push({ photo, crop });
    return {
      athleteOutput: {
        width: 1920,
        height: 1080,
        dataUrl: 'data:image/png;base64,UE5H'
      },
      athlete: { bild_url: photo?.url || '', image_crop: crop }
    };
  };
  const row = result('athlete-result', {
    profileId: 'p1',
    name: 'Alex Same',
    photo: 'https://unapproved.example/profile.jpg'
  });
  const event = {
    ...competition,
    results: [row],
    participants: [{
      id: 'p1',
      name: 'Alex Same',
      bild_url: 'https://unapproved.example/profile.jpg'
    }]
  };

  try {
    const story = createSportsStoryViewModel(
      definition('athlete-selected-results', ['athlete-result'], { profileId: 'p1' }),
      [row],
      event,
      { approvedProfileMediaById: { p1: 'data:image/png;base64,UE5H' } }
    );
    story.results[0].crop = { x: 0.4, y: 0.6, zoom: 1.2 };
    const presentations = await sportsStoryDynamicPresentations(story, event);
    assert.deepEqual(photos, [{
      photo: { source: 'profile', profileId: 'p1', url: story.athlete.photo },
      crop: { x: 0.4, y: 0.6, zoom: 1.2 }
    }]);
    assert.equal(presentations[0].athlete.bild_url, story.athlete.photo);
  } finally {
    if (original === undefined) delete globalThis.broadcastErgebnisPresentationBauen;
    else globalThis.broadcastErgebnisPresentationBauen = original;
  }
});

test('dynamic presentations never use a raw profile URL when approved media is unavailable', async () => {
  const original = globalThis.broadcastErgebnisPresentationBauen;
  const photos = [];
  globalThis.broadcastErgebnisPresentationBauen = async (_selection, photo) => {
    photos.push(photo);
    return {
      athleteOutput: {
        width: 1920,
        height: 1080,
        dataUrl: 'data:image/png;base64,UE5H'
      },
      athlete: { bild_url: '', image_crop: { x: 0.5, y: 0.22, zoom: 1 } }
    };
  };
  const row = result('unapproved', {
    profileId: 'p1',
    photo: 'https://unapproved.example/profile.jpg'
  });
  const event = {
    ...competition,
    results: [row],
    participants: [{ id: 'p1', name: 'Person unapproved', bild_url: row.participants[0].profile.bild_url }]
  };

  try {
    const story = createSportsStoryViewModel(
      definition('single-result', ['unapproved']),
      [row],
      event
    );
    await sportsStoryDynamicPresentations(story, event);
    assert.deepEqual(photos, [null]);
  } finally {
    if (original === undefined) delete globalThis.broadcastErgebnisPresentationBauen;
    else globalThis.broadcastErgebnisPresentationBauen = original;
  }
});

test('result photos outrank profiles, while team stories never select individual portraits', () => {
  const person = createSportsStoryViewModel(
    definition('single-result', ['r1']),
    eventResults,
    competition,
    {
      approvedProfileMediaById: { p1: 'data:image/png;base64,PROF' },
      approvedEventMediaByResultId: {
        r1: { resultId: 'r1', mediaId: 'event-1', url: 'data:image/png;base64,EVNT' }
      }
    }
  );
  assert.deepEqual(person.results[0].selectedMedia, {
    resultId: 'r1',
    mediaId: 'event-1',
    url: 'data:image/png;base64,EVNT',
    source: 'event-result'
  });

  const relay = result('team-photo', {
    resultType: 'relay',
    participants: [
      {
        athlete_profile_id: 'p1',
        participant_role: 'athlete',
        position: 1,
        profile: { id: 'p1', name: 'Relay Member A', bild_url: 'private-a.jpg' }
      },
      {
        athlete_profile_id: 'p2',
        participant_role: 'athlete',
        position: 2,
        profile: { id: 'p2', name: 'Relay Member B', bild_url: 'private-b.jpg' }
      }
    ]
  });
  const team = createSportsStoryViewModel(
    definition('single-result', ['team-photo']),
    [relay],
    competition,
    { approvedProfileMediaById: { p1: 'private-a.jpg', p2: 'private-b.jpg' } }
  );
  assert.equal(team.results[0].selectedMedia, null);
});

test('a result photo that cannot be embedded falls back to the approved profile photo', async () => {
  const originalProfile = globalThis.podiumApprovedProfileMedia;
  const originalEvent = globalThis.podiumApprovedEventMediaByResultId;
  globalThis.podiumApprovedProfileMedia = async () => ({
    p1: 'data:image/png;base64,PROF'
  });
  globalThis.podiumApprovedEventMediaByResultId = async () => ({
    r1: {
      resultId: 'r1',
      mediaId: 'event-1',
      url: 'https://media.example/event/result.jpg'
    }
  });
  try {
    const config = definition('single-result', ['r1'], { format: 'feed-4x5' });
    const story = await sportsStoryApprovedMediaViewModel(
      createSportsStoryViewModel(config, eventResults, competition),
      config,
      { ...competition, results: eventResults },
      config.format
    );
    assert.deepEqual(story.results[0].selectedMedia, {
      profileId: 'p1',
      source: 'profile',
      url: 'data:image/png;base64,PROF'
    });
  } finally {
    if (originalProfile === undefined) delete globalThis.podiumApprovedProfileMedia;
    else globalThis.podiumApprovedProfileMedia = originalProfile;
    if (originalEvent === undefined) delete globalThis.podiumApprovedEventMediaByResultId;
    else globalThis.podiumApprovedEventMediaByResultId = originalEvent;
  }
});

test('A3 print embeds the existing SLZB header renderer output when available', () => {
  const originalDocument = globalThis.document;
  const originalHeader = globalThis.zeichneA3Header;
  let headerArgs;
  globalThis.document = {
    createElement: tag => {
      assert.equal(tag, 'canvas');
      return {
        getContext: () => ({}),
        toDataURL: () => 'data:image/png;base64,HEADER'
      };
    }
  };
  globalThis.zeichneA3Header = (context, width, event, transparent) => {
    headerArgs = { context: Boolean(context), width, event, transparent };
  };
  try {
    const story = createSportsStoryViewModel(
      definition('single-result', ['r1'], { format: 'print-a3-landscape' }),
      eventResults,
      competition
    );
    const html = createSportsStoryPrintHtml(story);
    assert.equal(headerArgs.width, 1587);
    assert.deepEqual(headerArgs.event, {
      sportartText: '100 m',
      datum: competition.starts_on,
      datumBis: competition.ends_on
    });
    assert.equal(headerArgs.transparent, true);
    assert.match(html, /class="a3-header-art" src="data:image\/png;base64,HEADER"/);
    assert.match(html, /class="header-event">Berliner Meisterschaft/);
    assert.match(html, /single-result \.story-grid\{display:block;flex:0 0 auto/);
    assert.match(html, /single-result \.story-result\{height:auto;min-height:0;display:flex/);
    assert.match(html, /single-result \.result-photo,\.single-result \.photo-fallback\{width:13cqh;height:13cqh/);
    assert.doesNotMatch(html, /grid-template-columns:55% 1fr/);
  } finally {
    if (originalDocument === undefined) delete globalThis.document;
    else globalThis.document = originalDocument;
    if (originalHeader === undefined) delete globalThis.zeichneA3Header;
    else globalThis.zeichneA3Header = originalHeader;
  }
});

test('A3 and social original entities preserve photo mode and stored crop metadata', () => {
  const story = createSportsStoryViewModel(
    definition('single-result', ['r1'], { format: 'feed-4x5' }),
    eventResults,
    competition,
    {
      approvedProfileMediaById: { p1: 'data:image/png;base64,UE5H' }
    }
  );
  story.results[0].crop = { x: 0.8, y: 0.2, zoom: 1.5 };
  const entity = sportsStoryOriginalEntity(story);
  assert.equal(entity.bilder[0].signedUrl, 'data:image/png;base64,UE5H');
  assert.deepEqual(entity.bilder[0].crop, { x: 0.8, y: 0.2, zoom: 1.5 });

  story.results[0].mediaSelection = 'none';
  const noPhoto = sportsStoryOriginalEntity(story);
  assert.deepEqual(noPhoto.bilder, []);
});

test('original A3 and Social entity keeps athlete sport separate from every selected discipline', () => {
  const athleteCompetition = {
    ...competition,
    participants: [{
      id: 'p1',
      name: 'Alexandra Sauer',
      sportart: 'Eisschnelllauf'
    }]
  };
  const singleStory = createSportsStoryViewModel(
    definition('single-result', ['r1'], { format: 'feed-4x5' }),
    eventResults,
    athleteCompetition
  );
  const singleEntity = sportsStoryOriginalEntity(singleStory);
  assert.equal(singleEntity.sportartText, 'Eisschnelllauf');
  assert.equal(singleEntity.disziplin, '100 m');

  const athleteStory = createSportsStoryViewModel(
    definition('athlete-selected-results', ['r1', 'r2'], {
      profileId: 'p1',
      format: 'print-a3-landscape'
    }),
    eventResults,
    {
      ...athleteCompetition,
      participants: [{
        id: 'p1',
        name: 'Alexandra Sauer',
        sportart: 'Eisschnelllauf'
      }]
    }
  );
  const athleteEntity = sportsStoryOriginalEntity(athleteStory);
  assert.equal(athleteEntity.sportartText, 'Eisschnelllauf');
  assert.equal(athleteEntity.disziplin, '100 m · 200 m');

  const noSportEntity = sportsStoryOriginalEntity(createSportsStoryViewModel(
    definition('single-result', ['r1'], { format: 'feed-4x5' }),
    eventResults,
    competition
  ));
  assert.equal(noSportEntity.sportartText, '');
  assert.equal(noSportEntity.disziplin, '100 m');

  const members = [
    {
      athlete_profile_id: 'team-p1',
      position: 1,
      profile: { id: 'team-p1', name: 'Teammitglied 1', sportart: 'Eisschnelllauf' }
    },
    {
      athlete_profile_id: 'team-p2',
      position: 2,
      profile: { id: 'team-p2', name: 'Teammitglied 2', sportart: 'Eisschnelllauf' }
    }
  ];
  for (const [storyType, resultType, discipline] of [
    ['team-result', 'team', 'Mannschaft'],
    ['relay-result', 'relay', 'Staffel']
  ]) {
    const teamResult = result(`original-${resultType}`, {
      resultType,
      participants: members,
      discipline
    });
    const teamStory = createSportsStoryViewModel(
      definition(storyType, [teamResult.id], { format: 'feed-4x5' }),
      [teamResult],
      competition
    );
    const teamEntity = sportsStoryOriginalEntity(teamStory);
    assert.equal(teamEntity.sportartText, 'Eisschnelllauf');
    assert.equal(teamEntity.disziplin, discipline);
    assert.deepEqual(teamEntity.beteiligte.map(person => person.anzeigename), [
      'Teammitglied 1',
      'Teammitglied 2'
    ]);
  }
});

test('A3 full-bleed pages retain approved photos, branding and result details across pagination', () => {
  const rows = Array.from({ length: 7 }, (_, index) => result(`a3-page-${index + 1}`, {
    profileId: `a3-profile-${index + 1}`,
    name: `Alexandria Strongfield ${index + 1}`,
    discipline: `${100 + index * 100} m`
  }));
  const story = createSportsStoryViewModel(
    definition('selected-event-results', rows.map(row => row.id), {
      format: 'print-a3-landscape'
    }),
    rows,
    competition,
    {
      approvedProfileMediaById: {
        'a3-profile-1': 'data:image/png;base64,UE5H'
      }
    }
  );
  const html = createSportsStoryPrintHtml(story);
  assert.equal((html.match(/<main class="story-sheet/g) || []).length, 2);
  assert.equal((html.match(/class="a3-header"/g) || []).length, 2);
  assert.equal((html.match(/class="footer"/g) || []).length, 2);
  assert.match(html, /class="sheet-photo crop-photo"[^>]+data-crop-src="data:image\/png;base64,UE5H"/);
  for (const row of rows) assert.ok(html.includes(row.participants[0].profile.name));
  assert.match(html, /#SLZBerlin/);
  assert.match(html, /rgba\(255,255,255,\.78\)/);
});

test('approved photos stay attached to profile IDs when different people share a name', async () => {
  const original = globalThis.podiumApprovedProfileMedia;
  globalThis.podiumApprovedProfileMedia = async () => ({
    p1: 'data:image/png;base64,UE5H',
    p2: 'data:image/png;base64,UE5HMg=='
  });
  const rows = [
    result('same-name-1', { profileId: 'p1', name: 'Alex Same' }),
    result('same-name-2', {
      profileId: 'p2',
      name: 'Alex Same',
      discipline: '200 m'
    })
  ];
  const event = { ...competition, results: rows };
  const config = definition('selected-event-results', rows.map(row => row.id), {
    format: 'screen-16x9'
  });
  try {
    const story = await sportsStoryApprovedMediaViewModel(
      createSportsStoryViewModel(config, rows, event),
      config,
      event,
      config.format
    );
    assert.deepEqual(story.results.map(item => item.participants[0].profileMedia), [
      'data:image/png;base64,UE5H',
      'data:image/png;base64,UE5HMg=='
    ]);
  } finally {
    if (original === undefined) delete globalThis.podiumApprovedProfileMedia;
    else globalThis.podiumApprovedProfileMedia = original;
  }
});

test('pagination is deterministic and preserves every result exactly once and in order', () => {
  for (const count of [1, 3, 4, 6, 10]) {
    const results = Array.from({ length: count }, (_, index) => ({
      id: `page-${count}-${index + 1}`,
      ordinal: index + 1
    }));
    for (const [format, dimensions] of Object.entries(SPORTS_STORY_FORMATS)) {
      const story = {
        format,
        resultIds: results.map(item => item.id),
        results
      };
      const pages = paginateStoryResults(story);
      const flattened = pages.flatMap(page => page.results.map(item => item.id));
      assert.deepEqual(flattened, story.resultIds, `${format}: ${count} results`);
      assert.equal(new Set(flattened).size, count);
      assert.ok(pages.every(page =>
        page.results.length > 0 && page.results.length <= dimensions.capacity
      ));
      assert.deepEqual(pages.map(page => [page.index, page.total]), pages.map((_, index) => [
        index + 1,
        Math.ceil(count / dimensions.capacity)
      ]));
    }
  }
});

test('pagination rejects empty, duplicate or inconsistent result IDs and leaves single stories intact', () => {
  assert.throws(() => paginateStoryResults({ format: 'feed-4x5', results: [] }), /Ergebnisse benötigt/);
  assert.throws(() => paginateStoryResults({
    format: 'feed-4x5',
    results: [{ id: 'same' }, { id: 'same' }]
  }), /fehlende oder doppelte Ergebnis-IDs/);
  assert.throws(() => paginateStoryResults({
    format: 'feed-4x5',
    resultIds: ['other'],
    results: [{ id: 'result' }]
  }), /stimmen nicht/);

  const single = createSportsStoryViewModel(
    definition('single-result', ['r1'], { format: 'feed-4x5' }),
    eventResults,
    competition
  );
  assert.deepEqual(paginateStoryResults(single).map(page => page.resultIds), [['r1']]);
});

test('more than three selected results are accepted and A3 output creates complete pages', () => {
  const rows = Array.from({ length: 10 }, (_, index) =>
    result(`overflow-${index}`, {
      profileId: 'p1',
      name: `Athlete ${index}`,
      discipline: `${100 + index} m`
    })
  );
  const story = createSportsStoryViewModel(
    definition('athlete-selected-results', rows.map(row => row.id), {
      profileId: 'p1',
      format: 'print-a3-landscape'
    }),
    rows,
    competition
  );
  assert.equal(story.results.length, 10);
  const html = createSportsStoryPrintHtml(story);
  assert.equal((html.match(/class="story-sheet"/g) || []).length, 2);
  assert.equal((html.match(/Seite [12] von 2/g) || []).length, 2);
  for (const row of rows) assert.ok(html.includes(`Athlete ${rows.indexOf(row)}`));
});

test('sports stories use broadcast dimensions and reduced-motion behavior', () => {
  const expectedFormats = {
    'feed-4x5': [1080, 1350],
    'screen-16x9': [1920, 1080],
    'screen-split': [1080, 1215],
    'reel-9x16': [1080, 1920],
    'print-a3-landscape': [420, 297]
  };
  for (const [format, dimensions] of Object.entries(expectedFormats)) {
    assert.deepEqual(
      [SPORTS_STORY_FORMATS[format].width, SPORTS_STORY_FORMATS[format].height],
      dimensions
    );
  }
  const model = createSportsStoryViewModel(
    definition('single-result', ['r1'], { motion: { enabled: false } }),
    eventResults,
    competition
  );
  const athlete = createSportsStoryViewModel(
    definition('athlete-selected-results', ['r1', 'r2'], {
      profileId: 'p1',
      motion: { enabled: false }
    }),
    eventResults,
    competition
  );
  const event = createSportsStoryViewModel(
    definition('selected-event-results', ['r1', 'r3'], {
      motion: { enabled: false }
    }),
    eventResults,
    competition
  );
  for (const story of [model, athlete, event]) {
    for (const format of Object.keys(expectedFormats)) {
      const variant = createSportsStoryViewModel(
        {
          ...definition(story.storyType, story.resultIds, {
            profileId: story.profileId,
            motion: { enabled: false }
          }),
          format
        },
        eventResults,
        competition
      );
      assert.deepEqual(variant.resultIds, story.resultIds);
    }
  }
  const html = createSportsStoryScreenHtml(model);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.match(html, /sportsStoryReferenceResultHtml\(result,data\.competition,image,result\.crop\)/);
  assert.doesNotMatch(html, /class="wipe-logo"|class="brand"/);
});

test('athlete reference layout uses only the selected canonical profile and results', () => {
  const event = {
    ...competition,
    participants: [
      { id: 'p1', name: 'Person Eins', sportart: 'Schwimmen', klasse: '11', kader: 'Landeskader' },
      { id: 'p2', name: 'Person Zwei', sportart: 'Radsport' }
    ]
  };
  const rows = [
    result('one', { profileId: 'p1', name: 'Person Eins', discipline: '100 m' }),
    result('two', { profileId: 'p1', name: 'Person Eins', discipline: '200 m' })
  ];
  const story = createSportsStoryViewModel(
    definition('athlete-selected-results', ['one', 'two'], { profileId: 'p1', format: 'screen-split' }),
    rows,
    event,
    { approvedProfileMediaById: { p1: 'data:image/png;base64,UE5H' } }
  );
  assert.deepEqual(story.athlete, {
    id: 'p1', name: 'Person Eins', sportart: 'Schwimmen', klasse: '11',
    kader: 'Landeskader', photo: 'data:image/png;base64,UE5H'
  });
  assert.deepEqual(story.resultIds, ['one', 'two']);
  const html = window.sportsStoryReferenceAthleteHtml(story.athlete, story.competition, story.results, story.athlete.photo);
  assert.match(html, /Schwimmen · 11 · Landeskader/);
  assert.match(html, /data-result-id="one"/);
  assert.match(html, /data-result-id="two"/);
  assert.doesNotMatch(html, /Person Zwei|Radsport/);
  const withoutPhoto = createSportsStoryViewModel(
    definition('athlete-selected-results', ['one', 'two'], {
      profileId: 'p1', format: 'screen-split', media: { mode: 'none' }
    }),
    rows,
    event,
    { approvedProfileMediaById: { p1: 'data:image/png;base64,UE5H' } }
  );
  assert.equal(withoutPhoto.athlete.photo, null);
});

test('shared reference result renderer preserves IDs, team members, crops and escaped values', () => {
  const html = window.sportsStoryReferenceResultHtml({
    id: 'team-1',
    discipline: '<Finale>',
    isTeam: true,
    participants: [{ name: 'Alex & Kim', role: 'athlete' }, { name: 'Sam', role: 'Reserve', isReserve: true }],
    resultText: '12,34 s',
    placement: 2
  }, competition, 'data:image/png;base64,UE5H', { x: .3, y: .2, zoom: 1.5 });
  assert.match(html, /data-result-id="team-1"/);
  assert.match(html, /&lt;Finale&gt;/);
  assert.match(html, /Alex &amp; Kim · Sam/);
  assert.match(html, /Sam · Reserve/);
  assert.match(html, /data-crop-x="0.3" data-crop-y="0.2" data-crop-zoom="1.5"/);
});

test('athlete reference results retain status, category and selected media', () => {
  const results = [
    { id: 'one', discipline: '100 m', category: 'U18', resultText: '12 s', medal: 'Gold', placement: 1,
      selectedMedia: { url: 'data:image/png;base64,QUJD' }, crop: { x: .3, y: .4, zoom: 1.5 } },
    { id: 'two', discipline: '200 m', sportingStatus: 'DNF', mediaSelection: 'none',
      selectedMedia: { url: 'data:image/png;base64,REVG' } }
  ];
  const html = window.sportsStoryReferenceAthleteHtml({ name: 'Alex' }, competition, results, null);
  assert.match(html, /100 m · U18 · 12 s · Gold · 1\. Platz/);
  assert.match(html, /200 m · DNF/);
  assert.match(html, /data-crop-src="data:image\/png;base64,QUJD" data-crop-x="0.3" data-crop-y="0.4" data-crop-zoom="1.5"/);
  assert.doesNotMatch(html, /REVG/);
});
