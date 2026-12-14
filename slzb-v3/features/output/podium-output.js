// ============================================================
// SLZB-Erfolge - Kanonische PODIUM-Ausgabe
// ============================================================

const PODIUM_FORMATS = {
  'feed-4x5': { width: 1080, height: 1350 },
  'screen-16x9': { width: 1920, height: 1080 },
  'screen-split': { width: 960, height: 1080 }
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

function createPodiumOutputViewModel(definition, results, competition, options = {}) {
  if (definition?.family !== 'podium') {
    throw new Error('Diese Ausgabe benötigt die Vorlage Podium.');
  }
  if (!PODIUM_FORMATS[definition.format]) {
    throw new Error('Das gewählte Ausgabeformat wird nicht unterstützt.');
  }
  if (!Array.isArray(definition.resultIds) || definition.resultIds.length !== 3) {
    throw new Error('Ein Podium benötigt genau drei ausgewählte Ergebnisse.');
  }
  if (new Set(definition.resultIds.map(String)).size !== 3) {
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
    placements.some(placement => !Number.isInteger(placement)) ||
    new Set(placements).size !== 3 ||
    ![1, 2, 3].every(placement => placements.includes(placement))
  ) {
    throw new Error('Für ein Podium müssen die eindeutigen Plätze 1, 2 und 3 vorliegen.');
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
  const projectedResults = sorted.map(result => {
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
      placement: result.placement,
      resultText: result.value?.text || '',
      resultValue: result.value?.number ?? null,
      resultUnit: result.value?.unit || '',
      sportingStatus: podiumSourceStatus(
        sourceByResultId.get(String(result.id))
      ) || '',
      publicationStatus: result.publicationStatus || '',
      medal: result.medal || null,
      achievement: result.achievement || null,
      participants,
      profileIds: participants.map(participant => participant.profileId).filter(Boolean)
    };
  });

  return {
    family: 'podium',
    resultIds: sorted.map(result => result.id),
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
    console.warn('[Podium] Profilbild kann nicht exportiert werden:', error?.message || error);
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

async function renderPodiumFeed(canvas, viewModel) {
  if (!canvas) throw new Error('Die Vorschaufläche für den Instagram-Beitrag fehlt.');
  const { width: W, height: H } = PODIUM_FORMATS['feed-4x5'];
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Die Instagram-Vorschau konnte nicht gestartet werden.');
  if (typeof ladeMontserrat === 'function') await ladeMontserrat();
  if (typeof ladeLogo === 'function') await ladeLogo();

  const images = await Promise.all(viewModel.results.map(async result => {
    const participant = result.participants.find(person => person.profileMedia);
    return participant ? podiumLoadImage(participant.profileMedia) : null;
  }));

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
    ctx.fillStyle = index === 0 ? 'rgba(227,178,60,.18)' : 'rgba(255,255,255,.08)';
    ctx.strokeStyle = index === 0 ? '#E3B23C' : 'rgba(255,255,255,.16)';
    ctx.lineWidth = index === 0 ? 3 : 1;
    if (typeof slzbRoundRect === 'function') {
      slzbRoundRect(ctx, 56, y, W - 112, cardHeight, 22);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(56, y, W - 112, cardHeight);
      ctx.strokeRect(56, y, W - 112, cardHeight);
    }

    const image = images[index];
    const { imageSize, imageX, textWidth, textX } = layout;
    const imageY = y + (cardHeight - imageSize) / 2;
    if (image) {
      podiumDrawCover(ctx, image, imageX, imageY, imageSize, imageSize);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,.08)';
      ctx.beginPath();
      ctx.arc(imageX + imageSize / 2, imageY + imageSize / 2, imageSize / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E3B23C';
      ctx.font = `700 ${Math.round(imageSize * 0.39)}px Montserrat, Arial, sans-serif`;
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
  const isSplitScreen = viewModel.format === 'screen-split';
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
.split-screen.motion-enabled .scene.active:not(.exiting) .winner{animation:stageIn .35s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner::before{animation:accentIn .35s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .rank{animation:rankIn .4s .15s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner[data-place="1"] .rank{animation-name:goldRankIn}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .name{animation:nameIn .43s .27s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .value,.split-screen.motion-enabled .scene.active:not(.exiting) .winner .badges{animation:detailIn .4s .4s cubic-bezier(.2,.75,.25,1) both}
.split-screen.motion-enabled .scene.active:not(.exiting) .winner .photos{animation:photoIn .5s .3s cubic-bezier(.2,.75,.25,1) both}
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
</style>` : ''}</head>
<body><main class="screen${isSplitScreen ? ` split-screen${motionEnabled ? ' motion-enabled' : ' motion-off'}` : ''}"><div class="brand">${embeddedLogo}<span class="brand-text"${embeddedLogo ? ' hidden' : ''}>SLZB</span></div><div class="label">PODIUM</div><div id="scenes"></div>${isSplitScreen ? '<div class="progress-track" aria-hidden="true"><div class="progress-fill" id="progress-fill"></div></div>' : ''}<div class="footer">Schul- und Leistungssportzentrum Berlin · #SLZBerlin</div></main>
<script type="application/json" id="podium-data">${embeddedData}</script>
<script>
const data=JSON.parse(document.getElementById('podium-data').textContent);
const root=document.getElementById('scenes');
const safe=value=>String(value??'');
const make=(tag,className,text)=>{const node=document.createElement(tag);node.className=className;node.textContent=safe(text);return node};
const splitScreen=${isSplitScreen};
const initials=name=>String(name||'').trim().split(/\\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]||'').join('').toLocaleUpperCase('de');
const addPhotos=(target,participants,withFallback=false)=>{const photos=make('div','photos','');for(const person of participants){if(!person.profileMedia){if(withFallback)photos.append(make('span','photo-fallback',initials(person.name)));continue}const image=document.createElement('img');image.src=person.profileMedia;image.alt='';image.onerror=()=>{if(withFallback)image.replaceWith(make('span','photo-fallback',initials(person.name)));else image.remove()};photos.append(image)}if(photos.childElementCount)target.append(photos)};
const setNameSize=(node,base)=>{if(!splitScreen)return;const length=Array.from(node.textContent||'').length;const size=Math.max(base-2.1,base-Math.max(0,length-24)*.055);node.style.fontSize='clamp(22px,'+size+'cqh,64px)'};
const intro=document.createElement('section');intro.className='scene intro active';intro.dataset.phase='intro';intro.dataset.duration='2000';
intro.append(make('div','eyebrow','Veranstaltung'));
intro.append(make('h1','event',data.competition.name));
intro.append(make('div','discipline',[data.discipline.name,data.discipline.category,data.discipline.round,data.competition.location,data.competition.startsOn||data.competition.eventDate,data.competition.endsOn&&data.competition.endsOn!==data.competition.startsOn?data.competition.endsOn:null].filter(Boolean).join(' · ')));
root.append(intro);
for(const result of [...data.results].sort((a,b)=>b.placement-a.placement)){
 const scene=document.createElement('section');scene.className='scene';scene.dataset.phase='place-'+result.placement;scene.dataset.duration=String(splitScreen?(result.placement===1?4000:3000):4500);
 const card=document.createElement('article');card.className='winner';card.dataset.place=String(result.placement);
 card.append(make('div','rank','PLATZ '+result.placement));
 const details=document.createElement('div');
 const name=make('div','name',result.participants.map(person=>person.name).filter(Boolean).join(' · '));setNameSize(name,5.8);details.append(name);
 addPhotos(details,result.participants,splitScreen);
 const value=(result.resultText&&result.resultText.trim())?result.resultText:((result.resultValue===null||result.resultValue===undefined)?'':String(result.resultValue)+(result.resultUnit?' '+result.resultUnit:''));
 if(value)details.append(make('div','value',value));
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
 const details=make('div','podium-details','');
 const name=make('div','name',result.participants.map(person=>person.name).filter(Boolean).join(' · '));setNameSize(name,3.8);details.append(name);
 const badges=[result.achievement?.label||result.achievement?.type,result.medal&&result.medal!=='keine'?result.medal:null,result.sportingStatus&&!['OK','VALID','RESULT'].includes(String(result.sportingStatus).toUpperCase())?result.sportingStatus:null,result.publicationStatus&&result.publicationStatus!=='bestaetigt'?result.publicationStatus:null].filter(Boolean);
 if(badges.length)details.append(make('div','badges',badges.join(' · ')));
 row.append(details);
 const value=(result.resultText&&result.resultText.trim())?result.resultText:((result.resultValue===null||result.resultValue===undefined)?'':String(result.resultValue)+(result.resultUnit?' '+result.resultUnit:''));
 row.append(make('div','value',value));list.append(row);
}
finish.append(list);root.append(finish);
const scenes=[...root.querySelectorAll('.scene')];
const screen=document.querySelector('.screen');
const fitScreen=()=>{if(splitScreen){screen.style.transform='none';return}const scale=Math.min(innerWidth/1920,innerHeight/1080);screen.style.transform='translate(-50%, -50%) scale('+scale+')'};
window.addEventListener('resize',fitScreen);fitScreen();
const motionPreference=splitScreen?window.matchMedia('(prefers-reduced-motion: reduce)'):null;
const showStatic=()=>{scenes.forEach(scene=>scene.classList.remove('active','exiting'));scenes[scenes.length-1].classList.add('active')};
if(!data.motion.enabled||(motionPreference&&motionPreference.matches))showStatic();
${motionEnabled ? `if(splitScreen){
 let index=0;let timer;let frame;const exitDuration=350;const progress=document.getElementById('progress-fill');
 const startScene=()=>{const duration=Number(scenes[index].dataset.duration)||2000;if(progress){cancelAnimationFrame(frame);progress.style.transition='none';progress.style.transform='scaleX(0)';void progress.offsetWidth;progress.style.transition='transform '+duration+'ms linear';frame=requestAnimationFrame(()=>progress.style.transform='scaleX(1)')}
  timer=setTimeout(()=>{scenes[index].classList.add('exiting');timer=setTimeout(()=>{scenes[index].classList.remove('active','exiting');index=(index+1)%scenes.length;scenes[index].classList.add('active');startScene()},Math.min(exitDuration,duration))},Math.max(0,duration-exitDuration))};
 const updateMotion=()=>{clearTimeout(timer);cancelAnimationFrame(frame);if(motionPreference.matches){if(progress)progress.style.transition='none';showStatic();return}scenes.forEach(scene=>scene.classList.remove('active','exiting'));index=0;scenes[index].classList.add('active');startScene()};
 motionPreference.addEventListener('change',updateMotion);if(!motionPreference.matches)startScene();
}else{let index=0;setInterval(()=>{scenes[index].classList.remove('active');index=(index+1)%scenes.length;scenes[index].classList.add('active')},4500);}` : ''}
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
  return {
    family: 'podium',
    resultIds: [...group.resultIds],
    format,
    theme: 'slzb-default',
    media: { mode: mediaMode },
    motion: { enabled: motionEnabled }
  };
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
      .filter(decision => !decision.nameBlocked && !decision.photoBlocked)
      .map(decision => podiumPrivacyNameKey(decision.name))
      .filter(name => !ambiguousNames.has(name))
  );
  const mediaByProfileId = {};
  const selectedIds = new Set(vm.resultIds.map(String));
  for (const row of competition.results || []) {
    if (!selectedIds.has(String(row.id || row.viewModel?.id || ''))) continue;
    const result = podiumResultViewModel(row, competition);
    for (const participant of result.participants) {
      const sourceParticipant = (row.participants || []).find(item =>
        String(item.athlete_profile_id || item.profile?.id || '') ===
        String(participant.profileId || '')
      );
      const profile = sourceParticipant?.profile;
      if (
        participant.profileId &&
        profile?.bild_url &&
        photoAllowed.has(podiumPrivacyNameKey(participant.name))
      ) {
        mediaByProfileId[String(participant.profileId)] = profile.bild_url;
      }
    }
  }
  return mediaByProfileId;
}

async function buildPodiumPreview(competition, group, format, mediaMode, motionEnabled) {
  const definition = podiumDefinitionFor(group, format, mediaMode, motionEnabled);
  const base = createPodiumOutputViewModel(
    definition,
    competition.results || [],
    competition
  );
  const channel = format === 'feed-4x5' ? 'social' : 'events';
  const approvedProfileMediaById = await podiumApprovedProfileMedia(
    base,
    definition,
    channel,
    competition
  );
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
    { approvedProfileMediaById }
  );
}

function podiumOutputGroupFromSelect(select, candidates) {
  const candidate = candidates[Number(select?.value)];
  if (!candidate || candidate.blocker) {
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
  const usable = candidates.filter(candidate => !candidate.blocker);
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
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()" style="color:#fff">Schließen</button>
    </div>
    <div class="modal-body">
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px">
        <label>Disziplin
          <select id="podium-output-group" style="display:block;width:100%;margin-top:5px">
            ${usable.map((candidate, index) => `<option value="${index}">${esc([candidate.discipline,candidate.category,candidate.round].filter(Boolean).join(' · '))}</option>`).join('')}
          </select>
        </label>
        <label>Ausgabe
          <select id="podium-output-format" style="display:block;width:100%;margin-top:5px">
            <option value="feed-4x5">Instagram-Beitrag</option>
            <option value="screen-16x9">Schulmonitor</option>
            <option value="screen-split">Split-Screen-Monitor (50:50)</option>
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
    </div>
    <div class="modal-footer">
      <button class="btn btn-primary" id="podium-preview-button">Vorschau</button>
      <button class="btn btn-outline" id="podium-create-button" disabled>Erstellen</button>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', event => {
    if (event.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);

  const formatSelect = modal.querySelector('#podium-output-format');
  const groupSelect = modal.querySelector('#podium-output-group');
  const mediaSelect = modal.querySelector('#podium-output-media');
  const motionSelect = modal.querySelector('#podium-output-motion');
  const motionLabel = modal.querySelector('#podium-motion-setting');
  const previewArea = modal.querySelector('#podium-output-preview');
  const createButton = modal.querySelector('#podium-create-button');
  const previewButton = modal.querySelector('#podium-preview-button');
  let currentViewModel = null;
  let screenHtml = '';
  const invalidatePreview = () => {
    previewArea.replaceChildren();
    currentViewModel = null;
    screenHtml = '';
    createButton.disabled = true;
  };
  const setFormatUi = () => {
    const isScreenFormat = ['screen-16x9', 'screen-split'].includes(formatSelect.value);
    motionLabel.hidden = !isScreenFormat;
    motionLabel.style.display = motionLabel.hidden ? 'none' : 'flex';
    invalidatePreview();
  };
  formatSelect.addEventListener('change', setFormatUi);
  groupSelect.addEventListener('change', invalidatePreview);
  mediaSelect.addEventListener('change', invalidatePreview);
  motionSelect.addEventListener('change', invalidatePreview);
  setFormatUi();

  previewButton.addEventListener('click', async () => {
    const errorArea = modal.querySelector('#podium-output-error');
    errorArea.hidden = true;
    previewButton.disabled = true;
    invalidatePreview();
    try {
      const group = podiumOutputGroupFromSelect(
        groupSelect,
        usable
      );
      currentViewModel = await buildPodiumPreview(
        competition,
        group,
        formatSelect.value,
        mediaSelect.value,
        motionSelect.checked
      );
      previewArea.replaceChildren();
      if (formatSelect.value === 'feed-4x5') {
        const canvas = document.createElement('canvas');
        canvas.style.width = 'min(100%, 432px)';
        canvas.style.height = 'auto';
        canvas.style.display = 'block';
        canvas.style.margin = '0 auto';
        canvas.setAttribute('aria-label', 'Instagram-Podiumvorschau');
        previewArea.append(canvas);
        await renderPodiumFeed(canvas, currentViewModel);
      } else {
        const logoDataUrl = await podiumLogoDataUrl();
        screenHtml = createPodiumScreenHtml(currentViewModel, logoDataUrl);
        const frame = document.createElement('iframe');
        frame.title = formatSelect.value === 'screen-split'
          ? 'Vorschau des Split-Screen-Podiums'
          : 'Vorschau des dynamischen Schulmonitor-Podiums';
        frame.srcdoc = screenHtml;
        frame.style.width = '100%';
        frame.style.aspectRatio = formatSelect.value === 'screen-split' ? '8 / 9' : '16 / 9';
        frame.style.border = '1px solid #444';
        frame.style.background = '#15171b';
        previewArea.append(frame);
      }
      createButton.disabled = false;
    } catch (error) {
      podiumOpenError(error.message);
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
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'slzb-podium-instagram.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      const blob = new Blob([screenHtml], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'slzb-podium-schulmonitor.html';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  });
}

if (typeof window !== 'undefined') {
  window.findPodiumCandidates = findPodiumCandidates;
  window.createPodiumOutputViewModel = createPodiumOutputViewModel;
  window.podiumLogoDataUrl = podiumLogoDataUrl;
  window.renderPodiumFeed = renderPodiumFeed;
  window.createPodiumScreenHtml = createPodiumScreenHtml;
  window.openPodiumOutput = openPodiumOutput;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    createPodiumOutputViewModel,
    createPodiumScreenHtml,
    findPodiumCandidates,
    podiumLogoDataUrl,
    podiumApprovedProfileMedia,
    podiumResultText,
    renderPodiumFeed
  };
}
