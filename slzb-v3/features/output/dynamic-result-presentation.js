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
  const participants = canonicalResult?.participants || [];

  if (!resultId || !competitionId || !profileId) {
    throw new Error('Ergebnis, Veranstaltung und Athletenprofil benötigen stabile IDs.');
  }
  if (String(canonicalResult.competition?.id || '') !== competitionId) {
    throw new Error('Das Ergebnis gehört nicht zur ausgewählten Veranstaltung.');
  }
  if (
    String(canonicalResult.resultType || '').toLowerCase() !== 'individual' ||
    participants.length !== 1 ||
    String(participants[0]?.profileId || '') !== profileId ||
    participants[0]?.isReserve
  ) {
    throw new Error('Die dynamische Monitor-Ausgabe unterstützt nur ein identifiziertes Einzelergebnis.');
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
      discipline: String(canonicalResult.discipline || ''),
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
