// ============================================================
// SLZB-Erfolge - Kanonische PODIUM-Ausgabe
// ============================================================

const PODIUM_FORMATS = {
  'feed-4x5': { width: 1080, height: 1350 },
  'screen-16x9': { width: 1920, height: 1080 },
  'screen-split': { width: 960, height: 1080 },
  'reel-9x16': { width: 1080, height: 1920 },
  'print-a3-landscape': { width: 420, height: 297, unit: 'mm' }
};

const PODIUM_BLOCKED_STATUSES = new Set([
  'DNS',
  'DNF',
  'DSQ',
  'WDR',
  'ABORTED'
]);

function podiumNormalizeGroupValue(value) {
  return String(value || '').trim().toLocaleLowerCase('de');
}

function podiumResultViewModel(result, competition) {
  if (result?.viewModel?.id) return result.viewModel;
  if (typeof competitionResultToViewModel !== 'function') {
    throw new Error('Das kanonische Ergebnis-View-Model ist nicht verfügbar.');
  }
  return competitionResultToViewModel(result, competition);
}

function podiumStatusBlocks(result) {
  const status = String(result || '').trim().toUpperCase();
  return [...PODIUM_BLOCKED_STATUSES].some(code =>
    new RegExp(`^${code}(?:$|[\\s:/(])`).test(status)
  );
}

function podiumSourceStatus(row) {
  const importedStatus =
    row?.source_data?._import?.result_status ||
    row?.source_status ||
    '';
  return String(importedStatus || '').trim() || null;
}

function podiumPrivacyNameKey(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function podiumPhotoConsentField(channel) {
  if (channel === 'social') return 'foto_social';
  if (channel === 'print') return 'foto_print';
  if (channel === 'events' || channel === 'digital_signage') return 'foto_events';
  return null;
}

function podiumProfileMediaUrl(profile) {
  if (profile?.bild_url) return String(profile.bild_url);
  if (!profile?.storage_path) return '';

  const bucket = String(profile.storage_bucket || 'achievement-media');
  const path = String(profile.storage_path);
  const encodedPath = path
    .split('/')
    .map(encodeURIComponent)
    .join('/');
  if (
    typeof Backend !== 'undefined' &&
    Backend?.client?.storage?.from
  ) {
    const publicUrl =
      Backend.client.storage.from(bucket).getPublicUrl(path).data?.publicUrl;
    if (publicUrl) return String(publicUrl);
  }

  const base = String(window?.SLZB_CONFIG?.supabaseUrl || '')
    .replace(/\/$/, '');
  return base
    ? `${base}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`
    : '';
}

function podiumSelectOutputMedia(result, eventMediaByResultId = {}, profileMediaById = {}) {
  return podiumOutputMediaChoices(result, eventMediaByResultId, profileMediaById)[0] || null;
}

function podiumOutputMediaChoices(result, eventMediaByResultId = {}, profileMediaById = {}) {
  const resultId = String(result?.id || '');
  const choices = [];
  const eventMedia = eventMediaByResultId[resultId];
  if (eventMedia?.url && String(eventMedia.resultId || '') === resultId) {
    choices.push({ ...eventMedia, source: 'event-result' });
  }
  if (!result?.isTeam && (result?.participants || []).length === 1) {
    const participant = result.participants[0];
    const profileMedia = participant.profileId
      ? profileMediaById[String(participant.profileId)]
      : null;
    if (profileMedia) {
      choices.push({
        profileId: String(participant.profileId),
        source: 'profile',
        url: profileMedia
      });
    }
  }
  return choices;
}

function podiumResultImage(result) {
  if (result?.mediaSelection === 'none') return null;
  return result?.selectedMedia?.url ||
    (result?.isTeam ? null : result?.participants?.find(person => person.profileMedia)?.profileMedia) ||
    null;
}

function podiumCropBerechnen(image, width, height, crop = {}) {
  if (typeof outputBildCropGeometrie === 'function') {
    return outputBildCropGeometrie(image, width, height, crop);
  }
  if (!crop || typeof crop !== 'object' || Array.isArray(crop)) crop = {};
  const normalize = (value, fallback) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(1, Math.max(0, number)) : fallback;
  };
  const rawZoom = Number(crop.zoom);
  const zoom = Number.isFinite(rawZoom) ? Math.min(3, Math.max(0.3, rawZoom)) : 1;
  const x = normalize(crop.x, 0.5);
  const y = normalize(crop.y, 0.5);
  const scale = Math.max(width / image.width, height / image.height) * zoom;
  return {
    x,
    y,
    width: image.width * scale,
    height: image.height * scale
  };
}

function podiumCropPhotoHtml(url, crop, className, alt, escape) {
  const position = typeof outputBildCropNormalisieren === 'function'
    ? outputBildCropNormalisieren(crop)
    : (!crop || typeof crop !== 'object' ? { x: 0.5, y: 0.5, zoom: 1 } : crop);
  return `<div class="${className} crop-photo" role="img" aria-label="${escape(alt)}" data-crop-src="${escape(url)}" data-crop-x="${position.x}" data-crop-y="${position.y}" data-crop-zoom="${position.zoom}"></div>`;
}

function podiumCropPhotoScript() {
  const normalizeSource = typeof outputBildCropNormalisieren === 'function'
    ? outputBildCropNormalisieren.toString()
    : `function outputBildCropNormalisieren(crop={}) {
 const normalize=(value,fallback)=>{const number=Number(value);return Number.isFinite(number)?Math.min(1,Math.max(0,number)):fallback};
 const zoom=Number(crop.zoom);return {x:normalize(crop.x,.5),y:normalize(crop.y,.5),zoom:Number.isFinite(zoom)?Math.min(3,Math.max(.3,zoom)):1};
}`;
  const geometrySource = typeof outputBildCropGeometrie === 'function'
    ? outputBildCropGeometrie.toString()
    : `function outputBildCropGeometrie(image,width,height,crop={}) {
 const normalize=(value,fallback)=>{const number=Number(value);return Number.isFinite(number)?Math.min(1,Math.max(0,number)):fallback};
 const rawZoom=Number(crop.zoom);const zoom=Number.isFinite(rawZoom)?Math.min(3,Math.max(.3,rawZoom)):1;
 const x=normalize(crop.x,.5);const y=normalize(crop.y,.5);const scale=Math.max(width/image.width,height/image.height)*zoom;
 return {x,y,width:image.width*scale,height:image.height*scale};
}`;
  return `${normalizeSource}
${geometrySource}
function applyPodiumPhotoCrop(node){
 const image=new Image();
 image.onload=()=>{
  const update=()=>{
  if(!node.clientWidth||!node.clientHeight)return;
  const crop=outputBildCropGeometrie(image,node.clientWidth,node.clientHeight,{x:node.dataset.cropX,y:node.dataset.cropY,zoom:node.dataset.cropZoom});
   node.style.backgroundImage='url("'+node.dataset.cropSrc.replace(/["\\\\\\n\\r]/g,'\\\\$&')+'")';
   node.style.backgroundSize=crop.width+'px '+crop.height+'px';
   node.style.backgroundPosition=(crop.x*100)+'% '+(crop.y*100)+'%';
  };
  update();
  new ResizeObserver(update).observe(node);
 };
 image.onerror=()=>{node.hidden=true};
 image.src=node.dataset.cropSrc;
}`;
}

function podiumParticipantNames(result) {
  return (result?.participants || [])
    .map(participant => String(participant.name || '').trim())
    .filter(Boolean);
}

function podiumGroupKey(result) {
  return [
    result.discipline,
    result.category,
    result.round
  ].map(podiumNormalizeGroupValue).join('\u001f');
}

function findPodiumCandidates(results, competition) {
  const groups = new Map();
  const sourceById = new Map((results || []).map(row => [
    String(row?.id || row?.viewModel?.id || ''),
    row
  ]));
  for (const row of results || []) {
    const result = podiumResultViewModel(row, competition);
    if (!result.discipline || !Number.isInteger(result.placement)) continue;
    const key = podiumGroupKey(result);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(result);
  }

  return [...groups.values()].map(group => {
    const byPlacement = new Map();
    for (const result of group) {
      if (result.placement < 1 || result.placement > 3) continue;
      if (!byPlacement.has(result.placement)) byPlacement.set(result.placement, []);
      byPlacement.get(result.placement).push(result);
    }

    const selected = [1, 2, 3].map(placement =>
      byPlacement.get(placement)?.length === 1
        ? byPlacement.get(placement)[0]
        : null
    );
    const ambiguousPlacements = [1, 2, 3].filter(placement =>
      (byPlacement.get(placement) || []).length > 1
    );
    const missing = selected
      .map((result, index) => result ? null : index + 1)
      .filter(Boolean);
    const participantsMissing = selected.some(result =>
      result && !podiumParticipantNames(result).length
    );
    const statusBlocked = selected.some(result =>
      result && podiumStatusBlocks(
        podiumSourceStatus(sourceById.get(String(result.id)))
      )
    );
    const labels = group[0];

    return {
      discipline: labels.discipline,
      category: labels.category,
      round: labels.round,
      results: selected.filter(Boolean),
      resultIds: selected.filter(Boolean).map(result => result.id),
      missingPlacements: missing,
      ambiguousPlacements,
      validForDynamicPresentation:
        selected.some(Boolean) &&
        !ambiguousPlacements.length &&
        !participantsMissing &&
        !statusBlocked,
      blocker: missing.length
        ? `Das Podium ist unvollständig: Platz ${missing.join(', ')} fehlt oder ist mehrfach belegt.`
        : participantsMissing
          ? 'Mindestens ein Ergebnis hat keine darstellbare Beteiligung.'
          : statusBlocked
            ? 'DNS, DNF, DSQ und vergleichbare Status sind keine Podiumsplätze.'
            : null
    };
  }).sort((a, b) =>
    String(a.discipline).localeCompare(String(b.discipline), 'de') ||
    String(a.category).localeCompare(String(b.category), 'de') ||
    String(a.round).localeCompare(String(b.round), 'de')
  );
}

function podiumSportartText(competition, results) {
  const sportartId = competition?.sport_id ||
    (results || []).find(result => result?.sport_id)?.sport_id;
  if (!sportartId || typeof SLZB_DB === 'undefined' ||
      typeof SLZB_DB.getSportart !== 'function') {
    return '';
  }
  return String(SLZB_DB.getSportart(sportartId)?.name || '').trim();
}

