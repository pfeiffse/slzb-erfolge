import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
require('./../../slzb-v3/features/events/competition-result-view-model.js');
const {
  OUTPUT_BILD_CROP_FORMATS,
  outputBildCropEinstellungenNormalisieren,
  outputBildCropFormatLaden,
  outputBildCropFormatSpeichern,
  outputBildCropMedienIdGueltig,
  outputBildCropGeometrie,
  outputBildCropNormalisieren
} = require('../../slzb-v3/features/media/image-crop.js');
const {
  PODIUM_FORMATS,
  createPodiumOutputViewModel,
  createPodiumPrintHtml,
  createPodiumScreenHtml,
  findPodiumCandidates,
  podiumLogoDataUrl,
  podiumApprovedEventMediaByResultId,
  podiumSelectOutputMedia,
  podiumApprovedProfileMedia,
  podiumProfileMediaUrl,
  podiumResultText,
  renderPodiumFeed,
  renderPodiumA3Canvas
} = createRequire(import.meta.url)('../../slzb-v3/features/output/podium-output.js');

const competition = {
  id: 'synthetic-competition',
  name: 'OUTPUT-002 Synthetic D-Cup',
  location: 'Berlin',
  starts_on: '2026-12-10',
  ends_on: '2026-12-11'
};

function result(id, placement, name, options = {}) {
  const profileId = `profile-${placement}`;
  const participantNames = options.names || [name];
  return {
    id,
    competition_id: options.competitionId || competition.id,
    result_type: participantNames.length > 1 ? 'team' : 'individual',
    event_date: '2026-12-10',
    discipline: options.discipline || '500 m',
    round: options.round || 'Finale',
    placement,
    medal: options.medal || null,
    result_text: options.resultText ?? `${placement}:02,34`,
    result_value: options.resultValue ?? null,
    result_unit: options.resultUnit ?? '',
    status: options.publicationStatus || 'bestaetigt',
    source_data: {
      _import: {
        category: options.category || 'U18',
        result_status: options.sportingStatus || 'OK',
        achievement: options.achievement || null
      }
    },
    participants: participantNames.map((participantName, index) => {
      const currentProfileId = participantNames.length === 1
        ? profileId
        : `${profileId}-${index + 1}`;
      return {
        athlete_profile_id: currentProfileId,
        participant_role: index ? 'Teammitglied' : 'athlete',
        position: index + 1,
        is_reserve: false,
        profile: {
          id: currentProfileId,
          name: participantName,
          bild_url: options.photos?.[index] || null
        }
      };
    })
  };
}

const results = [
  result('result-1', 1, 'Synthetic Athlete 01', {
    resultText: '1:02,34',
    achievement: { type: 'PB', label: 'PB' }
  }),
  result('result-2', 2, 'Synthetic Athlete 02', {
    resultText: '',
    resultValue: 6234,
    resultUnit: 'Punkte'
  }),
  result('result-3', 3, 'Synthetic Athlete 03', {
    resultText: '1:05,80'
  })
];

const resultIds = ['result-1', 'result-2', 'result-3'];
const definition = (format, selectedResults = results) => ({
  family: 'podium',
  resultIds: selectedResults.map(item => item.id),
  format,
  theme: 'slzb-default',
  media: { mode: 'auto' },
  motion: { enabled: true }
});

function makeCanvas() {
  const calls = [];
  const textDraws = [];
  const fillRects = [];
  let imageDraws = 0;
  const ctx = {
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect(x, y, width, height) {
      fillRects.push({ x, y, width, height, fillStyle: ctx.fillStyle });
    },
    beginPath() {}, arc() {}, fill() {}, stroke() {},
    strokeRect() {}, save() {}, restore() {}, rect() {}, clip() {},
    drawImage() { imageDraws += 1; }, closePath() {},
    measureText: text => ({ width: String(text).length * 18 }),
    fillText(text, x, y) {
      calls.push(String(text));
      textDraws.push({ text: String(text), x, y, font: ctx.font });
    }
  };
  return {
    calls,
    textDraws,
    fillRects,
    get imageDraws() { return imageDraws; },
    canvas: { getContext: () => ctx }
  };
}

test('shared crop math clamps zoom and offsets and preserves positioning for HTML and A3 output', () => {
  assert.deepEqual(outputBildCropNormalisieren({
    x: 1.5,
    y: -0.2,
    zoom: 4
  }), { x: 1, y: 0, zoom: 3 });
  assert.deepEqual(outputBildCropNormalisieren({}), {
    x: 0.5,
    y: 0.5,
    zoom: 1
  });

  const geometry = outputBildCropGeometrie(
    { width: 1600, height: 900 },
    800,
    800,
    { x: 0.8, y: 0.2, zoom: 1.5 }
  );
  assert.equal(geometry.x, 0.8);
  assert.equal(geometry.y, 0.2);
  assert.ok(Math.abs(geometry.width - 1600 * (800 / 900) * 1.5) < 0.001);
  assert.equal(geometry.height, 1200);

  const viewModel = createPodiumOutputViewModel(
    definition('screen-16x9'),
    results,
    competition,
    {
      approvedProfileMediaById: {
        'profile-1': 'data:image/png;base64,UE5H'
      }
    }
  );
  viewModel.results[0].crop = { x: 0.8, y: 0.2, zoom: 1.5 };
  const standalone = createPodiumScreenHtml(viewModel);
  const embeddedData = standalone.match(
    /<script type="application\/json" id="podium-data">([\s\S]*?)<\/script>/
  )?.[1];
  assert.ok(embeddedData);
  assert.deepEqual(JSON.parse(embeddedData).results[0].crop, {
    x: 0.8,
    y: 0.2,
    zoom: 1.5
  });
  const print = createPodiumPrintHtml({ ...viewModel, format: 'print-a3-landscape' });
  assert.match(print, /data-crop-x="0\.8" data-crop-y="0\.2" data-crop-zoom="1\.5"/);
});

