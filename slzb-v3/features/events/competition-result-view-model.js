function competitionResultParticipantList(result) {
  const participants = Array.isArray(result?.participants)
    ? [...result.participants]
    : [];

  if (!participants.length && result?.athlete_profile_id) {
    participants.push({
      athlete_profile_id: result.athlete_profile_id,
      participant_role: 'athlete',
      position: 1,
      is_reserve: false
    });
  }

  return participants
    .sort((a, b) =>
      Number(a.position || Number.MAX_SAFE_INTEGER) -
        Number(b.position || Number.MAX_SAFE_INTEGER) ||
      String(a.athlete_profile_id || '').localeCompare(
        String(b.athlete_profile_id || '')
      )
    )
    .map(participant => ({
      profileId:
        participant.athlete_profile_id ||
        participant.profile?.id ||
        null,
      name:
        participant.profile?.name ||
        participant.name ||
        '',
      role: participant.participant_role || 'athlete',
      position: participant.position || null,
      isReserve: Boolean(participant.is_reserve)
    }));
}

function competitionResultToViewModel(result, competition = null) {
  if (!result?.id) {
    throw new Error('Das Ergebnis benötigt eine stabile Ergebnis-ID.');
  }

  const importData =
    result.source_data?._import &&
    typeof result.source_data._import === 'object'
      ? result.source_data._import
      : {};

  const resultStatus =
    String(importData.result_status || result.source_status || 'OK')
      .trim()
      .toUpperCase();

  const competitionId =
    result.competition_id ||
    competition?.id ||
    null;

  return {
    id: String(result.id),
    competition: {
      id: competitionId,
      name:
        competition?.name ||
        result.competition_name ||
        '',
      location:
        competition?.location ||
        result.location ||
        '',
      startsOn: competition?.starts_on || null,
      endsOn: competition?.ends_on || null
    },
    family: importData.family || 'ranking',
    resultType: result.result_type || 'individual',
    entryId: importData.entry_id || null,
    category: importData.category || '',
    sourceClassification: importData.source_classification || '',
    achievement:
      importData.achievement &&
      typeof importData.achievement === 'object'
        ? {
            type: importData.achievement.type || null,
            label: importData.achievement.label || null
          }
        : null,
    discipline: result.discipline || '',
    round: result.round || '',
    eventDate: result.event_date || null,
    placement:
      Number.isInteger(Number(result.placement)) &&
      Number(result.placement) > 0
        ? Number(result.placement)
        : null,
    medal: result.medal || null,
    value: {
      text: result.result_text || '',
      number:
        result.result_value === null ||
        result.result_value === undefined
          ? null
          : Number(result.result_value),
      unit: result.result_unit || '',
      kind: importData.value_kind || null
    },
    sportingStatus: resultStatus,
    publicationStatus: result.status || 'vorlaeufig',
    participants: competitionResultParticipantList(result),
    components: Array.isArray(importData.components)
      ? importData.components
      : [],
    sourceContext:
      result.source_data?.source_context &&
      typeof result.source_data.source_context === 'object'
        ? { ...result.source_data.source_context }
        : {},
    provenance: {
      sourceType: result.source_type || null,
      sourceResultId: result.source_external_id || null,
      sourceRecordId: importData.source_result_id || null,
      importBatchId: importData.import_batch_id || null,
      sourceEventId: importData.source_event_id || null
    }
  };
}

window.competitionResultToViewModel =
  competitionResultToViewModel;
