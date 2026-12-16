import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('../../slzb-v3/features/events/competition-result-view-model.js');
const podium = require('../../slzb-v3/features/output/podium-output.js');
const {
  SPORTS_STORY_FORMATS,
  SPORTS_STORY_ATHLETE_RENDERER_FORMATS,
  SPORTS_STORY_LABELS,
  sportsStoryInitialSelection,
  createSportsStoryViewModel,
  createSportsStoryScreenHtml,
  createSportsStoryScreenOutputHtml,
  renderSportsStoryAthletePages,
  createSportsStoryPrintHtml,
  paginateStoryResults,
  sportsStoryApprovedMediaViewModel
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
    'selected-event-results': 'Ausgewählte SLZB-Ergebnisse'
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

test('athlete identity is taken from direct and participant assignment, never from names', () => {
  const direct = result('direct', {
    profileId: 'unrelated',
    directProfileId: 'p1',
    name: 'Shared Name'
  });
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
  assert.throws(
    () => createSportsStoryViewModel(
      definition('athlete-selected-results', ['direct', 'participant'], { profileId: 'not-a-profile' }),
      [direct, participant],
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

test('DNS, DNF and DSQ never render as a place or medal', () => {
  for (const status of ['DNS', 'DNF', 'DSQ']) {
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
  }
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
    assert.equal(seen[1].mode, 'none');
    assert.equal(seen[1].channel, 'events');
  } finally {
    if (original === undefined) delete globalThis.podiumApprovedProfileMedia;
    else globalThis.podiumApprovedProfileMedia = original;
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

test('sports stories share all five PODIUM format dimensions and reduced-motion behavior', () => {
  const expectedFormats = {
    'feed-4x5': [1080, 1350],
    'screen-16x9': [1920, 1080],
    'screen-split': [960, 1080],
    'reel-9x16': [1080, 1920],
    'print-a3-landscape': [420, 297]
  };
  for (const [format, dimensions] of Object.entries(expectedFormats)) {
    assert.deepEqual(
      [SPORTS_STORY_FORMATS[format].width, SPORTS_STORY_FORMATS[format].height],
      [podium.PODIUM_FORMATS[format].width, podium.PODIUM_FORMATS[format].height]
    );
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
  assert.match(html, /motion-off/);
  assert.match(html, /staticScene\(\)/);
  assert.match(html, /dataset\.phase='selection'/);
  const branded = createSportsStoryScreenHtml(model, 'data:image/png;base64,UE5H');
  assert.match(branded, /class="brand-logo" src="data:image\/png;base64,UE5H"/);
  assert.doesNotMatch(branded, /broadcast-wipe|wipe-logo|wipe-fallback|storyWipe/);
  assert.doesNotMatch(html, /broadcast-wipe|wipe-logo|wipe-fallback|storyWipe/);
  const social = createSportsStoryScreenHtml({ ...model, format: 'feed-4x5' }, 'data:image/png;base64,UE5H');
  assert.match(social, /class="wipe-logo" src="data:image\/png;base64,UE5H"/);
  assert.match(social, /storyWipeCover/);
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

test('athlete monitor and reel outputs reuse the original renderer and embed its images', async () => {
  const rows = Array.from({ length: 5 }, (_, index) => result(`page-${index + 1}`, {
    profileId: 'p1',
    name: 'Alex Shared Name',
    discipline: `${100 + index * 100} m`
  }));
  const profile = {
    id: 'p1',
    name: 'Alex Shared Name With A Long Family Name',
    sportart: 'Schwimmen',
    klasse: 'U18',
    kader: 'Landeskader'
  };
  const selected = createSportsStoryViewModel(
    definition('athlete-selected-results', rows.map(row => row.id), {
      profileId: profile.id,
      format: 'screen-split'
    }),
    rows,
    { ...competition, participants: [profile] },
    { approvedProfileMediaById: { p1: 'data:image/png;base64,UE5H' } }
  );
  selected.results[0].selectedMedia = { url: selected.athlete.photo };
  selected.results[0].crop = { x: 0.3, y: 0.4, zoom: 1.5 };

  const previous = {
    document: globalThis.document,
    Image: globalThis.Image,
    renderer: globalThis.zeichneAthletQuadrat,
    offset: globalThis._bildOffset,
    zoom: globalThis._bildZoom
  };
  const calls = [];
  class TestImage {
    set src(value) {
      this.value = value;
      queueMicrotask(() => this.onload?.());
    }
  }
  globalThis.Image = TestImage;
  globalThis.document = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      return {
        getContext: () => ({}),
        toDataURL: () => 'data:image/png;base64,UE5H'
      };
    }
  };
  globalThis.zeichneAthletQuadrat = async (context, width, height, options) => {
    calls.push({
      width,
      height,
      options,
      crop: { ...globalThis._bildOffset, zoom: globalThis._bildZoom }
    });
  };

  try {
    assert.deepEqual(SPORTS_STORY_ATHLETE_RENDERER_FORMATS, {
      'screen-16x9': { width: 1920, height: 1080 },
      'screen-split': { width: 1080, height: 1215 },
      'reel-9x16': { width: 1080, height: 1920 }
    });
    const splitImages = await renderSportsStoryAthletePages(selected);
    assert.equal(splitImages.length, 3);
    assert.deepEqual(
      calls.slice(0, 3).map(({ width, height, options }) => [
        width, height, options.showHeader, options.name, options.erfolge.length
      ]),
      [
        [1080, 1215, true, profile.name, 2],
        [1080, 1215, true, profile.name, 2],
        [1080, 1215, true, profile.name, 1]
      ]
    );
    assert.deepEqual(calls[0].crop, { x: 0.3, y: 0.4, zoom: 1.5 });
    assert.equal(calls[0].options.cardTopRatio, 0.35);

    const splitHtml = createSportsStoryScreenHtml(selected, null, splitImages);
    assert.match(splitHtml, /class="story-screen[^"]*athlete-output"/);
    assert.match(splitHtml, /rendererImages/);
    assert.match(splitHtml, /width:1080px;height:1215px/);
    assert.match(splitHtml, /athlete-output-image\{[^}]*object-fit:contain/);
    assert.doesNotMatch(splitHtml, /class="brand"|class="story-label"|class="broadcast-wipe"/);
    assert.doesNotMatch(splitHtml, /wipe-logo|wipe-fallback|storyWipe/);
    assert.match(splitHtml, /prefers-reduced-motion:reduce/);
    assert.match(splitHtml, /staticScene\(\)/);

    const full = { ...selected, format: 'screen-16x9' };
    const fullImages = await renderSportsStoryAthletePages(full);
    assert.equal(fullImages.length, 3);
    assert.deepEqual(
      calls.slice(3, 6).map(({ width, height, options }) => [
        width, height, options.showHeader, options.cardTopRatio
      ]),
      Array.from({ length: 3 }, () => [1920, 1080, true, 0.35])
    );
    const fullHtml = createSportsStoryScreenHtml(full, null, fullImages);
    assert.match(fullHtml, /width:1920px;height:1080px/);

    const reel = { ...selected, format: 'reel-9x16' };
    const reelImages = await renderSportsStoryAthletePages(reel);
    assert.equal(reelImages.length, 2);
    assert.deepEqual(
      calls.slice(6).map(({ width, height, options }) => [
        width, height, options.showHeader, options.cardTopRatio, options.name, options.erfolge.length
      ]),
      [
        [1080, 1920, false, 0.33, profile.name, 3],
        [1080, 1920, false, 0.33, profile.name, 2]
      ]
    );
    const standalone = await createSportsStoryScreenOutputHtml(reel);
    assert.equal(standalone, createSportsStoryScreenHtml(reel, null, reelImages));
    assert.match(standalone, /data:image\/png;base64,UE5H/);
    assert.doesNotMatch(standalone, /class="brand"|class="story-label"|class="broadcast-wipe"/);
    assert.doesNotMatch(standalone, /<script\s+src=/i);
  } finally {
    if (previous.document === undefined) delete globalThis.document;
    else globalThis.document = previous.document;
    if (previous.Image === undefined) delete globalThis.Image;
    else globalThis.Image = previous.Image;
    if (previous.renderer === undefined) delete globalThis.zeichneAthletQuadrat;
    else globalThis.zeichneAthletQuadrat = previous.renderer;
    globalThis._bildOffset = previous.offset;
    globalThis._bildZoom = previous.zoom;
  }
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