test('stored crops validate values and remain isolated by image and output format', () => {
  assert.deepEqual(OUTPUT_BILD_CROP_FORMATS, [
    'screen-split',
    'screen-16x9',
    'reel-9x16',
    'feed-4x5',
    'print-a3-landscape'
  ]);
  let settings = { default: { x: 0.5, y: 0.5, zoom: 1 } };
  for (const [index, format] of OUTPUT_BILD_CROP_FORMATS.entries()) {
    settings = outputBildCropFormatSpeichern(settings, format, {
      x: 0.2 + index / 10,
      y: 0.3,
      zoom: 1 + index / 10
    });
  }
  assert.deepEqual(outputBildCropFormatLaden(settings, 'reel-9x16'), {
    x: 0.4,
    y: 0.3,
    zoom: 1.2
  });
  assert.deepEqual(outputBildCropFormatLaden(settings, 'feed-4x5'), {
    x: 0.5,
    y: 0.3,
    zoom: 1.3
  });
  assert.deepEqual(outputBildCropFormatLaden({ ...settings, reel_9_16: { x: 0, y: 0, zoom: 3 } }, 'reel_9_16'), {
    x: 0.5,
    y: 0.5,
    zoom: 1
  });
  assert.deepEqual(outputBildCropEinstellungenNormalisieren({
    social_4_5: { x: 0.4, y: 0.4, zoom: 1 },
    'screen-16x9': { x: 1.1, y: 0.4, zoom: 1 },
    'reel-9x16': { x: 0.2, y: 0.3, zoom: Infinity }
  }), {});
  assert.throws(
    () => outputBildCropFormatSpeichern(settings, 'unknown-format', { x: 0.5, y: 0.5, zoom: 1 }),
    /Ausgabeformat/
  );
  assert.throws(
    () => outputBildCropFormatSpeichern(settings, 'feed-4x5', { x: NaN, y: 0.5, zoom: 1 }),
    /ungültige Werte/
  );
  assert.equal(outputBildCropMedienIdGueltig({
    source: 'event-result',
    mediaId: '00000000-0000-4000-8000-000000000001'
  }), true);
  assert.equal(outputBildCropMedienIdGueltig({
    source: 'profile',
    mediaId: '00000000-0000-4000-8000-000000000001'
  }), false);
  assert.equal(outputBildCropMedienIdGueltig({
    source: 'event-result',
    mediaId: ''
  }), false);
});

test('all output formats share the same canonical podium and declared dimensions', () => {
  const expected = {
    'screen-split': [960, 1080],
    'screen-16x9': [1920, 1080],
    'reel-9x16': [1080, 1920],
    'feed-4x5': [1080, 1350],
    'print-a3-landscape': [420, 297]
  };
  const models = Object.entries(expected).map(([format, dimensions]) => {
    assert.deepEqual([PODIUM_FORMATS[format].width, PODIUM_FORMATS[format].height], dimensions);
    return createPodiumOutputViewModel(definition(format), results, competition);
  });
  for (const model of models.slice(1)) {
    assert.deepEqual(model.results, models[0].results);
    assert.deepEqual(model.competition, models[0].competition);
    assert.deepEqual(model.discipline, models[0].discipline);
  }
  assert.equal(PODIUM_FORMATS['print-a3-landscape'].unit, 'mm');
});

test('A3 print uses escaped canonical details in a 2-1-3 podium without invented QR links', () => {
  const rows = [
    result('a3-1', 1, '', { names: ['Team <A>', 'Team B'], resultText: 'Official 1:02' }),
    results[1],
    results[2]
  ];
  const vm = createPodiumOutputViewModel(definition('print-a3-landscape', rows), rows, competition);
  const html = createPodiumPrintHtml(vm, 'data:image/png;base64,UE5H');
  assert.match(html, /@page\{size:A3 landscape;margin:8mm\}/);
  assert.ok(html.indexOf('class="place place-2"') < html.indexOf('class="place place-1"'));
  assert.ok(html.indexOf('class="place place-1"') < html.indexOf('class="place place-3"'));
  assert.match(html, /Team &lt;A&gt; · Team B/);
  assert.match(html, /Official 1:02/);
  assert.match(html, /data:image\/png;base64,UE5H/);
  assert.doesNotMatch(html, /qr-code|<script[^>]+src=|slzb-logo\.png/i);
});