function createPodiumOutputViewModel(definition, results, competition, options = {}) {
  if (definition?.family !== 'podium') {
    throw new Error('Diese Ausgabe benötigt die Vorlage Podium.');
  }
  if (!PODIUM_FORMATS[definition.format]) {
    throw new Error('Das gewählte Ausgabeformat wird nicht unterstützt.');
  }
  const dynamicPresentation = definition.presentationMode === 'dynamic';
  if (
    !Array.isArray(definition.resultIds) ||
    (dynamicPresentation
      ? definition.resultIds.length < 1 || definition.resultIds.length > 3
      : definition.resultIds.length !== 3)
  ) {
    throw new Error(dynamicPresentation
      ? 'Eine dynamische Podiumsausgabe benötigt mindestens eine und höchstens drei vorhandene Platzierungen.'
      : 'Ein Podium benötigt genau drei ausgewählte Ergebnisse.');
  }
  if (new Set(definition.resultIds.map(String)).size !== definition.resultIds.length) {
    throw new Error('Ein Ergebnis darf im Podium nicht doppelt vorkommen.');
  }
  const mediaMode = definition.media?.mode || 'auto';
  if (!['auto', 'profile', 'none'].includes(mediaMode)) {
    throw new Error('Der gewählte Fotomodus wird nicht unterstützt.');
  }
  if (definition.theme && definition.theme !== 'slzb-default') {
    throw new Error('Das gewählte Design wird nicht unterstützt.');
  }
  if (definition.motion?.enabled !== undefined && typeof definition.motion.enabled !== 'boolean') {
    throw new Error('Die Bewegungseinstellung muss ein Ja/Nein-Wert sein.');
  }

  const byId = new Map((results || []).map(result => [
    String(result?.id || result?.viewModel?.id || ''),
    result
  ]));
  const selected = definition.resultIds.map(id => byId.get(String(id)));
  if (selected.some(result => !result)) {
    throw new Error('Mindestens ein ausgewähltes Ergebnis ist nicht mehr verfügbar.');
  }
  if (selected.some(result => !result.competition_id)) {
    throw new Error('Alle drei Ergebnisse benötigen dieselbe kanonische Veranstaltung.');
  }

  const viewModels = selected.map(result =>
    podiumResultViewModel(result, competition)
  );
  if (
    competition?.id &&
    String(competition.id) !== String(viewModels[0].competition?.id || '')
  ) {
    throw new Error('Die gewählte Veranstaltung stimmt nicht mit den kanonischen Ergebnissen überein.');
  }
  const competitionIds = new Set(viewModels.map(result =>
    String(result.competition?.id || '')
  ));
  if (competitionIds.size !== 1 || competitionIds.has('')) {
    throw new Error('Alle drei Ergebnisse müssen zu derselben Veranstaltung gehören.');
  }

  const groupKeys = new Set(viewModels.map(podiumGroupKey));
  if (groupKeys.size !== 1 || !viewModels[0].discipline) {
    throw new Error('Alle Ergebnisse müssen dieselbe Disziplin und Wertungsgruppe haben.');
  }

  const placements = viewModels.map(result => result.placement);
  if (
    placements.some(placement =>
      !Number.isInteger(placement) || ![1, 2, 3].includes(placement)
    ) ||
    new Set(placements).size !== placements.length ||
    (!dynamicPresentation && placements.length !== 3)
  ) {
    throw new Error(dynamicPresentation
      ? 'Für eine dynamische Podiumsausgabe müssen die vorhandenen Platzierungen eindeutig und gültig sein.'
      : 'Für ein Podium müssen die eindeutigen Plätze 1, 2 und 3 vorliegen.');
  }

  const sorted = [...viewModels].sort((a, b) => a.placement - b.placement);
  const sourceByResultId = new Map(selected.map(row => [
    String(row.id || row.viewModel?.id || ''),
    row
  ]));
  for (const result of sorted) {
    const sourceStatus = podiumSourceStatus(
      sourceByResultId.get(String(result.id))
    );
    if (podiumStatusBlocks(sourceStatus)) {
      throw new Error(
        `Platz ${result.placement} hat den Status ${sourceStatus} und kann nicht als Podiumsplatz ausgegeben werden.`
      );
    }
    if (!podiumParticipantNames(result).length) {
      throw new Error(`Für Platz ${result.placement} fehlt eine darstellbare Beteiligung.`);
    }
  }

  const approvedMedia = options.approvedProfileMediaById || {};
  const approvedEventMedia = options.approvedEventMediaByResultId || {};
  const projectedResults = sorted.map(result => {
    const sourceRow = sourceByResultId.get(String(result.id));
    const participants = result.participants.map(participant => ({
      profileId: participant.profileId || null,
      name: participant.name,
      role: participant.role || null,
      position: participant.position || null,
      isReserve: Boolean(participant.isReserve),
      profileMedia:
        definition.media?.mode !== 'none' && participant.profileId
          ? approvedMedia[String(participant.profileId)] || null
          : null
    }));

    return {
      id: result.id,
      resultType: result.resultType || '',
      teamName: String(
        result.resultTitle ||
        sourceRow?.title ||
        sourceRow?.source_data?._import?.relay_name ||
        sourceRow?.source_data?._import?.team_name ||
        ''
      ),
      discipline: result.discipline || '',
      category: result.category || '',
      round: result.round || '',
      placement: result.placement,
      resultText: result.value?.text || '',
      resultValue: result.value?.number ?? null,
      resultUnit: result.value?.unit || '',
      sportingStatus: podiumSourceStatus(
        sourceByResultId.get(String(result.id))
      ) || '',
      publicationStatus: result.publicationStatus || '',
      isTeam: ['team', 'relay', 'mixed', 'match'].includes(
        String(result.resultType || '').toLowerCase()
      ) || result.participants.length > 1,
      medal: result.medal || null,
      achievement: result.achievement || null,
      participants,
      profileIds: participants.map(participant => participant.profileId).filter(Boolean),
      mediaChoices: podiumOutputMediaChoices(
        {
          ...result,
          isTeam: ['team', 'relay', 'mixed', 'match'].includes(
            String(result.resultType || '').toLowerCase()
          ) || result.participants.length > 1
        },
        approvedEventMedia,
        approvedMedia
      ),
      mediaSelection: 'auto'
    };
  });

  for (const result of projectedResults) {
    result.selectedMedia = podiumSelectOutputMedia(
      result,
      approvedEventMedia,
      approvedMedia
    );
  }

  return {
    family: 'podium',
    resultIds: sorted.map(result => result.id),
    sportartText: podiumSportartText(competition, selected),
    format: definition.format,
    theme: definition.theme || 'slzb-default',
    motion: { enabled: Boolean(definition.motion?.enabled) },
    competition: {
      id: sorted[0].competition.id,
      name: sorted[0].competition.name || '',
      location: sorted[0].competition.location || '',
      startsOn: sorted[0].competition.startsOn || null,
      endsOn: sorted[0].competition.endsOn || null,
      eventDate: sorted[0].eventDate || null
    },
    discipline: {
      name: sorted[0].discipline,
      category: sorted[0].category || '',
      round: sorted[0].round || ''
    },
    media: {
      mode: definition.media?.mode || 'auto',
      profileMedia: projectedResults.flatMap(result =>
        result.participants
          .filter(participant => participant.profileMedia)
          .map(participant => ({
            profileId: participant.profileId,
            url: participant.profileMedia
          }))
      )
    },
    results: projectedResults
  };
}

function podiumResultText(result) {
  if (String(result.resultText || '').trim()) return result.resultText;
  if (result.resultValue === null || result.resultValue === undefined) return '';
  return `${result.resultValue}${result.resultUnit ? ` ${result.resultUnit}` : ''}`;
}

function podiumStructuredBadges(result) {
  const achievement = result.achievement;
  const labels = [];
  if (achievement?.label) labels.push(achievement.label);
  else if (achievement?.type) labels.push(achievement.type);
  if (result.medal && result.medal !== 'keine') labels.push(result.medal);
  if (
    result.sportingStatus &&
    !['OK', 'VALID', 'RESULT'].includes(String(result.sportingStatus).toUpperCase())
  ) {
    labels.push(result.sportingStatus);
  }
  if (result.publicationStatus && result.publicationStatus !== 'bestaetigt') {
    labels.push(result.publicationStatus);
  }
  return labels;
}

function podiumWrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const segments = [];
    if (ctx.measureText(word).width <= maxWidth) {
      segments.push(word);
    } else {
      let segment = '';
      for (const character of Array.from(word)) {
        if (segment && ctx.measureText(segment + character).width > maxWidth) {
          segments.push(segment);
          segment = character;
        } else {
          segment += character;
        }
      }
      if (segment) segments.push(segment);
    }

    for (const segment of segments) {
      const candidate = line ? `${line} ${segment}` : segment;
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line);
        line = segment;
      } else {
        line = candidate;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

async function podiumLoadImage(url) {
  if (!url || typeof ladeBild !== 'function') return null;
  try {
    const image = await ladeBild(url);
    if (!image) return null;
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const context = probe.getContext('2d');
    if (!context) return null;
    context.drawImage(image, 0, 0, 1, 1);
    context.getImageData(0, 0, 1, 1);
    return image;
  } catch (error) {
    console.warn('[Podium] Bild kann nicht exportiert werden:', error?.message || error);
    return null;
  }
}

async function podiumEmbedApprovedImage(url) {
  if (/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+=*$/i.test(url || '')) {
    return url;
  }
  const image = await podiumLoadImage(url);
  if (!image || typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth || image.width;
    canvas.height = image.naturalHeight || image.height;
    const context = canvas.getContext('2d');
    if (!canvas.width || !canvas.height || !context) return null;
    context.drawImage(image, 0, 0);
    return canvas.toDataURL('image/png');
  } catch (error) {
    console.warn('[Podium] Bild wird nicht offline eingebettet:', error?.message || error);
    return null;
  }
}

function podiumDrawCover(ctx, image, x, y, width, height) {
  const scale = Math.max(width / image.width, height / image.height);
  const sourceWidth = width / scale;
  const sourceHeight = height / scale;
  const sourceX = (image.width - sourceWidth) / 2;
  const sourceY = (image.height - sourceHeight) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(
    image,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    x,
    y,
    width,
    height
  );
  ctx.restore();
}

function podiumRenderSlzbFeed(ctx, viewModel, images, width, height) {
  const sport = viewModel.discipline.name || '';
  const date = podiumCompetitionDate(viewModel.competition);
  zeichneSlzbHintergrundMitFallback(ctx, width, height, null, 'rot', sport);
  zeichneSlzbDeko(ctx, width, height);
  zeichneSlzbHeader(ctx, width, height, sport, date);

  const gap = 14;
  const top = 184;
  const bottom = height - 108;
  const rowHeight = Math.floor((bottom - top - gap * 2) / 3);
  viewModel.results.forEach((result, index) => {
    const y = top + index * (rowHeight + gap);
    const x = 56;
    const cardWidth = width - 112;
    const image = images[index];
    const imageSize = image ? Math.min(160, rowHeight - 36) : 0;
    const textX = x + (imageSize ? imageSize + 30 : 30);
    const textWidth = width - textX - 40;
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

    if (image) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 18, y + 18, imageSize, imageSize);
      ctx.clip();
      const crop = typeof outputBildCropNormalisieren === 'function'
        ? outputBildCropNormalisieren(result.crop)
        : result.crop || { x: 0.5, y: 0.5, zoom: 1 };
      drawCover(ctx, image, x + 18, y + 18, imageSize, imageSize, crop.x, crop.y, crop.zoom);
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = .1;
      ctx.fillStyle = result.placement === 1 ? '#C9A227' : '#003366';
      ctx.font = '900 190px Montserrat, Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(result.placement), width - 86, y + rowHeight / 2);
      ctx.restore();
    }

    const names = result.participants.map(person => person.name).filter(Boolean).join(' · ');
    const nameSize = index === 0 ? 39 : 33;
    const nameLines = podiumWrapCanvasText(ctx, names, textWidth);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = result.placement === 1 ? '#C9A227' : '#E2001A';
    ctx.font = '800 23px Montserrat, Arial, sans-serif';
    ctx.fillText(`PLATZ ${result.placement}`, textX, y + 20);
    ctx.fillStyle = '#003366';
    ctx.font = `800 ${nameSize}px Montserrat, Arial, sans-serif`;
    nameLines.forEach((line, lineIndex) =>
      ctx.fillText(line, textX, y + 54 + lineIndex * (nameSize + 6), textWidth)
    );
    const value = podiumResultText(result);
    if (value) {
      const valueY = y + 54 + nameLines.length * (nameSize + 6) + 4;
      ctx.fillStyle = '#1B1C1F';
      ctx.font = '700 27px Montserrat, Arial, sans-serif';
      podiumWrapCanvasText(ctx, value, textWidth).slice(0, 2).forEach((line, lineIndex) =>
        ctx.fillText(line, textX, valueY + lineIndex * 32, textWidth)
      );
    }
  });
  zeichneSlzbFooterNeu(ctx, width, height);
}

