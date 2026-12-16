// ============================================================
// SLZB-Erfolge - Ausgewählte Sports Stories
// ============================================================

const SPORTS_STORY_PAGE_CAPACITIES = {
  'feed-4x5': 3,
  'screen-16x9': 2,
  'screen-split': 2,
  'reel-9x16': 3,
  'print-a3-landscape': 6
};
const SPORTS_STORY_ATHLETE_RENDERER_FORMATS = {
  'screen-16x9': { width: 1920, height: 1080 },
  'screen-split': { width: 1080, height: 1215 },
  'reel-9x16': { width: 1080, height: 1920 }
};
const SPORTS_STORY_FORMATS = Object.fromEntries(
  Object.entries(SPORTS_STORY_PAGE_CAPACITIES).map(([format, capacity]) => {
    const dimensions = typeof window !== 'undefined'
      ? window.PODIUM_FORMATS?.[format]
      : null;
    if (!dimensions) {
      throw new Error('Die gemeinsamen OUTPUT-004-Formate sind nicht verfügbar.');
    }
    return [format, { ...dimensions, capacity }];
  })
);

const SPORTS_STORY_LABELS = {
  'single-result': 'Ergebnis',
  'athlete-selected-results': 'Ausgewählte Ergebnisse',
  'selected-event-results': 'Ausgewählte SLZB-Ergebnisse'
};

const SPORTS_STORY_BLOCKED_STATUSES = new Set([
  'DNS',
  'DNF',
  'DSQ',
  'WDR',
  'ABORTED'
]);

function sportsStoryStatusBlocks(value) {
  const status = String(value || '').trim().toUpperCase();
  return [...SPORTS_STORY_BLOCKED_STATUSES].some(code =>
    new RegExp(`^${code}(?:$|[\\s:/(])`).test(status)
  );
}

function sportsStorySourceStatus(row, result) {
  const importedStatus =
    row?.source_data?._import?.result_status ||
    row?.source_status ||
    result?.sportingStatus ||
    '';
  return String(importedStatus || '').trim();
}

function sportsStoryResultViewModel(row, competition) {
  if (row?.viewModel?.id) return row.viewModel;
  if (typeof competitionResultToViewModel !== 'function') {
    throw new Error('Das kanonische Ergebnis-View-Model ist nicht verfügbar.');
  }
  return competitionResultToViewModel(row, competition);
}

function sportsStoryParticipantIds(row, result) {
  const ids = new Set();
  const directId = row?.athlete_profile_id || result?.participants?.[0]?.profileId;
  if (directId) ids.add(String(directId));
  for (const participant of result?.participants || []) {
    if (participant.profileId) ids.add(String(participant.profileId));
  }
  return ids;
}

function sportsStoryResultSignature(row, result) {
  return JSON.stringify({
    competitionId: result.competition?.id || row?.competition_id || null,
    discipline: result.discipline || '',
    category: result.category || '',
    round: result.round || '',
    resultType: result.resultType || row?.result_type || '',
    resultText: result.value?.text || '',
    resultValue: result.value?.number ?? null,
    resultUnit: result.value?.unit || '',
    placement: result.placement ?? null,
    medal: result.medal || null,
    publicationStatus: result.publicationStatus || '',
    directProfileId: row?.athlete_profile_id || null,
    status: sportsStorySourceStatus(row, result),
    participants: (result.participants || []).map(participant => [
      participant.profileId || null,
      participant.name || '',
      participant.role || '',
      participant.position ?? null,
      Boolean(participant.isReserve)
    ])
  });
}

function sportsStorySelectedResults(resultIds, results, competition) {
  if (!Array.isArray(resultIds) || !resultIds.length) {
    throw new Error('Bitte mindestens ein Ergebnis auswählen.');
  }
  if (!competition?.id) {
    throw new Error('Der Veranstaltungskontext benötigt eine stabile Veranstaltungs-ID.');
  }

  const rowsById = new Map();
  const signaturesById = new Map();
  for (const row of results || []) {
    const rawId = row?.id || row?.viewModel?.id;
    if (!rawId) continue;
    const id = String(rawId);
    const result = sportsStoryResultViewModel(row, competition);
    const signature = sportsStoryResultSignature(row, result);
    if (signaturesById.has(id) && signaturesById.get(id) !== signature) {
      throw new Error(`Die kanonischen Daten zur Ergebnis-ID ${id} sind widersprüchlich.`);
    }
    if (!rowsById.has(id)) rowsById.set(id, { row, result });
    signaturesById.set(id, signature);
  }

  const uniqueIds = [...new Set(resultIds.map(String))];
  const selected = uniqueIds.map(id => rowsById.get(id));
  if (selected.some(item => !item)) {
    throw new Error('Mindestens ein ausgewähltes Ergebnis ist nicht mehr verfügbar.');
  }
  for (const { row, result } of selected) {
    const eventId = String(row.competition_id || row.viewModel?.competition?.id || '');
    if (!eventId || eventId !== String(competition.id) ||
        String(result.competition?.id || '') !== String(competition.id)) {
      throw new Error('Alle ausgewählten Ergebnisse müssen zur gewählten Veranstaltung gehören.');
    }
    if (!(result.participants || []).length ||
        result.participants.some(person => !String(person.name || '').trim())) {
      throw new Error(`Für Ergebnis ${result.id} fehlt eine darstellbare Beteiligung.`);
    }
  }
  return selected;
}

function createSportsStoryViewModel(definition, results, competition, options = {}) {
  const storyType = definition?.storyType;
  if (!SPORTS_STORY_LABELS[storyType]) {
    throw new Error('Der gewählte Storytyp wird nicht unterstützt.');
  }
  if (!SPORTS_STORY_FORMATS[definition?.format]) {
    throw new Error('Das gewählte Ausgabeformat wird nicht unterstützt.');
  }
  if (definition.theme && definition.theme !== 'slzb-default') {
    throw new Error('Das gewählte Design wird nicht unterstützt.');
  }
  if (!['auto', 'none'].includes(definition.media?.mode || 'auto')) {
    throw new Error('Der gewählte Fotomodus wird nicht unterstützt.');
  }
  if (definition.motion?.enabled !== undefined &&
      typeof definition.motion.enabled !== 'boolean') {
    throw new Error('Die Bewegungseinstellung muss ein Ja/Nein-Wert sein.');
  }

  const selected = sportsStorySelectedResults(definition.resultIds, results, competition);
  if (storyType === 'single-result' && selected.length !== 1) {
    throw new Error('Ein Einzelergebnis benötigt genau ein ausgewähltes Ergebnis.');
  }
  if (storyType === 'athlete-selected-results') {
    const profileId = String(definition.profileId || '');
    if (!profileId) {
      throw new Error('Für ausgewählte Athleten-Ergebnisse wird eine Profil-ID benötigt.');
    }
    if (selected.length < 2) {
      throw new Error('Für „Ausgewählte Ergebnisse“ müssen mindestens zwei Ergebnisse ausgewählt sein.');
    }
    if (selected.some(({ row, result }) =>
      !sportsStoryParticipantIds(row, result).has(profileId)
    )) {
      throw new Error('Alle ausgewählten Ergebnisse müssen dieselbe identifizierte Person enthalten.');
    }
  }
  if (storyType === 'selected-event-results' && selected.length < 2) {
    throw new Error('Für ausgewählte Event-Ergebnisse müssen mindestens zwei Ergebnisse ausgewählt sein.');
  }
  const approvedMedia = options.approvedProfileMediaById || {};
  const approvedEventMedia = options.approvedEventMediaByResultId || {};
  const storyResults = selected.map(({ row, result }) => {
    const sportingStatus = sportsStorySourceStatus(row, result);
    const blockedStatus = sportsStoryStatusBlocks(sportingStatus);
    const participants = (result.participants || []).map(person => ({
      profileId: person.profileId || null,
      name: person.name,
      role: person.role || null,
      position: person.position ?? null,
      isReserve: Boolean(person.isReserve),
      profileMedia:
        definition.media?.mode !== 'none' && person.profileId
          ? approvedMedia[String(person.profileId)] || null
          : null
    }));
    const resultText = String(result.value?.text || '');
    const resultValue = result.value?.number ?? null;
    const resultUnit = result.value?.unit || '';
    const resultType = String(result.resultType || row.result_type || 'individual');

    const storyResult = {
      id: String(result.id),
      resultType,
      isTeam: ['team', 'relay', 'mixed', 'match'].includes(resultType.toLowerCase()) ||
        participants.length > 1,
      discipline: result.discipline || '',
      category: result.category || '',
      round: result.round || '',
      placement: blockedStatus ? null : result.placement,
      medal: blockedStatus ? null : result.medal || null,
      resultText,
      resultValue,
      resultUnit,
      sportingStatus,
      publicationStatus: result.publicationStatus || '',
      participants
    };
    storyResult.selectedMedia = typeof podiumSelectOutputMedia === 'function'
      ? podiumSelectOutputMedia(storyResult, approvedEventMedia, approvedMedia)
      : null;
    storyResult.mediaChoices = typeof podiumOutputMediaChoices === 'function'
      ? podiumOutputMediaChoices(storyResult, approvedEventMedia, approvedMedia)
      : storyResult.selectedMedia ? [storyResult.selectedMedia] : [];
    storyResult.mediaSelection = 'auto';
    return storyResult;
  });

  const profileId = storyType === 'athlete-selected-results' ? String(definition.profileId) : null;
  const sourceProfile = profileId
    ? (competition.participants || []).find(profile => String(profile.id) === profileId) ||
      selected.flatMap(({ row }) => row.participants || [])
        .find(person => String(person.athlete_profile_id || person.profile?.id || '') === profileId &&
          String(person.profile?.id || '') === profileId)?.profile
    : null;
  const selectedPerson = profileId
    ? storyResults.flatMap(result => result.participants).find(person => String(person.profileId) === profileId)
    : null;
  return {
    family: 'sports-story',
    storyType,
    storyLabel: SPORTS_STORY_LABELS[storyType],
    resultIds: storyResults.map(result => result.id),
    profileId,
    athlete: profileId ? {
      id: profileId,
      name: sourceProfile?.name || selectedPerson?.name || '',
      sportart: sourceProfile?.sportart || '',
      klasse: sourceProfile?.klasse || '',
      kader: sourceProfile?.kader || '',
      photo: selectedPerson?.profileMedia || null
    } : null,
    format: definition.format,
    theme: definition.theme || 'slzb-default',
    motion: { enabled: Boolean(definition.motion?.enabled) },
    competition: {
      id: String(competition.id),
      name: String(competition.name || ''),
      location: String(competition.location || ''),
      startsOn: competition.starts_on || null,
      endsOn: competition.ends_on || null
    },
    results: storyResults
  };
}

function paginateStoryResults(story, format = story?.format) {
  const capacity = SPORTS_STORY_PAGE_CAPACITIES[format];
  if (!capacity) throw new Error('Das gewählte Paginierungsformat wird nicht unterstützt.');
  if (!Array.isArray(story?.results) || !story.results.length) {
    throw new Error('Für die Paginierung werden Ergebnisse benötigt.');
  }
  const resultIds = story.results.map(result => String(result?.id || ''));
  if (resultIds.some(id => !id) || new Set(resultIds).size !== resultIds.length) {
    throw new Error('Die Ergebnisliste enthält fehlende oder doppelte Ergebnis-IDs.');
  }
  if (story.resultIds &&
      JSON.stringify(story.resultIds.map(String)) !== JSON.stringify(resultIds)) {
    throw new Error('Die Ergebnis-IDs stimmen nicht mit der Story-Auswahl überein.');
  }
  const total = Math.ceil(story.results.length / capacity);
  return Array.from({ length: total }, (_, index) => {
    const start = index * capacity;
    const results = story.results.slice(start, start + capacity);
    return {
      index: index + 1,
      total,
      resultIds: results.map(result => String(result.id)),
      results
    };
  });
}

function sportsStoryPageViewModel(story, page) {
  return {
    ...story,
    resultIds: page.resultIds,
    results: page.results,
    page: { index: page.index, total: page.total }
  };
}

function sportsStoryFrameHasOverflow(frame, format) {
  const document = frame?.contentDocument;
  if (!document) return true;
  if (format === 'print-a3-landscape') {
    return [...document.querySelectorAll('.story-sheet,.story-result')]
      .some(node => node.scrollHeight > node.clientHeight + 1 ||
        node.scrollWidth > node.clientWidth + 1);
  }
  const scenes = [...document.querySelectorAll('.scene')];
  return scenes.some(scene => {
    const previousDisplay = scene.style.display;
    scene.style.display = 'flex';
    const overflows = [
      scene.querySelector('.story-list'),
      scene.querySelector('.result-card'),
      scene.querySelector('.reference-athlete-content'),
      ...scene.querySelectorAll('.story-result')
    ].filter(Boolean).some(node =>
      node.scrollHeight > node.clientHeight + 1 ||
      node.scrollWidth > node.clientWidth + 1
    );
    scene.style.display = previousDisplay;
    return overflows;
  });
}