test('A3 podium uses full-bleed approved photography with an SLZB overlay fallback', () => {
  const rows = [...results];
  const vm = createPodiumOutputViewModel(
    definition('print-a3-landscape', rows),
    rows,
    competition,
    {
      approvedEventMediaByResultId: {
        'result-1': {
          resultId: 'result-1',
          mediaId: 'event-photo',
          url: 'data:image/png;base64,UE5H'
        }
      }
    }
  );
  const withPhoto = createPodiumPrintHtml(vm);
  assert.match(withPhoto, /class="poster-backdrop crop-photo"[^>]+data-crop-src="data:image\/png;base64,UE5H"/);
  assert.match(withPhoto, /Ausgewählte Ergebnisse/);
  assert.match(withPhoto, /<header>/);
  assert.match(withPhoto, /background:rgba\(0,51,102,\.72\)/);
  assert.match(withPhoto, /rgba\(255,255,255,\.77\)/);
  assert.match(withPhoto, /#SLZBerlin/);

  const withoutPhoto = createPodiumPrintHtml(
    createPodiumOutputViewModel(definition('print-a3-landscape'), results, competition)
  );
  assert.doesNotMatch(withoutPhoto, /class="poster-backdrop"/);
  assert.match(withoutPhoto, /linear-gradient\(135deg,#bd0018 0%,#8d0018 42%,#003366 100%\)/);
});

test('new formats preserve ordered mixed-team members and only approved photos', () => {
  const rows = [
    result('mixed-1', 1, '', {
      names: ['Alexandria Strongfield', 'Maximilian Independent', 'Jordan Strongfield'],
      resultText: 'Official long result text'
    }),
    results[1],
    results[2]
  ];
  for (const format of ['reel-9x16', 'feed-4x5', 'print-a3-landscape']) {
    const vm = createPodiumOutputViewModel(definition(format, rows), rows, competition, {
      approvedProfileMediaById: { 'profile-1-2': 'data:image/png;base64,UE5H' }
    });
    assert.deepEqual(vm.results[0].participants.map(person => person.name), [
      'Alexandria Strongfield', 'Maximilian Independent', 'Jordan Strongfield'
    ]);
    assert.deepEqual(vm.results[0].participants.map(person => person.profileMedia), [
      null, 'data:image/png;base64,UE5H', null
    ]);
    assert.equal(podiumResultText(vm.results[0]), 'Official long result text');
    const without = createPodiumOutputViewModel(
      { ...definition(format, rows), media: { mode: 'none' } },
      rows, competition, { approvedProfileMediaById: { 'profile-1-2': 'data:image/png;base64,UE5H' } }
    );
    assert.ok(without.results[0].participants.every(person => person.profileMedia === null));
  }
});

test('one output view model binds the three canonical results and source facts', () => {
  const viewModel = createPodiumOutputViewModel(
    definition('feed-4x5'),
    results,
    competition
  );
  assert.deepEqual(viewModel.resultIds, resultIds);
  assert.deepEqual(viewModel.results.map(item => item.placement), [1, 2, 3]);
  assert.deepEqual(
    viewModel.results.map(item => item.participants[0].name),
    ['Synthetic Athlete 01', 'Synthetic Athlete 02', 'Synthetic Athlete 03']
  );
  assert.equal(viewModel.results[0].achievement.label, 'PB');
  assert.equal(viewModel.results[1].resultText, '');
  assert.equal(viewModel.results[1].resultValue, 6234);
  assert.equal(viewModel.competition.name, 'OUTPUT-002 Synthetic D-Cup');
  assert.equal(viewModel.discipline.name, '500 m');
});

test('podium original A3 and Social entities pass canonical sport separately from discipline', async () => {
  const originalDb = globalThis.SLZB_DB;
  const originalA3Renderer = globalThis.zeichneA3Vollbild;
  const originalSocialRenderer = globalThis.zeichneSocialFormat;
  const captured = [];
  globalThis.SLZB_DB = {
    getSportart: id => id === 'sport-speed' ? { name: 'Eisschnelllauf' } : null
  };
  globalThis.zeichneA3Vollbild = async (id, entity) => captured.push(['a3', id, entity]);
  globalThis.zeichneSocialFormat = async (id, entity, format) =>
    captured.push(['social', id, entity, format]);

  try {
    const event = { ...competition, sport_id: 'sport-speed' };
    const viewModel = createPodiumOutputViewModel(
      definition('print-a3-landscape'),
      results,
      event
    );
    assert.equal(viewModel.sportartText, 'Eisschnelllauf');
    await renderPodiumA3Canvas({ id: 'podium-a3-preview' }, viewModel);
    await renderPodiumFeed(makeCanvas().canvas, viewModel);

    assert.equal(captured[0][2].sportartText, 'Eisschnelllauf');
    assert.equal(captured[0][2].disziplin, '500 m · U18 · Finale');
    assert.equal(captured[1][2].sportartText, 'Eisschnelllauf');
    assert.equal(captured[1][2].disziplin, '500 m · U18 · Finale');
    assert.equal(captured[1][3], 'beitrag');
  } finally {
    if (originalDb === undefined) delete globalThis.SLZB_DB;
    else globalThis.SLZB_DB = originalDb;
    if (originalA3Renderer === undefined) delete globalThis.zeichneA3Vollbild;
    else globalThis.zeichneA3Vollbild = originalA3Renderer;
    if (originalSocialRenderer === undefined) delete globalThis.zeichneSocialFormat;
    else globalThis.zeichneSocialFormat = originalSocialRenderer;
  }
});

test('static and dynamic definitions retain exactly the same selected result IDs', () => {
  const feed = createPodiumOutputViewModel(definition('feed-4x5'), results, competition);
  const screen = createPodiumOutputViewModel(definition('screen-16x9'), results, competition);
  assert.deepEqual(feed.resultIds, screen.resultIds);
  assert.deepEqual(
    feed.results.map(({ placement, resultText, achievement, participants }) => ({
      placement, resultText, achievement, participants
    })),
    screen.results.map(({ placement, resultText, achievement, participants }) => ({
      placement, resultText, achievement, participants
    }))
  );
});

test('mixed and team results retain every ordered participant and profile reference', () => {
  const teamResults = [
    result('team-1', 1, '', { names: ['Relay Member A', 'Relay Member B'] }),
    results[1],
    results[2]
  ];
  const viewModel = createPodiumOutputViewModel(
    definition('feed-4x5', teamResults),
    teamResults,
    competition
  );
  assert.deepEqual(
    viewModel.results[0].participants.map(participant => participant.name),
    ['Relay Member A', 'Relay Member B']
  );
  assert.deepEqual(
    viewModel.results[0].participants.map(participant => participant.position),
    [1, 2]
  );
  assert.equal(viewModel.results[0].profileIds.length, 2);
});

test('profile media resolves from existing storage fields when bild_url is absent', () => {
  const originalConfig = globalThis.window?.SLZB_CONFIG;
  globalThis.window.SLZB_CONFIG = { supabaseUrl: 'https://project.invalid/' };
  try {
    assert.equal(
      podiumProfileMediaUrl({
        storage_bucket: 'achievement-media',
        storage_path: 'profiles/alexandra/sauer.jpg'
      }),
      'https://project.invalid/storage/v1/object/public/achievement-media/profiles/alexandra/sauer.jpg'
    );
  } finally {
    if (originalConfig === undefined) delete globalThis.window.SLZB_CONFIG;
    else globalThis.window.SLZB_CONFIG = originalConfig;
  }
});

test('profile media allows missing negative-list entries and rejects channel photo blocks', async () => {
  const alexandra = result('alexandra-result', 1, 'Alexandra Sauer', {
    photos: ['https://images.example/alexandra-sauer.jpg'],
    discipline: 'Eisschnelllauf'
  });
  const syntheticResults = [
    alexandra,
    result('alexandra-placeholder-2', 2, 'Synthetic Athlete 02', {
      discipline: 'Eisschnelllauf'
    }),
    result('alexandra-placeholder-3', 3, 'Synthetic Athlete 03', {
      discipline: 'Eisschnelllauf'
    })
  ];
  const originalCheck = globalThis.pruefeDatenschutzKanal;
  let blocked = false;
  globalThis.pruefeDatenschutzKanal = async names => ({
    allowed: true,
    decisions: names.map(name => ({
      name,
      entry: blocked
        ? { foto_social: true }
        : null,
      nameBlocked: false,
      photoBlocked: blocked
    }))
  });
  try {
    const vm = createPodiumOutputViewModel(
      definition('feed-4x5', syntheticResults),
      syntheticResults,
      competition
    );
    const approved = await podiumApprovedProfileMedia(
      vm,
      definition('feed-4x5', syntheticResults),
      'social',
      { ...competition, results: syntheticResults }
    );
    assert.deepEqual(approved, {
      'profile-1': 'https://images.example/alexandra-sauer.jpg'
    });

    blocked = true;
    const blockedApproved = await podiumApprovedProfileMedia(
      vm,
      definition('feed-4x5', syntheticResults),
      'social',
      { ...competition, results: syntheticResults }
    );
    assert.deepEqual(blockedApproved, {});
  } finally {
    if (originalCheck === undefined) delete globalThis.pruefeDatenschutzKanal;
    else globalThis.pruefeDatenschutzKanal = originalCheck;
  }
});

test('duplicate participant names never share approved profile photos', async () => {
  const duplicateResults = [
    result('shared-1', 1, 'Shared Athlete', {
      photos: ['https://images.example/shared-one.jpg']
    }),
    result('shared-2', 2, 'Shared Athlete', {
      photos: ['https://images.example/shared-two.jpg']
    }),
    results[2]
  ];
  const originalCheck = globalThis.pruefeDatenschutzKanal;
  globalThis.pruefeDatenschutzKanal = async names => ({
    allowed: true,
    decisions: names.map(name => ({
      name,
      nameBlocked: false,
      photoBlocked: false
    }))
  });
  try {
    const vm = createPodiumOutputViewModel(
      definition('feed-4x5', duplicateResults),
      duplicateResults,
      competition
    );
    const approved = await podiumApprovedProfileMedia(
      vm,
      definition('feed-4x5', duplicateResults),
      'social',
      { ...competition, results: duplicateResults }
    );
    assert.deepEqual(approved, {});
  } finally {
    if (originalCheck === undefined) delete globalThis.pruefeDatenschutzKanal;
    else globalThis.pruefeDatenschutzKanal = originalCheck;
  }
});

test('media selection prefers exact result images, uses profiles only for one identified person, and never uses team portraits', () => {
  const person = {
    id: 'result-one',
    isTeam: false,
    participants: [{ profileId: 'profile-one' }]
  };
  const eventImage = {
    resultId: 'result-one',
    url: 'data:image/png;base64,EVNT'
  };
  assert.deepEqual(
    podiumSelectOutputMedia(
      person,
      { 'result-one': eventImage },
      { 'profile-one': 'data:image/png;base64,PROF' }
    ),
    { ...eventImage, source: 'event-result' }
  );
  assert.deepEqual(
    podiumSelectOutputMedia(person, {}, { 'profile-one': 'data:image/png;base64,PROF' }),
    {
      profileId: 'profile-one',
      source: 'profile',
      url: 'data:image/png;base64,PROF'
    }
  );
  assert.equal(podiumSelectOutputMedia(person, {}, {}), null);
  assert.equal(
    podiumSelectOutputMedia({
      ...person,
      isTeam: true,
      participants: [{ profileId: 'profile-one' }, { profileId: 'profile-two' }]
    }, {}, { 'profile-one': 'data:image/png;base64,PROF' }),
    null
  );
  assert.equal(
    podiumSelectOutputMedia(person, {
      'result-one': { ...eventImage, resultId: 'different-result' }
    }, {}),
    null
  );
});

test('result-linked media requires an unblocked channel and an exact stable result reference', async () => {
  const row = result('event-photo-result', 1, 'Event Photo Athlete');
  row.media = [{
    id: 'media-1',
    result_id: row.id,
    storage_bucket: 'achievement-media',
    storage_path: 'event/result-1.jpg',
    media_type: 'image',
    crop_settings: { 'feed-4x5': { x: 0.7, y: 0.2, zoom: 1.4 } },
    sort_order: 0
  }];
  const vm = createPodiumOutputViewModel(
    definition('feed-4x5', [row, results[1], results[2]]),
    [row, results[1], results[2]],
    competition
  );
  const original = {
    privacy: globalThis.pruefeDatenschutzKanal,
    backend: globalThis.Backend
  };
  let photoBlocked = true;
  let hasPrivacyEntry = true;
  globalThis.pruefeDatenschutzKanal = async names => ({
    allowed: true,
    decisions: names.map(name => ({
      name,
      nameBlocked: false,
      photoBlocked,
      entry: hasPrivacyEntry ? { foto_social: photoBlocked } : null
    }))
  });
  globalThis.Backend = {
    client: {
      storage: {
        from: bucket => ({
          getPublicUrl: path => ({
            data: { publicUrl: `https://media.example/${bucket}/${path}` }
          })
        })
      }
    }
  };
  try {
    assert.deepEqual(
      await podiumApprovedEventMediaByResultId(
        vm,
        definition('feed-4x5', [row, results[1], results[2]]),
        'social',
        { ...competition, results: [row, results[1], results[2]] }
      ),
      {}
    );
    photoBlocked = false;
    const approved = await podiumApprovedEventMediaByResultId(
      vm,
      definition('feed-4x5', [row, results[1], results[2]]),
      'social',
      { ...competition, results: [row, results[1], results[2]] }
    );
    assert.equal(approved[row.id].resultId, row.id);
    assert.equal(approved[row.id].mediaId, 'media-1');
    assert.deepEqual(approved[row.id].cropSettings, row.media[0].crop_settings);
    assert.equal(approved[row.id].url, 'https://media.example/achievement-media/event/result-1.jpg');

    hasPrivacyEntry = false;
    const allowedWithoutRestrictionEntry = await podiumApprovedEventMediaByResultId(
      vm,
      definition('feed-4x5', [row, results[1], results[2]]),
      'social',
      { ...competition, results: [row, results[1], results[2]] }
    );
    assert.equal(allowedWithoutRestrictionEntry[row.id].mediaId, 'media-1');
    hasPrivacyEntry = true;

    const teamRow = result('team-photo-result', 1, 'Relay Member A', {
      names: ['Relay Member A', 'Relay Member B']
    });
    teamRow.media = [{
      ...row.media[0],
      id: 'media-team',
      result_id: teamRow.id,
      storage_path: 'event/team-result.jpg'
    }];
    const teamRows = [teamRow, results[1], results[2]];
    const teamVm = createPodiumOutputViewModel(
      definition('feed-4x5', teamRows),
      teamRows,
      competition
    );
    const approvedTeam = await podiumApprovedEventMediaByResultId(
      teamVm,
      definition('feed-4x5', teamRows),
      'social',
      { ...competition, results: teamRows }
    );
    assert.equal(approvedTeam[teamRow.id].resultId, teamRow.id);
    assert.equal(approvedTeam[teamRow.id].mediaId, 'media-team');

    const mismatched = {
      ...row,
      media: [{ ...row.media[0], result_id: 'another-result' }]
    };
    assert.deepEqual(
      await podiumApprovedEventMediaByResultId(
        vm,
        definition('feed-4x5', [row, results[1], results[2]]),
        'social',
        { ...competition, results: [mismatched, results[1], results[2]] }
      ),
      {}
    );
  } finally {
    if (original.privacy === undefined) delete globalThis.pruefeDatenschutzKanal;
    else globalThis.pruefeDatenschutzKanal = original.privacy;
    if (original.backend === undefined) delete globalThis.Backend;
    else globalThis.Backend = original.backend;
  }
});

test('podium validation rejects different events, duplicate placements, missing participants and DNS/DNF/DSQ', () => {
  assert.throws(
    () => createPodiumOutputViewModel(
      definition('feed-4x5', [
        results[0],
        result('other-event', 2, 'Other', { competitionId: 'other-competition' }),
        results[2]
      ]),
      [
        results[0],
        result('other-event', 2, 'Other', { competitionId: 'other-competition' }),
        results[2]
      ],
      competition
    ),
    /derselben Veranstaltung/
  );
  assert.throws(
    () => createPodiumOutputViewModel(
      definition('feed-4x5', [results[0], result('duplicate', 1, 'Other'), results[2]]),
      [results[0], result('duplicate', 1, 'Other'), results[2]],
      competition
    ),
    /eindeutigen Plätze/
  );
  assert.throws(
    () => createPodiumOutputViewModel(
      definition('feed-4x5', [results[0], results[1], result('dns', 3, '', { names: [], sportingStatus: 'DNS' })]),
      [results[0], results[1], result('dns', 3, '', { names: [], sportingStatus: 'DNS' })],
      competition
    ),
    /DNS/
  );
  const candidates = findPodiumCandidates(
    [results[0], results[1], result('dns', 3, 'Synthetic Athlete 03', { sportingStatus: 'DNF' })],
    competition
  );
  assert.match(candidates[0].blocker, /DNS, DNF, DSQ/);
});

test('partial podiums are visible as blockers and never receive inferred places', () => {
  const candidates = findPodiumCandidates(results.slice(0, 2), competition);
  assert.equal(candidates.length, 1);
  assert.match(candidates[0].blocker, /Platz 3 fehlt/);
  assert.deepEqual(candidates[0].resultIds, ['result-1', 'result-2']);
  assert.equal(candidates[0].validForDynamicPresentation, true);

  const partial = createPodiumOutputViewModel(
    {
      ...definition('screen-16x9', results.slice(0, 2)),
      presentationMode: 'dynamic'
    },
    results.slice(0, 2),
    competition
  );
  assert.deepEqual(partial.results.map(item => item.placement), [1, 2]);
  assert.deepEqual(partial.resultIds, ['result-1', 'result-2']);
  assert.throws(
    () => createPodiumOutputViewModel(
      definition('screen-16x9', results.slice(0, 2)),
      results.slice(0, 2),
      competition
    ),
    /genau drei ausgewählte Ergebnisse/
  );
});

test('no, all and partial approved photos render in both formats without broken states', async () => {
  const images = {
    'profile-1': 'https://images.example/one.jpg',
    'profile-2': 'https://images.example/two.jpg',
    'profile-3': 'https://images.example/three.jpg'
  };
  const original = {
    ladeMontserrat: globalThis.ladeMontserrat,
    ladeLogo: globalThis.ladeLogo,
    ladeBild: globalThis.ladeBild,
    drawLogo: globalThis.drawLogo,
    slzbRoundRect: globalThis.slzbRoundRect,
    _slzbLogo: globalThis._slzbLogo,
    document: globalThis.document
  };
  Object.assign(globalThis, {
    ladeMontserrat: async () => {},
    ladeLogo: async () => null,
    ladeBild: async url => url.includes('/broken.')
      ? null
      : { width: 100, height: 100, taintsCanvas: url.includes('/unsafe.') },
    drawLogo: () => 0,
    slzbRoundRect: () => {},
    _slzbLogo: null,
    document: {
      createElement: () => {
        let image = null;
        return {
          getContext: () => ({
            drawImage: value => { image = value; },
            getImageData: () => {
              if (image?.taintsCanvas) throw new Error('Canvas is not origin-clean');
              return {};
            }
          })
        };
      }
    }
  });
  try {
    for (const [mode, approved] of [
      ['none', {}],
      ['all', images],
      ['partial', {
        'profile-1': 'https://images.example/broken.jpg',
        'profile-2': images['profile-2']
      }]
    ]) {
      for (const format of ['feed-4x5', 'screen-16x9']) {
        const vm = createPodiumOutputViewModel(
          { ...definition(format), media: { mode: mode === 'none' ? 'none' : 'auto' } },
          results,
          competition,
          { approvedProfileMediaById: approved }
        );
        assert.equal(vm.media.profileMedia.length, Object.keys(approved).length);
        assert.equal(vm.results.length, 3);
        assert.deepEqual(vm.resultIds, resultIds);
        const html = createPodiumScreenHtml(vm);
        assert.match(html, /Synthetic Athlete 01/);
        const { canvas } = makeCanvas();
        await renderPodiumFeed(canvas, vm);
        assert.equal(canvas.width, 1080);
        assert.equal(canvas.height, 1350);
      }
    }
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('feed renderer falls back cleanly when photos cannot be loaded', async () => {
  const original = {
    ladeMontserrat: globalThis.ladeMontserrat,
    ladeLogo: globalThis.ladeLogo,
    ladeBild: globalThis.ladeBild,
    drawLogo: globalThis.drawLogo,
    slzbRoundRect: globalThis.slzbRoundRect,
    _slzbLogo: globalThis._slzbLogo,
    document: globalThis.document
  };
  const { calls, fillRects, canvas } = makeCanvas();
  Object.assign(globalThis, {
    ladeMontserrat: async () => {},
    ladeLogo: async () => null,
    ladeBild: async () => null,
    drawLogo: () => 0,
    slzbRoundRect: () => {},
    _slzbLogo: null,
    document: {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage() {},
          getImageData() { return {}; }
        })
      })
    }
  });

  try {
    const vm = createPodiumOutputViewModel(definition('feed-4x5'), results, competition);
    await renderPodiumFeed(canvas, vm);
    assert.equal(canvas.width, 1080);
    assert.equal(canvas.height, 1350);
    assert.ok(calls.includes('PLATZ 1'));
    assert.ok(calls.includes('Synthetic Athlete 01'));
    assert.ok(calls.includes('1:02,34'));
    assert.ok(calls.includes('PB'));
    assert.ok(!fillRects.some(rect =>
      rect.x === 0 && rect.y === 0 && rect.width === 1080 &&
      rect.height === 18 && rect.fillStyle === '#E2001A'
    ));
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('feed cards grow for long team entries without clipping participant names or details', async () => {
  const teamResults = [
    result('long-team-1', 1, '', {
      names: ['Alexandria Strongfield', 'Maximilian Independent'],
      achievement: { type: 'PB', label: 'PB' }
    }),
    result('long-team-2', 2, '', {
      names: ['Katherine Champion', 'Christopher Marathon']
    }),
    result('long-team-3', 3, 'Synthetic Athlete 03')
  ];
  const original = {
    ladeMontserrat: globalThis.ladeMontserrat,
    ladeLogo: globalThis.ladeLogo,
    drawLogo: globalThis.drawLogo,
    slzbRoundRect: globalThis.slzbRoundRect,
    _slzbLogo: globalThis._slzbLogo
  };
  const rendered = makeCanvas();
  Object.assign(globalThis, {
    ladeMontserrat: async () => {},
    ladeLogo: async () => null,
    drawLogo: () => 0,
    slzbRoundRect: () => {},
    _slzbLogo: null
  });
  try {
    const vm = createPodiumOutputViewModel(
      definition('feed-4x5', teamResults),
      teamResults,
      competition
    );
    await renderPodiumFeed(rendered.canvas, vm);
    const cardBounds = rendered.fillRects
      .filter(rect => rect.x === 56 && rect.width === 6)
      .map(rect => ({ top: rect.y, bottom: rect.y + rect.height }));
    assert.equal(cardBounds.length, 3);
    for (const [index, resultItem] of teamResults.entries()) {
      const { top, bottom } = cardBounds[index];
      const cardDraws = rendered.textDraws.filter(draw => draw.y >= top && draw.y < bottom);
      for (const participant of resultItem.participants) {
        for (const word of participant.profile.name.split(' ')) {
          assert.ok(cardDraws.some(draw => draw.text.includes(word)), `missing ${word}`);
        }
      }
      assert.ok(cardDraws.some(draw => draw.text === `PLATZ ${index + 1}`));
      assert.ok(cardDraws.filter(draw => !/^[123]$/.test(draw.text)).every(draw => {
        const fontSize = Number(draw.font.match(/(\d+)px/)?.[1] || 0);
        return draw.y + fontSize <= bottom;
      }));
    }
    assert.ok(rendered.calls.includes('PB'));
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('a photo that would taint the export canvas falls back to typography', async () => {
  const original = {
    ladeMontserrat: globalThis.ladeMontserrat,
    ladeLogo: globalThis.ladeLogo,
    ladeBild: globalThis.ladeBild,
    drawLogo: globalThis.drawLogo,
    slzbRoundRect: globalThis.slzbRoundRect,
    _slzbLogo: globalThis._slzbLogo,
    document: globalThis.document
  };
  Object.assign(globalThis, {
    ladeMontserrat: async () => {},
    ladeLogo: async () => null,
    ladeBild: async () => ({ width: 100, height: 100, taintsCanvas: true }),
    drawLogo: () => 0,
    slzbRoundRect: () => {},
    _slzbLogo: null,
    document: {
      createElement: () => {
        let image = null;
        return {
          getContext: () => ({
            drawImage: value => { image = value; },
            getImageData: () => {
              if (image?.taintsCanvas) throw new Error('Canvas is not origin-clean');
              return {};
            }
          })
        };
      }
    }
  });
  try {
    const vm = createPodiumOutputViewModel(
      definition('feed-4x5'),
      results,
      competition,
      { approvedProfileMediaById: { 'profile-1': 'https://images.example/unsafe.jpg' } }
    );
    const rendered = makeCanvas();
    await renderPodiumFeed(rendered.canvas, vm);
    assert.equal(rendered.imageDraws, 0);
    assert.equal(rendered.canvas.width, 1080);
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('screen output uses view-model values, contains the five-stage order and honors disabled motion', () => {
  const logoDataUrl = 'data:image/png;base64,UE5H';
  const moving = createPodiumOutputViewModel(
    definition('screen-16x9'),
    results,
    competition
  );
  const html = createPodiumScreenHtml(moving, logoDataUrl);
  assert.match(html, /1920px/);
  assert.match(html, /\.brand-logo\{display:none;height:70px;width:auto;object-fit:contain\}/);
  assert.match(html, /class="broadcast-wipe"/);
  assert.match(html, /animation:podiumWipeCover \.45s/);
  assert.match(html, /event\.animationName==='podiumWipeCover'/);
  assert.match(html, /next\.classList\.add\('pending'\)/);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.match(html, /src="data:image\/png;base64,UE5H"/);
  assert.match(html, /class="wipe-logo" src="data:image\/png;base64,UE5H"/);
  assert.match(html, /class="wipe-fallback">SLZB<\/span>/);
  assert.match(html, /\.wipe-logo\{[^}]*object-fit:contain;transform:skewX\(14deg\)\}/);
  assert.doesNotMatch(html, /\.wipe-logo\{[^}]*filter:/);
  assert.doesNotMatch(html, /\.stripe|class="stripe"/);
  assert.match(html, /linear-gradient\(135deg,#003366,#15171b 64%,#24151a\)/);
  assert.ok(
    html.indexOf('sort((a,b)=>b.placement-a.placement)') <
    html.indexOf("finish.className='scene finish'")
  );
  assert.match(html, /Synthetic Athlete 01/);
  assert.match(html, /1:02,34/);
  assert.match(html, /PB/);

  const still = createPodiumOutputViewModel(
    { ...definition('screen-16x9'), motion: { enabled: false } },
    results,
    competition
  );
  const staticHtml = createPodiumScreenHtml(still, logoDataUrl);
  assert.doesNotMatch(staticHtml, /let index=0;let timer/);
  assert.match(staticHtml, /scenes\[scenes.length-1\]\.classList\.add\('active'\)/);
  assert.match(staticHtml, /src="data:image\/png;base64,UE5H"/);
  assert.doesNotMatch(staticHtml, /slzb-logo\.png|slzb-v3\//);
  const withoutLogo = createPodiumScreenHtml(moving);
  assert.doesNotMatch(withoutLogo, /class="wipe-logo"/);
  assert.match(withoutLogo, /class="wipe-fallback">SLZB<\/span>/);
});

test('split-screen broadcast is viewport responsive and uses the complete timed sequence', () => {
  const teamResults = [
    result('split-1', 1, '', {
      names: ['Alexandria Strongfield', 'Maximilian Independent'],
      photos: ['https://images.example/approved.jpg', null]
    }),
    result('split-2', 2, 'Katherine Champion With A Deliberately Long Name'),
    result('split-3', 3, 'Christopher Marathon')
  ];
  const vm = createPodiumOutputViewModel(
    definition('screen-split', teamResults),
    teamResults,
    competition,
    { approvedProfileMediaById: { 'profile-1-1': 'https://images.example/approved.jpg' } }
  );
  const html = createPodiumScreenHtml(vm, 'data:image/png;base64,UE5H');

  assert.match(html, /class="screen split-screen motion-enabled"/);
  assert.match(html, /\.screen\.split-screen\{width:100vw;height:100vh/);
  assert.match(html, /container-type:size/);
  assert.match(html, /intro\.dataset\.phase='intro';intro\.dataset\.duration='2000'/);
  assert.match(html, /result\.placement===1\?4000:3000/);
  assert.match(html, /finish\.dataset\.duration='6000'/);
  assert.match(html, /prefers-reduced-motion: reduce/);
  assert.match(html, /class="broadcast-wipe"/);
  assert.match(html, /animation:podiumWipeCover \.45s/);
  assert.match(html, /event\.animationName==='podiumWipeCover'/);
  assert.match(html, /next\.classList\.add\('pending'\)/);
  assert.match(html, /animation:accentIn \.35s/);
  assert.match(html, /animation:rankIn \.4s \.5s/);
  assert.match(html, /animation:nameIn \.4s \.6s/);
  assert.match(html, /animation:detailIn \.4s \.75s/);
  assert.match(html, /animation:photoIn \.4s \.35s/);
  assert.match(html, /animation-name:goldRankIn/);
  assert.match(html, /podium-row\[data-place="3"\]\{animation-delay:\.15s\}/);
  assert.match(html, /podium-row\[data-place="2"\]\{animation-delay:\.3s\}/);
  assert.match(html, /podium-row\[data-place="1"\]\{animation-delay:\.45s\}/);
  assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+https?:/);
  assert.match(html, /Alexandria Strongfield/);
  assert.match(html, /Maximilian Independent/);
  assert.match(html, /Katherine Champion With A Deliberately Long Name/);
  assert.match(html, /photo-fallback/);
  assert.match(html, /profileMedia/);
  assert.match(html, /src="data:image\/png;base64,UE5H"/);
  assert.doesNotMatch(html, /\.stripe|class="stripe"|slzb-logo\.png|slzb-v3\//);

  const still = createPodiumOutputViewModel(
    { ...definition('screen-split'), motion: { enabled: false } },
    results,
    competition
  );
  const staticHtml = createPodiumScreenHtml(still);
  assert.match(staticHtml, /class="screen split-screen motion-off"/);
  assert.doesNotMatch(staticHtml, /let index=0;let timer/);
  assert.match(staticHtml, /scenes\[scenes.length-1\]\.classList\.add\('active'\)/);
});

test('feed top logo grows by about 30 percent while the lower logo stays unchanged', async () => {
  const original = {
    ladeMontserrat: globalThis.ladeMontserrat,
    ladeLogo: globalThis.ladeLogo,
    ladeBild: globalThis.ladeBild,
    drawLogo: globalThis.drawLogo,
    _slzbLogo: globalThis._slzbLogo
  };
  const logoDraws = [];
  Object.assign(globalThis, {
    ladeMontserrat: async () => {},
    ladeLogo: async () => {},
    ladeBild: async () => null,
    drawLogo: (ctx, x, y, height) => logoDraws.push({ x, y, height }),
    _slzbLogo: { width: 240, height: 272 }
  });
  try {
    const vm = createPodiumOutputViewModel(definition('feed-4x5'), results, competition);
    await renderPodiumFeed(makeCanvas().canvas, vm);
    assert.deepEqual(logoDraws, [
      { x: 72, y: 50, height: 99 },
      { x: 510, y: 1237, height: 48 }
    ]);
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});

test('screen logo embeds the approved local image and falls back without a broken image', async () => {
  const original = {
    ladeLogo: globalThis.ladeLogo,
    document: globalThis.document
  };
  let drawnImage = null;
  const logo = { width: 240, height: 272 };
  Object.assign(globalThis, {
    ladeLogo: async () => logo,
    document: {
      createElement: () => ({
        set width(value) { this.canvasWidth = value; },
        set height(value) { this.canvasHeight = value; },
        getContext: () => ({ drawImage: image => { drawnImage = image; } }),
        toDataURL: () => 'data:image/png;base64,UE5H'
      })
    }
  });
  try {
    const dataUrl = await podiumLogoDataUrl();
    assert.equal(dataUrl, 'data:image/png;base64,UE5H');
    assert.equal(drawnImage, logo);
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }

  const noLogoOriginal = globalThis.ladeLogo;
  globalThis.ladeLogo = async () => null;
  try {
    assert.equal(await podiumLogoDataUrl(), null);
    const vm = createPodiumOutputViewModel(definition('screen-16x9'), results, competition);
    const html = createPodiumScreenHtml(vm, await podiumLogoDataUrl());
    assert.doesNotMatch(html, /<img class="brand-logo"/);
    assert.match(html, /<span class="brand-text">SLZB<\/span>/);
  } finally {
    if (noLogoOriginal === undefined) delete globalThis.ladeLogo;
    else globalThis.ladeLogo = noLogoOriginal;
  }
});

test('official result text takes precedence over a numeric value without inventing badge text', () => {
  const resultModel = createPodiumOutputViewModel(
    definition('feed-4x5', [
      result('text-and-number-1', 1, 'One', { resultText: '01:02.30', resultValue: 62.3, resultUnit: 's' }),
      results[1],
      results[2]
    ]),
    [
      result('text-and-number-1', 1, 'One', { resultText: '01:02.30', resultValue: 62.3, resultUnit: 's' }),
      results[1],
      results[2]
    ],
    competition
  );
  assert.equal(podiumResultText(resultModel.results[0]), '01:02.30');
  assert.equal(resultModel.results[0].achievement, null);
});

test('a defaulted status in the legacy result view model is not presented as source fact', () => {
  const rows = results.map(item => ({
    ...item,
    source_data: { _import: { category: 'U18' } }
  }));
  const viewModel = createPodiumOutputViewModel(
    definition('feed-4x5', rows),
    rows,
    competition
  );
  assert.deepEqual(viewModel.results.map(item => item.sportingStatus), ['', '', '']);
});