function podiumOriginalEntity(viewModel) {
  const results = Array.isArray(viewModel?.results) ? viewModel.results : [];
  const participants = results.flatMap(result =>
    (Array.isArray(result.participants) ? result.participants : [])
      .map(participant => ({ anzeigename: String(participant.name || '').trim() }))
      .filter(participant => participant.anzeigename)
  );
  const uniqueParticipants = [];
  const seen = new Set();
  for (const participant of participants) {
    if (seen.has(participant.anzeigename)) continue;
    seen.add(participant.anzeigename);
    uniqueParticipants.push(participant);
  }
  const placeResults = [...results].sort((a, b) => Number(a.placement || 99) - Number(b.placement || 99));
  const image = placeResults
    .map(result => podiumResultImage(result))
    .find(url => /^data:image\/|^https?:\/\//.test(String(url || '')));
  const resultTexts = placeResults.map(result =>
    `Platz ${result.placement}: ${podiumResultText(result)}`
  ).filter(text => text && text !== 'Platz :');
  return {
    titel: 'PODIUM',
    beteiligte: uniqueParticipants,
    bilder: image ? [{ signedUrl: image }] : [],
    sportartText: String(viewModel?.sportartText || ''),
    wettbewerbText: String(viewModel?.competition?.name || ''),
    disziplin: [
      viewModel?.discipline?.name,
      viewModel?.discipline?.category,
      viewModel?.discipline?.round
    ].filter(Boolean).join(' · '),
    platzierung: placeResults.length === 1 ? placeResults[0].placement || '' : '',
    medaille: placeResults.length === 1 ? placeResults[0].medal || '' : '',
    ergebnisText: resultTexts.join(' | '),
    ergebnisWert: '',
    ergebnisEinheit: '',
    datum: viewModel?.competition?.startsOn || viewModel?.competition?.starts_on || '',
    datumBis: viewModel?.competition?.endsOn || viewModel?.competition?.ends_on || '',
    ort: String(viewModel?.competition?.location || '')
  };
}

async function renderPodiumA3Canvas(canvas, viewModel) {
  if (!canvas) throw new Error('Die A3-Vorschaufläche fehlt.');
  if (typeof zeichneA3Vollbild !== 'function') {
    throw new Error('Der verbindliche A3-Originalrenderer ist nicht geladen.');
  }
  await zeichneA3Vollbild(canvas.id, podiumOriginalEntity(viewModel));
  return canvas;
}

async function renderPodiumFeed(canvas, viewModel) {
  if (!canvas) throw new Error('Die Vorschaufläche für den Instagram-Beitrag fehlt.');
  const { width: W, height: H } = PODIUM_FORMATS['feed-4x5'];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Die Instagram-Vorschau konnte nicht gestartet werden.');
  if (typeof zeichneSocialFormat === 'function') {
    await zeichneSocialFormat(canvas.id || (canvas.id = 'podium-social-preview'), podiumOriginalEntity(viewModel), 'beitrag');
    return canvas;
  }
  if (typeof ladeMontserrat === 'function') await ladeMontserrat();
  if (typeof ladeLogo === 'function') await ladeLogo();

  const images = await Promise.all(viewModel.results.map(async result => {
    const imageUrl = podiumResultImage(result);
    return podiumLoadImage(imageUrl);
  }));
  if (
    typeof zeichneSlzbHintergrundMitFallback === 'function' &&
    typeof zeichneSlzbDeko === 'function' &&
    typeof zeichneSlzbHeader === 'function' &&
    typeof zeichneSlzbFooterNeu === 'function' &&
    typeof slzbRoundRect === 'function' &&
    typeof drawCover === 'function'
  ) {
    podiumRenderSlzbFeed(ctx, viewModel, images, W, H);
    return canvas;
  }

  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#003366');
  gradient.addColorStop(0.52, '#15171B');
  gradient.addColorStop(0.64, '#15171B');
  gradient.addColorStop(0.70, '#21161B');
  gradient.addColorStop(1, '#321117');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);
  const redAccent = ctx.createRadialGradient(W * 0.98, H * 1.03, 0, W * 0.98, H * 1.03, H * 0.9);
  redAccent.addColorStop(0, 'rgba(110,0,24,.22)');
  redAccent.addColorStop(1, 'rgba(110,0,24,0)');
  ctx.fillStyle = redAccent;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(255,255,255,.07)';
  ctx.beginPath();
  ctx.arc(W - 40, 100, 210, 0, Math.PI * 2);
  ctx.fill();

  if (typeof drawLogo === 'function' && typeof _slzbLogo !== 'undefined' && _slzbLogo) {
    drawLogo(ctx, 72, 50, 99);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34px Montserrat, Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SLZB', 72, 58);
  }

  ctx.fillStyle = '#E3B23C';
  ctx.font = '700 24px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('PODIUM', W - 72, 78);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '800 47px Montserrat, Arial, sans-serif';
  const eventLines = podiumWrapCanvasText(ctx, viewModel.competition.name || 'Wettkampf', W - 144);
  eventLines.forEach((line, index) => ctx.fillText(line, 72, 157 + index * 55));
  let headerBottom = 157 + eventLines.length * 55;
  ctx.fillStyle = '#C9CCD2';
  ctx.font = '600 27px Montserrat, Arial, sans-serif';
  const subtitle = [
    viewModel.discipline.name,
    viewModel.discipline.category,
    viewModel.discipline.round,
    viewModel.competition.location,
    podiumCompetitionDate(viewModel.competition)
  ].filter(Boolean).join(' · ');
  const subtitleLines = podiumWrapCanvasText(ctx, subtitle, W - 144);
  subtitleLines.forEach((line, index) =>
    ctx.fillText(line, 72, headerBottom + index * 35)
  );

  const rows = viewModel.results;
  const firstY = Math.max(315, headerBottom + subtitleLines.length * 35 + 28);
  const usableSpace = H - firstY - 194 - 40;
  if (usableSpace < 570) {
    throw new Error('Veranstaltungs- oder Disziplinname ist für das Feed-Layout zu lang.');
  }
  const baseCardHeights = [
    Math.round(usableSpace * 0.41),
    Math.round(usableSpace * 0.295),
    Math.round(usableSpace * 0.295)
  ];
  const cardLayouts = rows.map((result, index) => {
    const imageSize = index === 0 ? 190 : 140;
    const imageX = W - 56 - imageSize - 28;
    const textX = 92;
    const textWidth = imageX - textX - 28;
    const participantNames = result.participants
      .map(participant => participant.name)
      .filter(Boolean);
    const namesText = participantNames.join(' · ');
    const nameFontSize = index === 0 ? 40 : 33;
    const lineHeight = index === 0 ? 48 : 40;
    ctx.font = `800 ${nameFontSize}px Montserrat, Arial, sans-serif`;
    const nameLines = podiumWrapCanvasText(ctx, namesText, textWidth);
    const resultText = podiumResultText(result);
    const detailLineHeight = index === 0 ? 43 : 36;
    ctx.font = `700 ${index === 0 ? 38 : 31}px Montserrat, Arial, sans-serif`;
    const valueLines = resultText
      ? podiumWrapCanvasText(ctx, resultText, textWidth)
      : [];
    const badges = podiumStructuredBadges(result);
    const detailBottom = 88 + nameLines.length * lineHeight +
      valueLines.length * detailLineHeight;
    const requiredHeight = Math.ceil(
      Math.max(
        detailBottom + 24,
        badges.length ? detailBottom + 4 + 25 + 24 : 0
      )
    );
    return {
      badges,
      detailLineHeight,
      imageSize,
      imageX,
      lineHeight,
      nameFontSize,
      nameLines,
      requiredHeight,
      resultText,
      textWidth,
      textX,
      valueLines
    };
  });
  const cardHeights = baseCardHeights.map((height, index) =>
    Math.max(height, cardLayouts[index].requiredHeight)
  );
  let overflow = cardHeights.reduce((total, height) => total + height, 0) - usableSpace;
  for (const index of [1, 2, 0]) {
    if (overflow <= 0) break;
    const available = cardHeights[index] - cardLayouts[index].requiredHeight;
    const reduction = Math.min(available, overflow);
    cardHeights[index] -= reduction;
    overflow -= reduction;
  }
  if (overflow > 0) {
    throw new Error('Die Beteiligten und Ergebnisdetails sind für das Feed-Layout zu umfangreich.');
  }
  let y = firstY;
  rows.forEach((result, index) => {
    const cardHeight = cardHeights[index];
    const layout = cardLayouts[index];
    ctx.fillStyle = index === 0 ? '#E3B23C' : index === 1 ? '#BAC6D0' : '#B77B55';
    ctx.fillRect(56, y, 6, cardHeight);
    ctx.fillStyle = index === 0 ? 'rgba(227,178,60,.16)' : 'rgba(255,255,255,.12)';
    ctx.fillRect(56, y + cardHeight - 2, W - 112, 2);

    const image = images[index];
    const { imageSize, imageX, textWidth, textX } = layout;
    const imageY = y + (cardHeight - imageSize) / 2;
    if (image) {
      podiumDrawCover(ctx, image, imageX, imageY, imageSize, imageSize);
    } else {
      ctx.fillStyle = index === 0 ? 'rgba(227,178,60,.30)' : 'rgba(255,255,255,.18)';
      ctx.font = `900 ${Math.round(imageSize * 1.05)}px Montserrat, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(result.placement), imageX + imageSize / 2, imageY + imageSize / 2);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = index === 0 ? '#E3B23C' : '#E2001A';
    ctx.font = `800 ${index === 0 ? 38 : 30}px Montserrat, Arial, sans-serif`;
    ctx.fillText(`PLATZ ${result.placement}`, textX, y + 28);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 ${layout.nameFontSize}px Montserrat, Arial, sans-serif`;
    layout.nameLines.forEach((line, nameIndex) =>
      ctx.fillText(line, textX, y + 80 + nameIndex * layout.lineHeight)
    );

    let detailY = y + 88 + layout.nameLines.length * layout.lineHeight;
    if (layout.resultText) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${index === 0 ? 38 : 31}px Montserrat, Arial, sans-serif`;
      layout.valueLines.forEach(line => {
        ctx.fillText(line, textX, detailY);
        detailY += layout.detailLineHeight;
      });
    }

    if (layout.badges.length) {
      ctx.fillStyle = '#FFD2D6';
      ctx.font = '700 21px Montserrat, Arial, sans-serif';
      ctx.fillText(layout.badges.join('  ·  '), textX, detailY + 4, textWidth);
    }
    y += cardHeight + 20;
  });

  if (typeof drawLogo === 'function' && typeof _slzbLogo !== 'undefined' && _slzbLogo) {
    drawLogo(ctx, W / 2 - 30, H - 113, 48);
  }
  ctx.fillStyle = 'rgba(255,255,255,.72)';
  ctx.font = '600 17px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin  ·  #SLZBerlin', W / 2, H - 28);
  return canvas;
}

async function podiumLogoDataUrl() {
  if (typeof ladeLogo !== 'function') return null;
  try {
    const logo = await ladeLogo();
    const width = logo?.naturalWidth || logo?.width;
    const height = logo?.naturalHeight || logo?.height;
    if (!width || !height || typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(logo, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/png');
    return /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(dataUrl)
      ? dataUrl
      : null;
  } catch (error) {
    console.warn('[Podium] SLZB-Logo kann nicht eingebettet werden:', error?.message || error);
    return null;
  }
}

function podiumBroadcastWipeStyles(prefix) {
  return `.broadcast-wipe{position:fixed;inset:0;z-index:10;pointer-events:none;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#03152d,#003366);border-right:12px solid #e2001a;transform:translateX(-100%)}
.broadcast-wipe .wipe-logo{display:none;width:32%;height:42%;object-fit:contain;transform:skewX(14deg)}
.broadcast-wipe .wipe-fallback{color:#fff;font-size:clamp(36px,8vw,140px);font-weight:900;letter-spacing:.08em}
.motion-enabled .broadcast-wipe.cover{animation:${prefix}Cover .45s cubic-bezier(.65,0,.8,.2) forwards}
.motion-enabled .broadcast-wipe.hold{transform:translateX(0)}
.motion-enabled .broadcast-wipe.reveal{animation:${prefix}Reveal .45s cubic-bezier(.2,.8,.35,1) forwards}
@keyframes ${prefix}Cover{to{transform:translateX(0)}}
@keyframes ${prefix}Reveal{to{transform:translateX(100%)}}`;
}

function podiumBroadcastWipeHtml(logoDataUrl) {
  const logo = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
    ? `<img class="wipe-logo" src="${logoDataUrl}" alt="" onload="this.style.display='block';this.nextElementSibling.hidden=true" onerror="this.remove()">`
    : '';
  return `<div class="broadcast-wipe" aria-hidden="true">${logo}<span class="wipe-fallback">SLZB</span></div>`;
}

function createPodiumScreenHtml(viewModel, logoDataUrl = null) {
  const embeddedData = JSON.stringify(viewModel)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  const embeddedLogo = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
    ? `<img class="brand-logo" src="${logoDataUrl}" alt="SLZB" onload="this.style.display='block';this.nextElementSibling&&(this.nextElementSibling.hidden=true)" onerror="this.nextElementSibling&&(this.nextElementSibling.hidden=false);this.remove()">`
    : '';
  const isReel = viewModel.format === 'reel-9x16';
  const isSplitScreen = viewModel.format === 'screen-split' || isReel;
  const isBroadcastFormat = ['screen-split', 'screen-16x9', 'reel-9x16'].includes(viewModel.format);
  const motionEnabled = viewModel.motion.enabled;
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<title>SLZB-Podium</title>
<style>
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#15171b;color:#fff;font-family:Montserrat,Arial,sans-serif}
.screen{width:1920px;height:1080px;position:absolute;left:50%;top:50%;transform-origin:center;overflow:hidden;padding:70px 100px;background:radial-gradient(ellipse at 86% 12%,rgba(0,83,151,.5),transparent 40%),linear-gradient(135deg,#003366,#15171b 64%,#24151a)}
.brand{position:absolute;top:42px;left:100px;height:70px}.brand-logo{display:none;height:70px;width:auto;object-fit:contain}.brand-text{font-weight:900;font-size:30px;letter-spacing:.08em}.label{position:absolute;right:100px;top:58px;color:#E3B23C;font-size:24px;font-weight:800;letter-spacing:.18em}
.scene{position:absolute;inset:135px 100px 65px;display:none;align-items:center;justify-content:center;text-align:center}.scene.active{display:flex}.intro,.finish{flex-direction:column}.eyebrow{font-size:24px;color:#E3B23C;font-weight:800;letter-spacing:.16em;text-transform:uppercase}.event{font-size:68px;font-weight:900;max-width:1600px;margin:22px 0}.discipline{font-size:38px;color:#DDE0E4}.winner{display:flex;align-items:center;gap:80px;text-align:left;width:100%;height:100%;padding:55px 85px;border:1px solid rgba(255,255,255,.16);border-radius:34px;background:rgba(255,255,255,.06)}.winner>div:nth-child(2){flex:1;min-width:0}.rank{font-size:66px;color:#E3B23C;font-weight:900;white-space:nowrap}.winner[data-place="2"] .rank,.winner[data-place="3"] .rank{color:#E2001A}.name{font-size:78px;font-weight:900;line-height:1.08;overflow-wrap:anywhere}.value{font-size:48px;font-weight:700;margin-top:24px}.badges{font-size:24px;color:#FFD2D6;margin-top:24px;font-weight:700}.photos{display:flex;gap:12px;margin-top:24px;flex-wrap:wrap}.photos img{width:110px;height:110px;object-fit:cover;border-radius:50%;border:3px solid #E3B23C}.participants{display:grid;gap:22px;width:100%;max-width:1500px}.finish .event{font-size:52px}.podium-row{display:grid;grid-template-columns:150px 1fr 380px;align-items:center;text-align:left;gap:32px;padding:24px 35px;border-radius:20px;background:rgba(255,255,255,.08)}.podium-row .rank{font-size:38px}.podium-row .name{font-size:36px}.podium-row .badges{font-size:18px;margin-top:8px}.podium-row .value{font-size:30px;margin:0;text-align:right}.footer{position:absolute;bottom:32px;left:0;right:0;text-align:center;font-size:17px;color:rgba(255,255,255,.72)}
</style>${isSplitScreen ? `<style>
.screen.split-screen{width:100vw;height:100vh;left:0;top:0;transform:none;padding:0;container-type:size;background:radial-gradient(ellipse at 92% 10%,rgba(0,83,151,.46),transparent 42%),linear-gradient(145deg,#003366,#15171b 64%,#24151a)}
.split-screen .brand{top:3.2cqh;left:6cqw;height:6cqh;display:flex;align-items:center}.split-screen .brand-logo{height:6cqh;max-height:64px;max-width:32cqw}.split-screen .brand-text{font-size:clamp(18px,3cqh,30px)}.split-screen .label{top:4.2cqh;right:6cqw;font-size:clamp(14px,2.4cqh,24px)}
.split-screen .scene{inset:13cqh 6cqw 8cqh;justify-content:center;text-align:left}.split-screen .intro,.split-screen .finish{align-items:stretch;text-align:left}.split-screen .eyebrow{font-size:clamp(15px,2.3cqh,24px)}.split-screen .event{font-size:clamp(34px,6.2cqh,68px);line-height:1.02;max-width:none;margin:2.4cqh 0 1.8cqh;overflow-wrap:anywhere}.split-screen .discipline{font-size:clamp(17px,3.2cqh,38px);line-height:1.25;color:#DDE0E4;overflow-wrap:anywhere}
.split-screen .winner{flex-direction:column;align-items:stretch;justify-content:center;gap:2.2cqh;padding:5cqh 6cqw;border:0;border-left:8px solid #E2001A;border-radius:12px 30px 30px 12px;background:linear-gradient(110deg,rgba(255,255,255,.105),rgba(255,255,255,.035));box-shadow:0 24px 70px rgba(0,0,0,.2)}
.split-screen .winner[data-place="1"]{border-left-color:#E3B23C;background:linear-gradient(110deg,rgba(227,178,60,.2),rgba(255,255,255,.035))}
.split-screen .winner>div:nth-child(2){flex:0 1 auto;width:100%}.split-screen .rank{font-size:clamp(42px,10cqh,108px);line-height:.95;letter-spacing:-.04em}.split-screen .winner[data-place="1"] .rank{color:#E3B23C}.split-screen .name{font-size:clamp(25px,5.8cqh,64px);line-height:1.04;overflow-wrap:anywhere;word-break:normal}.split-screen .value{font-size:clamp(22px,4cqh,44px);line-height:1.1;margin-top:1.8cqh;overflow-wrap:anywhere}.split-screen .badges{font-size:clamp(15px,2.2cqh,24px);line-height:1.2;margin-top:1.5cqh;overflow-wrap:anywhere}.split-screen .photos{gap:1.2cqh;margin-top:2cqh}.split-screen .photos img,.split-screen .photo-fallback{width:clamp(42px,8cqh,86px);height:clamp(42px,8cqh,86px);border:2px solid rgba(227,178,60,.8)}.split-screen .photo-fallback{display:grid;place-items:center;border-radius:50%;background:linear-gradient(145deg,#164b78,#252a32);color:#fff;font-size:clamp(13px,2.3cqh,24px);font-weight:850;letter-spacing:.04em}
.split-screen .finish{justify-content:center;gap:1.5cqh}.split-screen .finish .eyebrow{margin-bottom:-.6cqh}.split-screen .finish .event{font-size:clamp(24px,4.2cqh,46px);margin:0 0 1cqh}.split-screen .participants{gap:1.35cqh;width:100%;max-width:none;min-height:0}.split-screen .podium-row{grid-template-columns:minmax(0,23cqw) minmax(0,1fr);grid-template-rows:auto auto;gap:.8cqh 2.8cqw;padding:1.7cqh 2.8cqw;border-left:5px solid rgba(226,0,26,.76);border-radius:8px 18px 18px 8px}.split-screen .podium-row:first-child{border-left-color:#E3B23C;background:rgba(227,178,60,.13)}.split-screen .podium-row .rank{grid-column:1;grid-row:1 / span 2;align-self:center;white-space:normal;font-size:clamp(19px,3.2cqh,34px);line-height:1.05;overflow-wrap:anywhere}.split-screen .podium-row .podium-details{grid-column:2;min-width:0}.split-screen .podium-row .name{font-size:clamp(19px,3.8cqh,40px);line-height:1.04;overflow-wrap:anywhere}.split-screen .podium-row .badges{font-size:clamp(12px,1.8cqh,19px);margin-top:.7cqh}.split-screen .podium-row .value{grid-column:2;text-align:left;font-size:clamp(16px,2.8cqh,29px);line-height:1.1;margin:0;overflow-wrap:anywhere}.split-screen .footer{bottom:2.4cqh;font-size:clamp(11px,1.5cqh,16px);left:6cqw;right:6cqw}
.split-screen.motion-enabled .winner{position:relative;border-left-color:transparent}
.split-screen.motion-enabled .winner::before{content:"";position:absolute;left:-8px;top:0;bottom:0;width:8px;border-radius:12px 0 0 12px;background:#E2001A;transform-origin:top}
.split-screen.motion-enabled .winner[data-place="1"]::before{background:#E3B23C}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner{animation:stageIn .4s .4s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner::before{animation:accentIn .35s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .rank{animation:rankIn .4s .5s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner[data-place="1"] .rank{animation-name:goldRankIn}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .name{animation:nameIn .4s .6s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .value,.split-screen.motion-enabled .scene.active:not(.exiting) .winner .badges{animation:detailIn .4s .75s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .photos{animation:photoIn .4s .35s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting).intro .eyebrow,.split-screen.motion-enabled .scene.active:not(.exiting).finish .eyebrow{animation:rankIn .4s .05s both}
.split-screen.motion-enabled .scene.active:not(.exiting).intro .event,.split-screen.motion-enabled .scene.active:not(.exiting).finish .event{animation:nameIn .45s .18s both}
.split-screen.motion-enabled .scene.active:not(.exiting).intro .discipline{animation:detailIn .4s .35s both}
.split-screen.motion-enabled .scene.active:not(.exiting) .podium-row{animation:nameIn .45s both}
.split-screen.motion-enabled .scene.active:not(.exiting) .podium-row[data-place="3"]{animation-delay:.15s}
.split-screen.motion-enabled .scene.active:not(.exiting) .podium-row[data-place="2"]{animation-delay:.3s}
.split-screen.motion-enabled .scene.active:not(.exiting) .podium-row[data-place="1"]{animation-delay:.45s}
.split-screen.motion-enabled .scene.exiting .winner{animation:stageOut .35s ease-in both}
.split-screen.motion-enabled .scene.exiting .winner::before{animation:accentOut .3s .05s ease-in both}
.split-screen.motion-enabled .scene.exiting .rank,.split-screen.motion-enabled .scene.exiting .eyebrow{animation:exitLeft .25s .1s ease-in both}
.split-screen.motion-enabled .scene.exiting .name,.split-screen.motion-enabled .scene.exiting .event{animation:exitLeft .27s .04s ease-in both}
.split-screen.motion-enabled .scene.exiting .value,.split-screen.motion-enabled .scene.exiting .badges,.split-screen.motion-enabled .scene.exiting .photos,.split-screen.motion-enabled .scene.exiting .discipline{animation:exitLeft .24s ease-in both}
.split-screen.motion-enabled .scene.exiting .podium-row{animation:exitLeft .3s ease-in both}
@keyframes stageIn{from{opacity:0;transform:translateY(1cqh)}to{opacity:1;transform:translateY(0)}}
@keyframes accentIn{from{opacity:0;transform:scaleY(0)}to{opacity:1;transform:scaleY(1)}}
@keyframes rankIn{from{opacity:0;transform:translateX(-2cqw)}to{opacity:1;transform:translateX(0)}}
@keyframes goldRankIn{from{opacity:0;transform:translateX(-3cqw) scale(.98)}to{opacity:1;transform:translateX(0) scale(1)}}
@keyframes nameIn{from{opacity:0;transform:translate(1.2cqw,1cqh)}to{opacity:1;transform:translate(0,0)}}
@keyframes detailIn{from{opacity:0;transform:translateY(.8cqh)}to{opacity:1;transform:translateY(0)}}
@keyframes photoIn{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:scale(1)}}
@keyframes stageOut{to{opacity:0}}
@keyframes accentOut{to{opacity:0;transform:scaleY(0)}}
@keyframes exitLeft{to{opacity:0;transform:translateX(-1.5cqw)}}
.progress-track{position:absolute;z-index:5;left:0;right:0;bottom:0;height:4px;background:rgba(255,255,255,.13)}.progress-fill{width:100%;height:100%;background:#E3B23C;transform:scaleX(0);transform-origin:left}.split-screen.motion-off .progress-track{display:none}
@media(prefers-reduced-motion:reduce){.split-screen.motion-enabled .scene *,.split-screen.motion-enabled .scene *::before{animation:none!important}.split-screen.motion-enabled .progress-track{display:none}}
</style>` : ''}<style>
.screen{background:radial-gradient(ellipse at 76% 18%,#19466a 0,transparent 39%),linear-gradient(124deg,#06162b 5%,#072e53 48%,#29101d 100%)}
.screen::before{content:"";position:absolute;inset:0;background:linear-gradient(115deg,transparent 58%,rgba(226,0,26,.17) 58%,rgba(226,0,26,.08) 71%,transparent 71%);pointer-events:none}
.scene.pending{display:flex;visibility:hidden}
.brand,.label,.footer{z-index:3}
.scene[data-phase="intro"]::before{content:"PODIUM";position:absolute;z-index:0;right:-2%;top:3%;font-size:clamp(100px,18vw,340px);font-weight:900;letter-spacing:-.06em;color:rgba(255,255,255,.045);pointer-events:none}
.scene[data-phase="intro"]>*{position:relative;z-index:1}
.scene .winner{position:relative;border:0;border-radius:0;background:none;box-shadow:none;padding:0;gap:0}
.winner::after{content:attr(data-place);position:absolute;z-index:0;right:-2%;top:50%;transform:translateY(-52%);font-size:700px;line-height:.75;font-weight:900;letter-spacing:-.08em;color:rgba(255,255,255,.075);pointer-events:none}
.winner[data-place="1"]::after{color:rgba(227,178,60,.19)}
.winner>*{position:relative;z-index:1}
.scene .winner .rank{align-self:flex-start;border-bottom:7px solid #bc835a;margin:0 40px 0 0;padding:13px 22px 16px 0;color:#e3b18d;line-height:1}
.scene .winner[data-place="2"] .rank{border-color:#bfc9d3;color:#dce4ec}
.scene .winner[data-place="1"] .rank{border-color:#e3b23c;color:#e3b23c}
.scene .winner>div:nth-child(2){border-left:7px solid #bc835a;padding:20px 40px;background:linear-gradient(90deg,rgba(0,13,28,.88),rgba(0,13,28,.38) 80%,transparent)}
.scene .winner[data-place="2"]>div:nth-child(2){border-color:#bfc9d3}
.scene .winner[data-place="1"]>div:nth-child(2){border-color:#e3b23c;background:linear-gradient(90deg,rgba(68,45,5,.88),rgba(0,13,28,.55) 82%,transparent)}
.scene .winner .name{text-transform:uppercase;max-width:100%}
.scene .winner .value{color:#f3d37e}
.scene-context{margin-top:16px;font-size:23px;line-height:1.2;font-weight:700;color:#c5d1dc;overflow-wrap:anywhere}
.scene .event,.scene .value,.scene .badges{overflow-wrap:anywhere}
.screen:not(.split-screen) .winner .rank{align-self:center}
.screen:not(.split-screen) .winner[data-place="1"] .photos img{width:180px;height:180px}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .winner{animation:podiumGlassIn .4s .4s both}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .winner .rank{animation:broadcastReveal .4s .5s both}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .winner .name{animation:broadcastReveal .4s .6s both}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .winner .value,.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .scene-context{animation:broadcastReveal .4s .75s both}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .podium-row{animation:broadcastReveal .45s both}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .podium-row[data-place="3"]{animation-delay:.15s}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .podium-row[data-place="2"]{animation-delay:.3s}
.screen:not(.split-screen).motion-enabled .scene.active:not(.exiting) .podium-row[data-place="1"]{animation-delay:.45s}
.screen.motion-enabled .scene.active:not(.exiting) .result-photo{animation:podiumPhotoIn .4s both}
.screen.motion-enabled::before{animation:broadcastLight 12s ease-in-out infinite alternate}
@keyframes broadcastReveal{from{opacity:0;transform:translateX(-22px)}to{opacity:1;transform:translateX(0)}}
@keyframes broadcastLight{from{opacity:.65}to{opacity:1}}
@keyframes podiumGlassIn{from{opacity:0;transform:translateY(1cqh)}to{opacity:1;transform:translateY(0)}}
@keyframes podiumPhotoIn{from{opacity:0;transform:scale(1.015)}to{opacity:1;transform:scale(1)}}
@media(prefers-reduced-motion:reduce){.screen.motion-enabled::before,.screen.motion-enabled .scene *{animation:none!important}}
.finish .podium-row{border:0;border-radius:0;border-bottom:2px solid rgba(255,255,255,.25);background:transparent}
.finish .podium-row:first-child{border-bottom-color:#e3b23c;background:linear-gradient(90deg,rgba(227,178,60,.15),transparent)}
.split-screen .scene .winner{justify-content:center;gap:2cqh;padding:0;border:0;background:none;box-shadow:none}
.split-screen .scene .winner::before{left:0;top:auto;bottom:0;height:.5cqh;width:24cqw;border-radius:0}
.split-screen .winner::after{font-size:65cqh;right:-1cqw;top:39%}
.split-screen .scene .winner .rank{align-self:flex-start;margin:0;padding:0 0 1.2cqh;border-bottom-width:.6cqh;font-size:clamp(38px,8cqh,86px)}
.split-screen .scene .winner>div:nth-child(2){padding:2cqh 3cqw;border-left-width:.7cqw}
.split-screen .scene .winner .name{font-size:clamp(25px,5.8cqh,64px)}
.split-screen .winner[data-place="1"] .photos img{width:clamp(48px,12cqh,130px);height:clamp(48px,12cqh,130px)}
.split-screen .scene-context{margin-top:1.3cqh;font-size:clamp(12px,1.8cqh,20px)}
.split-screen .finish .podium-row{border-left:0;border-bottom:2px solid rgba(255,255,255,.25);border-radius:0;background:transparent}
.split-screen .finish .podium-row:first-child{border-bottom-color:#e3b23c;background:linear-gradient(90deg,rgba(227,178,60,.15),transparent)}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner[data-place="2"] .rank{animation-name:silverRankIn}
@keyframes silverRankIn{from{opacity:0;transform:translateY(-1.5cqh)}to{opacity:1;transform:translateY(0)}}
.reel .brand{top:10cqh}.reel .label{top:11cqh}.reel .scene{inset:20cqh 8cqw 16cqh}
.reel .winner::after{font-size:50cqh;top:31%}.reel .scene .winner{justify-content:flex-end;padding-bottom:5cqh}
.reel .scene .winner .rank{font-size:clamp(30px,6cqh,86px)}
.reel .scene .winner .name{font-size:clamp(23px,4.2cqh,64px)}
.reel .scene .winner .value{font-size:clamp(20px,3cqh,44px)}
.reel .footer{bottom:8cqh}.reel .finish .event{font-size:clamp(24px,3.8cqh,46px)}
.reel .finish .podium-row .name{font-size:clamp(18px,2.8cqh,40px)}
.reel .finish .podium-row .rank{font-size:clamp(18px,2.5cqh,34px)}
.screen .winner{position:relative;display:flex;align-items:stretch;gap:0;padding:0;border:0;border-left:9px solid #e2001a;border-radius:12px;background:rgba(255,255,255,.62);color:#003366;box-shadow:0 12px 35px rgba(0,0,0,.2);overflow:hidden}
.screen .winner[data-place="1"]{border-left-color:#c9a227}
.screen .winner>div:nth-child(2){align-self:center;min-width:0;padding:4cqh 4cqw;background:rgba(255,255,255,.72);border-left:6px solid #e2001a}
.screen .winner[data-place="1"]>div:nth-child(2){border-left-color:#c9a227}
.screen .winner .rank{align-self:center;margin:0 3cqw;color:#e2001a;border:0;padding:0}
.screen .winner[data-place="1"] .rank{color:#c9a227}
.screen .winner .name,.screen .winner .scene-context{color:#003366}
.screen .winner .value{color:#003366}
.result-photo{display:block;width:40%;height:100%;flex:none;object-fit:cover;object-position:center}
.podium-photo{width:7cqh;height:7cqh;object-fit:cover;flex:none}
.crop-photo{background-repeat:no-repeat;overflow:hidden}
.split-screen .winner{flex-direction:column;align-items:stretch;justify-content:center;gap:2cqh;padding:0;border:0;border-top:8px solid #e2001a;border-radius:12px;background:rgba(255,255,255,.65)}
.split-screen .winner[data-place="1"]{border-top-color:#c9a227}
.split-screen .result-photo{width:100%;height:34cqh;max-height:34cqh}
.split-screen .winner>div:nth-child(2){padding:2cqh 4cqw;background:rgba(255,255,255,.78);border-left:0;border-top:5px solid #e2001a}
.split-screen .winner[data-place="1"]>div:nth-child(2){border-top-color:#c9a227}
.reel .brand,.reel .label{display:none!important}
.reel .scene .winner{position:relative;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-end;width:100%;height:100%;padding:0;border:0;border-radius:0;background:linear-gradient(0deg,rgba(0,0,0,.78),transparent 72%);box-shadow:none}
.reel .result-photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.reel .scene .winner>div:nth-child(2){position:relative;z-index:1;margin:0 6cqw 9cqh;padding:2.5cqh 4cqw;border-left:8px solid #e2001a;border-radius:12px;background:rgba(255,255,255,.78)}
.reel .scene .winner .rank,.reel .scene .winner .name,.reel .scene .winner .value,.reel .scene .winner .scene-context{color:#003366}
.reel .footer{bottom:4cqh}
.reel.motion-enabled .scene.active:not(.exiting) .winner{animation:reelCardIn .4s .4s cubic-bezier(.2,.75,.25,1) both}
.reel.motion-enabled .scene.active:not(.exiting) .result-photo{animation:reelPhotoDrift 14s ease-in-out both}
.reel.motion-enabled .scene.active:not(.exiting) .winner .rank{animation:reelTextReveal .4s .5s both}
.reel.motion-enabled .scene.active:not(.exiting) .winner .name{animation:reelTextReveal .4s .6s both}
.reel.motion-enabled .scene.active:not(.exiting) .winner .value,.reel.motion-enabled .scene.active:not(.exiting) .winner .badges,.reel.motion-enabled .scene.active:not(.exiting) .scene-context{animation:reelTextReveal .4s .75s both}
@keyframes reelCardIn{from{opacity:0;transform:translateY(4cqh) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
@keyframes reelPhotoDrift{0%{opacity:0;transform:scale(1.04)}3%{opacity:1}to{transform:scale(1.12)}}
@keyframes reelTextReveal{from{opacity:0;transform:translateY(1.2cqh)}to{opacity:1;transform:translateY(0)}}
${podiumBroadcastWipeStyles('podiumWipe')}
@media(prefers-reduced-motion:reduce){.screen *{animation:none!important;transition:none!important}}
</style></head>
<body><main class="screen${isSplitScreen ? ` split-screen${motionEnabled ? ' motion-enabled' : ' motion-off'}${isReel ? ' reel' : ''}` : motionEnabled ? ' motion-enabled' : ' motion-off'}"><div class="brand">${embeddedLogo}<span class="brand-text"${embeddedLogo ? ' hidden' : ''}>SLZB</span></div><div class="label">PODIUM</div><div id="scenes"></div>${isSplitScreen ? '<div class="progress-track" aria-hidden="true"><div class="progress-fill" id="progress-fill"></div></div>' : ''}${isBroadcastFormat ? podiumBroadcastWipeHtml(logoDataUrl) : ''}<div class="footer">Schul- und Leistungssportzentrum Berlin · #SLZBerlin</div></main>
<script type="application/json" id="podium-data">${embeddedData}</script>
<script>
${podiumCropPhotoScript()}
const data=JSON.parse(document.getElementById('podium-data').textContent);
const root=document.getElementById('scenes');
const safe=value=>String(value??'');
const make=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;node.textContent=safe(text);return node};
const splitScreen=${isSplitScreen};
const isReel=${isReel};
const initials=name=>String(name||'').trim().split(/\\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]||'').join('').toLocaleUpperCase('de');
const addPhotos=(target,participants,withFallback=false)=>{const photos=make('div','photos','');for(const person of participants){if(!person.profileMedia){if(withFallback)photos.append(make('span','photo-fallback',initials(person.name)));continue}const image=document.createElement('img');image.src=person.profileMedia;image.alt='';image.onerror=()=>{if(withFallback)image.replaceWith(make('span','photo-fallback',initials(person.name)));else image.remove()};photos.append(image)}if(photos.childElementCount)target.append(photos)};
const addResultPhoto=(target,result,className)=>{if(result.mediaSelection==='none')return false;const url=result.selectedMedia?.url||(!result.isTeam?result.participants.find(person=>person.profileMedia)?.profileMedia:null);if(!url)return false;const crop=result.crop||{};const image=document.createElement('div');image.className=className+' crop-photo';image.setAttribute('role','img');image.setAttribute('aria-label','Freigegebenes Ergebnisfoto');image.dataset.cropSrc=url;image.dataset.cropX=String(crop.x??.5);image.dataset.cropY=String(crop.y??.5);image.dataset.cropZoom=String(crop.zoom??1);target.append(image);return true};
const setNameSize=(node,base)=>{const length=Array.from(node.textContent||'').length;if(!splitScreen){const size=base===5.8?78:36;node.style.fontSize=Math.max(9,size-Math.max(0,length-32)*.3)+'px';return}if(isReel)base=base===5.8?4.2:2.8;const size=Math.max(.7,base-Math.max(0,length-24)*.04);node.style.fontSize='clamp(8px,'+size+'cqh,64px)'};
const setResultSize=(node,base)=>{const length=Array.from(node.textContent||'').length;const factor=Math.min(1,50/Math.max(50,length));node.style.fontSize=splitScreen?'clamp(8px,'+(base*factor)+'cqh,44px)':Math.max(8,base*factor)+'px'};
const intro=document.createElement('section');intro.className='scene intro active';intro.dataset.phase='intro';intro.dataset.duration='2000';
intro.append(make('div','eyebrow','PODIUM'));
intro.append(make('h1','event',data.competition.name));
intro.append(make('div','discipline',[data.discipline.name,data.discipline.category,data.discipline.round,data.competition.location,data.competition.startsOn||data.competition.eventDate,data.competition.endsOn&&data.competition.endsOn!==data.competition.startsOn?data.competition.endsOn:null].filter(Boolean).join(' · ')));
root.append(intro);
for(const result of [...data.results].sort((a,b)=>b.placement-a.placement)){
 const scene=document.createElement('section');scene.className='scene';scene.dataset.phase='place-'+result.placement;scene.dataset.duration=String(result.placement===1?4000:3000);
 const card=document.createElement('article');card.className='winner';card.dataset.place=String(result.placement);
 card.append(make('div','rank','PLATZ '+result.placement));
 const hasResultPhoto=addResultPhoto(card,result,'result-photo');
 const details=document.createElement('div');
 const name=make('div','name',result.participants.map(person=>person.name).filter(Boolean).join(' · '));setNameSize(name,5.8);details.append(name);
 const value=(result.resultText&&result.resultText.trim())?result.resultText:((result.resultValue===null||result.resultValue===undefined)?'':String(result.resultValue)+(result.resultUnit?' '+result.resultUnit:''));
 if(value){const valueNode=make('div','value',value);setResultSize(valueNode,splitScreen?4:48);details.append(valueNode)}
 details.append(make('div','scene-context',[data.discipline.name,data.discipline.category,data.discipline.round,data.competition.name].filter(Boolean).join(' · ')));
 if(!hasResultPhoto&&!result.isTeam)addPhotos(details,result.participants,false);
 const badges=[result.achievement?.label||result.achievement?.type,result.medal&&result.medal!=='keine'?result.medal:null,result.sportingStatus&&!['OK','VALID','RESULT'].includes(String(result.sportingStatus).toUpperCase())?result.sportingStatus:null,result.publicationStatus&&result.publicationStatus!=='bestaetigt'?result.publicationStatus:null].filter(Boolean);
 if(badges.length)details.append(make('div','badges',badges.join(' · ')));
 card.append(details);scene.append(card);root.append(scene);
}
const finish=document.createElement('section');finish.className='scene finish';finish.dataset.phase='podium';finish.dataset.duration='6000';
finish.append(make('div','eyebrow','Podium'));
finish.append(make('h2','event',data.competition.name));
const list=make('div','participants','');
for(const result of data.results){
 const row=make('div','podium-row','');row.dataset.place=String(result.placement);row.append(make('div','rank','PLATZ '+result.placement));
 addResultPhoto(row,result,'podium-photo');
 const details=make('div','podium-details','');
 const name=make('div','name',result.participants.map(person=>person.name).filter(Boolean).join(' · '));setNameSize(name,3.8);details.append(name);
 const badges=[result.achievement?.label||result.achievement?.type,result.medal&&result.medal!=='keine'?result.medal:null,result.sportingStatus&&!['OK','VALID','RESULT'].includes(String(result.sportingStatus).toUpperCase())?result.sportingStatus:null,result.publicationStatus&&result.publicationStatus!=='bestaetigt'?result.publicationStatus:null].filter(Boolean);
 if(badges.length)details.append(make('div','badges',badges.join(' · ')));
 row.append(details);
 const value=(result.resultText&&result.resultText.trim())?result.resultText:((result.resultValue===null||result.resultValue===undefined)?'':String(result.resultValue)+(result.resultUnit?' '+result.resultUnit:''));
 const valueNode=make('div','value',value);setResultSize(valueNode,splitScreen?2.8:30);row.append(valueNode);list.append(row);
}
finish.append(list);root.append(finish);
if(isReel){finish.dataset.duration='4000';const outro=document.createElement('section');outro.className='scene intro';outro.dataset.phase='outro';outro.dataset.duration='2000';outro.append(make('div','eyebrow','Schul- und Leistungssportzentrum Berlin'));outro.append(make('h2','event','SLZB'));root.append(outro)}
document.querySelectorAll('.crop-photo').forEach(applyPodiumPhotoCrop);
const scenes=[...root.querySelectorAll('.scene')];
const screen=document.querySelector('.screen');
const fitScreen=()=>{if(splitScreen){screen.style.transform='none';return}const scale=Math.min(innerWidth/1920,innerHeight/1080);screen.style.transform='translate(-50%, -50%) scale('+scale+')'};
window.addEventListener('resize',fitScreen);fitScreen();
const motionPreference=window.matchMedia('(prefers-reduced-motion: reduce)');
const showStatic=()=>{scenes.forEach(scene=>scene.classList.remove('active','exiting'));if(isReel)finish.classList.add('active');else scenes[scenes.length-1].classList.add('active')};
if(!data.motion.enabled||motionPreference.matches)showStatic();
${motionEnabled ? `{
 let index=0;let timer;let frame;let transitionToken=0;let transitionHandler=null;const wipe=document.querySelector('.broadcast-wipe');const progress=document.getElementById('progress-fill');
 const cancelTransition=()=>{clearTimeout(timer);transitionToken++;if(transitionHandler){wipe.removeEventListener('animationend',transitionHandler);transitionHandler=null}if(wipe)wipe.classList.remove('cover','hold','reveal');scenes.forEach(scene=>scene.classList.remove('pending','exiting'))};
 const startScene=()=>{const duration=Number(scenes[index].dataset.duration)||2000;if(progress){cancelAnimationFrame(frame);progress.style.transition='none';progress.style.transform='scaleX(0)';void progress.offsetWidth;progress.style.transition='transform '+duration+'ms linear';frame=requestAnimationFrame(()=>progress.style.transform='scaleX(1)')}timer=setTimeout(beginTransition,Math.max(0,duration-(wipe?1600:0)))};
 const beginTransition=()=>{if(!wipe){index=(index+1)%scenes.length;scenes.forEach(scene=>scene.classList.remove('active','exiting'));scenes[index].classList.add('active');startScene();return}const previous=scenes[index];const nextIndex=(index+1)%scenes.length;const next=scenes[nextIndex];next.classList.add('pending');const token=++transitionToken;transitionHandler=event=>{if(event.target!==wipe||token!==transitionToken)return;if(event.animationName==='podiumWipeCover'){previous.classList.remove('active','exiting');next.classList.remove('pending');next.classList.add('active');index=nextIndex;wipe.classList.remove('cover');wipe.classList.add('hold');timer=setTimeout(()=>{if(token!==transitionToken)return;wipe.classList.remove('hold');wipe.classList.add('reveal')},700)}else if(event.animationName==='podiumWipeReveal'){wipe.classList.remove('reveal');wipe.removeEventListener('animationend',transitionHandler);transitionHandler=null;startScene()}};wipe.addEventListener('animationend',transitionHandler);wipe.classList.add('cover')};
 const updateMotion=()=>{clearTimeout(timer);cancelAnimationFrame(frame);cancelTransition();if(motionPreference.matches){if(progress)progress.style.transition='none';showStatic();return}scenes.forEach(scene=>scene.classList.remove('active','exiting'));index=0;scenes[index].classList.add('active');startScene()};
 motionPreference.addEventListener('change',updateMotion);if(!motionPreference.matches)startScene();
}` : ''}
</script></body></html>`;
}

function podiumA3HeaderImage(viewModel) {
  if (typeof document === 'undefined' || typeof zeichneA3Header !== 'function') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1587;
  canvas.height = 160;
  const context = canvas.getContext('2d');
  if (!context) return null;
  try {
    zeichneA3Header(context, canvas.width, {
      sportartText: viewModel.discipline.name || '',
      datum: viewModel.competition.startsOn || viewModel.competition.starts_on,
      datumBis: viewModel.competition.endsOn || viewModel.competition.ends_on
    }, true);
    return canvas.toDataURL('image/png');
  } catch (error) {
    console.warn('[PODIUM] SLZB-A3-Header wird als HTML gerendert:', error?.message || error);
    return null;
  }
}

function createPodiumPrintHtml(viewModel, logoDataUrl = null) {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const logo = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
    ? `<img class="logo" src="${logoDataUrl}" alt="SLZB">`
    : '<strong class="logo-text">SLZB</strong>';
  const sharedHeaderImage = podiumA3HeaderImage(viewModel);
  const header = sharedHeaderImage
    ? `<header class="header-art"><img class="a3-header-art" src="${sharedHeaderImage}" alt=""><span class="selection-label">Ausgewählte Ergebnisse</span><h1 class="header-event">${escape(viewModel.competition.name)}</h1></header>`
    : `<header>${logo}<div class="header-copy"><div class="school">Schul- und Leistungssportzentrum Berlin</div><div class="kicker">Ausgewählte Ergebnisse · ${escape([viewModel.discipline.name, podiumCompetitionDate(viewModel.competition)].filter(Boolean).join(' · '))}</div><h1 class="event">${escape(viewModel.competition.name)}</h1></div><div class="hashtag">#SLZBerlin</div></header>`;
  const resultByPlace = new Map(viewModel.results.map(result => [result.placement, result]));
  const columns = [2, 1, 3].map(place => {
    const result = resultByPlace.get(place);
    const names = result.participants.map(person => person.name).filter(Boolean).join(' · ');
    const image = podiumResultImage(result);
    const photo = image
      ? podiumCropPhotoHtml(image, result.crop, 'portrait', 'Freigegebenes Ergebnisfoto', escape)
      : '';
    const badges = podiumStructuredBadges(result).join(' · ');
    return `<article class="place place-${place}"><div class="medal">${place}</div>${photo}<div class="place-label">PLATZ ${place}</div><div class="names">${escape(names)}</div><div class="result">${escape(podiumResultText(result))}</div><div class="badges">${escape(badges)}</div></article>`;
  }).join('');
  const context = [
    viewModel.discipline.name, viewModel.discipline.category, viewModel.discipline.round,
    viewModel.competition.location, podiumCompetitionDate(viewModel.competition)
  ].filter(Boolean).join(' · ');
  const backgroundUrl = podiumResultImage(resultByPlace.get(1));
  const background = backgroundUrl
    ? podiumCropPhotoHtml(backgroundUrl, resultByPlace.get(1).crop, 'poster-backdrop', 'Freigegebenes Ergebnisfoto', escape)
    : '';
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SLZB Podium · A3</title>
<style>
@page{size:A3 landscape;margin:8mm}
*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;font-family:Arial,sans-serif}
body{color:#102d4c;background:#fff;print-color-adjust:exact;-webkit-print-color-adjust:exact}
.poster{container-type:size;position:relative;isolation:isolate;width:100%;height:100%;display:flex;flex-direction:column;overflow:hidden;background:linear-gradient(135deg,#bd0018 0%,#8d0018 42%,#003366 100%)}
.poster::before{content:"";position:absolute;z-index:-1;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.1) 0%,rgba(0,0,25,.03) 42%,rgba(0,0,25,.5) 100%)}
.poster-backdrop{position:absolute;z-index:-2;inset:0;width:100%;height:100%}
header{position:relative;z-index:1;height:160px;flex:none;display:flex;align-items:center;gap:20px;padding:40px 60px 20px;background:rgba(0,51,102,.72);color:#fff}
.header-art{display:block;padding:0;background:transparent}
.selection-label{position:absolute;z-index:2;top:12px;right:24px;padding:8px 14px;background:rgba(0,51,102,.86);color:#fff;font-size:16px;font-weight:800;letter-spacing:.04em}
.a3-header-art{width:100%;height:100%;object-fit:fill}
.header-event{position:absolute;left:230px;right:200px;bottom:8px;margin:0;color:#fff;font-size:15px;line-height:1.05;font-weight:800;overflow-wrap:anywhere}
.logo{height:88px;width:auto;max-width:150px;object-fit:contain}.logo-text{font-size:42px;color:#fff}
.header-copy{flex:1;min-width:0}.school{font-size:32px;font-weight:800;line-height:1.1}.kicker{color:#ff4055;letter-spacing:.08em;font-size:22px;font-weight:800;margin-top:8px}.event{font-size:24px;line-height:1.05;font-weight:900;margin:6px 0 0;overflow-wrap:anywhere}
.hashtag{font-size:26px;font-weight:800;font-style:italic;white-space:nowrap}.context{font-size:18px;line-height:1.15;overflow-wrap:anywhere}
.podium{position:relative;z-index:1;display:grid;grid-template-columns:1fr 1.12fr 1fr;gap:1.2cqw;align-items:end;flex:1;min-height:0;margin:0 2cqw;padding:2cqh 1cqw;background:rgba(255,255,255,.77);border:1px solid rgba(255,255,255,.6);border-radius:1cqh;box-shadow:0 1cqh 3cqh rgba(0,0,0,.22)}
.place{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;justify-content:flex-start;min-width:0;height:83%;padding:1.4cqh 1cqw;background:rgba(255,255,255,.35);border-top:1cqh solid #9cabb8}
.place-1{height:100%;background:rgba(251,245,229,.48);border-top-color:#c9951d}.place-3{height:73%;border-top-color:#aa714d}
.medal{font-size:8cqh;line-height:1;font-weight:900;color:#6b7985}.place-1 .medal{color:#b38418}.place-3 .medal{color:#a16642}
.portrait{width:7cqh;height:7cqh;border-radius:50%;margin:.5cqh}
.place-label{font-size:2.3cqh;font-weight:900;letter-spacing:.1em;color:#a00018;margin:.6cqh 0}
.names{font-size:3.3cqh;line-height:1.05;font-weight:900;overflow-wrap:anywhere}.place-1 .names{font-size:4cqh}
.result{font-size:2.8cqh;font-weight:800;margin-top:1cqh;overflow-wrap:anywhere}.badges{font-size:1.8cqh;margin-top:.5cqh;overflow-wrap:anywhere}
footer{position:relative;z-index:1;height:80px;flex:none;display:flex;align-items:center;justify-content:flex-end;padding:0 60px;border-top:3px solid #003366;background:rgba(240,240,240,.9);text-align:right;font-size:14px;font-weight:700;color:#003366}
@media print{html,body{width:404mm;height:281mm}.poster{border-width:3mm}}
</style></head><body><main class="poster">${background}${header}<div class="podium">${columns}</div><footer>${escape(context)} · SLZB-Podium</footer></main>
<script>${podiumCropPhotoScript()}
document.querySelectorAll('.crop-photo').forEach(applyPodiumPhotoCrop);
function fit(){for(const place of document.querySelectorAll('.place')){const text=[...place.querySelectorAll('.names,.result,.badges')];let changed=true;while(place.scrollHeight>place.clientHeight&&changed){changed=false;for(const node of text){const size=parseFloat(getComputedStyle(node).fontSize);if(size>8){node.style.fontSize=Math.max(8,size-1)+'px';changed=true}}}}}
window.addEventListener('load',fit);window.addEventListener('resize',fit);
</script></body></html>`;
}

function podiumCompetitionDate(competition) {
  const startsOn = competition.startsOn || competition.starts_on;
  const endsOn = competition.endsOn || competition.ends_on;
  const eventDate = competition.eventDate || competition.event_date;
  const date = startsOn || eventDate;
  if (!date) return '';
  const start = new Date(`${date}T00:00:00`).toLocaleDateString('de-DE');
  if (!endsOn || endsOn === date) return start;
  return `${start} – ${new Date(`${endsOn}T00:00:00`).toLocaleDateString('de-DE')}`;
}

function podiumOpenError(message) {
  const output = document.getElementById('podium-output-error');
  if (output) {
    output.textContent = message;
    output.hidden = false;
  } else if (typeof toast === 'function') {
    toast(message, 'danger');
  }
}

function podiumDefinitionFor(group, format, mediaMode, motionEnabled) {
  const dynamicPresentation = [
    'screen-16x9',
    'screen-split',
    'reel-9x16'
  ].includes(format);
  return {
    family: 'podium',
    resultIds: [...group.resultIds],
    format,
    ...(dynamicPresentation ? { presentationMode: 'dynamic' } : {}),
    theme: 'slzb-default',
    media: { mode: mediaMode },
    motion: { enabled: motionEnabled }
  };
}

function podiumOutputFrame(html, title, format) {
  const dimensions = PODIUM_FORMATS[format];
  if (!dimensions) throw new Error('Das gewählte Vorschauformat wird nicht unterstützt.');
  const frame = document.createElement('iframe');
  frame.title = title;
  frame.srcdoc = html;
  frame.style.width = '100%';
  frame.style.aspectRatio = `${dimensions.width} / ${dimensions.height}`;
  frame.style.border = '1px solid #444';
  frame.style.background = '#15171b';
  return frame;
}

function podiumOutputDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function podiumApprovedProfileMedia(vm, definition, channel, competition) {
  const names = vm.results.flatMap(result =>
    result.participants.map(participant => participant.name)
  );
  if (typeof pruefeDatenschutzKanal !== 'function') {
    throw new Error('Die Datenschutzprüfung ist nicht verfügbar; die Ausgabe wurde abgebrochen.');
  }
  const nameCheck = await pruefeDatenschutzKanal(names, channel, { requiresPhoto: false });
  if (!nameCheck.allowed) {
    if (typeof zeigeDatenschutzAusgabeSperre === 'function') {
      await zeigeDatenschutzAusgabeSperre(names, channel, { requiresPhoto: false });
    }
    throw new Error('Die Ausgabe ist für mindestens eine beteiligte Person gesperrt.');
  }
  if (definition.media.mode === 'none') return {};

  const profileIdsByName = new Map();
  for (const participant of vm.results.flatMap(result => result.participants)) {
    const nameKey = podiumPrivacyNameKey(participant.name);
    if (!nameKey) continue;
    if (!profileIdsByName.has(nameKey)) {
      profileIdsByName.set(nameKey, { profileIds: new Set(), missingIdentity: false, count: 0 });
    }
    const identity = profileIdsByName.get(nameKey);
    identity.count += 1;
    if (participant.profileId) identity.profileIds.add(String(participant.profileId));
    else identity.missingIdentity = true;
  }
  const ambiguousNames = new Set(
    [...profileIdsByName.entries()]
      .filter(([, identity]) =>
        identity.profileIds.size > 1 ||
        (identity.missingIdentity && identity.count > 1)
      )
      .map(([name]) => name)
  );
  const photoCheck = await pruefeDatenschutzKanal(names, channel, { requiresPhoto: true });
  const photoAllowed = new Set(
    (photoCheck.decisions || [])
      .filter(decision =>
        !decision.nameBlocked &&
        !decision.photoBlocked
      )
      .map(decision => podiumPrivacyNameKey(decision.name))
      .filter(name => !ambiguousNames.has(name))
  );
  const mediaByProfileId = {};
  const selectedIds = new Set(vm.resultIds.map(String));
  for (const row of competition.results || []) {
    if (!selectedIds.has(String(row.id || row.viewModel?.id || ''))) continue;
    const result = podiumResultViewModel(row, competition);
    for (const participant of result.participants) {
      const profileId = String(participant.profileId || '');
      if (!profileId) continue;
      const sourceParticipant = (row.participants || []).find(item =>
        String(item.athlete_profile_id || item.profile?.id || '') === profileId
      );
      const profile =
        sourceParticipant?.profile ||
        (String(row.athlete_profile_id || row.profile?.id || '') === profileId
          ? (row.profile || null)
          : null) ||
        (Array.isArray(competition.participants)
          ? competition.participants.find(item => {
              const itemProfileId = String(
                item.id ||
                item.profile_id ||
                item.athlete_profile_id ||
                item.profile?.id ||
                ''
              );
              return itemProfileId === profileId;
            })?.profile ||
            competition.participants.find(item =>
              String(
                item.id ||
                item.profile_id ||
                item.athlete_profile_id ||
                item.profile?.id ||
                ''
              ) === profileId
            )
          : null);
      if (
        participant.profileId &&
        podiumProfileMediaUrl(profile) &&
        photoAllowed.has(podiumPrivacyNameKey(participant.name))
      ) {
        mediaByProfileId[String(participant.profileId)] =
          podiumProfileMediaUrl(profile);
      }
    }
  }
  return mediaByProfileId;
}

async function podiumApprovedEventMediaByResultId(vm, definition, channel, competition) {
  if (definition.media.mode === 'none' || definition.media.mode === 'profile') return {};
  if (!podiumPhotoConsentField(channel)) return {};

  const peopleByResultId = new Map(
    vm.results.map(result => [String(result.id), result.participants])
  );
  const selectedIds = new Set(vm.resultIds.map(String));
  const rowsById = new Map(
    (competition.results || []).map(row => [
      String(row?.id || row?.viewModel?.id || ''),
      row
    ])
  );
  const hasLinkedImage = [...selectedIds].some(resultId => {
    const row = rowsById.get(resultId);
    const mediaRows = Array.isArray(row?.media) && row.media.length
      ? row.media
      : Array.isArray(row?.achievement_media)
        ? row.achievement_media
        : [];
    return mediaRows.some(media =>
      media &&
      String(media.result_id || '') === resultId &&
      media.id &&
      media.storage_path &&
      (media.media_type || 'image') === 'image'
    );
  });
  if (!hasLinkedImage) return {};

  const allPeople = vm.results.flatMap(result => result.participants);
  const names = allPeople.map(person => person.name);
  const photoCheck = await pruefeDatenschutzKanal(names, channel, { requiresPhoto: true });
  const identityByName = new Map();
  for (const person of allPeople) {
    const key = podiumPrivacyNameKey(person.name);
    if (!key) continue;
    if (!identityByName.has(key)) identityByName.set(key, new Set());
    if (person.profileId) identityByName.get(key).add(String(person.profileId));
  }
  const allowedNames = new Set(
    (photoCheck.decisions || [])
      .filter(decision =>
        !decision.nameBlocked &&
        !decision.photoBlocked
      )
      .map(decision => podiumPrivacyNameKey(decision.name))
  );

  const mediaByResultId = {};
  for (const resultId of selectedIds) {
    const people = peopleByResultId.get(resultId) || [];
    const result = vm.results.find(item => String(item.id) === resultId);
    if (
      !result ||
      !people.length ||
      people.some(person =>
      !person.profileId ||
      !allowedNames.has(podiumPrivacyNameKey(person.name)) ||
      identityByName.get(podiumPrivacyNameKey(person.name))?.size !== 1
      )
    ) continue;

    const row = rowsById.get(resultId);
    if (!row) continue;
    const mediaRows = Array.isArray(row.media) && row.media.length
      ? row.media
      : Array.isArray(row.achievement_media)
        ? row.achievement_media
        : [];
    const imageMedia = mediaRows
      .filter(media =>
        media &&
        String(media.result_id || '') === resultId &&
        media.id &&
        media.storage_path &&
        (media.media_type || 'image') === 'image'
      )
      .sort((a, b) =>
        Number(a.sort_order || 0) - Number(b.sort_order || 0) ||
        String(a.created_at || '').localeCompare(String(b.created_at || ''))
      );
    const selected = imageMedia[0];
    if (!selected || typeof Backend === 'undefined' || !Backend.client?.storage) continue;
    const bucket = selected.storage_bucket || 'achievement-media';
    const storage = Backend.client.storage.from(bucket);
    let url = null;
    try {
      const signed = await storage.createSignedUrl(selected.storage_path, 3600);
      url = signed.data?.signedUrl || null;
    } catch (_) {}
    if (!url) {
      url = storage.getPublicUrl(selected.storage_path).data?.publicUrl || null;
    }
    if (!url) continue;
    mediaByResultId[resultId] = {
      resultId,
      mediaId: String(selected.id),
      mediaType: 'image',
      cropSettings: selected.crop_settings || null,
      position: null,
      url
    };
  }
  return mediaByResultId;
}

async function podiumApprovedOutputMedia(vm, definition, channel, competition) {
  const [profileMediaById, eventMediaByResultId] = await Promise.all([
    podiumApprovedProfileMedia(vm, definition, channel, competition),
    podiumApprovedEventMediaByResultId(vm, definition, channel, competition)
  ]);
  return { profileMediaById, eventMediaByResultId };
}

async function buildPodiumPreview(competition, group, format, mediaMode, motionEnabled) {
  const definition = podiumDefinitionFor(group, format, mediaMode, motionEnabled);
  const base = createPodiumOutputViewModel(
    definition,
    competition.results || [],
    competition
  );
  const channel = format === 'print-a3-landscape'
    ? 'print'
    : ['feed-4x5', 'reel-9x16'].includes(format)
      ? 'social'
      : 'events';
  const {
    profileMediaById: approvedProfileMediaById,
    eventMediaByResultId: approvedEventMediaByResultId
  } = await podiumApprovedOutputMedia(
    base,
    definition,
    channel,
    competition
  );
  const embeddedProfiles = {};
  for (const [profileId, url] of Object.entries(approvedProfileMediaById)) {
    embeddedProfiles[profileId] = await podiumEmbedApprovedImage(url);
  }
  const embeddedEvents = {};
  for (const [resultId, media] of Object.entries(approvedEventMediaByResultId)) {
    embeddedEvents[resultId] = {
      ...media,
      url: await podiumEmbedApprovedImage(media.url)
    };
  }
  const approvedResults = (competition.results || []).map(result => {
    const viewModel = podiumResultViewModel(result, competition);
    const participants = viewModel.participants.map(participant => ({
      ...participant,
      profile: (result.participants || []).find(item =>
        String(item.athlete_profile_id || item.profile?.id || '') ===
        String(participant.profileId || '')
      )?.profile || null
    }));
    return { ...result, viewModel: { ...viewModel, participants } };
  });
  return createPodiumOutputViewModel(
    definition,
    approvedResults,
    competition,
    {
      approvedProfileMediaById: embeddedProfiles,
      approvedEventMediaByResultId: embeddedEvents
    }
  );
}

function podiumDynamicPreviewFrame(viewModel, title, logoDataUrl) {
  const manifestId = Array.from(crypto.getRandomValues(new Uint32Array(4)),
    value => value.toString(16).padStart(8, '0')).join('');
  const manifest = {
    mode: 'podium',
    competition: viewModel.competition,
    discipline: viewModel.discipline,
    results: viewModel.results,
    format: viewModel.format === 'screen-split'
      ? 'split'
      : viewModel.format === 'reel-9x16' ? 'reel' : 'events',
    motion: viewModel.motion,
    logoDataUrl: /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(logoDataUrl || '')
      ? logoDataUrl
      : null
  };
  const frame = document.createElement('iframe');
  frame.title = title;
  const ratio = viewModel.format === 'screen-split'
    ? '8 / 9'
    : viewModel.format === 'reel-9x16' ? '9 / 16' : '16 / 9';
  const width = viewModel.format === 'screen-split'
    ? 'min(100%, 53.333vh)'
    : viewModel.format === 'reel-9x16' ? 'min(100%, 33.75vh)' : '100%';
  frame.style.cssText = `display:block;width:${width};aspect-ratio:${ratio};margin:0 auto;border:0;background:#020b18`;
  let sent = false;
  let settled = false;
  const ready = new Promise((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      frame.removeEventListener('error', onFrameError);
      clearTimeout(timeout);
      frame._cancelManifestTransfer = null;
    };
    const fail = error => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    };
    const onMessage = event => {
      if (event.origin !== window.location.origin ||
          event.source !== frame.contentWindow ||
          event.data?.manifestId !== manifestId) return;
      if (event.data.type === 'slzb-broadcast-ready' && !sent) {
        sent = true;
        try {
          const payload = typeof sportsStoryPackManifest === 'function'
            ? sportsStoryPackManifest(manifest)
            : { manifest, images: [] };
          frame.contentWindow.postMessage({
            type: 'slzb-broadcast-manifest',
            manifestId,
            payload
          }, window.location.origin);
        } catch (error) {
          fail(error);
        }
      } else if (event.data.type === 'slzb-broadcast-accepted' && sent) {
        try {
          frame._standaloneHtml = frame.contentWindow.broadcastDynamicStandaloneHtml();
          settled = true;
          cleanup();
          resolve(frame._standaloneHtml);
        } catch (error) {
          fail(error);
        }
      } else if (event.data.type === 'slzb-broadcast-rejected' && sent) {
        fail(new Error('Die dynamische PODIUM-Vorschau hat das Manifest abgelehnt.'));
      }
    };
    const onFrameError = () => fail(new Error('Die PODIUM-Vorschau konnte nicht geladen werden.'));
    const timeout = setTimeout(() => {
      fail(new Error('Zeitüberschreitung beim Initialisieren der PODIUM-Vorschau.'));
    }, 15000);
    window.addEventListener('message', onMessage);
    frame.addEventListener('error', onFrameError, { once: true });
    frame._cancelManifestTransfer = () => {
      fail(new Error('Die PODIUM-Vorschau wurde abgebrochen.'));
    };
    frame.src = `sports-broadcast.html?mode=manifest&transport=message&manifestId=${encodeURIComponent(manifestId)}`;
  });
  ready.catch(() => {});
  frame._manifestReady = ready;
  return frame;
}

function podiumOutputGroupFromSelect(select, candidates) {
  const candidate = candidates[Number(select?.value)];
  if (!candidate || (candidate.blocker && !candidate.validForDynamicPresentation)) {
    throw new Error(candidate?.blocker || 'Bitte ein vollständiges Podium auswählen.');
  }
  return candidate;
}

function openPodiumOutput(competitionId) {
  const competition = (window._competitionsVerwaltung || []).find(item =>
    String(item.id) === String(competitionId)
  );
  if (!competition) {
    toast('Die Veranstaltung konnte nicht mehr gefunden werden.', 'danger');
    return;
  }
  const candidates = findPodiumCandidates(competition.results, competition);
  const usable = candidates.filter(candidate => candidate.validForDynamicPresentation);
  if (!usable.length) {
    toast(
      candidates.length
        ? candidates.find(candidate => candidate.blocker)?.blocker ||
          'Für diese Veranstaltung liegt noch kein vollständiges, darstellbares Podium vor.'
        : 'Für diese Veranstaltung sind keine vollständigen Podiumsergebnisse vorhanden.',
      'warning'
    );
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '900px';
  modal.innerHTML = `
    <div class="modal-header" style="background:#003366;color:#fff">
      <div>
        <h3 style="color:#fff;margin:0">Ausgaben erstellen · Podium</h3>
        <div style="font-size:.82rem;color:rgba(255,255,255,.78)">${esc(competition.name)}${competition.location ? ` · ${esc(competition.location)}` : ''}</div>
      </div>
      <button class="btn btn-ghost btn-sm" id="podium-output-close" style="color:#fff">Schließen</button>
    </div>
    <div class="modal-body">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px">
        <label>Disziplin
          <select id="podium-output-group" style="display:block;width:100%;margin-top:5px">
            ${usable.map((candidate, index) => `<option value="${index}">${esc([candidate.discipline,candidate.category,candidate.round].filter(Boolean).join(' · '))}${candidate.missingPlacements.length ? ` · unvollständig (Platz ${candidate.missingPlacements.join(', ')} fehlt)` : ''}</option>`).join('')}
          </select>
        </label>
        <label>Ausgabe
          <select id="podium-output-format" style="display:block;width:100%;margin-top:5px">
            <option value="screen-16x9">Monitor Vollbild 16:9</option>
            <option value="screen-split">Monitor Split 8:9 (50:50)</option>
            <option value="reel-9x16">Reel / Story 9:16</option>
            <option value="feed-4x5">Social Feed 4:5</option>
            <option value="print-a3-landscape">A3 quer</option>
          </select>
        </label>
        <label>Fotos
          <select id="podium-output-media" style="display:block;width:100%;margin-top:5px">
            <option value="auto">Automatisch freigegebene Fotos</option>
            <option value="none">Ohne Fotos</option>
          </select>
        </label>
      </div>
      <label id="podium-motion-setting" style="align-items:center;gap:8px;margin-top:12px">
        <input id="podium-output-motion" type="checkbox" checked>
        Bewegung auf dem Schulmonitor
      </label>
      <div id="podium-output-error" class="alert alert-danger" hidden style="margin-top:12px"></div>
      <div id="podium-output-preview" style="margin-top:16px"></div>
      <div id="podium-output-crop-controls"></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-primary" id="podium-preview-button">Vorschau</button>
      <button class="btn btn-outline" id="podium-create-button" disabled>Erstellen</button>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', event => {
    if (event.target === overlay) {
      invalidatePreview();
      overlay.remove();
    }
  });
  document.body.appendChild(overlay);

  const formatSelect = modal.querySelector('#podium-output-format');
  const groupSelect = modal.querySelector('#podium-output-group');
  const mediaSelect = modal.querySelector('#podium-output-media');
  const motionSelect = modal.querySelector('#podium-output-motion');
  const motionLabel = modal.querySelector('#podium-motion-setting');
  const previewArea = modal.querySelector('#podium-output-preview');
  const cropArea = modal.querySelector('#podium-output-crop-controls');
  const createButton = modal.querySelector('#podium-create-button');
  const previewButton = modal.querySelector('#podium-preview-button');
  let currentViewModel = null;
  let screenHtml = '';
  let cancelPendingManifest = null;
  const cropState = new Map();
  const cropKey = (result, format = formatSelect.value) => {
    const media = result.selectedMedia || {};
    return `${result.id}|${media.source || ''}|${media.mediaId || media.profileId || media.url || ''}|${format}`;
  };
  const selectedCandidate = () => usable[Number(groupSelect.value)];
  const isScreenFormat = format =>
    ['screen-16x9', 'screen-split', 'reel-9x16'].includes(format);
  const restoreCrops = viewModel => {
    for (const result of viewModel.results) {
      const saved = typeof outputBildCropFormatLaden === 'function'
        ? outputBildCropFormatLaden(
          result.selectedMedia?.cropSettings || result.selectedMedia?.crop_settings,
          viewModel.format
        )
        : null;
      result.crop = outputBildCropNormalisieren(
        cropState.has(cropKey(result, viewModel.format))
          ? cropState.get(cropKey(result, viewModel.format))
          : saved
      );
    }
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
      renderCurrentPreview();
    });
  };
  const renderCurrentPreview = async () => {
    if (!currentViewModel) return;
    const version = ++previewVersion;
    const format = currentViewModel.format;
    if (format === 'feed-4x5') {
      const canvas = previewArea.querySelector('canvas');
      if (!canvas) return;
      await renderPodiumFeed(canvas, currentViewModel);
      return;
    }
    if (isScreenFormat(format)) {
      const logoDataUrl = await podiumLogoDataUrl();
      if (version !== previewVersion) return;
      const frame = podiumDynamicPreviewFrame(
        currentViewModel,
        format === 'screen-split' ? 'Vorschau des dynamischen PODIUM Monitor Split'
          : format === 'reel-9x16' ? 'Vorschau des dynamischen PODIUM Reel'
            : 'Vorschau des dynamischen PODIUM Monitor Full',
        logoDataUrl
      );
      previewArea.replaceChildren(frame);
      createButton.disabled = true;
      const cancelTransfer = frame._cancelManifestTransfer;
      cancelPendingManifest = cancelTransfer;
      frame._manifestReady.then(html => {
        if (version !== previewVersion || !frame.isConnected) return;
        screenHtml = html;
        createButton.disabled = false;
      }).catch(error => {
        if (version === previewVersion) podiumOpenError(error.message);
      }).finally(() => {
        if (cancelPendingManifest === cancelTransfer) cancelPendingManifest = null;
      });
      return;
    }
    if (format === 'print-a3-landscape') {
      const canvas = previewArea.querySelector('canvas[title="Vorschau A3 quer"]');
      if (!canvas) return;
      await renderPodiumA3Canvas(canvas, currentViewModel);
      createButton.disabled = false;
      return;
    }
    const logoDataUrl = await podiumLogoDataUrl();
    if (version !== previewVersion) return;
    screenHtml = format === 'print-a3-landscape'
      ? createPodiumPrintHtml(currentViewModel, logoDataUrl)
      : createPodiumScreenHtml(currentViewModel, logoDataUrl);
    const frame = podiumOutputFrame(
      screenHtml,
      format === 'print-a3-landscape' ? 'Vorschau A3 quer' : 'PODIUM-Ausgabevorschau',
      format
    );
    frame.addEventListener('load', () => {
      if (version !== previewVersion) return;
      previewArea.replaceChildren(frame);
    }, { once: true });
    previewArea.replaceChildren(frame);
  };
  let previewVersion = 0;
  const invalidatePreview = () => {
    previewVersion += 1;
    cancelPendingManifest?.();
    cancelPendingManifest = null;
    previewArea.replaceChildren();
    currentViewModel = null;
    screenHtml = '';
    createButton.disabled = true;
  };
  modal.querySelector('#podium-output-close').addEventListener('click', () => {
    invalidatePreview();
    overlay.remove();
  });
  const setFormatUi = () => {
    const dynamicScreen = isScreenFormat(formatSelect.value);
    motionLabel.hidden = !dynamicScreen;
    motionLabel.style.display = motionLabel.hidden ? 'none' : 'flex';
    motionLabel.lastChild.textContent = formatSelect.value === 'reel-9x16'
      ? ' Bewegung im Reel / in der Story' : ' Bewegung auf dem Schulmonitor';
    createButton.textContent = formatSelect.value === 'feed-4x5' ? 'Bild herunterladen'
      : formatSelect.value === 'print-a3-landscape' ? 'Drucken / PDF'
        : 'Standalone herunterladen';
    invalidatePreview();
  };
  const configureCandidateFormats = () => {
    const partial = (selectedCandidate()?.results.length || 0) < 3;
    for (const option of formatSelect.options) {
      option.disabled = partial &&
        !isScreenFormat(option.value);
    }
    if (partial && !isScreenFormat(formatSelect.value)) {
      formatSelect.value = 'screen-16x9';
      setFormatUi();
    }
  };
  formatSelect.addEventListener('change', setFormatUi);
  groupSelect.addEventListener('change', () => {
    configureCandidateFormats();
    invalidatePreview();
  });
  mediaSelect.addEventListener('change', invalidatePreview);
  motionSelect.addEventListener('change', invalidatePreview);
  configureCandidateFormats();
  setFormatUi();

  previewButton.addEventListener('click', async () => {
    const errorArea = modal.querySelector('#podium-output-error');
    errorArea.hidden = true;
    previewButton.disabled = true;
    invalidatePreview();
    const version = previewVersion;
    const format = formatSelect.value;
    try {
      const group = podiumOutputGroupFromSelect(
        groupSelect,
        usable
      );
      if (group.results.length < 3 && !isScreenFormat(format)) {
        throw new Error('Unvollständige Podien sind nur als dynamische Bildschirm- oder Reel-Präsentation verfügbar.');
      }
      const viewModel = await buildPodiumPreview(
        competition,
        group,
        format,
        mediaSelect.value,
        motionSelect.checked
      );
      if (version !== previewVersion) return;
      restoreCrops(viewModel);
      previewArea.replaceChildren();
      if (format === 'feed-4x5') {
        const canvas = document.createElement('canvas');
        canvas.style.width = 'min(100%, 432px)';
        canvas.style.height = 'auto';
        canvas.style.margin = '0 auto';
        canvas.style.display = 'none';
        canvas.setAttribute('aria-label', 'Instagram-Podiumvorschau');
        previewArea.append(canvas);
        await renderPodiumFeed(canvas, viewModel);
        if (version !== previewVersion) return;
        canvas.style.display = 'block';
      } else if (isScreenFormat(format)) {
        const logoDataUrl = await podiumLogoDataUrl();
        if (version !== previewVersion) return;
        const title = format === 'screen-split'
          ? 'Vorschau des dynamischen PODIUM Monitor Split'
          : format === 'reel-9x16' ? 'Vorschau des dynamischen PODIUM Reel'
            : 'Vorschau des dynamischen PODIUM Monitor Full';
        const frame = podiumDynamicPreviewFrame(viewModel, title, logoDataUrl);
        previewArea.append(frame);
        const cancelTransfer = frame._cancelManifestTransfer;
        cancelPendingManifest = cancelTransfer;
        frame._manifestReady.then(html => {
          if (version !== previewVersion || !frame.isConnected) return;
          screenHtml = html;
          currentViewModel = viewModel;
          createButton.disabled = false;
        }).catch(error => {
          if (version === previewVersion) podiumOpenError(error.message);
        }).finally(() => {
          if (cancelPendingManifest === cancelTransfer) cancelPendingManifest = null;
        });
      } else if (format === 'print-a3-landscape') {
        const canvas = document.createElement('canvas');
        canvas.id = 'podium-a3-preview';
        canvas.title = 'Vorschau A3 quer';
        canvas.style.cssText = 'width:min(100%,900px);aspect-ratio:420/297;display:none;margin:0 auto;background:#fff';
        previewArea.append(canvas);
        await renderPodiumA3Canvas(canvas, viewModel);
        if (version !== previewVersion) return;
        canvas.style.display = 'block';
        currentViewModel = viewModel;
        createButton.disabled = false;
        await renderCropControls();
      } else {
        const logoDataUrl = await podiumLogoDataUrl();
        if (version !== previewVersion) return;
        screenHtml = format === 'print-a3-landscape'
          ? createPodiumPrintHtml(viewModel, logoDataUrl)
          : createPodiumScreenHtml(viewModel, logoDataUrl);
        const frameTitle = format === 'screen-split'
          ? 'Vorschau des Split-Screen-Podiums'
          : format === 'reel-9x16' ? 'Vorschau Reel / Story'
            : format === 'print-a3-landscape' ? 'Vorschau A3 quer'
              : 'Vorschau des dynamischen Schulmonitor-Podiums';
        const frame = podiumOutputFrame(screenHtml, frameTitle, format);
        frame.addEventListener('load', () => {
          if (version !== previewVersion) return;
          currentViewModel = viewModel;
          createButton.disabled = false;
          renderCropControls();
        }, { once: true });
        previewArea.append(frame);
      }
      if (format === 'feed-4x5') {
        currentViewModel = viewModel;
        createButton.disabled = false;
        await renderCropControls();
      }
    } catch (error) {
      if (version === previewVersion) podiumOpenError(error.message);
    } finally {
      previewButton.disabled = false;
    }
  });

  createButton.addEventListener('click', async () => {
    if (!currentViewModel) return;
    if (currentViewModel.format === 'feed-4x5') {
      const canvas = previewArea.querySelector('canvas');
      if (!canvas) {
        podiumOpenError('Die Bildvorschau fehlt. Bitte erstelle sie erneut.');
        return;
      }
      let blob;
      try {
        blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      } catch {
        podiumOpenError('Der Instagram-Beitrag konnte wegen eines nicht exportierbaren Bildes nicht erstellt werden.');
        return;
      }
      if (!blob) {
        podiumOpenError('Der Instagram-Beitrag konnte nicht exportiert werden.');
        return;
      }
      podiumOutputDownload(blob, 'slzb-podium-instagram.png');
    } else if (currentViewModel.format === 'print-a3-landscape') {
      const canvas = previewArea.querySelector('canvas[title="Vorschau A3 quer"]');
      if (!canvas) {
        podiumOpenError('Die Druckvorschau fehlt. Bitte erstelle sie erneut.');
        return;
      }
      const win = window.open('', '_blank');
      if (!win) {
        podiumOpenError('Das Druckfenster wurde vom Browser blockiert.');
        return;
      }
      win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>SLZB Podium · A3</title><style>
body{margin:0;background:#fff}img{display:block;width:100%;height:auto}@page{size:A3 landscape;margin:0}@media print{body{margin:0}}</style></head><body><img src="${canvas.toDataURL('image/png')}"></body></html>`);
      win.document.close();
      setTimeout(() => win.print(), 800);
    } else {
      const blob = new Blob([screenHtml], { type: 'text/html;charset=utf-8' });
      const filename = currentViewModel.format === 'reel-9x16'
        ? 'slzb-podium-reel.html' : 'slzb-podium-schulmonitor.html';
      podiumOutputDownload(blob, filename);
    }
  });
}

if (typeof window !== 'undefined') {
  window.PODIUM_FORMATS = PODIUM_FORMATS;
  window.findPodiumCandidates = findPodiumCandidates;
  window.createPodiumOutputViewModel = createPodiumOutputViewModel;
  window.podiumLogoDataUrl = podiumLogoDataUrl;
  window.podiumBroadcastWipeStyles = podiumBroadcastWipeStyles;
  window.podiumBroadcastWipeHtml = podiumBroadcastWipeHtml;
  window.podiumOutputMediaChoices = podiumOutputMediaChoices;
  window.podiumCropPhotoHtml = podiumCropPhotoHtml;
  window.podiumCropPhotoScript = podiumCropPhotoScript;
  window.renderPodiumFeed = renderPodiumFeed;
  window.renderPodiumA3Canvas = renderPodiumA3Canvas;
  window.podiumApprovedProfileMedia = podiumApprovedProfileMedia;
  window.podiumApprovedEventMediaByResultId = podiumApprovedEventMediaByResultId;
  window.podiumApprovedOutputMedia = podiumApprovedOutputMedia;
  window.podiumSelectOutputMedia = podiumSelectOutputMedia;
  window.podiumProfileMediaUrl = podiumProfileMediaUrl;
  window.createPodiumScreenHtml = createPodiumScreenHtml;
  window.createPodiumPrintHtml = createPodiumPrintHtml;
  window.podiumOutputFrame = podiumOutputFrame;
  window.podiumOutputDownload = podiumOutputDownload;
  window.openPodiumOutput = openPodiumOutput;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    PODIUM_FORMATS,
    podiumOutputFrame,
    podiumOutputDownload,
    createPodiumOutputViewModel,
    createPodiumScreenHtml,
    createPodiumPrintHtml,
    findPodiumCandidates,
    podiumLogoDataUrl,
    podiumApprovedProfileMedia,
    podiumApprovedEventMediaByResultId,
    podiumApprovedOutputMedia,
    podiumSelectOutputMedia,
    podiumProfileMediaUrl,
    podiumResultText,
    renderPodiumFeed,
    renderPodiumA3Canvas
  };
}
