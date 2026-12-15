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

    return {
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
  });

  return {
    family: 'sports-story',
    storyType,
    storyLabel: SPORTS_STORY_LABELS[storyType],
    resultIds: storyResults.map(result => result.id),
    profileId: storyType === 'athlete-selected-results'
      ? String(definition.profileId)
      : null,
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

function createSportsStoryScreenHtml(viewModel, logoDataUrl = null) {
  const pages = paginateStoryResults(viewModel);
  const embeddedData = sportsStoryEmbeddedData({
    ...viewModel,
    pages: pages.map(page => ({
      index: page.index,
      total: page.total,
      resultIds: page.resultIds,
      results: page.results
    }))
  });
  const embeddedLogo = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
    ? `<img class="brand-logo" src="${logoDataUrl}" alt="SLZB">`
    : '';
  const isSplit = viewModel.format === 'screen-split';
  const isReel = viewModel.format === 'reel-9x16';
  const isScreenSized = isSplit || isReel;
  const title = sportsStoryEscapeHtml(viewModel.storyLabel);
  const formatClass = isSplit ? 'format-screen-split'
    : isReel ? 'format-reel' : 'format-screen-full';
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>SLZB · ${title}</title>
<style>
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#101820;color:#fff;font-family:Montserrat,Arial,sans-serif}
.story-screen{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);container-type:size;width:1920px;height:1080px;overflow:hidden;padding:70px 100px;background:radial-gradient(ellipse at 82% 10%,rgba(0,83,151,.48),transparent 40%),linear-gradient(135deg,#003366,#15171b 64%,#24151a)}
.story-screen::before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 58%,rgba(226,0,26,.17) 58%,rgba(226,0,26,.08) 71%,transparent 71%);pointer-events:none}
.brand{position:absolute;z-index:4;top:42px;left:100px;height:70px;display:flex;align-items:center}.brand-logo{height:70px;max-width:180px;object-fit:contain}.brand-text{font-size:30px;font-weight:900;letter-spacing:.08em}.story-label{position:absolute;z-index:4;right:100px;top:58px;color:#e3b23c;font-size:24px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}
.scene{position:absolute;inset:145px 100px 75px;display:none;align-items:center;justify-content:center}.scene.active{display:flex}.intro,.selection,.outro{flex-direction:column;align-items:flex-start;text-align:left}.eyebrow{color:#e3b23c;font-size:26px;font-weight:850;letter-spacing:.15em;text-transform:uppercase}.event{font-size:76px;line-height:1.04;font-weight:900;margin:26px 0 16px;overflow-wrap:anywhere}.subline{font-size:30px;line-height:1.25;color:#d9e0e7;overflow-wrap:anywhere}.result-card{width:100%;max-height:100%;padding:48px 56px;border-left:9px solid #e2001a;background:linear-gradient(110deg,rgba(255,255,255,.11),rgba(255,255,255,.025));overflow-wrap:anywhere}.result-card[data-team="true"]{border-left-color:#e3b23c}.placement{color:#e3b23c;font-size:clamp(24px,4cqw,56px);font-weight:900;letter-spacing:.06em}.names{font-size:clamp(30px,5cqw,76px);line-height:1.06;font-weight:900;margin:20px 0;overflow-wrap:anywhere}.value{font-size:clamp(24px,3cqw,46px);font-weight:750;color:#f3d37e;margin-top:16px;overflow-wrap:anywhere}.context{font-size:clamp(16px,1.8cqw,27px);line-height:1.3;color:#c5d1dc;margin-top:16px;overflow-wrap:anywhere}.badge{display:inline-block;margin:14px 10px 0 0;padding:6px 12px;border:1px solid rgba(255,255,255,.32);border-radius:999px;font-size:18px;color:#e9edf1}.members{display:flex;flex-wrap:wrap;gap:12px;margin-top:22px}.members img,.member-fallback{width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid rgba(227,178,60,.85)}.member-fallback{display:grid;place-items:center;background:#164b78;font-size:20px;font-weight:800}.story-list{display:grid;grid-template-rows:repeat(var(--story-count),minmax(0,1fr));gap:14px;width:100%;min-height:0;overflow:hidden}.story-result{display:grid;grid-template-columns:minmax(170px,24%) 1fr;gap:18px;padding:14px 22px;border-bottom:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.055);min-width:0;min-height:0;overflow:hidden}.story-result[data-team="true"]{border-left:6px solid #e3b23c}.story-result .placement{font-size:clamp(19px,2.1cqw,34px)}.story-result .names{font-size:clamp(20px,2.6cqw,42px);margin:0}.story-result .member-details{font-size:clamp(12px,1.2cqw,19px);color:#d9e0e7;margin-top:6px;overflow-wrap:anywhere}.story-result .value{font-size:clamp(18px,2cqw,32px);margin-top:8px}.story-result .context{font-size:clamp(14px,1.45cqw,23px);margin-top:7px}.story-result .members{margin-top:8px}.story-result .members img,.story-result .member-fallback{width:38px;height:38px;font-size:14px}.story-page{justify-content:flex-start;align-items:stretch}.story-page-title{font-size:clamp(22px,3cqw,42px);line-height:1.05;margin:0 0 10px}.story-page-counter{font-size:clamp(12px,1.3cqw,18px);color:#c5d1dc;margin-bottom:12px}.story-page .story-list{flex:1}.static-page-controls{display:none;align-items:center;justify-content:space-between;gap:12px;width:100%;margin-top:12px}.static-paging .static-page-controls{display:flex}.static-page-controls button{border:1px solid rgba(255,255,255,.5);border-radius:8px;padding:8px 16px;background:#003366;color:#fff;font:inherit}.footer{position:absolute;left:0;right:0;bottom:28px;text-align:center;color:rgba(255,255,255,.72);font-size:17px}
.motion-enabled .scene.active:not(.exiting) .result-card,.motion-enabled .scene.active:not(.exiting) .story-result{animation:storyIn .42s both}.motion-enabled .scene.exiting .result-card,.motion-enabled .scene.exiting .story-result{animation:storyOut .25s both}@keyframes storyIn{from{opacity:0;transform:translateX(22px)}to{opacity:1;transform:none}}@keyframes storyOut{to{opacity:0;transform:translateX(-20px)}}@media(prefers-reduced-motion:reduce){.story-screen *{animation:none!important;transition:none!important}}
.story-screen.format-screen-split,.story-screen.format-reel{left:0;top:0;transform:none}
.story-screen.format-screen-split .event{font-size:clamp(30px,4.2cqh,46px)}
.story-screen.format-reel .event{font-size:clamp(32px,4.5cqh,50px)}
${isScreenSized ? `.story-screen.${formatClass}{width:100vw;height:100vh;padding:0;container-type:size}.format-screen-split .brand{top:3cqh;left:6cqw;height:6cqh}.format-screen-split .brand-logo{height:6cqh;max-height:64px}.format-screen-split .story-label{top:4cqh;right:6cqw;font-size:clamp(13px,2.2cqh,24px)}.format-screen-split .scene{inset:14cqh 6cqw 9cqh}.format-screen-split .event{font-size:clamp(34px,6cqh,68px)}.format-screen-split .subline{font-size:clamp(17px,3cqh,34px)}.format-screen-split .result-card{padding:4cqh 5cqw;border-left-width:1cqw}.format-screen-split .names{font-size:clamp(25px,5.5cqh,60px)}.format-screen-split .value{font-size:clamp(22px,3.8cqh,42px)}.format-screen-split .story-result{grid-template-columns:minmax(0,25cqw) 1fr;gap:2cqw;padding:1.4cqh 2.5cqw}.format-screen-split .story-result .names{font-size:clamp(18px,3.4cqh,36px)}.format-screen-split .story-result .value{font-size:clamp(16px,2.5cqh,27px)}.format-screen-split .footer{bottom:2.4cqh;font-size:clamp(11px,1.4cqh,16px)}.format-reel .brand{top:8cqh;left:8cqw}.format-reel .story-label{top:9cqh;right:8cqw}.format-reel .scene{inset:19cqh 8cqw 13cqh}.format-reel .event{font-size:clamp(34px,6cqh,76px)}.format-reel .result-card{padding:4cqh 5cqw}.format-reel .names{font-size:clamp(24px,4.5cqh,64px)}.format-reel .story-result{grid-template-columns:1fr;gap:1cqh;padding:1.5cqh 3cqw}.format-reel .story-result .names{font-size:clamp(17px,2.8cqh,40px)}.format-reel .story-result .value{font-size:clamp(16px,2.4cqh,32px)}.format-reel .footer{bottom:5cqh}` : ''}
.story-screen #story-scenes{position:absolute;inset:0;z-index:1}
.story-screen .scene{overflow:hidden;isolation:isolate;background:linear-gradient(135deg,#003366,#101820 64%,#24151a)}
.story-screen .scene::before{content:"";position:absolute;inset:0;z-index:0;background:linear-gradient(0deg,rgba(2,12,24,.92),rgba(2,12,24,.18) 68%,rgba(2,12,24,.2)),linear-gradient(115deg,rgba(0,20,42,.35),transparent 64%);pointer-events:none}
.story-screen .hero-photo{position:absolute;inset:0;width:100%;height:100%;z-index:-1;object-fit:cover;object-position:center 20%}
.story-screen .scene.graphic-fallback::after{content:attr(data-sport);position:absolute;z-index:0;right:-3%;bottom:-12%;max-width:90%;font-size:clamp(80px,18cqh,300px);line-height:.8;font-weight:950;font-style:italic;letter-spacing:-.06em;text-align:right;color:rgba(255,255,255,.08);text-transform:uppercase;pointer-events:none}
.story-screen .scene>*:not(.hero-photo){position:relative;z-index:1}
.story-screen .result-scene{align-items:flex-end;justify-content:flex-end;padding:0 6cqw 8cqh}
.story-screen .result-card{width:min(78%,1360px);max-height:70%;padding:2.8cqh 3.2cqw;border:0;border-left:8px solid #e2001a;border-radius:12px;background:rgba(4,27,51,.86);box-shadow:0 18px 48px rgba(0,0,0,.32);backdrop-filter:blur(2px);overflow-wrap:anywhere}
.story-screen .result-card[data-team="true"]{border-left-color:#e3b23c}
.story-screen .result-card .names{font-size:clamp(34px,5.4cqh,82px);font-style:italic;letter-spacing:-.025em}
.story-screen .placement{color:#fff;font-size:clamp(22px,3cqh,38px);letter-spacing:.1em}
.story-screen .result-card .value{color:#fff;font-size:clamp(25px,4cqh,58px);font-weight:850}
.story-screen .result-card .value::before{content:"";display:inline-block;width:.18em;height:.8em;margin-right:.35em;background:#e2001a}
.story-screen .story-result{grid-template-columns:minmax(0,23cqw) minmax(0,1fr);grid-template-areas:"photo rank" "photo details";grid-template-rows:auto 1fr;align-items:center;padding:1.5cqh 2cqw;border:1px solid rgba(255,255,255,.16);border-left:6px solid #e2001a;border-radius:10px;background:rgba(4,27,51,.78);backdrop-filter:blur(2px)}
.story-screen .story-result[data-team="true"]{border-left-color:#e3b23c}
.story-screen .story-result .story-photo,.story-screen .story-result .story-photo-fallback{grid-area:photo}
.story-screen .story-result .placement{grid-area:rank}
.story-screen .story-result .details{grid-area:details;min-width:0}
.story-screen .story-result .names{font-size:clamp(20px,3.3cqh,46px);font-style:italic}
.story-screen .story-result .placement{font-size:clamp(18px,2.5cqh,34px)}
.story-screen .story-photo{width:100%;height:100%;min-height:0;max-height:100%;object-fit:cover;object-position:center 20%;border-radius:6px}
.story-screen .story-photo-fallback{display:grid;place-items:center;min-height:100%;border-radius:6px;background:linear-gradient(145deg,#164b78,#081a2d);font-size:clamp(22px,4cqh,54px);font-weight:900;color:#fff}
.story-screen .story-result .story-photo-fallback{width:100%;height:100%;min-height:0;border-radius:6px}
.story-screen .brand,.story-screen .story-label,.story-screen .footer{z-index:3}
.story-screen.motion-enabled .scene.active:not(.exiting){animation:sceneWipeIn .62s cubic-bezier(.2,.72,.24,1) both}
.story-screen.motion-enabled .scene.exiting{animation:sceneWipeOut .42s cubic-bezier(.7,0,.3,1) both}
.story-screen.motion-enabled .scene.active:not(.exiting) .result-card,.story-screen.motion-enabled .scene.active:not(.exiting) .story-result{animation:glassReveal .65s .16s cubic-bezier(.2,.72,.24,1) both}
.story-screen.motion-enabled .scene.active:not(.exiting) .hero-photo{animation:heroSettle 5s ease-out both}
@keyframes sceneWipeIn{from{clip-path:polygon(0 0,100% 0,100% 0,0 0)}to{clip-path:polygon(0 0,100% 0,100% 100%,0 100%)}}
@keyframes sceneWipeOut{to{clip-path:polygon(100% 0,100% 100%,100% 100%,100% 0)}}
@keyframes glassReveal{from{opacity:0;transform:translateY(3cqh)}to{opacity:1;transform:translateY(0)}}
@keyframes heroSettle{from{transform:scale(1.035)}to{transform:scale(1)}}
.story-screen.format-reel .brand,.story-screen.format-reel .story-label{display:none}
.story-screen.format-reel .footer{bottom:2cqh;font-size:clamp(10px,1.1cqh,14px);color:rgba(255,255,255,.6)}
.story-screen.format-reel .scene{inset:5cqh 6cqw 7cqh}
.story-screen.format-reel .result-scene{padding:0 6cqw 8cqh}
.story-screen.format-reel .result-card{width:88%;max-height:42%;padding:2.5cqh 4cqw}
.story-screen.format-reel .story-page .story-list{gap:1.2cqh}
.story-screen.format-reel .story-result{grid-template-columns:minmax(0,26cqw) minmax(0,1fr)}
.story-screen.format-reel .story-photo{height:100%}
.story-screen.format-screen-split .result-card{width:88%;max-height:40%;padding:2cqh 3cqw}
.story-screen.format-screen-split .result-card .placement{font-size:clamp(20px,2.4cqh,28px)}
.story-screen.format-screen-split .result-card .names{font-size:clamp(30px,4.2cqh,46px);margin:8px 0}
.story-screen.format-screen-split .result-card .value{font-size:clamp(22px,3.2cqh,34px);margin-top:8px}
.story-screen.format-screen-split .result-card .context{font-size:clamp(14px,1.7cqh,18px);margin-top:8px}
.story-screen.format-screen-split .result-card .members{gap:8px;margin-top:12px}
.story-screen.format-screen-split .result-card .members img,.story-screen.format-screen-split .result-card .member-fallback{width:44px;height:44px}
.story-screen.format-screen-full .result-card{width:68%;max-height:58%;margin-right:3cqw}
@media(prefers-reduced-motion:reduce){.story-screen.motion-enabled .scene,.story-screen.motion-enabled .scene *{animation:none!important;transition:none!important}}
</style></head><body><main class="story-screen ${formatClass}${viewModel.motion.enabled ? ' motion-enabled' : ' motion-off'}"><div class="brand">${embeddedLogo}<span class="brand-text"${embeddedLogo ? ' hidden' : ''}>SLZB</span></div><div class="story-label">${title}</div><div id="story-scenes"></div><div class="footer">Schul- und Leistungssportzentrum Berlin · #SLZBerlin</div></main>
<script type="application/json" id="sports-story-data">${embeddedData}</script><script>
const data=JSON.parse(document.getElementById('sports-story-data').textContent);const root=document.getElementById('story-scenes');const safe=value=>String(value??'');const make=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;node.textContent=safe(text);return node};const reel=${isReel};const split=${isSplit};const rootScreen=document.querySelector('.story-screen');const initials=name=>String(name||'').trim().split(/\\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]||'').join('').toLocaleUpperCase('de');
const addHero=(scene,result)=>{const person=result&&!result.isTeam&&result.participants.find(item=>item.profileMedia);if(person){const image=document.createElement('img');image.className='hero-photo';image.src=person.profileMedia;image.alt='';image.onerror=()=>image.remove();scene.prepend(image)}else{scene.classList.add('graphic-fallback');scene.dataset.sport=result&&result.discipline||'SLZB'}};const addStoryPhoto=(row,result)=>{const person=result&&!result.isTeam&&result.participants.find(item=>item.profileMedia);if(person){const image=document.createElement('img');image.className='story-photo';image.src=person.profileMedia;image.alt='';image.onerror=()=>image.replaceWith(make('span','story-photo-fallback member-fallback',initials(person.name)));row.prepend(image)}else{row.prepend(make('span','story-photo-fallback member-fallback',result.isTeam?'TEAM':initials(result.participants[0]?.name)))}};
const members=(target,people,allowPhotos=true)=>{if(!allowPhotos)return;const box=make('div','members','');for(const person of people){if(person.profileMedia){const image=document.createElement('img');image.src=person.profileMedia;image.alt='';image.onerror=()=>image.replaceWith(make('span','member-fallback',initials(person.name)));box.append(image)}else box.append(make('span','member-fallback',initials(person.name)))}if(box.childElementCount)target.append(box)};
const context=result=>[result.discipline,result.category,result.round,data.competition.location].filter(Boolean).join(' · ');const value=result=>String(result.resultText||'').trim()||(result.resultValue===null||result.resultValue===undefined?'':String(result.resultValue)+(result.resultUnit?' '+result.resultUnit:''));const place=result=>result.placement?String(result.placement)+'. Platz':'';const status=result=>result.sportingStatus&& !['OK','VALID','RESULT'].includes(String(result.sportingStatus).toUpperCase())?result.sportingStatus:'';
const intro=document.createElement('section');intro.className='scene intro active';intro.dataset.phase='intro';intro.dataset.duration='1800';addHero(intro,data.results[0]);intro.append(make('div','eyebrow',data.storyLabel));intro.append(make('h1','event',data.competition.name));intro.append(make('div','subline',[data.competition.location,data.competition.startsOn].filter(Boolean).join(' · ')));root.append(intro);
const teamDetails=result=>result.participants.map(person=>{const labels=[person.position?'Position '+person.position:'',person.role&&person.role!=='athlete'?person.role:'',person.isReserve?'Reserve':''].filter(Boolean);return labels.length?person.name+' ('+labels.join(' · ')+')':person.name}).join(' · ');
const makeCard=result=>{const card=make('article','result-card','');card.dataset.team=String(result.isTeam);if(result.placement)card.append(make('div','placement',place(result)));card.append(make('div','names',result.participants.map(person=>person.name).join(' · ')));if(result.isTeam){card.append(make('div','badge','Team / Staffel'));card.append(make('div','context',teamDetails(result)));}const resultValue=value(result);if(resultValue)card.append(make('div','value',resultValue));const details=[context(result),status(result)].filter(Boolean).join(' · ');if(details)card.append(make('div','context',details));members(card,result.participants,!result.isTeam);return card};
const makeList=results=>{const list=make('div','story-list','');list.style.setProperty('--story-count',String(results.length));for(const result of results){const row=make('article','story-result','');row.dataset.team=String(result.isTeam);addStoryPhoto(row,result);const rank=make('div','placement',result.placement?place(result):result.isTeam?'Team / Staffel':'Ergebnis');row.append(rank);const details=make('div','details','');details.append(make('div','names',result.participants.map(person=>person.name).join(' · ')));if(result.isTeam){details.append(make('div','badge','Team / Staffel'));details.append(make('div','member-details',teamDetails(result)))}const resultValue=value(result);if(resultValue)details.append(make('div','value',resultValue));const contextText=[context(result),status(result)].filter(Boolean).join(' · ');if(contextText)details.append(make('div','context',contextText));row.append(details);list.append(row)}return list};
let selection;const resultPages=[];if(data.storyType==='single-result'){data.results.forEach((result,index)=>{const scene=document.createElement('section');scene.className='scene result-scene';scene.dataset.phase='result-'+index;scene.dataset.duration='3600';addHero(scene,result);scene.append(makeCard(result));root.append(scene)});selection=document.createElement('section');selection.className='scene selection';selection.dataset.phase='selection';selection.dataset.duration='5000';addHero(selection,data.results[0]);selection.append(make('div','eyebrow',data.storyLabel));selection.append(make('h2','event',data.competition.name));selection.append(makeList(data.results));root.append(selection)}else{for(const page of data.pages){const scene=document.createElement('section');scene.className='scene selection story-page';scene.dataset.phase='results-page-'+page.index;scene.dataset.page=String(page.index);scene.dataset.duration=String(3600+Math.max(0,page.results.length-1)*900);if(data.storyType==='athlete-selected-results')addHero(scene,page.results[0]);else{scene.classList.add('graphic-fallback');scene.dataset.sport=page.results[0]?.discipline||'SLZB'}scene.append(make('div','eyebrow',data.storyLabel));scene.append(make('h2','event story-page-title',data.competition.name));scene.append(make('div','story-page-counter',page.total>1?'Seite '+page.index+' von '+page.total:''));scene.append(makeList(page.results));if(page.total>1){const controls=make('div','static-page-controls','');const previous=make('button','','Zurück');previous.type='button';previous.dataset.pageAction='previous';const pageLabel=make('span','','Seite '+page.index+' von '+page.total);const next=make('button','','Weiter');next.type='button';next.dataset.pageAction='next';controls.append(previous,pageLabel,next);scene.append(controls)}root.append(scene);resultPages.push(scene)}selection=resultPages[0]};
if(reel){const outro=document.createElement('section');outro.className='scene outro';outro.dataset.phase='outro';outro.dataset.duration='1800';outro.append(make('div','eyebrow','Schul- und Leistungssportzentrum Berlin'));outro.append(make('h2','event','SLZB'));root.append(outro)}
const scenes=[...root.querySelectorAll('.scene')];let staticPageIndex=0;const setStaticPage=index=>{staticPageIndex=(index+resultPages.length)%resultPages.length;scenes.forEach(scene=>scene.classList.remove('active','exiting'));if(resultPages.length){rootScreen.classList.add('static-paging');resultPages[staticPageIndex].classList.add('active')}else{rootScreen.classList.remove('static-paging');selection.classList.add('active')}};resultPages.forEach((scene,index)=>scene.addEventListener('click',event=>{const action=event.target.dataset.pageAction;if(action==='previous')setStaticPage(index-1);if(action==='next')setStaticPage(index+1)}));const staticScene=()=>setStaticPage(0);const preference=window.matchMedia('(prefers-reduced-motion: reduce)');if(!data.motion.enabled||preference.matches)staticScene();
${viewModel.motion.enabled ? `let index=0,timer;const next=()=>{const duration=Number(scenes[index].dataset.duration)||1800;timer=setTimeout(()=>{scenes[index].classList.add('exiting');timer=setTimeout(()=>{scenes[index].classList.remove('active','exiting');index=(index+1)%scenes.length;scenes[index].classList.add('active');next()},240)},duration-240)};const update=()=>{clearTimeout(timer);if(preference.matches){staticScene();return}scenes.forEach(scene=>scene.classList.remove('active','exiting'));index=0;scenes[0].classList.add('active');next()};preference.addEventListener('change',update);if(!preference.matches)next();` : ''}
const fit=()=>{if(split||reel){rootScreen.style.transform='none';return}const scale=Math.min(innerWidth/1920,innerHeight/1080);rootScreen.style.transform='translate(-50%,-50%) scale('+scale+')'};window.addEventListener('resize',fit);fit();
</script></body></html>`;
}

function createSportsStoryPrintHtml(viewModel, logoDataUrl = null) {
  const escape = sportsStoryEscapeHtml;
  const pages = paginateStoryResults(viewModel);
  const logo = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
    ? `<img class="logo" src="${logoDataUrl}" alt="SLZB">`
    : '<strong class="logo-text">SLZB</strong>';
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
      const person = result.isTeam
        ? null
        : result.participants.find(participant => participant.profileMedia);
      const photoName = person?.name;
      const fallback = `<span class="portrait-fallback"${person ? ' hidden' : ''}>${result.isTeam ? 'TEAM' : escape(sportsStoryInitials(photoName))}</span>`;
      const photo = result.isTeam
        ? ''
        : person
          ? `<img class="portrait" src="${escape(person.profileMedia)}" alt="" onerror="this.hidden=true;this.nextElementSibling.hidden=false">${fallback}`
          : fallback;
      return `<article class="story-result${result.isTeam ? ' team' : ''}">${photo}<div class="people">${result.isTeam ? '<div class="team-label">Team / Staffel</div>' : ''}<div class="names">${participants}</div><div class="facts">${facts}</div><div class="context">${escape(context)}</div></div></article>`;
    }).join('');
    const pageInfo = page.total > 1 ? ` · Seite ${page.index} von ${page.total}` : '';
    const heroPerson = viewModel.storyType === 'selected-event-results'
      ? null
      : page.results[0]?.participants.find(participant => participant.profileMedia);
    const backdrop = heroPerson
      ? `<img class="poster-photo" src="${escape(heroPerson.profileMedia)}" alt="" onerror="this.remove()">`
      : `<div class="poster-graphic" style="z-index:1;color:rgba(255,255,255,.22)" aria-hidden="true">${escape(page.results[0]?.discipline || 'SLZB')}</div>`;
    const sportDate = [
      page.results[0]?.discipline,
      viewModel.competition.startsOn,
      viewModel.competition.endsOn &&
        viewModel.competition.endsOn !== viewModel.competition.startsOn
        ? viewModel.competition.endsOn
        : null
    ].filter(Boolean).join(' · ');
    return `<main class="story-sheet" data-page="${page.index}">${backdrop}<header><div class="header-brand">${logo}<div><strong>Schul- und Leistungssportzentrum Berlin</strong><span>${escape(sportDate)}</span></div></div><div class="hashtag">#SLZBerlin</div></header><section class="story-stage"><div class="stage-heading"><div class="kicker">${title}</div><h1 class="event">${eventName}</h1><div class="context">${context}</div></div><div class="story-grid" data-count="${page.results.length}">${rows}</div></section><footer class="footer">Schul- und Leistungssportzentrum Berlin · ${title}${pageInfo}</footer></main>`;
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
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · A3</title><style>
@page{size:A3 landscape;margin:8mm}*{box-sizing:border-box}html,body{margin:0;width:100%;min-height:100%;font-family:Arial,sans-serif;color:#102d4c;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}.story-sheet{position:relative;isolation:isolate;container-type:size;width:100%;height:100vh;padding:2.5cqh 3cqw 1.8cqh;display:flex;flex-direction:column;gap:1.5cqh;overflow:hidden;background:linear-gradient(135deg,#062a4e,#071629 64%,#321117);break-after:page;page-break-after:always}.story-sheet:last-child{break-after:auto;page-break-after:auto}.poster-photo,.poster-graphic{position:absolute;inset:0;width:100%;height:100%;z-index:0}.poster-photo{object-fit:cover;object-position:center 20%}.poster-graphic{display:flex;align-items:center;justify-content:flex-end;padding:4cqw;background:radial-gradient(ellipse at 75% 15%,rgba(0,83,151,.8),transparent 44%),linear-gradient(135deg,#003366,#101820 62%,#321117);color:rgba(255,255,255,.1);font-size:18cqh;font-style:italic;font-weight:950;letter-spacing:-.06em;text-transform:uppercase}.story-sheet::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(0deg,rgba(2,12,24,.82),rgba(2,12,24,.16) 72%,rgba(0,23,48,.25));pointer-events:none}.story-sheet>header,.story-stage,.footer{position:relative;z-index:2}header{display:flex;align-items:center;justify-content:space-between;gap:3cqw;min-height:12cqh;padding:1.2cqh 2cqw;background:rgba(0,45,84,.8);border-bottom:.5cqh solid #e2001a;color:#fff}.header-brand{display:flex;align-items:center;gap:1.5cqw;min-width:0}.header-brand>div{display:grid;gap:.5cqh}.header-brand strong{font-size:2.3cqh;letter-spacing:.02em}.header-brand span{font-size:1.8cqh;color:#d9e0e7}.logo{height:9cqh;width:auto;max-width:12cqw;object-fit:contain}.logo-text{font-size:3.6cqh;color:#fff}.hashtag{font-size:2.5cqh;font-weight:800;letter-spacing:.08em;white-space:nowrap}.story-stage{display:flex;flex-direction:column;gap:1.2cqh;width:100%;min-height:30cqh;max-height:72cqh;margin-top:auto;padding:1.8cqh 2cqw;background:rgba(248,250,252,.9);border-radius:1.2cqh;color:#102d4c;box-shadow:0 12px 35px rgba(0,0,0,.2);backdrop-filter:blur(2px)}.stage-heading{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"kicker context" "event event";align-items:center;gap:.4cqh 2cqw}.stage-heading .kicker{grid-area:kicker;color:#bf001b;letter-spacing:.12em;font-size:2cqh;font-weight:900}.stage-heading .event{grid-area:event;font-size:4.2cqh;line-height:1.02;font-weight:900;margin:.2cqh 0;overflow-wrap:anywhere}.stage-heading .context{grid-area:context;font-size:1.8cqh;line-height:1.15;text-align:right;color:#40546a;overflow-wrap:anywhere}.story-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(0,1fr);gap:1cqh 1cqw;flex:1;min-height:0;padding-top:.4cqh}.story-grid[data-count="1"]{grid-template-columns:1fr}.story-result{display:flex;gap:1cqw;align-items:center;min-width:0;min-height:0;padding:1cqh 1cqw;background:rgba(255,255,255,.72);border:1px solid rgba(16,45,76,.14);border-top:.55cqh solid #e2001a;border-radius:.6cqh;overflow:visible}.story-result.team{border-top-color:#c9951d}.portrait,.portrait-fallback{width:18cqw;height:10cqh;flex:none;object-fit:cover;object-position:center 20%;border-radius:.5cqh}.portrait-fallback{display:grid;place-items:center;background:linear-gradient(145deg,#164b78,#092849);color:#fff;font-size:2.7cqh;font-weight:900}.portrait-fallback[hidden]{display:none}.people{min-width:0;overflow-wrap:anywhere}.team-label{font-size:1.6cqh;color:#a00018;font-weight:900;letter-spacing:.08em;text-transform:uppercase}.names{font-size:clamp(15px,2.5cqh,31px);line-height:1.04;font-weight:900;overflow-wrap:anywhere}.person{display:inline}.facts{display:flex;flex-wrap:wrap;gap:.35cqh .65cqw;margin-top:.6cqh}.fact{font-size:clamp(12px,1.8cqh,22px);font-weight:800;color:#083963;overflow-wrap:anywhere}.story-result .context{font-size:clamp(10px,1.45cqh,17px);margin-top:.5cqh;color:#40546a}.footer{text-align:right;font-size:1.6cqh;font-weight:700;color:rgba(255,255,255,.88);text-shadow:0 1px 5px rgba(0,0,0,.5);margin-top:auto}@media print{html,body{width:404mm;height:auto}.story-sheet{height:281mm}}
</style></head><body>${sheets}</body></html>`;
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
      result.isTeam ? null : result.participants.find(person => person.profileMedia)?.profileMedia
    )
  ));
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#003366');
  gradient.addColorStop(.58, '#15171B');
  gradient.addColorStop(1, '#321117');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  const heroImage = viewModel.storyType === 'selected-event-results' ? null : images[0];
  if (heroImage) {
    const scale = Math.max(width / heroImage.width, height / heroImage.height);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    ctx.drawImage(
      heroImage,
      (heroImage.width - sourceWidth) / 2,
      (heroImage.height - sourceHeight) * .2,
      sourceWidth,
      sourceHeight,
      0,
      0,
      width,
      height
    );
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, 'rgba(0,22,44,.48)');
    scrim.addColorStop(.46, 'rgba(0,14,30,.08)');
    scrim.addColorStop(1, 'rgba(0,12,25,.86)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  } else {
    const diagonal = ctx.createLinearGradient(0, height, width, 0);
    diagonal.addColorStop(0, 'rgba(226,0,26,.02)');
    diagonal.addColorStop(.58, 'rgba(226,0,26,.02)');
    diagonal.addColorStop(.59, 'rgba(226,0,26,.16)');
    diagonal.addColorStop(.78, 'rgba(226,0,26,.16)');
    diagonal.addColorStop(.79, 'rgba(226,0,26,.02)');
    ctx.fillStyle = diagonal;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(255,255,255,.07)';
    ctx.font = 'italic 900 126px Montserrat, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const sportMark = viewModel.results[0]?.discipline || 'SLZB';
    ctx.fillText(sportMark.toLocaleUpperCase('de'), width - 58, height * .46, width - 116);
  }

  if (typeof drawLogo === 'function' && typeof _slzbLogo !== 'undefined' && _slzbLogo) {
    drawLogo(ctx, 72, 50, 92);
  } else {
    ctx.fillStyle = '#fff';
    ctx.font = '800 34px Montserrat, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SLZB', 72, 58);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#fff';
  ctx.font = '700 19px Montserrat, Arial, sans-serif';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', 176, 51, width - 420);
  ctx.fillStyle = '#E2001A';
  ctx.fillRect(56, 122, width - 112, 4);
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
  const cardHeight = viewModel.results.length === 1
    ? Math.round(height * .30)
    : Math.floor(
      (height - top - footerHeight - cardGap * (viewModel.results.length - 1)) /
      viewModel.results.length
    );
  const prepared = viewModel.results.map((result, index) => {
    const image = images[index];
    const imageSize = image && viewModel.results.length > 1 ? 160 : 0;
    const textX = 88;
    const textWidth = width - 150 - imageSize;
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

  let y = viewModel.results.length === 1
    ? height - footerHeight - cardHeight
    : top;
  viewModel.results.forEach((result, index) => {
    const layout = prepared[index];
    const radius = 18;
    ctx.fillStyle = 'rgba(3,25,48,.88)';
    ctx.fillRect(56, y, width - 112, cardHeight - 2);
    ctx.fillStyle = result.isTeam ? '#E3B23C' : '#E2001A';
    ctx.fillRect(56, y + radius, 7, cardHeight - radius * 2);
    if (layout.image) {
      const photoX = width - 56 - layout.imageSize - 18;
      ctx.save();
      ctx.beginPath();
      ctx.rect(photoX, y + 14, layout.imageSize, cardHeight - 30);
      ctx.clip();
      const scale = Math.max(layout.imageSize / layout.image.width, (cardHeight - 30) / layout.image.height);
      const sourceWidth = layout.imageSize / scale;
      const sourceHeight = (cardHeight - 30) / scale;
      ctx.drawImage(
        layout.image,
        (layout.image.width - sourceWidth) / 2,
        (layout.image.height - sourceHeight) * .2,
        sourceWidth,
        sourceHeight,
        photoX,
        y + 14,
        layout.imageSize,
        cardHeight - 30
      );
      ctx.restore();
    }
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
    if (!heroImage && !layout.image && firstParticipant && !result.isTeam) {
      const photoSize = 76;
      const photoX = width - 56 - photoSize;
      const photoY = y + (cardHeight - photoSize) / 2;
      ctx.fillStyle = 'rgba(227,178,60,.3)';
      ctx.beginPath();
      ctx.arc(photoX + photoSize / 2, photoY + photoSize / 2, photoSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 22px Montserrat, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sportsStoryInitials(firstParticipant.name), photoX + photoSize / 2, photoY + photoSize / 2);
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
  if (typeof podiumApprovedProfileMedia !== 'function') {
    throw new Error('Die bestehende Foto- und Datenschutzprüfung ist nicht verfügbar.');
  }
  return podiumApprovedProfileMedia(base, definition, channel, competition)
    .then(approvedProfileMediaById =>
      createSportsStoryViewModel(definition, competition.results || [], competition, {
        approvedProfileMediaById
      })
    )
    .then(async story => {
      const urls = new Map();
      for (const result of story.results) {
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
      return {
        ...story,
        results: story.results.map(result => ({
          ...result,
          participants: result.participants.map(participant => ({
            ...participant,
            profileMedia: participant.profileMedia
              ? embeddedUrls.get(participant.profileMedia) || null
              : null
          }))
        }))
      };
    });
}

function openSportsStoryOutput(competitionId, initialStoryType = 'single-result') {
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
  const errorArea = modal.querySelector('#sports-story-error');
  const previewButton = modal.querySelector('#sports-story-preview-button');
  const createButton = modal.querySelector('#sports-story-create-button');
  typeSelect.value = SPORTS_STORY_LABELS[initialStoryType] ? initialStoryType : 'single-result';
  let selectedIds = new Set();
  let previewVersion = 0;
  let currentViewModel = null;
  let outputHtml = '';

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
      } else {
        const logoDataUrl = typeof podiumLogoDataUrl === 'function'
          ? await podiumLogoDataUrl()
          : null;
        if (version !== previewVersion) return;
        outputHtml = format === 'print-a3-landscape'
          ? createSportsStoryPrintHtml(currentViewModel, logoDataUrl)
          : createSportsStoryScreenHtml(currentViewModel, logoDataUrl);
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
  window.createSportsStoryViewModel = createSportsStoryViewModel;
  window.createSportsStoryScreenHtml = createSportsStoryScreenHtml;
  window.createSportsStoryPrintHtml = createSportsStoryPrintHtml;
  window.paginateStoryResults = paginateStoryResults;
  window.renderSportsStoryFeed = renderSportsStoryFeed;
  window.openSportsStoryOutput = openSportsStoryOutput;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SPORTS_STORY_FORMATS,
    SPORTS_STORY_LABELS,
    paginateStoryResults,
    createSportsStoryViewModel,
    createSportsStoryScreenHtml,
    createSportsStoryPrintHtml,
    sportsStoryApprovedMediaViewModel,
    renderSportsStoryFeed
  };
}