function sportsStoryResultText(result) {
  if (String(result.resultText || '').trim()) return result.resultText;
  if (result.resultValue === null || result.resultValue === undefined) return '';
  return `${result.resultValue}${result.resultUnit ? ` ${result.resultUnit}` : ''}`;
}

function sportsStoryParticipantNames(result) {
  return result.participants.map(person => person.name).filter(Boolean).join(' · ');
}

function sportsStoryTeamDetails(result) {
  if (!result.isTeam) return '';
  return result.participants.map(person => {
    const details = [
      person.position ? `Position ${person.position}` : '',
      person.role && person.role !== 'athlete' ? person.role : '',
      person.isReserve ? 'Reserve' : ''
    ].filter(Boolean);
    return details.length ? `${person.name} (${details.join(' · ')})` : person.name;
  }).join(' · ');
}

function sportsStoryContext(result, competition) {
  return [
    result.discipline,
    result.category,
    result.round,
    competition.location
  ].filter(Boolean).join(' · ');
}

function sportsStoryResultImage(result) {
  if (result?.mediaSelection === 'none') return null;
  return result?.selectedMedia?.url ||
    (result?.isTeam ? null : result?.participants?.find(person => person.profileMedia)?.profileMedia) ||
    null;
}

function sportsStoryEscapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function sportsStoryEmbeddedData(viewModel) {
  return JSON.stringify(viewModel)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

const SPORTS_STORY_REFERENCE_CSS = `
.reference-result,.reference-athlete{position:relative;width:100%;height:100%;min-height:0;overflow:hidden;border-radius:14px;color:#fff;font-family:Montserrat,Arial,sans-serif;container-type:size}
.reference-result{background:linear-gradient(90deg,rgba(3,21,45,.97),rgba(6,58,114,.72))}
.reference-photo{position:absolute;inset:0;background-repeat:no-repeat;opacity:.52}
.reference-result .reference-scrim{position:absolute;inset:0;background:linear-gradient(90deg,rgba(3,21,45,.98) 0%,rgba(3,21,45,.80) 52%,rgba(3,21,45,.18) 100%)}
.reference-result-content{position:relative;z-index:1;padding:5cqh 4cqw;overflow-wrap:anywhere}
.reference-event{font-size:clamp(12px,3cqh,32px);font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#78d5ff}
.reference-title{font-size:clamp(18px,7cqh,68px);line-height:1.05;margin:2cqh 0 1cqh;color:#fff}
.reference-names{font-size:clamp(16px,5cqh,48px);font-weight:700;color:#fff;overflow-wrap:anywhere}
.reference-value{font-size:clamp(18px,6cqh,58px);margin-top:3cqh;color:#fff}
.reference-place{display:inline-block;margin-top:3cqh;padding:1cqh 1.5cqw;background:#dfb84d;color:#03152d;font-size:clamp(14px,4cqh,40px);font-weight:900}
.reference-details{font-size:clamp(12px,3cqh,28px);color:#d9edf9;margin-top:1cqh}
.reference-athlete{background:#020b18}
.reference-athlete .reference-photo{opacity:1}
.reference-athlete .reference-scrim{position:absolute;inset:0;background:linear-gradient(0deg,rgba(2,11,24,.97) 0%,rgba(2,11,24,.72) 42%,rgba(2,11,24,.08) 78%)}
.reference-athlete-content{position:absolute;left:4cqw;right:4cqw;bottom:4cqh;max-height:90%;overflow:auto;overflow-wrap:anywhere}
.reference-kicker{display:inline-block;background:#dfb84d;color:#03152d;padding:1cqh 1.5cqw;font-size:clamp(12px,2.5cqh,28px);font-weight:900;text-transform:uppercase;letter-spacing:.08em}
.reference-athlete-name{font-size:clamp(22px,8cqh,76px);line-height:.95;text-transform:uppercase;margin:2cqh 0 1cqh;color:#fff}
.reference-athlete-meta{font-size:clamp(12px,3cqh,30px);font-weight:700;color:#d9edf9}
.reference-athlete-event{font-size:clamp(12px,3cqh,30px);margin-top:2cqh;color:#fff}
.reference-athlete-results{display:flex;flex-wrap:wrap;gap:.6cqh;margin-top:2cqh}
.reference-athlete-result{background:#063a72cc;border-left:3px solid #78d5ff;padding:.7cqh 1cqw;font-size:clamp(12px,2.5cqh,25px);color:#fff}
.reference-athlete-result-photo{display:inline-block;width:3cqh;height:3cqh;margin-right:.6cqw;vertical-align:middle;background-repeat:no-repeat}
`;

function sportsStoryReferenceResultHtml(result, competition, image, crop) {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const coord = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const names = (result.participants || []).map(person => person.name).filter(Boolean).join(' · ');
  const title = [result.discipline, result.round].filter(Boolean).join(' - ') ||
    (result.isTeam ? 'Staffel- / Teamergebnis' : 'Sportliches Ergebnis');
  const value = String(result.resultText || '').trim() ||
    (result.resultValue == null ? '' : `${result.resultValue}${result.resultUnit ? ` ${result.resultUnit}` : ''}`);
  const place = [result.medal && result.medal !== 'keine' ? result.medal : '', result.placement ? `${result.placement}. Platz` : ''].filter(Boolean).join(' - ');
  const context = [result.category, competition.location].filter(Boolean).join(' · ');
  const details = (result.participants || []).filter(person => result.isTeam).map(person =>
    [...new Set([person.name, person.position ? `Position ${person.position}` : '', person.role && person.role !== 'athlete' ? person.role : '', person.isReserve ? 'Reserve' : ''].filter(Boolean))].join(' · ')
  ).join(' | ');
  return `<div class="reference-result" data-result-id="${escape(result.id)}">
    ${image ? `<div class="reference-photo result-photo crop-photo" role="img" aria-label="Freigegebenes Ergebnisfoto" data-crop-src="${escape(image)}" data-crop-x="${coord(crop?.x, .5)}" data-crop-y="${coord(crop?.y, .5)}" data-crop-zoom="${coord(crop?.zoom, 1)}"></div><div class="reference-scrim"></div>` : ''}
    <div class="reference-result-content"><div class="reference-event">${escape(competition.name)}</div>
    <h3 class="reference-title">${escape(title)}</h3>
    ${names ? `<div class="reference-names names">${escape(names)}</div>` : ''}
    ${value ? `<div class="reference-value value">${escape(value)}</div>` : ''}
    ${place ? `<div class="reference-place">${escape(place)}</div>` : ''}
    ${details ? `<div class="reference-details">${escape(details)}</div>` : ''}
    ${context ? `<div class="reference-details">${escape(context)}</div>` : ''}
    ${result.isTeam ? '<div class="reference-details">Team / Staffel</div>' : ''}
    ${result.sportingStatus && !['OK','VALID','RESULT'].includes(String(result.sportingStatus).toUpperCase()) ? `<div class="reference-details">${escape(result.sportingStatus)}</div>` : ''}
    </div></div>`;
}

function sportsStoryReferenceAthleteHtml(profile, competition, results, image, crop) {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const coord = (value, fallback) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const meta = [profile.sportart, profile.klasse, profile.kader].filter(Boolean).join(' · ');
  return `<div class="reference-athlete">
    ${image ? `<div class="reference-photo crop-photo" role="img" aria-label="Freigegebenes Foto" data-crop-src="${escape(image)}" data-crop-x="${coord(crop?.x, .5)}" data-crop-y="${coord(crop?.y, .2)}" data-crop-zoom="${coord(crop?.zoom, 1)}"></div>` : ''}
    <div class="reference-scrim"></div><div class="reference-athlete-content">
    <div class="reference-kicker">Athlet im Fokus</div><h2 class="reference-athlete-name">${escape(profile.name)}</h2>
    ${meta ? `<div class="reference-athlete-meta">${escape(meta)}</div>` : ''}
    ${competition.name ? `<div class="reference-athlete-event"><strong>${escape(competition.name)}</strong></div>` : ''}
    ${results.length ? `<div class="reference-athlete-results story-list">${results.map(result => {
      const value = String(result.resultText || '').trim() || (result.resultValue == null ? '' : `${result.resultValue}${result.resultUnit ? ` ${result.resultUnit}` : ''}`);
      const status = result.sportingStatus && !['OK','VALID','RESULT'].includes(String(result.sportingStatus).toUpperCase()) ? result.sportingStatus : '';
      const text = [result.discipline, result.category, result.round, value, result.medal && result.medal !== 'keine' ? result.medal : '', result.placement ? `${result.placement}. Platz` : '', status].filter(Boolean).join(' · ');
      const selectedPhoto = result.mediaSelection === 'none' ? '' : result.selectedMedia?.url;
      const photo = selectedPhoto === image ? '' : selectedPhoto;
      const position = result.crop || {};
      return `<div class="reference-athlete-result story-result" data-result-id="${escape(result.id)}">${photo ? `<span class="reference-athlete-result-photo crop-photo" role="img" aria-label="Freigegebenes Ergebnisfoto" data-crop-src="${escape(photo)}" data-crop-x="${coord(position.x, .5)}" data-crop-y="${coord(position.y, .5)}" data-crop-zoom="${coord(position.zoom, 1)}"></span>` : ''}${escape(text)}</div>`;
    }).join('')}</div>` : ''}
    </div></div>`;
}

function sportsStoryAthleteAchievementText(result) {
    const status = result.sportingStatus &&
      !['OK', 'VALID', 'RESULT'].includes(String(result.sportingStatus).toUpperCase())
      ? result.sportingStatus
      : '';
    return [
      result.placement ? `${result.placement}. Platz` : '',
      result.discipline,
      result.category,
      result.round,
      sportsStoryResultText(result),
      result.medal && result.medal !== 'keine' ? result.medal : '',
      status
    ].filter(Boolean).join(' · ');
}

async function sportsStoryRendererProfileImage(url) {
    if (!url) return null;
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error('Das freigegebene Athletenfoto konnte nicht geladen werden.'));
      image.src = url;
    });
    return image;
}

async function renderSportsStoryAthletePages(viewModel) {
    const dimensions = SPORTS_STORY_ATHLETE_RENDERER_FORMATS[viewModel?.format];
    if (viewModel?.storyType !== 'athlete-selected-results' || !viewModel.athlete?.id) {
      throw new Error('Für den Original-Athletenrenderer wird ein ausgewähltes Athletenprofil benötigt.');
    }
    if (!dimensions) {
      throw new Error('Der Original-Athletenrenderer ist nur für Monitor Full, Monitor Split und Reel verfügbar.');
    }
    if (typeof zeichneAthletQuadrat !== 'function') {
      throw new Error('Der Original-Athletenrenderer ist nicht verfügbar.');
    }

    const pages = paginateStoryResults(viewModel);
    const profileImage = await sportsStoryRendererProfileImage(viewModel.athlete.photo);
    const photoResult = viewModel.results.find(result =>
      result.selectedMedia?.url === viewModel.athlete.photo
    );
    const crop = photoResult?.crop || { x: 0.5, y: 0.5, zoom: 1 };
    const previousOffset = window._bildOffset;
    const previousZoom = window._bildZoom;

    try {
      window._bildOffset = { x: crop.x, y: crop.y };
      window._bildZoom = crop.zoom;
      return await Promise.all(pages.map(async page => {
        const canvas = document.createElement('canvas');
        canvas.width = dimensions.width;
        canvas.height = dimensions.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Die Canvas-Vorschau konnte nicht vorbereitet werden.');
        await zeichneAthletQuadrat(context, dimensions.width, dimensions.height, {
          name: viewModel.athlete.name,
          sportart: viewModel.athlete.sportart,
          kader: viewModel.athlete.kader,
          klasse: viewModel.athlete.klasse,
          veranstaltung: viewModel.competition.name,
          ort: viewModel.competition.location,
          erfolge: page.results.map(sportsStoryAthleteAchievementText).filter(Boolean),
          bild: profileImage,
          akzent: 'blau',
          cardTopRatio: viewModel.format === 'reel-9x16' ? 0.33 : 0.35,
          showHeader: viewModel.format !== 'reel-9x16'
        });
        return {
          index: page.index,
          total: page.total,
          src: canvas.toDataURL('image/png')
        };
      }));
    } finally {
      window._bildOffset = previousOffset;
      window._bildZoom = previousZoom;
    }
}

async function createSportsStoryScreenOutputHtml(viewModel, logoDataUrl = null) {
    const rendererImages =
      SPORTS_STORY_ATHLETE_RENDERER_FORMATS[viewModel.format] &&
      viewModel.storyType === 'athlete-selected-results'
        ? await renderSportsStoryAthletePages(viewModel)
        : null;
    return createSportsStoryScreenHtml(viewModel, logoDataUrl, rendererImages);
}

