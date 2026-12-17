function createDynamicResultPresentationModel(
  canonicalResult,
  competition,
  profile,
  athleteOutput,
  options = {}
) {
  const resultId = String(canonicalResult?.id || '');
  const competitionId = String(competition?.id || '');
  const profileId = String(profile?.id || '');
  const participants = Array.isArray(canonicalResult?.participants)
    ? canonicalResult.participants
    : [];
  const resultLabel = String(
    canonicalResult?.discipline || canonicalResult?.category || ''
  ).trim() || 'ausgewähltes Ergebnis';
  const resultPrefix = `Ergebnis „${resultLabel}“`;

  if (!resultId || !competitionId || !profileId) {
    throw new Error('Ergebnis, Veranstaltung und Athletenprofil benötigen stabile IDs.');
  }
  if (String(canonicalResult.competition?.id || '') !== competitionId) {
    throw new Error('Das Ergebnis gehört nicht zur ausgewählten Veranstaltung.');
  }
  const resultType = String(canonicalResult.resultType || '').trim().toLowerCase();
  const family = String(canonicalResult.family || '').trim().toLowerCase();
  const isCombined = family === 'combined' || /\bmehrkampf\b/i.test(
    `${canonicalResult.discipline || ''} ${canonicalResult.resultTitle || ''}`
  );
  if (
    (resultType !== 'individual' && !(resultType === 'ranking' && isCombined)) ||
    family === 'team-relay' ||
    canonicalResult.sourceTeamId
  ) {
    throw new Error(`${resultPrefix} ist keine eindeutig individuelle Wertung.`);
  }
  if (participants.length !== 1) {
    throw new Error(`${resultPrefix} muss genau eine beteiligte Person enthalten.`);
  }
  if (!String(participants[0]?.profileId || '')) {
    throw new Error(`${resultPrefix} ist keinem Athletenprofil zugeordnet.`);
  }
  if (String(participants[0].profileId) !== profileId) {
    throw new Error(`${resultPrefix} gehört nicht zum ausgewählten Athletenprofil.`);
  }
  if (canonicalResult.directProfileId && String(canonicalResult.directProfileId) !== profileId) {
    throw new Error(`${resultPrefix} ist keiner einzelnen Person eindeutig zugeordnet.`);
  }
  if (participants[0].role && String(participants[0].role).trim().toLowerCase() !== 'athlete') {
    throw new Error(`${resultPrefix} hat keine gültige individuelle Teilnehmerzuordnung.`);
  }
  if (participants[0].isReserve) {
    throw new Error(`${resultPrefix} ist als Reserve gekennzeichnet.`);
  }
  if (
    athleteOutput?.width !== 1920 ||
    athleteOutput?.height !== 1080 ||
    !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(athleteOutput?.dataUrl || '')
  ) {
    throw new Error('Die Athletenvorstellung benötigt eine eingebettete Originalausgabe im Monitorformat.');
  }
  if (!String(profile.name || participants[0].name || '').trim()) {
    throw new Error('Zum Athletenprofil fehlt ein darstellbarer Name.');
  }

  const resultValue = canonicalResult.value || {};
  const performance = String(resultValue.text || '').trim() ||
    (resultValue.number === null || resultValue.number === undefined ||
      !Number.isFinite(Number(resultValue.number))
      ? ''
      : `${resultValue.number}${resultValue.unit ? ` ${resultValue.unit}` : ''}`);
  const discipline = String(canonicalResult.discipline || '');
  const title = isCombined ? String(canonicalResult.resultTitle || '').trim() : '';
  const label = title && !discipline.includes(title) ? [title, discipline].filter(Boolean).join(' · ') : discipline;
  const labelParts = label.split(/\s*[/·]\s*/);
  const components = isCombined && Array.isArray(canonicalResult.components)
    ? canonicalResult.components.filter(component => typeof component === 'string')
      .map(component => component.trim()).filter(component => component &&
        !labelParts.some(part => part === component || part.endsWith(` ${component}`)))
    : [];

  return {
    resultId,
    competitionId,
    profileId,
    competition: {
      id: competitionId,
      name: String(competition.name || ''),
      location: String(competition.location || '')
    },
    athlete: {
      id: profileId,
      name: String(profile.name || participants[0].name || ''),
      vorname: String(profile.vorname || ''),
      nachname: String(profile.nachname || ''),
      sportart: String(profile.sportart || ''),
      klasse: String(profile.klasse || ''),
      kader: String(profile.kader || '')
    },
    result: {
      id: resultId,
      resultType: String(canonicalResult.resultType || ''),
      discipline: [label, components.join(' / ')].filter(Boolean).join(' · '),
      category: String(canonicalResult.category || ''),
      round: String(canonicalResult.round || ''),
      placement: canonicalResult.placement ?? null,
      medal: canonicalResult.medal || '',
      performance,
      sportingStatus: String(canonicalResult.sportingStatus || '')
    },
    athleteOutput: {
      width: athleteOutput.width,
      height: athleteOutput.height,
      dataUrl: athleteOutput.dataUrl
    },
    motionEnabled: options.motionEnabled !== false
  };
}

if (typeof window !== 'undefined') {
  window.createDynamicResultPresentationModel = createDynamicResultPresentationModel;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createDynamicResultPresentationModel };
}