function createSportsStoryScreenHtml(viewModel, logoDataUrl = null, athleteRendererImages = null) {
  const pages = paginateStoryResults(viewModel);
    const athleteOutput = Boolean(
      SPORTS_STORY_ATHLETE_RENDERER_FORMATS[viewModel.format] &&
      viewModel.storyType === 'athlete-selected-results'
    );
    if (athleteOutput &&
        (!Array.isArray(athleteRendererImages) || athleteRendererImages.length !== pages.length)) {
      throw new Error('Die Vorschau des Original-Athletenrenderers fehlt oder ist unvollständig.');
    }
    const embeddedData = sportsStoryEmbeddedData({
    ...viewModel,
    pages: pages.map(page => ({
      index: page.index,
      total: page.total,
      resultIds: page.resultIds,
      results: page.results
      })),
      ...(athleteOutput ? { rendererImages: athleteRendererImages } : {})
  });
  const embeddedLogo = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
    ? `<img class="brand-logo" src="${logoDataUrl}" alt="SLZB">`
    : '';
  const isScreenOutput = Boolean(SPORTS_STORY_ATHLETE_RENDERER_FORMATS[viewModel.format]);
  const isSplit = viewModel.format === 'screen-split';
  const isReel = viewModel.format === 'reel-9x16';
  const screenDimensions = SPORTS_STORY_ATHLETE_RENDERER_FORMATS[viewModel.format] ||
    { width: 1920, height: 1080 };
  const title = sportsStoryEscapeHtml(viewModel.storyLabel);
  const formatClass = isSplit ? 'format-screen-split'
    : isReel ? 'format-reel' : 'format-screen-full';
  const transitionScript = !viewModel.motion.enabled
    ? ''
    : isScreenOutput
      ? `let index=0,timer;const startScene=()=>{const duration=Number(scenes[index].dataset.duration)||1800;timer=setTimeout(advanceScene,Math.max(0,duration-1600))};const advanceScene=()=>{scenes[index].classList.remove('active','exiting');index=(index+1)%scenes.length;scenes[index].classList.add('active');startScene()};const update=()=>{clearTimeout(timer);if(preference.matches){staticScene();return}scenes.forEach(scene=>scene.classList.remove('active','exiting'));index=0;scenes[0].classList.add('active');startScene()};preference.addEventListener('change',update);if(!preference.matches)startScene();`
      : `let index=0,timer,transitionToken=0,transitionHandler=null;const wipe=document.querySelector('.broadcast-wipe');const cancelTransition=()=>{clearTimeout(timer);transitionToken++;if(wipe&&transitionHandler){wipe.removeEventListener('animationend',transitionHandler);transitionHandler=null}if(wipe)wipe.classList.remove('cover','hold','reveal');scenes.forEach(scene=>scene.classList.remove('pending','exiting'))};const startScene=()=>{const duration=Number(scenes[index].dataset.duration)||1800;timer=setTimeout(beginTransition,Math.max(0,duration-1600))};const beginTransition=()=>{if(!wipe){scenes[index].classList.remove('active');index=(index+1)%scenes.length;scenes[index].classList.add('active');startScene();return}const previous=scenes[index];const nextIndex=(index+1)%scenes.length;const next=scenes[nextIndex];next.classList.add('pending');const token=++transitionToken;transitionHandler=event=>{if(event.target!==wipe||token!==transitionToken)return;if(event.animationName==='storyWipeCover'){previous.classList.remove('active','exiting');next.classList.remove('pending');next.classList.add('active');index=nextIndex;wipe.classList.remove('cover');wipe.classList.add('hold');timer=setTimeout(()=>{if(token!==transitionToken)return;wipe.classList.remove('hold');wipe.classList.add('reveal')},700)}else if(event.animationName==='storyWipeReveal'){wipe.classList.remove('reveal');wipe.removeEventListener('animationend',transitionHandler);transitionHandler=null;startScene()}};wipe.addEventListener('animationend',transitionHandler);wipe.classList.add('cover')};const update=()=>{clearTimeout(timer);cancelTransition();if(preference.matches){staticScene();return}scenes.forEach(scene=>scene.classList.remove('active','exiting'));index=0;scenes[0].classList.add('active');startScene()};preference.addEventListener('change',update);if(!preference.matches)startScene();`;
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>SLZB · ${title}</title>
<style>
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#101820;color:#fff;font-family:Montserrat,Arial,sans-serif}
.crop-photo{background-repeat:no-repeat;overflow:hidden}
.story-screen{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);container-type:size;width:1920px;height:1080px;overflow:hidden;padding:70px 100px;background:radial-gradient(ellipse at 82% 10%,rgba(0,83,151,.48),transparent 40%),linear-gradient(135deg,#003366,#15171b 64%,#24151a)}
.story-screen::before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 58%,rgba(226,0,26,.17) 58%,rgba(226,0,26,.08) 71%,transparent 71%);pointer-events:none}
.brand{position:absolute;z-index:4;top:42px;left:100px;height:70px;display:flex;align-items:center}.brand-logo{height:70px;max-width:180px;object-fit:contain}.brand-text{font-size:30px;font-weight:900;letter-spacing:.08em}.story-label{position:absolute;z-index:4;right:100px;top:58px;color:#e3b23c;font-size:24px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}
.scene{position:absolute;inset:145px 100px 75px;display:none;align-items:center;justify-content:center}.scene.active,.scene.pending{display:flex}.scene.pending{visibility:hidden}.intro,.selection,.outro{flex-direction:column;align-items:flex-start;text-align:left}.eyebrow{color:#e3b23c;font-size:26px;font-weight:850;letter-spacing:.15em;text-transform:uppercase}.event{font-size:76px;line-height:1.04;font-weight:900;margin:26px 0 16px;overflow-wrap:anywhere}.subline{font-size:30px;line-height:1.25;color:#d9e0e7;overflow-wrap:anywhere}.result-card{width:100%;max-height:100%;padding:48px 56px;border-left:9px solid #e2001a;background:linear-gradient(110deg,rgba(255,255,255,.11),rgba(255,255,255,.025));overflow-wrap:anywhere}.result-card[data-team="true"]{border-left-color:#e3b23c}.placement{color:#e3b23c;font-size:clamp(24px,4cqw,56px);font-weight:900;letter-spacing:.06em}.names{font-size:clamp(30px,5cqw,76px);line-height:1.06;font-weight:900;margin:20px 0;overflow-wrap:anywhere}.value{font-size:clamp(24px,3cqw,46px);font-weight:750;color:#f3d37e;margin-top:16px;overflow-wrap:anywhere}.context{font-size:clamp(16px,1.8cqw,27px);line-height:1.3;color:#c5d1dc;margin-top:16px;overflow-wrap:anywhere}.badge{display:inline-block;margin:14px 10px 0 0;padding:6px 12px;border:1px solid rgba(255,255,255,.32);border-radius:999px;font-size:18px;color:#e9edf1}.members{display:flex;flex-wrap:wrap;gap:12px;margin-top:22px}.members img,.member-fallback{width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid rgba(227,178,60,.85)}.member-fallback{display:grid;place-items:center;background:#164b78;font-size:20px;font-weight:800}.story-list{display:grid;grid-template-rows:repeat(var(--story-count),minmax(0,1fr));gap:14px;width:100%;min-height:0;overflow:hidden}.story-result{display:grid;grid-template-columns:minmax(170px,24%) 1fr;gap:18px;padding:14px 22px;border-bottom:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.055);min-width:0;min-height:0;overflow:hidden}.story-result[data-team="true"]{border-left:6px solid #e3b23c}.story-result .placement{font-size:clamp(19px,2.1cqw,34px)}.story-result .names{font-size:clamp(20px,2.6cqw,42px);margin:0}.story-result .member-details{font-size:clamp(12px,1.2cqw,19px);color:#d9e0e7;margin-top:6px;overflow-wrap:anywhere}.story-result .value{font-size:clamp(18px,2cqw,32px);margin-top:8px}.story-result .context{font-size:clamp(14px,1.45cqw,23px);margin-top:7px}.story-result .members{margin-top:8px}.story-result .members img,.story-result .member-fallback{width:38px;height:38px;font-size:14px}.story-page{justify-content:flex-start;align-items:stretch}.story-page-title{font-size:clamp(22px,3cqw,42px);line-height:1.05;margin:0 0 10px}.story-page-counter{font-size:clamp(12px,1.3cqw,18px);color:#c5d1dc;margin-bottom:12px}.story-page .story-list{flex:1}.static-page-controls{display:none;align-items:center;justify-content:space-between;gap:12px;width:100%;margin-top:12px}.static-paging .static-page-controls{display:flex}.static-page-controls button{border:1px solid rgba(255,255,255,.5);border-radius:8px;padding:8px 16px;background:#003366;color:#fff;font:inherit}.footer{position:absolute;left:0;right:0;bottom:28px;text-align:center;color:rgba(255,255,255,.72);font-size:17px}
.motion-enabled .scene.active:not(.exiting) .result-card,.motion-enabled .scene.active:not(.exiting) .story-result{animation:storyIn .42s both}.motion-enabled .scene.exiting .result-card,.motion-enabled .scene.exiting .story-result{animation:storyOut .25s both}@keyframes storyIn{from{opacity:0;transform:translateX(22px)}to{opacity:1;transform:none}}@keyframes storyOut{to{opacity:0;transform:translateX(-20px)}}@media(prefers-reduced-motion:reduce){.story-screen *{animation:none!important;transition:none!important}}
.story-screen.format-screen-split .event{font-size:clamp(30px,4.2cqh,46px)}
.story-screen.format-reel .event{font-size:clamp(32px,4.5cqh,50px)}
.story-screen{background:linear-gradient(180deg,#bd0018 0%,#8d0018 42%,#1b1c1f 100%)}
.story-screen::before{background:linear-gradient(120deg,transparent 58%,rgba(226,0,26,.2) 58%,rgba(226,0,26,.08) 72%,transparent 72%)}
.brand-text{color:#fff;font-style:italic;letter-spacing:.04em}
.story-label{color:#fff}
.result-card{display:flex;align-items:stretch;gap:0;padding:0;border:0;border-left:9px solid #e2001a;border-radius:12px;background:rgba(255,255,255,.62);color:#003366;box-shadow:0 12px 35px rgba(0,0,0,.2);overflow:hidden}
.result-card[data-team="true"]{border-left-color:#c9a227}
.result-details{position:relative;z-index:1;align-self:center;min-width:0;width:100%;padding:30px 38px}
.result-card .placement{color:#e2001a}
.result-card .names{color:#003366}
.result-card .value{color:#003366}
.result-card .context{color:#243d56}
.result-card .badge{color:#003366;border-color:rgba(0,51,102,.28)}
.result-photo{display:block;width:40%;height:100%;flex:none;object-fit:cover;object-position:center}
.result-card:not(:has(.result-photo)){background:linear-gradient(110deg,rgba(255,255,255,.88),rgba(255,255,255,.68))}
.result-card:not(:has(.result-photo))::after{content:attr(data-place);position:absolute;right:3%;top:50%;transform:translateY(-55%);font-size:min(50cqh,420px);line-height:.75;font-weight:900;color:rgba(226,0,26,.12);pointer-events:none}
.story-result{position:relative;background:rgba(255,255,255,.72);border-left:6px solid #e2001a;border-radius:8px;color:#003366}
.story-result[data-team="true"]{border-left-color:#c9a227}
.story-result .details{min-width:0}
.story-result .names{color:#003366}
.story-result .context,.story-result .member-details{color:#40546a}
.story-result .value{color:#003366}
.story-result .story-photo{width:clamp(52px,8cqh,110px);height:100%;object-fit:cover;object-position:center;flex:none}
${isScreenOutput ? '' : window.podiumBroadcastWipeStyles('storyWipe')}
.story-screen.format-screen-full{background:#1b1c1f}
.story-screen.format-screen-full::before{background:none}
.story-screen.format-screen-full .scene{inset:10cqh 6cqw 8cqh}
.format-screen-full .result-card{height:100%;max-height:none;position:relative;padding:0;background:transparent;overflow:hidden}
.format-screen-full .result-photo{position:absolute;inset:0 auto 0 0;width:48%;height:100%}
.format-screen-full .result-details{margin-left:48%;padding:4cqh 3cqw;background:linear-gradient(90deg,rgba(255,255,255,.86),rgba(255,255,255,.7));border-left:7px solid #e2001a}
.format-screen-split .result-card{height:100%;flex-direction:column;border-left:0;border-top:8px solid #e2001a}
.format-screen-split .result-photo{width:100%;height:43%;object-fit:cover}
.format-screen-split .result-details{padding:3cqh 4cqw}
.format-screen-split .story-result{grid-template-columns:minmax(0,18cqw) 1fr;padding:1.2cqh 2cqw}
.format-reel .brand,.format-reel .story-label{display:none}
.story-screen.format-reel{background:#1b1c1f}
.story-screen.format-reel .scene{inset:0}
.format-reel .result-card{height:100%;width:100%;position:relative;justify-content:flex-end;border:0;border-radius:0;background:linear-gradient(0deg,rgba(0,0,0,.78),transparent 72%);box-shadow:none}
.format-reel .result-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.format-reel .result-details{align-self:flex-end;margin:0 6cqw 9cqh;padding:2.5cqh 4cqw;border-left:8px solid #e2001a;border-radius:12px;background:rgba(255,255,255,.78)}
.format-reel .names,.format-reel .value,.format-reel .context{color:#003366}
.format-reel .footer{bottom:4cqh}
.motion-enabled.format-reel .scene.active:not(.exiting) .result-card{animation:reelCardIn .4s .4s cubic-bezier(.2,.75,.25,1) both}
.motion-enabled.format-reel .scene.active:not(.exiting) .result-photo{animation:reelPhotoDrift 14s ease-in-out both}
.motion-enabled.format-reel .scene.active:not(.exiting) .names{animation:reelTextReveal .4s .6s both}
.motion-enabled.format-reel .scene.active:not(.exiting) .value{animation:reelTextReveal .4s .75s both}
.motion-enabled.format-reel .scene.active:not(.exiting) .context{animation:reelTextReveal .4s .75s both}
.motion-enabled.format-reel .scene.active:not(.exiting) .story-result:nth-child(1){animation-delay:.1s}
.motion-enabled.format-reel .scene.active:not(.exiting) .story-result:nth-child(2){animation-delay:.22s}
.motion-enabled.format-reel .scene.active:not(.exiting) .story-result:nth-child(3){animation-delay:.34s}
@keyframes reelCardIn{from{opacity:0;transform:translateY(4cqh) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes reelPhotoDrift{from{transform:scale(1.04)}to{transform:scale(1.12)}}
@keyframes reelTextReveal{from{opacity:0;transform:translateY(1.2cqh)}to{opacity:1;transform:translateY(0)}}
.motion-enabled .scene.active:not(.exiting) .result-photo{animation:storyPhotoIn .4s both}
.motion-enabled .scene.active:not(.exiting) .result-details{animation:storyGlassIn .4s .4s both}
.motion-enabled .scene.active:not(.exiting) .placement{animation:storyTextIn .38s .5s both}
.motion-enabled .scene.active:not(.exiting) .names{animation:storyTextIn .4s .6s both}
.motion-enabled .scene.active:not(.exiting) .value,.motion-enabled .scene.active:not(.exiting) .badge,.motion-enabled .scene.active:not(.exiting) .context{animation:storyTextIn .38s .75s both}
.motion-enabled.format-reel .scene.active:not(.exiting) .result-photo{animation:reelPhotoDrift 14s ease-in-out both}
.motion-enabled.format-reel .scene.active:not(.exiting) .names{animation:reelTextReveal .4s .6s both}
.motion-enabled.format-reel .scene.active:not(.exiting) .value,.motion-enabled.format-reel .scene.active:not(.exiting) .context{animation:reelTextReveal .4s .75s both}
@keyframes storyPhotoIn{from{opacity:0;transform:scale(1.015)}to{opacity:1;transform:scale(1)}}
@keyframes storyGlassIn{from{opacity:0;transform:translateY(1cqh)}to{opacity:1;transform:translateY(0)}}
@keyframes storyTextIn{from{opacity:0;transform:translateY(.8cqh)}to{opacity:1;transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.story-screen *{animation:none!important;transition:none!important}}
${isSplit || isReel ? `.story-screen.${formatClass}{width:${screenDimensions.width}px;height:${screenDimensions.height}px;padding:0;container-type:size}.format-screen-split .brand{top:3cqh;left:6cqw;height:6cqh}.format-screen-split .brand-logo{height:6cqh;max-height:64px}.format-screen-split .story-label{top:4cqh;right:6cqw;font-size:clamp(13px,2.2cqh,24px)}.format-screen-split .scene{inset:14cqh 6cqw 9cqh}.format-screen-split .event{font-size:clamp(34px,6cqh,68px)}.format-screen-split .subline{font-size:clamp(17px,3cqh,34px)}.format-screen-split .result-card{padding:4cqh 5cqw;border-left-width:1cqw}.format-screen-split .names{font-size:clamp(25px,5.5cqh,60px)}.format-screen-split .value{font-size:clamp(22px,3.8cqh,42px)}.format-screen-split .story-result{grid-template-columns:minmax(0,25cqw) 1fr;gap:2cqw;padding:1.4cqh 2.5cqw}.format-screen-split .story-result .names{font-size:clamp(18px,3.4cqh,36px)}.format-screen-split .story-result .value{font-size:clamp(16px,2.5cqh,27px)}.format-screen-split .footer{bottom:2.4cqh;font-size:clamp(11px,1.4cqh,16px)}.format-reel .brand{top:8cqh;left:8cqw}.format-reel .story-label{top:9cqh;right:8cqw}.format-reel .scene{inset:19cqh 8cqw 13cqh}.format-reel .event{font-size:clamp(34px,6cqh,76px)}.format-reel .result-card{padding:4cqh 5cqw}.format-reel .names{font-size:clamp(24px,4.5cqh,64px)}.format-reel .story-result{grid-template-columns:1fr;gap:1cqh;padding:1.5cqh 3cqw}.format-reel .story-result .names{font-size:clamp(17px,2.8cqh,40px)}.format-reel .story-result .value{font-size:clamp(16px,2.4cqh,32px)}.format-reel .footer{bottom:5cqh}` : ''}
${SPORTS_STORY_REFERENCE_CSS}
.story-screen .scene .result-card,.story-screen .scene .story-result:not(.reference-athlete-result){display:block;position:relative;width:100%;height:100%;min-height:0;padding:0;border:0;border-radius:14px;overflow:hidden;background:none;box-shadow:none}
.story-screen .scene .reference-result{overflow:visible}
.story-screen .scene .reference-result .reference-photo{position:absolute;inset:0;width:100%;height:100%;opacity:.52}
.story-screen .scene .reference-result .reference-names{font-size:clamp(16px,5cqh,48px);font-weight:700;color:#fff;margin:0;animation:none}
.story-screen .scene .reference-result .reference-value{font-size:clamp(18px,6cqh,58px);margin-top:3cqh;color:#fff;animation:none}
.story-screen .selection:not(.story-page)>.story-list{flex:1}
.story-screen .scene .story-result>.members{position:absolute;right:1cqw;bottom:1cqh;width:auto;margin:0}
.story-screen .scene .reference-athlete-results.story-list{display:flex;flex-wrap:wrap;gap:.6cqh;overflow:visible}
.story-screen .scene .reference-athlete-result.story-result{display:block;width:auto;height:auto;min-height:0;padding:.7cqh 1cqw;border:0;border-left:3px solid #78d5ff;background:#063a72cc;color:#fff}
.story-screen .scene .reference-athlete-wrap{width:100%;flex:1;min-height:0}
.story-screen .scene .reference-athlete .reference-photo{position:absolute;inset:0;width:100%;height:100%}
${athleteOutput ? '.story-screen.athlete-output{padding:0;background:#000}.story-screen.athlete-output::before{display:none}.story-screen.athlete-output .scene{inset:0;align-items:stretch}.athlete-output-image{display:block;width:100%;height:100%;object-fit:contain}.athlete-output .static-page-controls{position:absolute;z-index:5;left:2%;right:2%;bottom:2%;margin:0;color:#fff}.athlete-output .static-page-controls button{background:rgba(0,51,102,.9)}' : ''}
</style></head><body><main class="story-screen ${formatClass}${viewModel.motion.enabled ? ' motion-enabled' : ' motion-off'}${athleteOutput ? ' athlete-output' : ''}">${athleteOutput ? '' : `<div class="brand">${embeddedLogo}<span class="brand-text"${embeddedLogo ? ' hidden' : ''}>SLZB</span></div><div class="story-label">${title}</div>`}<div id="story-scenes"></div>${!isScreenOutput && !athleteOutput ? window.podiumBroadcastWipeHtml(logoDataUrl) : ''}${athleteOutput ? '' : '<div class="footer">Schul- und Leistungssportzentrum Berlin · #SLZBerlin</div>'}</main>
<script type="application/json" id="sports-story-data">${embeddedData}</script><script>
${window.podiumCropPhotoScript()}
${sportsStoryReferenceResultHtml.toString()}
${sportsStoryReferenceAthleteHtml.toString()}
const data=JSON.parse(document.getElementById('sports-story-data').textContent);const root=document.getElementById('story-scenes');const safe=value=>String(value??'');const make=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;node.textContent=safe(text);return node};const reel=${isReel};const split=${isSplit};const rootScreen=document.querySelector('.story-screen');const initials=name=>String(name||'').trim().split(/\\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]||'').join('').toLocaleUpperCase('de');
const members=(target,people,allowPhotos=true)=>{if(!allowPhotos)return;const box=make('div','members','');for(const person of people){if(person.profileMedia){const image=document.createElement('img');image.src=person.profileMedia;image.alt='';image.onerror=()=>image.replaceWith(make('span','member-fallback',initials(person.name)));box.append(image)}else box.append(make('span','member-fallback',initials(person.name)))}if(box.childElementCount)target.append(box)};
if(!data.rendererImages){const intro=document.createElement('section');intro.className='scene intro active';intro.dataset.phase='intro';intro.dataset.duration='1800';intro.append(make('div','eyebrow',data.storyLabel));intro.append(make('h1','event',data.competition.name));intro.append(make('div','subline',[data.competition.location,data.competition.startsOn].filter(Boolean).join(' · ')));root.append(intro)}
const mediaUrl=result=>result.mediaSelection==='none'?null:(result.selectedMedia?.url||(!result.isTeam?result.participants.find(person=>person.profileMedia)?.profileMedia:null));
const makeCard=result=>{const card=make('article','result-card','');card.dataset.team=String(result.isTeam);card.dataset.place=String(result.placement||'SLZB');card.innerHTML=sportsStoryReferenceResultHtml(result,data.competition,mediaUrl(result),result.crop);return card};
const makeList=results=>{const list=make('div','story-list','');list.style.setProperty('--story-count',String(results.length));for(const result of results){const row=make('article','story-result','');row.dataset.team=String(result.isTeam);row.innerHTML=sportsStoryReferenceResultHtml(result,data.competition,mediaUrl(result),result.crop);if(!mediaUrl(result))members(row,result.participants.map(person=>({...person,profileMedia:null})),!result.isTeam);list.append(row)}return list};
let selection;const resultPages=[];if(data.rendererImages){for(const page of data.rendererImages){const scene=document.createElement('section');scene.className='scene selection story-page'+(page.index===1?' active':'');scene.dataset.phase='results-page-'+page.index;scene.dataset.page=String(page.index);scene.dataset.duration='5000';const image=document.createElement('img');image.className='athlete-output-image';image.src=page.src;image.alt='Athletenvorstellung · Seite '+page.index+' von '+page.total;scene.append(image);if(page.total>1){const controls=make('div','static-page-controls','');const previous=make('button','','Zurück');previous.type='button';previous.dataset.pageAction='previous';const pageLabel=make('span','','Seite '+page.index+' von '+page.total);const next=make('button','','Weiter');next.type='button';next.dataset.pageAction='next';controls.append(previous,pageLabel,next);scene.append(controls)}root.append(scene);resultPages.push(scene)}selection=resultPages[0]}else if(data.storyType==='single-result'){data.results.forEach((result,index)=>{const scene=document.createElement('section');scene.className='scene';scene.dataset.phase='result-'+index;scene.dataset.duration='3600';scene.append(makeCard(result));root.append(scene)});selection=document.createElement('section');selection.className='scene selection';selection.dataset.phase='selection';selection.dataset.duration='5000';selection.append(make('div','eyebrow',data.storyLabel));selection.append(make('h2','event',data.competition.name));selection.append(makeList(data.results));root.append(selection)}else{for(const page of data.pages){const scene=document.createElement('section');scene.className='scene selection story-page';scene.dataset.phase='results-page-'+page.index;scene.dataset.page=String(page.index);scene.dataset.duration=String(3600+Math.max(0,page.results.length-1)*900);scene.append(make('div','eyebrow',data.storyLabel));scene.append(make('h2','event story-page-title',data.competition.name));scene.append(make('div','story-page-counter',page.total>1?'Seite '+page.index+' von '+page.total:''));if(data.storyType==='athlete-selected-results'&&data.athlete){const athlete=make('div','reference-athlete-wrap','');const photoResult=page.results.find(result=>mediaUrl(result));athlete.innerHTML=sportsStoryReferenceAthleteHtml(data.athlete,data.competition,page.results,photoResult?mediaUrl(photoResult):null,photoResult?.crop);scene.append(athlete)}else scene.append(makeList(page.results));if(page.total>1){const controls=make('div','static-page-controls','');const previous=make('button','','Zurück');previous.type='button';previous.dataset.pageAction='previous';const pageLabel=make('span','','Seite '+page.index+' von '+page.total);const next=make('button','','Weiter');next.type='button';next.dataset.pageAction='next';controls.append(previous,pageLabel,next);scene.append(controls)}root.append(scene);resultPages.push(scene)}selection=resultPages[0]};
document.querySelectorAll('.crop-photo').forEach(applyPodiumPhotoCrop);
if(reel&&!data.rendererImages){const outro=document.createElement('section');outro.className='scene outro';outro.dataset.phase='outro';outro.dataset.duration='1800';outro.append(make('div','eyebrow','Schul- und Leistungssportzentrum Berlin'));outro.append(make('h2','event','SLZB'));root.append(outro)}
const scenes=[...root.querySelectorAll('.scene')];let staticPageIndex=0;const setStaticPage=index=>{staticPageIndex=(index+resultPages.length)%resultPages.length;scenes.forEach(scene=>scene.classList.remove('active','exiting'));if(resultPages.length){rootScreen.classList.add('static-paging');resultPages[staticPageIndex].classList.add('active')}else{rootScreen.classList.remove('static-paging');selection.classList.add('active')}};resultPages.forEach((scene,index)=>scene.addEventListener('click',event=>{const action=event.target.dataset.pageAction;if(action==='previous')setStaticPage(index-1);if(action==='next')setStaticPage(index+1)}));const staticScene=()=>{if(data.storyType==='single-result'){scenes.forEach(scene=>scene.classList.remove('active','exiting'));const resultScene=scenes.find(scene=>scene.dataset.phase==='result-0');if(resultScene)resultScene.classList.add('active');return}setStaticPage(0)};const preference=window.matchMedia('(prefers-reduced-motion: reduce)');if(!data.motion.enabled||preference.matches)staticScene();
${transitionScript}
const fit=()=>{const scale=Math.min(innerWidth/${screenDimensions.width},innerHeight/${screenDimensions.height});rootScreen.style.transform='translate(-50%,-50%) scale('+scale+')'};window.addEventListener('resize',fit);fit();
</script></body></html>`;
}

function sportsStoryA3HeaderImage(viewModel) {
  if (typeof document === 'undefined' || typeof zeichneA3Header !== 'function') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1587;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  if (!context) return null;
  try {
    zeichneA3Header(context, canvas.width, {
      sportartText: viewModel.results[0]?.discipline || '',
      datum: viewModel.competition.startsOn,
      datumBis: viewModel.competition.endsOn
    }, true);
    return canvas.toDataURL('image/png');
  } catch (error) {
    console.warn('[Sports Story] SLZB-A3-Header wird als HTML gerendert:', error?.message || error);
    return null;
  }
}

function createSportsStoryPrintHtml(viewModel, logoDataUrl = null) {
  const escape = sportsStoryEscapeHtml;
  const pages = paginateStoryResults(viewModel);
  const sharedHeaderImage = sportsStoryA3HeaderImage(viewModel);
  const logo = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
    ? `<img class="logo" src="${logoDataUrl}" alt="SLZB">`
    : '<strong class="logo-text">SLZB</strong>';
  const fallbackHeaderContext = escape([
    viewModel.results[0]?.discipline,
    viewModel.results[0]?.category,
    viewModel.competition.startsOn,
    viewModel.competition.location
  ].filter(Boolean).join(' · '));
  const header = sharedHeaderImage
    ? `<header class="a3-header"><img class="a3-header-art" src="${sharedHeaderImage}" alt=""><span class="header-scope">${escape(viewModel.storyLabel)}</span><span class="header-event">${escape(viewModel.competition.name)}</span></header>`
    : `<header class="a3-header">${logo}<div class="header-copy"><div class="school">Schul- und Leistungssportzentrum Berlin</div><div class="kicker">${escape(viewModel.storyLabel)} · ${fallbackHeaderContext}</div><h1 class="event">${escape(viewModel.competition.name)}</h1></div><div class="hashtag">#SLZBerlin</div></header>`;
  const renderPage = page => {
    const rows = page.results.map(result => {
      const participants = result.participants.map(person => {
        const details = [
          person.position ? `Position ${person.position}` : '',
          person.role && person.role !== 'athlete' ? person.role : '',
          person.isReserve ? 'Reserve' : ''
        ].filter(Boolean);
        return `<span class="person">${escape(person.name)}${details.length ? ` · ${escape(details.join(' · '))}` : ''}</span>`;
      }).join(' · ');
      const facts = [
        result.placement ? `${result.placement}. Platz` : '',
        sportsStoryResultText(result),
        result.sportingStatus && !['OK', 'VALID', 'RESULT'].includes(result.sportingStatus.toUpperCase())
          ? result.sportingStatus
          : ''
      ].filter(Boolean).map(fact => `<span class="fact">${escape(fact)}</span>`).join('');
      const context = sportsStoryContext(result, viewModel.competition);
      const resultImage = sportsStoryResultImage(result);
      const photo = resultImage
        ? `${window.podiumCropPhotoHtml(resultImage, result.crop, 'result-photo', 'Freigegebenes Ergebnisfoto', escape)}<div class="photo-fallback" hidden><strong>${escape(result.placement ? `${result.placement}.` : 'SLZB')}</strong><span>${escape(result.discipline || '')}</span></div>`
        : `<div class="photo-fallback"><strong>${escape(result.placement ? `${result.placement}.` : 'SLZB')}</strong><span>${escape(result.discipline || '')}</span></div>`;
      return `<article class="story-result${result.isTeam ? ' team' : ''}">${photo}<div class="people">${result.isTeam ? '<div class="team-label">Team / Staffel</div>' : ''}<div class="names">${participants}</div><div class="facts">${facts}</div><div class="context">${escape(context)}</div></div></article>`;
    }).join('');
    const pageInfo = page.total > 1 ? ` · Seite ${page.index} von ${page.total}` : '';
    const backgroundUrl = sportsStoryResultImage(page.results[0]);
    const background = backgroundUrl
      ? window.podiumCropPhotoHtml(backgroundUrl, page.results[0].crop, 'sheet-photo', 'Freigegebenes Ergebnisfoto', escape)
      : '';
    return `<main class="story-sheet${page.results.length === 1 ? ' single-result' : ''}" data-page="${page.index}">${background}${header}<div class="story-grid" data-count="${page.results.length}">${rows}</div><footer class="footer"><span>Schul- und Leistungssportzentrum Berlin · #SLZBerlin${pageInfo}</span></footer></main>`;
  };
  const title = escape(viewModel.storyLabel);
  const eventName = escape(viewModel.competition.name);
  const context = escape([
    viewModel.competition.location,
    viewModel.competition.startsOn,
    viewModel.competition.endsOn &&
      viewModel.competition.endsOn !== viewModel.competition.startsOn
      ? viewModel.competition.endsOn
      : null
  ].filter(Boolean).join(' · '));
  const sheets = pages.map(renderPage).join('');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · A3</title>  <style>
  @page{size:A3 landscape;margin:8mm}
  *{box-sizing:border-box}
  html,body{margin:0;width:100%;min-height:100%;font-family:Montserrat,Arial,sans-serif;color:#102d4c;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  .story-sheet{container-type:size;position:relative;isolation:isolate;width:100%;aspect-ratio:420/297;height:auto;display:flex;flex-direction:column;overflow:hidden;border:0;break-after:page;page-break-after:always;background:linear-gradient(135deg,#bd0018 0%,#8d0018 42%,#003366 100%)}
  .story-sheet::before{content:"";position:absolute;z-index:-1;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.1) 0%,rgba(0,0,25,.03) 42%,rgba(0,0,25,.52) 100%)}
  .sheet-photo{position:absolute;z-index:-2;inset:0;width:100%;height:100%}.crop-photo{background-repeat:no-repeat;overflow:hidden}
  .story-sheet:last-child{break-after:auto;page-break-after:auto}
  .a3-header{position:relative;z-index:1;height:auto;aspect-ratio:1587/160;flex:none;display:flex;align-items:center;gap:1.4cqw;padding:2cqh 4cqw 1cqh;background:rgba(0,51,102,.72);color:#fff}
  .a3-header-art{display:block;width:100%;height:100%;object-fit:fill}
  .header-scope{position:absolute;z-index:2;top:1cqh;right:2cqw;padding:.45cqh 1cqw;background:rgba(0,51,102,.86);color:#fff;font-size:1.15cqh;font-weight:800;letter-spacing:.04em}
  .header-event{position:absolute;left:15cqw;right:13cqw;bottom:.4cqh;color:#fff;font-size:1.15cqh;font-weight:800;line-height:1.1;overflow-wrap:anywhere}
  .logo{height:7cqh;width:auto;max-width:10cqw;object-fit:contain}.logo-text{font-size:3cqh;color:#fff}
  .header-copy{flex:1;min-width:0}.school{font-size:2.5cqh;font-weight:800;line-height:1.1}.kicker{color:#ff4055;letter-spacing:.08em;font-size:1.45cqh;font-weight:800;margin-top:.35cqh}.event{font-size:1.5cqh;line-height:1.05;font-weight:900;margin:.25cqh 0 0;overflow-wrap:anywhere}
  .hashtag{font-size:2cqh;font-weight:800;font-style:italic;white-space:nowrap}
  .context{font-size:18px;line-height:1.15;overflow-wrap:anywhere}
  .story-grid{position:relative;z-index:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:1.2cqh;flex:1;min-height:0;margin:0 4cqw 1cqh;padding:1.5cqh;background:rgba(255,255,255,.78);border:1px solid rgba(255,255,255,.55);border-radius:1cqh;box-shadow:0 1cqh 3cqh rgba(0,0,0,.22)}
  .story-grid[data-count="1"]{grid-template-columns:1fr}
  .story-result{display:flex;gap:1.3cqw;align-items:center;min-width:0;min-height:0;padding:1.2cqh;background:rgba(255,255,255,.22);border-top:.35cqh solid #003366;overflow:hidden}
  .story-result.team{border-top-color:#c9951d}
  .result-photo,.photo-fallback{width:9cqh;height:9cqh;flex:none}
  .photo-fallback{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.7cqh;background:linear-gradient(135deg,#e8eef4,#fff);color:#003366;font-size:1.5cqh;font-weight:800;text-align:center}
  .photo-fallback strong{font-size:3.8cqh;color:#e2001a;line-height:1}
  .photo-fallback[hidden]{display:none}
  .people{min-width:0;overflow-wrap:anywhere}  .team-label{font-size:1.25cqh;color:#a00018;font-weight:900;letter-spacing:.08em;text-transform:uppercase}
  .names{font-size:clamp(18px,2.2cqh,34px);line-height:1.08;font-weight:850;overflow-wrap:anywhere}
  .person{display:inline}.facts{display:flex;flex-wrap:wrap;gap:5px 12px;margin-top:8px}
  .fact{font-size:clamp(15px,1.8cqh,25px);font-weight:750;color:#083963;overflow-wrap:anywhere}
  .story-result .context{font-size:clamp(13px,1.4cqh,18px);margin-top:7px;color:#40546a}
  .single-result .story-grid{display:block;flex:0 0 auto;margin-top:auto;margin-bottom:1cqh;padding:0;background:transparent;border:0;box-shadow:none}
  .single-result .story-result{height:auto;min-height:0;display:flex;gap:1.4cqw;padding:1.1cqh 1.4cqw;background:rgba(255,255,255,.82);border-top:0;border-left:.45cqw solid #e2001a;border-radius:.7cqh}
  .single-result .result-photo,.single-result .photo-fallback{width:13cqh;height:13cqh;flex:none}
  .single-result .photo-fallback{background:linear-gradient(135deg,#e2001a 0%,#a90020 46%,#003366 100%);color:#fff}
  .single-result .photo-fallback strong{font-size:3.8cqh;color:rgba(255,255,255,.94)}
  .single-result .photo-fallback span{font-size:1.5cqh;color:#fff}
  .single-result .people{padding:1cqh 1cqw;background:transparent;border:0}
  .single-result .names{font-size:clamp(28px,4cqh,60px);color:#003366}
  .single-result .facts{margin-top:1.2cqh}
  .footer{position:relative;z-index:1;height:7%;flex:none;display:flex;align-items:center;justify-content:center;gap:1.6cqw;padding:0 4cqw;border-top:3px solid #003366;background:#F0F0F0;font-size:1.15cqh;font-weight:700;color:#333;text-align:center}
  .footer strong{color:#003366}
  @media print{html,body{width:404mm;height:auto}.story-sheet{height:281mm;aspect-ratio:auto}}
</style></head><body>${sheets}<script>${window.podiumCropPhotoScript()}
document.querySelectorAll('.crop-photo').forEach(applyPodiumPhotoCrop);
</script></body></html>`;
}

function sportsStoryInitials(name) {
  return String(name || '').trim().split(/\s+/).filter(Boolean)
    .slice(0, 2).map(part => Array.from(part)[0] || '').join('')
    .toLocaleUpperCase('de');
}

function sportsStoryWrapCanvasText(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  const words = [];
  for (const word of String(text || '').split(/\s+/).filter(Boolean)) {
    if (ctx.measureText(word).width <= maxWidth) {
      words.push(word);
      continue;
    }
    let fragment = '';
    for (const character of Array.from(word)) {
      if (fragment && ctx.measureText(fragment + character).width > maxWidth) {
        words.push(fragment);
        fragment = character;
      } else {
        fragment += character;
      }
    }
    if (fragment) words.push(fragment);
  }
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function sportsStoryLoadApprovedImage(url) {
  if (!url || typeof Image === 'undefined' || typeof document === 'undefined') return null;
  try {
    const image = await new Promise((resolve, reject) => {
      const item = new Image();
      item.crossOrigin = 'anonymous';
      item.onload = () => resolve(item);
      item.onerror = () => reject(new Error('Das freigegebene Profilbild konnte nicht geladen werden.'));
      item.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext('2d');
    if (!canvas.width || !canvas.height || !context) return null;
    context.drawImage(image, 0, 0);
    context.getImageData(0, 0, 1, 1);
    return image;
  } catch (error) {
    console.warn('[Sports Story] Profilbild wird typografisch ersetzt:', error?.message || error);
    return null;
  }
}

async function sportsStoryEmbedApprovedImage(url) {
  if (/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(url || '')) {
    return url;
  }
  const image = await sportsStoryLoadApprovedImage(url);
  if (!image) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext('2d');
    if (!canvas.width || !canvas.height || !context) return null;
    context.drawImage(image, 0, 0);
    return canvas.toDataURL('image/png');
  } catch (error) {
    console.warn('[Sports Story] Profilbild wird nicht eingebettet:', error?.message || error);
    return null;
  }
}

function sportsStoryRenderSlzbFeed(ctx, viewModel, images, width, height) {
  const first = viewModel.results[0];
  const sport = first?.discipline || '';
  const date = typeof formatDatumZeitraum === 'function'
    ? formatDatumZeitraum(viewModel.competition.startsOn, viewModel.competition.endsOn)
    : [viewModel.competition.startsOn, viewModel.competition.endsOn]
      .filter(Boolean).join(' – ');
  const single = viewModel.results.length === 1;
  const background = single ? images[0] : null;
  zeichneSlzbHintergrundMitFallback(ctx, width, height, background, 'rot', sport);
  zeichneSlzbDeko(ctx, width, height);
  zeichneSlzbHeader(ctx, width, height, sport, date);

  if (single) {
    const result = first;
    const names = result.participants.map(person => person.name).filter(Boolean);
    const resultText = sportsStoryResultText(result);
    zeichneSlzbKarte(ctx, width, height, {
      subtitle: sport,
      vorname: names.length > 1 ? names.join(', ') : names[0] || null,
      nachname: null,
      fitNames: true,
      titel: names.length ? null : viewModel.competition.name,
      platz: result.placement || '',
      medaille: result.medal || '',
      zusatz: [result.category, result.round].filter(Boolean).join(' · ') || null,
      wettbewerb: viewModel.competition.name,
      ergebnis: resultText || null,
      ort: viewModel.competition.location || null
    });
  } else {
    const gap = 14;
    const top = 190;
    const bottom = height - 108;
    const rowHeight = Math.floor((bottom - top - gap * (viewModel.results.length - 1)) /
      viewModel.results.length);
    viewModel.results.forEach((result, index) => {
      const y = top + index * (rowHeight + gap);
      const x = 56;
      const cardWidth = width - 112;
      const photoSize = images[index] ? Math.min(150, rowHeight - 36) : 0;
      const textX = x + (photoSize ? photoSize + 28 : 30);
      ctx.fillStyle = 'rgba(255,255,255,.78)';
      slzbRoundRect(ctx, x, y, cardWidth, rowHeight, 18);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,51,102,.2)';
      ctx.lineWidth = 2;
      slzbRoundRect(ctx, x, y, cardWidth, rowHeight, 18);
      ctx.stroke();
      ctx.fillStyle = result.placement === 1 ? '#C9A227' : '#E2001A';
      slzbRoundRect(ctx, x, y, 9, rowHeight, 5);
      ctx.fill();
      if (images[index]) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x + 18, y + 18, photoSize, photoSize);
        ctx.clip();
        const crop = typeof outputBildCropNormalisieren === 'function'
          ? outputBildCropNormalisieren(result.crop)
          : result.crop || { x: 0.5, y: 0.5, zoom: 1 };
        drawCover(ctx, images[index], x + 18, y + 18, photoSize, photoSize, crop.x, crop.y, crop.zoom);
        ctx.restore();
      }

      const names = result.participants.map(person => person.name).filter(Boolean).join(' · ');
      const fontSize = Math.min(42, Math.max(25, Math.floor(rowHeight * .17)));
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#E2001A';
      ctx.font = `800 ${Math.max(20, fontSize * .65)}px Montserrat, Arial, sans-serif`;
      ctx.fillText(
        result.placement ? `${result.placement}. PLATZ` : (result.isTeam ? 'TEAM / STAFFEL' : 'ERGEBNIS'),
        textX,
        y + 20
      );
      ctx.fillStyle = '#003366';
      ctx.font = `800 ${fontSize}px Montserrat, Arial, sans-serif`;
      ctx.fillText(names, textX, y + 54, width - (textX + 35));
      ctx.fillStyle = '#1B1C1F';
      ctx.font = `700 ${Math.max(18, fontSize * .62)}px Montserrat, Arial, sans-serif`;
      const detail = [
        sportsStoryResultText(result),
        sportsStoryContext(result, viewModel.competition)
      ].filter(Boolean).join(' · ');
      ctx.fillText(detail, textX, y + 54 + fontSize + 8, width - (textX + 35));
    });
  }
  zeichneSlzbFooterNeu(ctx, width, height);
}

async function renderSportsStoryFeed(canvas, viewModel) {
  if (!canvas) throw new Error('Die Social-Vorschaufläche fehlt.');
  const { width: width, height: height } = SPORTS_STORY_FORMATS['feed-4x5'];
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Die Social-Vorschau konnte nicht gestartet werden.');
  if (typeof ladeMontserrat === 'function') await ladeMontserrat();
  if (typeof ladeLogo === 'function') await ladeLogo();

  const images = await Promise.all(viewModel.results.map(result =>
    sportsStoryLoadApprovedImage(
      result.selectedMedia?.url ||
      (result.isTeam ? null : result.participants.find(person => person.profileMedia)?.profileMedia)
    )
  ));
  if (
    typeof zeichneSlzbHintergrundMitFallback === 'function' &&
    typeof zeichneSlzbDeko === 'function' &&
    typeof zeichneSlzbHeader === 'function' &&
    typeof zeichneSlzbKarte === 'function' &&
    typeof zeichneSlzbFooterNeu === 'function'
  ) {
    sportsStoryRenderSlzbFeed(ctx, viewModel, images, width, height);
    return canvas;
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#003366');
  gradient.addColorStop(.58, '#15171B');
  gradient.addColorStop(1, '#321117');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  if (typeof drawLogo === 'function' && typeof _slzbLogo !== 'undefined' && _slzbLogo) {
    drawLogo(ctx, 72, 50, 92);
  } else {
    ctx.fillStyle = '#fff';
    ctx.font = '800 34px Montserrat, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SLZB', 72, 58);
  }
  ctx.fillStyle = '#E3B23C';
  ctx.font = '700 22px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(viewModel.storyLabel.toLocaleUpperCase('de'), width - 72, 72, width - 144);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#fff';
  ctx.font = '800 43px Montserrat, Arial, sans-serif';
  const eventLines = sportsStoryWrapCanvasText(ctx, viewModel.competition.name || 'Wettkampf', width - 144);
  if (eventLines.length > 3) {
    throw new Error('Der Veranstaltungsname ist für das Social-Format zu lang.');
  }
  eventLines.forEach((line, index) => ctx.fillText(line, 72, 143 + index * 51));
  const top = 143 + eventLines.length * 51 + 40;
  const footerHeight = 75;
  const cardGap = 16;
  const cardHeight = Math.floor(
    (height - top - footerHeight - cardGap * (viewModel.results.length - 1)) /
    viewModel.results.length
  );
  const prepared = viewModel.results.map((result, index) => {
    const image = images[index];
    const imageSize = image ? (viewModel.results.length === 1 ? 120 : 76) : 0;
    const textX = 94;
    const textWidth = width - 166 - imageSize;
    const names = sportsStoryParticipantNames(result);
    const nameFontSize = viewModel.results.length === 1 ? 46 : 31;
    const nameLineHeight = viewModel.results.length === 1 ? 55 : 38;
    const factFontSize = viewModel.results.length === 1 ? 32 : 24;
    const factLineHeight = viewModel.results.length === 1 ? 40 : 31;
    const detailFontSize = viewModel.results.length === 1 ? 24 : 19;
    const detailLineHeight = viewModel.results.length === 1 ? 32 : 25;
    ctx.font = `800 ${nameFontSize}px Montserrat, Arial, sans-serif`;
    const nameLines = sportsStoryWrapCanvasText(ctx, names, textWidth);
    const facts = [
      result.placement ? `${result.placement}. Platz` : '',
      result.isTeam ? 'Team / Staffel' : '',
      sportsStoryResultText(result),
      result.sportingStatus && !['OK', 'VALID', 'RESULT'].includes(result.sportingStatus.toUpperCase())
        ? result.sportingStatus
        : ''
    ].filter(Boolean).join(' · ');
    ctx.font = `700 ${factFontSize}px Montserrat, Arial, sans-serif`;
    const factLines = sportsStoryWrapCanvasText(ctx, facts, textWidth);
    const details = sportsStoryContext(result, viewModel.competition);
    ctx.font = `600 ${detailFontSize}px Montserrat, Arial, sans-serif`;
    const contextLines = sportsStoryWrapCanvasText(ctx, details, textWidth);
    const memberDetails = sportsStoryTeamDetails(result);
    ctx.font = `600 ${detailFontSize}px Montserrat, Arial, sans-serif`;
    const memberLines = sportsStoryWrapCanvasText(ctx, memberDetails, textWidth);
    const required = 34 + nameLines.length * nameLineHeight +
      factLines.length * factLineHeight + memberLines.length * detailLineHeight +
      contextLines.length * detailLineHeight + 22;
    if (required > cardHeight - 22) {
      throw new Error('Beteiligte oder Ergebnistext passen nicht vollständig ins Social-Layout. Bitte die Auswahl reduzieren.');
    }
    return {
      image, imageSize, textX, textWidth, nameLines, factLines,
      memberLines, contextLines, nameFontSize, nameLineHeight,
      factFontSize, factLineHeight, detailFontSize, detailLineHeight
    };
  });

  let y = top;
  viewModel.results.forEach((result, index) => {
    const layout = prepared[index];
    ctx.fillStyle = result.isTeam ? '#E3B23C' : '#E2001A';
    ctx.fillRect(56, y, 6, cardHeight);
    ctx.fillStyle = 'rgba(255,255,255,.09)';
    ctx.fillRect(56, y, width - 112, cardHeight - 2);
    const textTop = y + Math.max(20, (cardHeight - (
      34 + layout.nameLines.length * layout.nameLineHeight +
      layout.factLines.length * layout.factLineHeight +
      layout.memberLines.length * layout.detailLineHeight +
      layout.contextLines.length * layout.detailLineHeight
    )) / 2);
    let currentY = textTop;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#E3B23C';
    ctx.font = '800 23px Montserrat, Arial, sans-serif';
    const header = result.placement ? `${result.placement}. PLATZ` : result.isTeam ? 'TEAM / STAFFEL' : 'ERGEBNIS';
    ctx.fillText(header, layout.textX, currentY);
    currentY += 34;
    ctx.fillStyle = '#fff';
    ctx.font = `800 ${layout.nameFontSize}px Montserrat, Arial, sans-serif`;
    layout.nameLines.forEach(line => {
      ctx.fillText(line, layout.textX, currentY);
      currentY += layout.nameLineHeight;
    });
    ctx.fillStyle = '#F3D37E';
    ctx.font = `700 ${layout.factFontSize}px Montserrat, Arial, sans-serif`;
    layout.factLines.forEach(line => {
      ctx.fillText(line, layout.textX, currentY);
      currentY += layout.factLineHeight;
    });
    ctx.fillStyle = '#D9E0E7';
    ctx.font = `600 ${layout.detailFontSize}px Montserrat, Arial, sans-serif`;
    layout.memberLines.forEach(line => {
      ctx.fillText(line, layout.textX, currentY);
      currentY += layout.detailLineHeight;
    });
    ctx.fillStyle = '#C9CCD2';
    ctx.font = `600 ${layout.detailFontSize}px Montserrat, Arial, sans-serif`;
    layout.contextLines.forEach(line => {
      ctx.fillText(line, layout.textX, currentY);
      currentY += layout.detailLineHeight;
    });
    const firstParticipant = result.participants[0];
    const photoSize = layout.imageSize || 76;
    const photoX = width - 56 - photoSize;
    const photoY = y + (cardHeight - photoSize) / 2;
    if (layout.image) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(photoX + photoSize / 2, photoY + photoSize / 2, photoSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(layout.image, photoX, photoY, photoSize, photoSize);
      ctx.restore();
    } else if (firstParticipant && !result.isTeam) {
      ctx.fillStyle = 'rgba(227,178,60,.3)';
      ctx.beginPath();
      ctx.arc(photoX + 38, photoY + 38, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 22px Montserrat, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sportsStoryInitials(firstParticipant.name), photoX + 38, photoY + 38);
    }
    y += cardHeight + cardGap;
  });

  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.font = '600 16px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const pageInfo = viewModel.page?.total > 1
    ? ` · Seite ${viewModel.page.index} von ${viewModel.page.total}`
    : '';
  ctx.fillText(
    `Schul- und Leistungssportzentrum Berlin · #SLZBerlin${pageInfo}`,
    width / 2,
    height - 24
  );
  return canvas;
}

function sportsStoryResultOption(row, competition) {
  const result = sportsStoryResultViewModel(row, competition);
  const people = result.participants.map(person => person.name).filter(Boolean).join(' · ');
  const context = [
    result.discipline,
    result.category,
    result.round,
    result.value?.text || (
      result.value?.number === null || result.value?.number === undefined
        ? ''
        : `${result.value.number}${result.value.unit ? ` ${result.value.unit}` : ''}`
    )
  ].filter(Boolean).join(' · ');
  const type = ['team', 'relay', 'mixed', 'match'].includes(String(result.resultType || '').toLowerCase()) ||
    result.participants.length > 1
    ? 'Team / Staffel'
    : 'Einzel';
  return {
    id: String(result.id),
    result,
    label: [people, type, context].filter(Boolean).join(' · ')
  };
}

function sportsStoryApprovedMediaViewModel(base, definition, competition, format) {
  const channel = ['feed-4x5', 'reel-9x16'].includes(format) ? 'social' : 'events';
  if (
    typeof podiumApprovedProfileMedia !== 'function' ||
    typeof podiumApprovedEventMediaByResultId !== 'function'
  ) {
    throw new Error('Die bestehende Foto- und Datenschutzprüfung ist nicht verfügbar.');
  }
  return Promise.all([
    podiumApprovedProfileMedia(base, definition, channel, competition),
    podiumApprovedEventMediaByResultId(base, definition, channel, competition)
  ])
    .then(([approvedProfileMediaById, approvedEventMediaByResultId]) =>
      createSportsStoryViewModel(definition, competition.results || [], competition, {
        approvedProfileMediaById,
        approvedEventMediaByResultId
      })
    )
    .then(async story => {
      const urls = new Map();
      for (const result of story.results) {
        for (const choice of result.mediaChoices || []) {
          if (choice.url && !urls.has(choice.url)) {
            urls.set(choice.url, sportsStoryEmbedApprovedImage(choice.url));
          }
        }
        if (result.selectedMedia?.url && !urls.has(result.selectedMedia.url)) {
          urls.set(
            result.selectedMedia.url,
            sportsStoryEmbedApprovedImage(result.selectedMedia.url)
          );
        }
        for (const participant of result.participants) {
          if (!participant.profileMedia) continue;
          if (!urls.has(participant.profileMedia)) {
            urls.set(participant.profileMedia, sportsStoryEmbedApprovedImage(participant.profileMedia));
          }
        }
      }
      const embeddedUrls = new Map(await Promise.all(
        [...urls.entries()].map(async ([url, promise]) => [url, await promise])
      ));
      const results = story.results.map(result => {
        const participants = result.participants.map(participant => ({
          ...participant,
          profileMedia: participant.profileMedia
            ? embeddedUrls.get(participant.profileMedia) || null
            : null
        }));
        const mediaChoices = (result.mediaChoices || [])
          .map(choice => ({
            ...choice,
            url: embeddedUrls.get(choice.url) || null
          }))
          .filter(choice => choice.url);
        const selectedMedia = mediaChoices.find(choice =>
          choice.source === result.selectedMedia?.source &&
          (choice.mediaId || choice.profileId || '') ===
            (result.selectedMedia?.mediaId || result.selectedMedia?.profileId || '')
        ) || mediaChoices[0] || null;
        return { ...result, selectedMedia, mediaChoices, participants };
      });
      return {
        ...story,
        athlete: story.athlete ? {
          ...story.athlete,
          photo: story.athlete.photo ? embeddedUrls.get(story.athlete.photo) || null : null
        } : null,
        results
      };
    });
}

function sportsStoryInitialSelection(options, storyType, context = {}) {
  const resolvedStoryType = SPORTS_STORY_LABELS[storyType]
    ? storyType
    : 'single-result';
  const byId = new Map((options || []).map(item => [String(item.id), item]));
  const requestedIds = context.resultIds ||
    (context.resultId ? [context.resultId] : []);
  const resultIds = [...new Set(requestedIds.map(String))];
  if (resultIds.some(id => !byId.has(id))) {
    throw new Error('Das vorausgewählte Ergebnis gehört nicht zur gewählten Veranstaltung oder ist nicht mehr verfügbar.');
  }

  const profileId = String(context.profileId || '');
  if (profileId) {
    if (!(options || []).some(item =>
      sportsStoryParticipantIds(item, item.result).has(profileId)
    )) {
      throw new Error('Das ausgewählte Sportlerprofil ist in dieser Veranstaltung nicht eindeutig verknüpft.');
    }
    if (resultIds.some(id =>
      !sportsStoryParticipantIds(byId.get(id), byId.get(id).result).has(profileId)
    )) {
      throw new Error('Das vorausgewählte Ergebnis gehört nicht zum gewählten Sportlerprofil.');
    }
    if (!resultIds.length && resolvedStoryType === 'athlete-selected-results') {
      resultIds.push(...(options || [])
        .filter(item => sportsStoryParticipantIds(item, item.result).has(profileId))
        .map(item => String(item.id)));
    }
  }

  return { storyType: resolvedStoryType, profileId, resultIds };
}

function openSportsStoryOutput(competitionId, initialStoryType = 'single-result', context = {}) {
  const competition = (window._competitionsVerwaltung || []).find(item =>
    String(item.id) === String(competitionId)
  );
  if (!competition) {
    toast('Die Veranstaltung konnte nicht mehr gefunden werden.', 'danger');
    return;
  }
  const options = (competition.results || [])
    .filter(row => String(row.competition_id || row.viewModel?.competition?.id || '') === String(competition.id))
    .map(row => sportsStoryResultOption(row, competition))
    .filter(item => item.id);
  if (!options.length) {
    toast('Für diese Veranstaltung sind keine kanonischen Ergebnisse verfügbar.', 'warning');
    return;
  }
  let initialSelection;
  try {
    initialSelection = sportsStoryInitialSelection(options, initialStoryType, context);
  } catch (error) {
    toast(error.message, 'warning');
    return;
  }

  const profiles = new Map();
  for (const item of options) {
    for (const person of item.result.participants) {
      if (!person.profileId) continue;
      const id = String(person.profileId);
      if (!profiles.has(id)) profiles.set(id, person.name || id);
    }
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '960px';
  modal.innerHTML = `
    <div class="modal-header" style="background:#003366;color:#fff">
      <div>
        <h3 style="color:#fff;margin:0">Ausgabe erstellen · ${sportsStoryEscapeHtml(SPORTS_STORY_LABELS[initialStoryType] || 'Sports Story')}</h3>
        <div style="font-size:.82rem;color:rgba(255,255,255,.78)">${sportsStoryEscapeHtml(competition.name)}${competition.location ? ` · ${sportsStoryEscapeHtml(competition.location)}` : ''}</div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" data-story-close style="color:#fff">Schließen</button>
    </div>
    <div class="modal-body">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px">
        <label>Storytyp
          <select id="sports-story-type" style="display:block;width:100%;margin-top:5px">
            <option value="single-result">Einzelergebnis</option>
            <option value="athlete-selected-results">Athleten-Ergebnisse</option>
            <option value="selected-event-results">Ausgewählte Event-Ergebnisse</option>
          </select>
        </label>
        <label>Ausgabeformat
          <select id="sports-story-format" style="display:block;width:100%;margin-top:5px">
            <option value="feed-4x5">Social 4:5</option>
            <option value="screen-16x9">Monitor Full 16:9</option>
            <option value="screen-split">Monitor Split 8:9</option>
            <option value="reel-9x16">Reel / Story 9:16</option>
            <option value="print-a3-landscape">A3 quer</option>
          </select>
        </label>
        <label>Fotos
          <select id="sports-story-media" style="display:block;width:100%;margin-top:5px">
            <option value="auto">Automatisch freigegebene Fotos</option>
            <option value="none">Ohne Fotos</option>
          </select>
        </label>
      </div>
      <label id="sports-story-profile-label" style="display:block;margin-top:12px">Identifizierte Person
        <select id="sports-story-profile" style="display:block;width:100%;margin-top:5px"></select>
      </label>
      <div id="sports-story-results" style="display:grid;gap:8px;margin-top:12px;max-height:320px;overflow:auto"></div>
      <div id="sports-story-selection-count" class="text-sm text-muted" style="margin-top:8px"></div>
      <label id="sports-story-motion-label" style="display:flex;align-items:center;gap:8px;margin-top:12px">
        <input id="sports-story-motion" type="checkbox" checked>
        Bewegung auf Bildschirm / Reel
      </label>
      <div id="sports-story-error" class="alert alert-danger" hidden style="margin-top:12px"></div>
      <div id="sports-story-preview" style="margin-top:16px"></div>
      <div id="sports-story-crop-controls"></div>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-primary" id="sports-story-preview-button">Vorschau</button>
      <button type="button" class="btn btn-outline" id="sports-story-create-button" disabled>Erstellen</button>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', event => {
    if (event.target === overlay) overlay.remove();
  });
  modal.querySelector('[data-story-close]').addEventListener('click', () => overlay.remove());
  document.body.appendChild(overlay);

  const typeSelect = modal.querySelector('#sports-story-type');
  const formatSelect = modal.querySelector('#sports-story-format');
  const profileSelect = modal.querySelector('#sports-story-profile');
  const profileLabel = modal.querySelector('#sports-story-profile-label');
  const resultList = modal.querySelector('#sports-story-results');
  const countLabel = modal.querySelector('#sports-story-selection-count');
  const mediaSelect = modal.querySelector('#sports-story-media');
  const motionSelect = modal.querySelector('#sports-story-motion');
  const motionLabel = modal.querySelector('#sports-story-motion-label');
  const previewArea = modal.querySelector('#sports-story-preview');
  const cropArea = modal.querySelector('#sports-story-crop-controls');
  const errorArea = modal.querySelector('#sports-story-error');
  const previewButton = modal.querySelector('#sports-story-preview-button');
  const createButton = modal.querySelector('#sports-story-create-button');
  typeSelect.value = initialSelection.storyType;
  let selectedIds = new Set(initialSelection.resultIds);
  let previewVersion = 0;
  let currentViewModel = null;
  let outputHtml = '';
  const cropState = new Map();
  const cropKey = (result, format = formatSelect.value) => {
    const media = result.selectedMedia || {};
    return `${result.id}|${media.source || ''}|${media.mediaId || media.profileId || media.url || ''}|${format}`;
  };
  const restoreCrops = story => {
    for (const result of story.results) {
      const saved = typeof outputBildCropFormatLaden === 'function'
        ? outputBildCropFormatLaden(
          result.selectedMedia?.cropSettings || result.selectedMedia?.crop_settings,
          story.format
        )
        : null;
      result.crop = outputBildCropNormalisieren(
        cropState.has(cropKey(result, story.format))
          ? cropState.get(cropKey(result, story.format))
          : saved
      );
    }
  };
  const refreshCurrentPreview = async () => {
    if (!currentViewModel) return;
    const version = ++previewVersion;
    const format = currentViewModel.format;
    if (format === 'feed-4x5') {
      const canvases = [...previewArea.querySelectorAll('canvas[aria-label^="Social Sports-Story-Vorschau"]')];
      const pages = paginateStoryResults(currentViewModel, format);
      if (canvases.length !== pages.length) return;
      for (let index = 0; index < pages.length; index += 1) {
        await renderSportsStoryFeed(
          canvases[index],
          sportsStoryPageViewModel(currentViewModel, pages[index])
        );
        if (version !== previewVersion) return;
      }
      return;
    }
    const logoDataUrl = typeof podiumLogoDataUrl === 'function'
      ? await podiumLogoDataUrl()
      : null;
    if (version !== previewVersion) return;
    outputHtml = format === 'print-a3-landscape'
      ? createSportsStoryPrintHtml(currentViewModel, logoDataUrl)
        : await createSportsStoryScreenOutputHtml(currentViewModel, logoDataUrl);
    const frame = podiumOutputFrame(
      outputHtml,
      format === 'print-a3-landscape' ? 'Vorschau Sports Story A3 quer' : 'Sports Story Ausgabevorschau',
      format
    );
    frame.addEventListener('load', () => {
      if (version === previewVersion) {
        createButton.disabled = sportsStoryFrameHasOverflow(frame, format);
      }
    }, { once: true });
    previewArea.replaceChildren(frame);
  };
  const renderCropControls = async () => {
    if (typeof outputBildCropControls !== 'function' || !currentViewModel) return;
    await outputBildCropControls(cropArea, currentViewModel.results, currentViewModel.format, (result, crop, options = {}) => {
      if (options.mediaChanged) {
        result.crop = outputBildCropNormalisieren(
          outputBildCropFormatLaden(
            result.selectedMedia?.cropSettings || result.selectedMedia?.crop_settings,
            currentViewModel.format
          )
        );
      }
      cropState.set(cropKey(result, currentViewModel.format), result.crop);
      refreshCurrentPreview();
    });
  };

  const invalidatePreview = () => {
    previewVersion += 1;
    previewArea.replaceChildren();
    currentViewModel = null;
    outputHtml = '';
    createButton.disabled = true;
  };
  const updateCount = () => {
    countLabel.textContent = `${selectedIds.size} Ergebnis${selectedIds.size === 1 ? '' : 'se'} ausgewählt.`;
  };
  const currentProfileId = () => profileSelect.value;
  const getVisibleOptions = () => {
    if (typeSelect.value !== 'athlete-selected-results') return options;
    const profileId = currentProfileId();
    return options.filter(item => sportsStoryParticipantIds(item, item.result).has(profileId));
  };
  const renderResults = () => {
    const type = typeSelect.value;
    profileLabel.hidden = type !== 'athlete-selected-results';
    profileLabel.style.display = profileLabel.hidden ? 'none' : 'block';
    resultList.replaceChildren();
    const visible = getVisibleOptions();
    if (type === 'single-result') {
      selectedIds = new Set(selectedIds.size ? [...selectedIds].slice(0, 1) : []);
    }
    for (const item of visible) {
      const label = document.createElement('label');
      label.style.cssText = 'display:flex;align-items:flex-start;gap:9px;padding:9px 11px;border:1px solid #d5dbe2;border-radius:8px';
      const input = document.createElement('input');
      input.type = type === 'single-result' ? 'radio' : 'checkbox';
      input.name = 'sports-story-result';
      input.value = item.id;
      input.checked = selectedIds.has(item.id);
      const text = document.createElement('span');
      text.textContent = item.label;
      input.addEventListener('change', () => {
        if (type === 'single-result') selectedIds = new Set([item.id]);
        else if (input.checked) selectedIds.add(item.id);
        else selectedIds.delete(item.id);
        updateCount();
        invalidatePreview();
      });
      label.append(input, text);
      resultList.append(label);
    }
    if (!visible.length) {
      const empty = document.createElement('p');
      empty.className = 'text-sm text-muted';
      empty.textContent = type === 'athlete-selected-results'
        ? 'Für diese Profil-ID liegen in der Veranstaltung keine Ergebnisse vor.'
        : 'Keine Ergebnisse verfügbar.';
      resultList.append(empty);
    }
    updateCount();
  };

  profileSelect.innerHTML = [...profiles.entries()].map(([id, name], index) => {
    const repeated = [...profiles.values()].filter(value => value === name).length > 1;
    return `<option value="${sportsStoryEscapeHtml(id)}">${sportsStoryEscapeHtml(name)}${repeated ? ` · Profil ${index + 1}` : ''}</option>`;
  }).join('');
  if (initialSelection.profileId) profileSelect.value = initialSelection.profileId;
  typeSelect.addEventListener('change', () => {
    selectedIds = new Set();
    renderResults();
    invalidatePreview();
  });
  profileSelect.addEventListener('change', () => {
    selectedIds = new Set();
    renderResults();
    invalidatePreview();
  });
  formatSelect.addEventListener('change', () => {
    const screenLike = ['screen-16x9', 'screen-split', 'reel-9x16'].includes(formatSelect.value);
    motionLabel.hidden = !screenLike;
    motionLabel.style.display = screenLike ? 'flex' : 'none';
    invalidatePreview();
  });
  for (const control of [mediaSelect, motionSelect]) {
    control.addEventListener('change', invalidatePreview);
  }
  renderResults();
  formatSelect.dispatchEvent(new Event('change'));

  previewButton.addEventListener('click', async () => {
    errorArea.hidden = true;
    errorArea.textContent = '';
    previewButton.disabled = true;
    invalidatePreview();
    const version = previewVersion;
    const storyType = typeSelect.value;
    const format = formatSelect.value;
    const definition = {
      family: 'sports-story',
      storyType,
      resultIds: [...selectedIds],
      profileId: storyType === 'athlete-selected-results' ? currentProfileId() : null,
      format,
      theme: 'slzb-default',
      media: { mode: mediaSelect.value },
      motion: { enabled: motionSelect.checked }
    };
    try {
      const base = createSportsStoryViewModel(
        definition, competition.results || [], competition
      );
      currentViewModel = await sportsStoryApprovedMediaViewModel(
        base, definition, competition, format
      );
      if (version !== previewVersion) return;
      restoreCrops(currentViewModel);
      previewArea.replaceChildren();
      if (format === 'feed-4x5') {
        const pages = paginateStoryResults(currentViewModel, format);
        if (pages.length > 1 && typeof window.JSZip !== 'function') {
          throw new Error('Der Mehrseiten-Download ist nicht verfügbar; bitte lade die Seite neu.');
        }
        for (const page of pages) {
          const pageViewModel = sportsStoryPageViewModel(currentViewModel, page);
          const pagePreview = document.createElement('div');
          pagePreview.style.cssText = 'margin-bottom:18px';
          if (page.total > 1) {
            const pageLabel = document.createElement('p');
            pageLabel.className = 'text-sm text-muted';
            pageLabel.textContent = `Seite ${page.index} von ${page.total}`;
            pagePreview.append(pageLabel);
          }
          const canvas = document.createElement('canvas');
          canvas.style.cssText = 'width:min(100%,432px);height:auto;display:block;margin:0 auto';
          canvas.setAttribute('aria-label', page.total > 1
            ? `Social Sports-Story-Vorschau · Seite ${page.index} von ${page.total}`
            : 'Social Sports-Story-Vorschau');
          await renderSportsStoryFeed(canvas, pageViewModel);
          if (version !== previewVersion) return;
          pagePreview.append(canvas);
          previewArea.append(pagePreview);
        }
        createButton.textContent = pages.length > 1 ? 'Alle PNGs als ZIP herunterladen' : 'PNG herunterladen';
        createButton.disabled = false;
        await renderCropControls();
      } else {
        const logoDataUrl = typeof podiumLogoDataUrl === 'function'
          ? await podiumLogoDataUrl()
          : null;
        if (version !== previewVersion) return;
        outputHtml = format === 'print-a3-landscape'
          ? createSportsStoryPrintHtml(currentViewModel, logoDataUrl)
          : await createSportsStoryScreenOutputHtml(currentViewModel, logoDataUrl);
        const frameTitle = format === 'print-a3-landscape'
          ? 'Vorschau Sports Story A3 quer'
          : format === 'reel-9x16'
            ? 'Vorschau Sports Story Reel / Story'
            : format === 'screen-split'
              ? 'Vorschau Sports Story Monitor Split'
              : 'Vorschau Sports Story Monitor Full';
        const frame = podiumOutputFrame(outputHtml, frameTitle, format);
        frame.addEventListener('load', () => {
          if (version !== previewVersion) return;
          const overflowing = sportsStoryFrameHasOverflow(frame, format);
          if (overflowing) {
            currentViewModel = null;
            createButton.disabled = true;
            errorArea.textContent = format === 'print-a3-landscape'
              ? 'Die Angaben passen nicht vollständig ins A3-Layout. Bitte Ergebnisse auswählen oder die Auswahl reduzieren.'
              : 'Die Angaben passen nicht vollständig in die Szenen. Bitte Ergebnisse auswählen oder die Auswahl reduzieren.';
            errorArea.hidden = false;
            return;
          }
          createButton.textContent = format === 'print-a3-landscape'
            ? 'Drucken / PDF'
            : 'Standalone herunterladen';
          createButton.disabled = false;
          renderCropControls();
        }, { once: true });
        previewArea.append(frame);
      }
    } catch (error) {
      if (version === previewVersion) {
        currentViewModel = null;
        errorArea.textContent = error.message || 'Die Sports Story konnte nicht erstellt werden.';
        errorArea.hidden = false;
      }
    } finally {
      previewButton.disabled = false;
    }
  });

  createButton.addEventListener('click', async () => {
    if (!currentViewModel) return;
    try {
      if (currentViewModel.format === 'feed-4x5') {
        const canvases = [...previewArea.querySelectorAll('canvas[aria-label^="Social Sports-Story-Vorschau"]')];
        if (!canvases.length) throw new Error('Die Bildvorschau fehlt. Bitte erstelle sie erneut.');
        const blobs = await Promise.all(canvases.map(canvas => new Promise((resolve, reject) => {
          try {
            canvas.toBlob(result => result
              ? resolve(result)
              : reject(new Error('Ein Social-Beitrag konnte nicht exportiert werden.')),
            'image/png');
          } catch (error) {
            reject(error);
          }
        })));
        if (blobs.length === 1) {
          podiumOutputDownload(blobs[0], `slzb-sports-story-${currentViewModel.storyType}.png`);
        } else {
          if (typeof window.JSZip !== 'function') {
            throw new Error('Der Mehrseiten-Download ist nicht verfügbar; bitte erstelle die Vorschau erneut.');
          }
          const zip = new window.JSZip();
          blobs.forEach((blob, index) => {
            zip.file(`slzb-ergebnisse-${String(index + 1).padStart(2, '0')}.png`, blob);
          });
          const archive = await zip.generateAsync({ type: 'blob' });
          podiumOutputDownload(
            archive,
            `slzb-sports-story-${currentViewModel.storyType}.zip`
          );
        }
      } else if (currentViewModel.format === 'print-a3-landscape') {
        const frame = previewArea.querySelector('iframe');
        if (!frame?.contentWindow) throw new Error('Die Druckvorschau fehlt. Bitte erstelle sie erneut.');
        if (sportsStoryFrameHasOverflow(frame, currentViewModel.format)) {
          throw new Error('Die Angaben passen nicht vollständig ins A3-Layout; der Druck wurde blockiert.');
        }
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } else {
        podiumOutputDownload(
          new Blob([outputHtml], { type: 'text/html;charset=utf-8' }),
          currentViewModel.format === 'reel-9x16'
            ? `slzb-sports-story-${currentViewModel.storyType}-reel.html`
            : `slzb-sports-story-${currentViewModel.storyType}-monitor.html`
        );
      }
    } catch (error) {
      errorArea.textContent = error.message || 'Die Sports Story konnte nicht exportiert werden.';
      errorArea.hidden = false;
    }
  });
}

if (typeof window !== 'undefined') {
  window.SPORTS_STORY_REFERENCE_CSS = SPORTS_STORY_REFERENCE_CSS;
  window.sportsStoryReferenceResultHtml = sportsStoryReferenceResultHtml;
  window.sportsStoryReferenceAthleteHtml = sportsStoryReferenceAthleteHtml;
  window.createSportsStoryViewModel = createSportsStoryViewModel;
  window.createSportsStoryScreenHtml = createSportsStoryScreenHtml;
  window.createSportsStoryScreenOutputHtml = createSportsStoryScreenOutputHtml;
  window.renderSportsStoryAthletePages = renderSportsStoryAthletePages;
  window.createSportsStoryPrintHtml = createSportsStoryPrintHtml;
  window.paginateStoryResults = paginateStoryResults;
  window.renderSportsStoryFeed = renderSportsStoryFeed;
  window.openSportsStoryOutput = openSportsStoryOutput;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SPORTS_STORY_FORMATS,
    SPORTS_STORY_ATHLETE_RENDERER_FORMATS,
    SPORTS_STORY_LABELS,
    sportsStoryInitialSelection,
    paginateStoryResults,
    createSportsStoryViewModel,
    createSportsStoryScreenHtml,
    createSportsStoryScreenOutputHtml,
    renderSportsStoryAthletePages,
    createSportsStoryPrintHtml,
    sportsStoryApprovedMediaViewModel,
    renderSportsStoryFeed
  };
}
