// ============================================================
// SLZB-Erfolge v4 - Zentrale Veranstaltungsverwaltung
// Datenquelle: competitions
// ============================================================

const COMPETITION_LEVEL_LABELS = {
  school: 'Schule',
  regional: 'Regional-/Bezirksebene',
  state: 'Landesebene',
  national: 'Bundesebene',
  international: 'International',
  european: 'Europameisterschaft',
  world: 'Weltmeisterschaft',
  olympic: 'Olympisch/Paralympisch',
};


function competitionLevelLabel(level) {
  return COMPETITION_LEVEL_LABELS[level] ||
    level ||
    'Ebene fehlt';
}


function competitionDatum(c) {
  if (!c?.starts_on) return 'Datum fehlt';

  const von = new Date(c.starts_on + 'T00:00:00')
    .toLocaleDateString('de-DE');

  if (!c.ends_on || c.ends_on === c.starts_on) {
    return von;
  }

  const bis = new Date(c.ends_on + 'T00:00:00')
    .toLocaleDateString('de-DE');

  return von + ' bis ' + bis;
}


function competitionSportName(sportId) {
  const sport = (window._competitionSports || [])
    .find(s => s.id === sportId);

  return sport?.name || '';
}


async function ladeCompetitionVerwaltung() {
  const mediaSchema = typeof competitionResultMediaSchemaPruefen === 'function'
    ? await competitionResultMediaSchemaPruefen(Backend.client)
    : { available: false };
  const mediaFields =
    'id,result_id,storage_bucket,storage_path,' +
    'media_type,caption,alt_text,sort_order,' +
    'created_at' +
    (mediaSchema.available
      ? ',creator,source,copyright_holder,crop_settings'
      : '');
  const [
    competitionsResult,
    sportsResult,
    achievementsResult,
    resultsResult,
    participantsResult,
    competitionParticipantsResult,
    resultMediaResult,
    profilesResult
  ] = await Promise.all([
    Backend.client
      .from('competitions')
      .select('*')
      .order('starts_on', { ascending: false }),

    Backend.client
      .from('sports')
      .select('id,name')
      .eq('active', true)
      .order('name'),

    Backend.client
      .from('achievements')
      .select('id,competition_id')
      .is('deleted_at', null),

    Backend.client
      .from('competition_results')
      .select(
        'id,competition_id,athlete_profile_id,' +
        'result_type,event_date,discipline,round,' +
        'placement,medal,result_text,result_value,' +
        'result_unit,short_info,status,created_at,' +
        'competition_name,location,sport_id,title,' +
        'source_type,source_external_id,source_data'
      )
      .order('created_at', { ascending: false }),

    Backend.client
      .from('competition_result_participants')
      .select(
        'result_id,athlete_profile_id,' +
        'participant_role,position,is_reserve'
      )
      .order('position'),

    Backend.client
      .from('competition_participants')
      .select(
        'id,competition_id,athlete_profile_id,' +
        'status,klasse,kader,notiz,created_at'
      )
      .order('created_at'),

    Backend.client
      .from('competition_result_media')
      .select(mediaFields)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),

    Backend.client
      .from('athleten_profile')
      .select(
        'id,name,vorname,nachname,sportart,klasse,kader,aktiv,bild_url,storage_bucket,storage_path,crop_settings'
      )
      .order('name')
  ]);

  const queryResults = [
    ['Veranstaltungen', competitionsResult],
    ['Sportarten', sportsResult],
    ['Meldungen', achievementsResult],
    ['Ergebnisse', resultsResult],
    ['Ergebnisteilnehmer', participantsResult],
    ['Veranstaltungsteilnehmer', competitionParticipantsResult],
    ['Ergebnismedien', resultMediaResult],
    ['Athletenprofile', profilesResult]
  ];

  for (const [label, result] of queryResults) {
    if (result.error) {
      throw new Error(
        label + ' konnten nicht geladen werden: ' +
        result.error.message
      );
    }
  }

  window._competitionSports =
    sportsResult.data || [];

  const profileById = new Map(
    (profilesResult.data || []).map(profile => [
      profile.id,
      profile
    ])
  );

  const participantsByResult = new Map();

  for (const participant of participantsResult.data || []) {
    if (!participant.result_id) continue;

    if (!participantsByResult.has(participant.result_id)) {
      participantsByResult.set(
        participant.result_id,
        []
      );
    }

    participantsByResult
      .get(participant.result_id)
      .push({
        ...participant,
        profile:
          profileById.get(
            participant.athlete_profile_id
          ) || null
      });
  }

  const mediaByResult = new Map();

  for (
    const media of
    resultMediaResult.data || []
  ) {
    const resultId =
      String(media.result_id || '');

    if (!resultId) {
      continue;
    }

    if (
      !mediaByResult.has(resultId)
    ) {
      mediaByResult.set(
        resultId,
        []
      );
    }

    mediaByResult
      .get(resultId)
      .push(media);
  }

  for (
    const mediaRows of
    mediaByResult.values()
  ) {
    mediaRows.sort((a, b) => {
      const orderDifference =
        Number(a.sort_order || 0) -
        Number(b.sort_order || 0);

      if (orderDifference !== 0) {
        return orderDifference;
      }

      return String(
        a.created_at || ''
      ).localeCompare(
        String(b.created_at || '')
      );
    });
  }


  const competitionParticipantsByCompetition =
    new Map();

  for (
    const participant of
    competitionParticipantsResult.data || []
  ) {
    const competitionId =
      String(
        participant.competition_id || ''
      );

    const profileId =
      String(
        participant.athlete_profile_id || ''
      );

    if (
      !competitionId ||
      !profileId
    ) {
      continue;
    }

    const status =
      String(
        participant.status || ''
      )
        .trim()
        .toLowerCase();

    if (
      [
        'abgemeldet',
        'abgesagt',
        'gestrichen',
        'cancelled',
        'canceled',
        'zurueckgezogen',
        'zurückgezogen'
      ].includes(status)
    ) {
      continue;
    }

    const profile =
      profileById.get(
        participant.athlete_profile_id
      ) || null;

    if (!profile) {
      continue;
    }

    if (
      !competitionParticipantsByCompetition
        .has(competitionId)
    ) {
      competitionParticipantsByCompetition
        .set(
          competitionId,
          new Map()
        );
    }

    competitionParticipantsByCompetition
      .get(competitionId)
      .set(
        profileId,
        {
          ...profile,

          /*
           * Klassen-/Kaderwerte aus der konkreten
           * Veranstaltung haben Vorrang, wenn vorhanden.
           */
          klasse:
            participant.klasse ||
            profile.klasse ||
            '',

          kader:
            participant.kader ||
            profile.kader ||
            '',

          competition_participant_status:
            participant.status ||
            'geplant',

          competition_participant_note:
            participant.notiz ||
            ''
        }
      );
  }


  const resultsByCompetition = new Map();

  for (const result of resultsResult.data || []) {
    if (!result.competition_id) continue;

    if (!resultsByCompetition.has(result.competition_id)) {
      resultsByCompetition.set(
        result.competition_id,
        []
      );
    }

    let participants =
      participantsByResult.get(result.id) || [];

    /*
     * Kompatibilit\u00e4ts-Fallback f\u00fcr \u00e4ltere Einzelergebnisse,
     * falls noch kein Datensatz in der n:m-Tabelle existiert.
     */
    if (
      participants.length === 0 &&
      result.athlete_profile_id
    ) {
      participants = [{
        result_id: result.id,
        athlete_profile_id:
          result.athlete_profile_id,
        participant_role: 'athlete',
        position: 1,
        is_reserve: false,
        profile:
          profileById.get(
            result.athlete_profile_id
          ) || null
      }];
    }

    const competition =
      (competitionsResult.data || [])
        .find(item =>
          String(item.id) ===
          String(result.competition_id)
        ) || null;

    const hydratedResult = {
      ...result,
      participants,
      media:
        mediaByResult.get(
          String(result.id)
        ) || [],
      /*
       * Compatibler Name für den vorhandenen
       * Broadcast-Renderer.
       */
      achievement_media:
        mediaByResult.get(
          String(result.id)
        ) || []
    };

    if (typeof competitionResultToViewModel === 'function') {
      hydratedResult.viewModel =
        competitionResultToViewModel(
          hydratedResult,
          competition
        );
    }

    resultsByCompetition
      .get(result.competition_id)
      .push(hydratedResult);
  }

  const achievementsByCompetition = new Map();

  for (const achievement of achievementsResult.data || []) {
    if (!achievement.competition_id) continue;

    achievementsByCompetition.set(
      achievement.competition_id,
      (
        achievementsByCompetition.get(
          achievement.competition_id
        ) || 0
      ) + 1
    );
  }

  window._competitionsVerwaltung =
    (competitionsResult.data || []).map(competition => {
      const results =
        resultsByCompetition.get(competition.id) || [];

      /*
       * Primäre Quelle:
       * explizite Veranstaltungsteilnehmer.
       */
      const uniqueParticipants =
        new Map(
          competitionParticipantsByCompetition
            .get(
              String(competition.id)
            ) || []
        );

      /*
       * Fallback/Ergänzung:
       * Teilnehmer aus bereits vorhandenen Ergebnissen.
       * Dadurch bleiben ältere Veranstaltungen kompatibel.
       */
      for (const result of results) {
        for (
          const participant of
          result.participants || []
        ) {
          const profile =
            participant.profile;

          if (!profile?.id) {
            continue;
          }

          if (
            !uniqueParticipants.has(
              String(profile.id)
            )
          ) {
            uniqueParticipants.set(
              String(profile.id),
              profile
            );
          }
        }
      }

      return {
        ...competition,

        results,

        participants:
          [...uniqueParticipants.values()]
            .sort((a, b) =>
              String(a.name || '').localeCompare(
                String(b.name || ''),
                'de'
              )
            ),

        meldungen_count:
          achievementsByCompetition.get(
            competition.id
          ) || 0,

        ergebnisse_count:
          results.length
      };
    });

  return window._competitionsVerwaltung;
}


function competitionCard(c) {
  const sport = competitionSportName(c.sport_id);
  const level = competitionLevelLabel(c.level);

  return `
    <div
      class="card competition-list-card"
      data-search="${esc([
        c.name,
        c.location,
        sport,
        level
      ].filter(Boolean).join(' ').toLowerCase())}"
      style="margin-bottom:10px;cursor:pointer"
      onclick="typeof competitionWorkspaceDashboardTest==='function'?competitionWorkspaceDashboardTest('${esc(c.id)}'):zeigeCompetitionDetail('${esc(c.id)}')">

      <div
        style="padding:16px;display:flex;gap:14px;align-items:flex-start">

        <div
          style="min-width:92px;font-weight:700;color:var(--slzb-primary)">
          ${esc(competitionDatum(c))}
        </div>

        <div style="flex:1;min-width:0">
          <div
            style="font-size:1rem;font-weight:800;margin-bottom:4px">
            ${esc(c.name)}
          </div>

          <div class="text-sm text-muted">
            ${esc(
              [sport, c.location]
                .filter(Boolean)
                .join(' \u00b7 ')
            )}
          </div>

          <div
            style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">

            <span class="badge">
              ${esc(level)}
            </span>

            ${!c.level ? `
              <span class="badge" style="color:#a65b00">
                Ebene erg\u00e4nzen
              </span>
            ` : ''}

            <span class="badge">
              ${c.meldungen_count} Meldungen
            </span>

            <span class="badge">
              ${c.ergebnisse_count} Ergebnisse
            </span>
          </div>
        </div>

        <button
          class="btn btn-ghost btn-sm"
        onclick="event.stopPropagation();typeof competitionWorkspaceDashboardTest==='function'?competitionWorkspaceDashboardTest('${esc(c.id)}'):zeigeCompetitionDetail('${esc(c.id)}')">
          \u00d6ffnen
        </button>
      </div>
    </div>
  `;
}


async function renderVeranstaltungen() {
  try {
    const competitions =
      await ladeCompetitionVerwaltung();

    const heute =
      new Date().toISOString().slice(0, 10);

    const bevorstehend = competitions.filter(c =>
      !c.starts_on ||
      (c.ends_on || c.starts_on) >= heute
    );

    const vergangen = competitions.filter(c =>
      c.starts_on &&
      (c.ends_on || c.starts_on) < heute
    );

    return `
      <div class="page">
        <div class="page-header">
          <div>
            <h1>Veranstaltungen</h1>
            <p class="text-muted">
              Wettbewerbe, Ergebnisse, Meldungen und Importe
              zentral verwalten.
            </p>
          </div>

          <button
            class="btn btn-primary"
            onclick="zeigeCompetitionFormular()">
            + Veranstaltung
          </button>
        </div>

        <div
          class="card"
          style="padding:14px;margin-bottom:18px">

          <input
            id="competition-search"
            type="search"
            placeholder="Veranstaltung, Ort oder Sportart suchen ..."
            oninput="filterCompetitions(this.value)"
            style="width:100%">
        </div>

        <div
          style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:20px">

          <div class="stat-card">
            <div class="stat-value">${competitions.length}</div>
            <div class="stat-label">Veranstaltungen</div>
          </div>

          <div class="stat-card">
            <div class="stat-value">${bevorstehend.length}</div>
            <div class="stat-label">Bevorstehend</div>
          </div>

          <div class="stat-card">
            <div class="stat-value">
              ${competitions.filter(c => !c.level).length}
            </div>
            <div class="stat-label">Ohne Ebene</div>
          </div>

          <div class="stat-card">
            <div class="stat-value">
              ${competitions.reduce(
                (sum, c) => sum + c.ergebnisse_count,
                0
              )}
            </div>
            <div class="stat-label">Ergebnisse</div>
          </div>
        </div>

        <section style="margin-bottom:26px">
          <h2 style="margin-bottom:12px">
            Bevorstehend und aktuell
          </h2>

          <div id="competition-future-list">
            ${bevorstehend.length
              ? bevorstehend.map(competitionCard).join('')
              : '<p class="text-muted">Keine bevorstehenden Veranstaltungen.</p>'
            }
          </div>
        </section>

        <section>
          <h2 style="margin-bottom:12px">
            Vergangen
          </h2>

          <div id="competition-past-list">
            ${vergangen.length
              ? vergangen.map(competitionCard).join('')
              : '<p class="text-muted">Keine vergangenen Veranstaltungen.</p>'
            }
          </div>
        </section>
      </div>
    `;

  } catch (e) {
    console.error('[Veranstaltungen]', e);

    return `
      <div class="page">
        <div class="alert alert-danger">
          Veranstaltungen konnten nicht geladen werden:
          ${esc(e.message)}
        </div>
      </div>
    `;
  }
}


function filterCompetitions(value) {
  const search = String(value || '')
    .trim()
    .toLowerCase();

  document
    .querySelectorAll('.competition-list-card')
    .forEach(card => {
      card.style.display =
        !search ||
        card.dataset.search.includes(search)
          ? ''
          : 'none';
    });
}


function competitionResultTypeLabel(type) {
  const labels = {
    individual: 'Einzelergebnis',
    relay: 'Staffel',
    team: 'Mannschaft',
    match: 'Spiel / Begegnung',
    ranking: 'Gesamtwertung',
    summary: 'Sammelergebnis'
  };

  return labels[type] || 'Ergebnis';
}


function competitionResultIcon(result) {
  if (result.medal === 'Gold') {
    return '\u{1F947}';
  }

  if (result.medal === 'Silber') {
    return '\u{1F948}';
  }

  if (result.medal === 'Bronze') {
    return '\u{1F949}';
  }

  if (result.result_type === 'relay') {
    return '\u{1F3C3}';
  }

  if (
    result.result_type === 'team' ||
    result.result_type === 'match'
  ) {
    return '\u{1F465}';
  }

  if (result.result_type === 'ranking') {
    return '\u{1F4CA}';
  }

  if (result.result_type === 'summary') {
    return '\u{1F4CB}';
  }

  return '\u{1F3C5}';
}


function competitionResultText(result) {
  if (result.result_text) {
    return [
      result.result_text,
      result.result_unit
    ]
      .filter(Boolean)
      .join(' ');
  }

  if (
    result.result_value !== null &&
    result.result_value !== undefined
  ) {
    return [
      result.result_value,
      result.result_unit
    ]
      .filter(Boolean)
      .join(' ');
  }

  return '';
}


function competitionResultMeta(result) {
  const details = [];

  if (result.placement) {
    details.push(
      result.placement + '. Platz'
    );
  }

  const resultText =
    competitionResultText(result);

  if (resultText) {
    details.push(resultText);
  }

  if (result.round) {
    details.push(result.round);
  }

  if (
    result.medal &&
    result.medal !== 'keine'
  ) {
    details.push(result.medal);
  }

  return details.join(' \u00b7 ');
}


function competitionResultParticipants(result) {
  return (result.participants || [])
    .map(item => item.profile?.name)
    .filter(Boolean)
    .join(' \u00b7 ');
}

function competitionResultSearchText(result) {
  return [
    result?.id,
    result?.discipline,
    result?.round,
    result?.short_info,
    result?.result_text,
    result?.placement,
    competitionResultTypeLabel(result?.result_type),
    competitionResultParticipants(result)
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}


function competitionResultCard(result) {
  const participantNames =
    competitionResultParticipants(result);

  const title =
    result.discipline ||
    result.short_info ||
    competitionResultTypeLabel(
      result.result_type
    );

  const meta =
    competitionResultMeta(result);
  const mediaCount =
    Array.isArray(result.media)
      ? result.media.length
      : 0;

  return `
    <div
      style="display:flex;gap:12px;padding:12px 0;border-bottom:1px solid var(--slzb-border)">

      <div
        style="font-size:1.55rem;line-height:1.2;flex:0 0 auto">
        ${competitionResultIcon(result)}
      </div>

      <div style="min-width:0;flex:1">
        <div
          style="font-weight:800;margin-bottom:3px">
          ${esc(title)}
        </div>

        <div class="text-xs text-muted">
          ${esc(
            competitionResultTypeLabel(
              result.result_type
            )
          )}
        </div>

        ${meta
          ? `
            <div style="margin-top:5px">
              ${esc(meta)}
            </div>
          `
          : ''
        }

        ${participantNames
          ? `
            <div
              class="text-sm text-muted"
              style="margin-top:5px">
              ${esc(participantNames)}
            </div>
          `
          : ''
        }

        <button
          type="button"
          class="btn btn-ghost btn-sm"
          style="margin-top:8px"
          onclick="competitionResultDetailsOpen('${esc(result.competition_id || '')}','${esc(result.id)}')">
          Ergebnisdetails
        </button>

        ${result.id && typeof broadcastResultMediaOeffnenFuerResult === 'function'
          ? `
            <button
              type="button"
              class="btn btn-outline btn-sm"
              style="margin-top:8px"
              onclick="event.stopPropagation();broadcastResultMediaOeffnenFuerResult('${esc(result.id)}')">
              📷 Foto hinzufügen${mediaCount ? ` · ${mediaCount} vorhanden` : ''}
            </button>
          `
          : ''
        }
      </div>
    </div>
  `;
}

async function competitionResultDetailsOpen(
  competitionId,
  resultId,
  knownResult = null,
  knownProfileId = ''
) {
  const stableResultId =
    String(resultId || knownResult?.id || '');

  if (!stableResultId) {
    toast('Ergebnis-ID fehlt.', 'warning');
    return;
  }

  let result =
    knownResult ||
    (window._competitionsVerwaltung || [])
      .find(item =>
        String(item.id) === String(competitionId)
      )
      ?.results
      ?.find(item =>
        String(item.id) === stableResultId
      ) ||
    null;

  if (!result) {
    const resultResponse =
      await Backend.client
        .from('competition_results')
        .select('*')
        .eq('id', stableResultId)
        .single();

    if (resultResponse.error) {
      toast(
        'Ergebnis konnte nicht geladen werden: ' +
          resultResponse.error.message,
        'danger'
      );
      return;
    }

    result = resultResponse.data;
  }

  const effectiveCompetitionId =
    String(
      competitionId ||
      result.competition_id ||
      ''
    );

  const competition =
    (window._competitionsVerwaltung || [])
      .find(item =>
        String(item.id) === effectiveCompetitionId
      ) || null;

  let participants =
    Array.isArray(result.participants)
      ? [...result.participants]
      : [];

  const participantIds = new Set([
    result.athlete_profile_id,
    knownProfileId,
    ...participants.map(item =>
      item.athlete_profile_id || item.profile?.id
    )
  ]
    .map(value => String(value || ''))
    .filter(Boolean));

  if (
    !participants.length ||
    participants.some(item => !item.profile?.name)
  ) {
    const linksResult =
      await Backend.client
        .from('competition_result_participants')
        .select('result_id,athlete_profile_id,participant_role,position,is_reserve')
        .eq('result_id', stableResultId)
        .order('position');

    if (linksResult.error) {
      toast(
        'Ergebnisteilnehmende konnten nicht geladen werden: ' +
          linksResult.error.message,
        'danger'
      );
      return;
    }

    for (const link of linksResult.data || []) {
      participantIds.add(
        String(link.athlete_profile_id || '')
      );
    }

    const links =
      [...(linksResult.data || [])];

    for (const profileId of [
      result.athlete_profile_id,
      knownProfileId
    ].map(value => String(value || '')).filter(Boolean)) {
      if (!links.some(link =>
        String(link.athlete_profile_id) === profileId
      )) {
        links.push({
          result_id: stableResultId,
          athlete_profile_id: profileId,
          participant_role: 'athlete',
          position: links.length + 1,
          is_reserve: false
        });
      }
    }

    const profilesResult =
      participantIds.size
        ? await Backend.client
            .from('athleten_profile')
            .select('id,name,vorname,nachname,sportart,klasse,kader,bild_url,storage_bucket,storage_path,crop_settings')
            .in('id', [...participantIds])
        : { data: [], error: null };

    if (profilesResult.error) {
      toast(
        'Verknüpfte Profile konnten nicht geladen werden: ' +
          profilesResult.error.message,
        'danger'
      );
      return;
    }

    const profileById = new Map(
      (profilesResult.data || []).map(profile => [
        String(profile.id),
        profile
      ])
    );

    participants = links
      .map(link => ({
        ...link,
        profile:
          profileById.get(
            String(link.athlete_profile_id)
          ) || null
      }));
  }

  const resultForActions = {
    ...result,
    id: stableResultId,
    competition_id:
      effectiveCompetitionId || null,
    participants
  };

  const participantHtml =
    participants.length
      ? participants.map(item => {
          const profile = item.profile || {};
          const profileId =
            String(
              item.athlete_profile_id ||
              profile.id ||
              ''
            );
          const name =
            profile.name ||
            'Verknüpftes Profil';

          return `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--slzb-border)">
              <span>
                ${esc(name)}
                ${item.is_reserve ? ' · Reserve' : ''}
              </span>
              ${profileId ? `
                <button
                  type="button"
                  class="btn btn-ghost btn-sm"
                  onclick="competitionProfilOeffnen('${esc(profileId)}')">
                  Profil öffnen
                </button>
              ` : ''}
            </div>
          `;
        }).join('')
      : '<p class="text-muted">Keine verknüpften Profile vorhanden.</p>';

  const eventName =
    result.competitions?.name ||
    competition?.name ||
    result.competition_name ||
    'Veranstaltung nicht hinterlegt';

  const value = [
    result.result_value,
    result.result_unit
  ]
    .filter(item => item !== null && item !== undefined && item !== '')
    .join(' ');

  document.getElementById('competition-result-details-modal')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'competition-result-details-modal';
  overlay.className = 'modal-overlay active';
  overlay.innerHTML = `
    <div class="modal" style="max-width:760px;width:min(760px,94vw);max-height:90vh;overflow:auto">
      <div class="modal-header">
        <div>
          <div class="text-xs text-muted">Ergebnisdetails · ${esc(competitionResultTypeLabel(result.result_type))}</div>
          <h2 style="margin:3px 0 0">${esc(result.discipline || result.short_info || 'Ergebnis')}</h2>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
      </div>
      <div class="modal-body">
        <div class="alert alert-info">
          Kanonische Ergebnis-ID: <code>${esc(stableResultId)}</code>
        </div>
        <dl style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px">
          <div><dt class="text-xs text-muted">Veranstaltung</dt><dd>${esc(eventName)}</dd></div>
          <div><dt class="text-xs text-muted">Datum</dt><dd>${esc(result.event_date || 'Nicht festgelegt')}</dd></div>
          <div><dt class="text-xs text-muted">Disziplin / Runde</dt><dd>${esc([result.discipline, result.round].filter(Boolean).join(' · ') || 'Nicht festgelegt')}</dd></div>
          <div><dt class="text-xs text-muted">Platzierung / Medaille</dt><dd>${esc([result.placement ? `${result.placement}. Platz` : '', result.medal && result.medal !== 'keine' ? result.medal : ''].filter(Boolean).join(' · ') || 'Nicht festgelegt')}</dd></div>
          <div><dt class="text-xs text-muted">Leistung</dt><dd>${esc(value || result.result_text || 'Nicht festgelegt')}</dd></div>
          <div><dt class="text-xs text-muted">Status</dt><dd>${esc(result.status || 'Nicht festgelegt')}</dd></div>
        </dl>
        ${result.short_info ? `<p>${esc(result.short_info)}</p>` : ''}
        <h3>Verknüpfte Personen</h3>
        ${participantHtml}
        <div class="alert alert-warning" style="margin-top:14px">
          Die vorhandene Anwendung stellt keine sichere Ergebnis-Update-Funktion mit Konfliktprüfung bereit. Dieses Ergebnis bleibt unverändert.
        </div>
      </div>
      <div class="modal-footer" style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end">
        ${effectiveCompetitionId ? `
          <button type="button" class="btn btn-ghost" onclick="competitionResultVeranstaltungOeffnen('${esc(effectiveCompetitionId)}')">
            Veranstaltung öffnen
          </button>
        ` : ''}
        ${Auth.canDo('erfassen') ? `
          <button type="button" class="btn btn-outline" onclick="competitionResultMeldungErstellen('${esc(effectiveCompetitionId)}','${esc(stableResultId)}')">
            Meldung erstellen
          </button>
        ` : ''}
        ${typeof broadcastResultMediaOeffnenFuerResult === 'function' ? `
          <button type="button" class="btn btn-outline" onclick="broadcastResultMediaOeffnenFuerResult('${esc(stableResultId)}')">
            Ergebnisfoto verwalten
          </button>
        ` : ''}
        ${effectiveCompetitionId && Auth.canDo('ausgaben') ? `
          <button type="button" class="btn btn-primary" onclick="competitionResultAusgabeErstellen('${esc(effectiveCompetitionId)}','${esc(stableResultId)}')">
            Ausgabe erstellen
          </button>
        ` : ''}
      </div>
    </div>
  `;

  overlay._competitionResult =
    resultForActions;
  document.body.appendChild(overlay);
}

function competitionResultNeu(competitionId) {
  if (!Auth.canDo('erfassen')) {
    toast('Du bist nicht berechtigt, Ergebnisse zu erfassen.', 'warning');
    return;
  }

  document.querySelectorAll('.modal-overlay')
    .forEach(overlay => overlay.remove());

  navigateTo('ergebnis-erfassen', {
    competitionId: String(competitionId),
    returnToCompetitionWorkspace: true,
    resultReturnContext: {
      kind: 'workspace',
      competitionId: String(competitionId)
    }
  });
}

async function competitionResultVeranstaltungOeffnen(competitionId) {
  document.querySelectorAll('.modal-overlay')
    .forEach(overlay => overlay.remove());

  try {
    if (!(window._competitionsVerwaltung || [])
      .some(item => String(item.id) === String(competitionId))) {
      await ladeCompetitionVerwaltung();
    }
    zeigeCompetitionDetail(competitionId);
  } catch (error) {
    console.error('[Ergebnisverwaltung] Veranstaltung konnte nicht geladen werden:', error);
    toast('Veranstaltung konnte nicht geöffnet werden: ' + error.message, 'danger');
  }
}

function competitionResultMeldungErstellen(competitionId, resultId) {
  if (!Auth.canDo('erfassen')) {
    toast('Du bist nicht berechtigt, Meldungen zu erstellen.', 'warning');
    return;
  }

  const result =
    document.getElementById(
      'competition-result-details-modal'
    )?._competitionResult;

  if (!result || String(result.id) !== String(resultId)) {
    toast('Das ausgewählte Ergebnis ist nicht mehr verfügbar.', 'warning');
    return;
  }

  const resultReturnContext = {
    kind: 'result',
    competitionId: competitionId || null,
    resultId: String(resultId),
    resultPrefill: result
  };

  APP.selectedMeldungsart =
    ['team', 'relay'].includes(result.result_type) ||
    (result.participants || []).length > 1
      ? 'Teamerfolg'
      : 'Einzelerfolg';

  document.querySelectorAll('.modal-overlay')
    .forEach(overlay => overlay.remove());

  navigateTo('neue-meldung', {
    competitionId: competitionId || null,
    resultId: String(resultId),
    resultPrefill: result,
    resultReturnContext
  });
}

function competitionResultAusgabeErstellen(competitionId, resultId) {
  if (!Auth.canDo('ausgaben')) {
    toast('Du bist nicht berechtigt, Ausgaben zu erstellen.', 'warning');
    return;
  }

  const result =
    document.getElementById(
      'competition-result-details-modal'
    )?._competitionResult;

  if (!result || String(result.id) !== String(resultId)) {
    toast('Das ausgewählte Ergebnis ist nicht mehr verfügbar.', 'warning');
    return;
  }

  document.querySelectorAll('.modal-overlay')
    .forEach(overlay => overlay.remove());

  navigateTo('broadcast', {
    competitionId,
    resultId: String(resultId),
    resultPrefill: result,
    broadcastAction: 'results',
    returnToCompetitionWorkspace: true,
    resultReturnContext: {
      kind: 'result',
      competitionId,
      resultId: String(resultId),
      resultPrefill: result
    }
  });
}

function competitionProfilOeffnen(
  profileId
) {
  const profile =
    (
      window._competitionsVerwaltung || []
    )
      .flatMap(competition =>
        competition.participants || []
      )
      .find(item =>
        String(item.id) ===
        String(profileId)
      );

  if (!profile) {
    toast(
      'Athletenprofil konnte nicht gefunden werden.',
      'warning'
    );
    return;
  }

  document
    .querySelectorAll('.modal-overlay')
    .forEach(element =>
      element.remove()
    );

  if (
    typeof zeigeAthletProfilFormular ===
    'function'
  ) {
    zeigeAthletProfilFormular(
      profile,
      {
        focusResults: true
      }
    );
  }
}


function competitionResultProfile(result) {
  if (result?.athleten_profile) {
    return result.athleten_profile;
  }

  if (result?.athlete_profile) {
    return result.athlete_profile;
  }

  const participants =
    result?.competition_result_participants ||
    result?.result_participants ||
    result?.participants ||
    [];

  const first =
    participants.find(item =>
      item?.athleten_profile ||
      item?.athlete_profile ||
      item?.profile
    );

  return (
    first?.athleten_profile ||
    first?.athlete_profile ||
    first?.profile ||
    null
  );
}


function competitionResultProfileName(result) {
  const profile =
    competitionResultProfile(result);

  return (
    profile?.name ||
    result?.athlete_name ||
    result?.athlete ||
    'Ohne Profil'
  );
}


function competitionIsRelayResult(result) {
  return (
    result?.result_type === 'relay' ||
    result?.result_type === 'team'
  );
}


function competitionIsFinalResult(result) {
  const round =
    String(result?.round || '')
      .toLowerCase();

  return (
    round.includes('final') ||
    round === 'fin'
  );
}


function competitionIsMedalResult(result) {
  return (
    ['Gold', 'Silber', 'Bronze']
      .includes(result?.medal) ||
    [1, 2, 3]
      .includes(Number(result?.placement))
  );
}


function competitionResultMatchesFilter(
  result,
  filter
) {
  switch (filter) {
    case 'medal':
      return competitionIsMedalResult(result);

    case 'final':
      return competitionIsFinalResult(result);

    case 'relay':
      return competitionIsRelayResult(result);

    default:
      return true;
  }
}


function competitionResultGroupId(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') ||
    'ohne-profil';
}


function competitionResultGroupHTML(
  name,
  results,
  index,
  profile = null
) {
  const groupId =
    competitionResultGroupId(name) +
    '-' +
    index;

  const opened =
    index === 0;

  return `
    <details
      class="competition-result-group"
      data-result-group
      ${opened ? 'open' : ''}
      style="border:1px solid var(--slzb-border);border-radius:10px;margin-bottom:9px;overflow:hidden">

      <summary
        style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 13px;cursor:pointer;background:var(--slzb-bg-secondary);font-weight:700">

        <span>
          ${esc(name)}
        </span>

        <span
          style="display:flex;align-items:center;gap:8px">

          ${profile?.id
            ? `
              <button
                type="button"
                class="btn btn-ghost btn-sm"
                onclick="event.preventDefault();event.stopPropagation();competitionProfilOeffnen('${esc(profile.id)}')">
                Profil ?ffnen
              </button>
            `
            : ''
          }

          <span class="badge">
            ${results.length}
          </span>
        </span>
      </summary>

      <div
        id="competition-result-group-${esc(groupId)}"
        style="padding:8px 10px">

        ${results
          .map(result => `
            <div
              class="competition-filterable-result"
              data-result-search="${esc(competitionResultSearchText(result))}"
              data-result-medal="${competitionIsMedalResult(result) ? '1' : '0'}"
              data-result-final="${competitionIsFinalResult(result) ? '1' : '0'}"
              data-result-relay="${competitionIsRelayResult(result) ? '1' : '0'}">

              ${competitionResultCard(result)}
            </div>
          `)
          .join('')
        }
      </div>
    </details>
  `;
}


function competitionGroupedResultsHTML(results) {
  if (!results?.length) {
    return `
      <p class="text-muted">
        Noch keine strukturierten Ergebnisse vorhanden.
      </p>
    `;
  }

  const individual =
    results.filter(result =>
      !competitionIsRelayResult(result)
    );

  const relays =
    results.filter(result =>
      competitionIsRelayResult(result)
    );

  const groups = new Map();

  for (const result of individual) {
    const profile =
      competitionResultProfile(result);

    const name =
      competitionResultProfileName(result);

    const key =
      profile?.id ||
      'name:' + name;

    if (!groups.has(key)) {
      groups.set(
        key,
        {
          profile,
          name,
          results: []
        }
      );
    }

    groups.get(key)
      .results
      .push(result);
  }

  const sortedGroups =
    [...groups.values()]
      .sort((a, b) =>
        b.results.length -
          a.results.length ||
        a.name.localeCompare(
          b.name,
          'de'
        )
      );

  const individualHtml =
    sortedGroups.length
      ? sortedGroups
          .map((group, index) =>
            competitionResultGroupHTML(
              group.name,
              group.results,
              index,
              group.profile
            )
          )
          .join('')
      : '';

  const relayHtml =
    relays.length
      ? `
          <div
            class="competition-relay-section"
            style="margin-top:14px">

            <div
              style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">

              <strong>Staffeln</strong>

              <span class="badge">
                ${relays.length}
              </span>
            </div>

            ${relays
              .map(result => `
                <div
                  class="competition-filterable-result"
                  data-result-search="${esc(competitionResultSearchText(result))}"
                  data-result-medal="${competitionIsMedalResult(result) ? '1' : '0'}"
                  data-result-final="${competitionIsFinalResult(result) ? '1' : '0'}"
                  data-result-relay="1">

                  ${competitionResultCard(result)}
                </div>
              `)
              .join('')
            }
          </div>
        `
      : '';

  return `
    <div
      id="competition-result-list">

      ${individualHtml}
      ${relayHtml}
    </div>
  `;
}


function competitionResultFilter(
  button,
  filter
) {
  const root =
    document.getElementById(
      'competition-result-list'
    );

  if (!root) return;

  if (button) {
    window._competitionResultActiveFilter =
      filter;

    document
      .querySelectorAll(
        '[data-competition-result-filter]'
      )
      .forEach(item => {
        item.classList.toggle(
          'btn-primary',
          item === button
        );

        item.classList.toggle(
          'btn-ghost',
          item !== button
        );
      });
  }

  const activeFilter =
    window._competitionResultActiveFilter ||
    filter ||
    'all';

  const search =
    String(
      document.getElementById(
        'competition-result-search'
      )?.value || ''
    )
      .trim()
      .toLowerCase();

  root
    .querySelectorAll(
      '.competition-filterable-result'
    )
    .forEach(item => {
      const matchesFilter =
        activeFilter === 'all' ||
        (
          activeFilter === 'medal' &&
          item.dataset.resultMedal === '1'
        ) ||
        (
          activeFilter === 'final' &&
          item.dataset.resultFinal === '1'
        ) ||
        (
          activeFilter === 'relay' &&
          item.dataset.resultRelay === '1'
        );

      const matchesSearch =
        !search ||
        String(item.dataset.resultSearch || '')
          .includes(search);

      const show =
        matchesFilter && matchesSearch;

      item.style.display =
        show ? '' : 'none';
    });

  root
    .querySelectorAll(
      '[data-result-group]'
    )
    .forEach(group => {
      const visible =
        [...group.querySelectorAll(
          '.competition-filterable-result'
        )]
          .some(item =>
            item.style.display !== 'none'
          );

      group.style.display =
        visible ? '' : 'none';

      if (
        (activeFilter !== 'all' || search) &&
        visible
      ) {
        group.open = true;
      }
    });
}

function competitionResultSearch(input) {
  competitionResultFilter(
    null,
    window._competitionResultActiveFilter || 'all'
  );

  const relaySection =
    root.querySelector(
      '.competition-relay-section'
    );

  if (relaySection) {
    const visibleRelay =
      [...relaySection.querySelectorAll(
        '.competition-filterable-result'
      )]
        .some(item =>
          item.style.display !== 'none'
        );

    relaySection.style.display =
      visibleRelay ? '' : 'none';
  }
}


function zeigeCompetitionDetail(id) {
  const c = (window._competitionsVerwaltung || [])
    .find(item => item.id === id);

  if (!c) {
    toast(
      'Veranstaltung nicht gefunden',
      'warning'
    );
    return;
  }

  const overlay =
    document.createElement('div');

  overlay.className = 'modal-overlay';
  window._competitionResultActiveFilter = 'all';

  const modal =
    document.createElement('div');

  modal.className = 'modal';
  modal.style.maxWidth = '880px';
  modal.style.maxHeight = '92vh';
  modal.style.overflow = 'auto';

  const sport =
    competitionSportName(c.sport_id);

  const participants =
    c.participants || [];

  const results =
    c.results || [];

  const participantHtml =
    participants.length
      ? participants.map(profile => `
          <div
            style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:9px 0;border-bottom:1px solid var(--slzb-border)">

            <div>
              <div style="font-weight:700">
                ${esc(profile.name)}
              </div>

              <div class="text-xs text-muted">
                ${esc(
                  [
                    profile.sportart,
                    profile.klasse,
                    profile.kader
                  ]
                    .filter(Boolean)
                    .join(' \u00b7 ')
                )}
              </div>
            </div>

            <button
              type="button"
              class="btn btn-ghost btn-sm"
              onclick="competitionProfilOeffnen('${esc(profile.id)}')">
              Profil ?ffnen
            </button>
          </div>
        `).join('')
      : `
          <p class="text-muted">
            Noch keine Sportlerprofile mit Ergebnissen
            dieser Veranstaltung verkn\u00fcpft.
          </p>
        `;

  const resultHtml =
    competitionGroupedResultsHTML(
      results
    );

  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <h3 style="margin:0">
          ${esc(c.name)}
        </h3>

        <div class="text-sm text-muted">
          ${esc(competitionDatum(c))}
        </div>
      </div>

      <button
        class="btn btn-ghost btn-sm"
        onclick="this.closest('.modal-overlay').remove()">
        Schlie\u00dfen
      </button>
    </div>

    <div class="modal-body">
      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:20px">

        <div class="card" style="padding:14px">
          <div class="text-xs text-muted">
            Sportart
          </div>

          <strong>
            ${esc(sport || 'Nicht festgelegt')}
          </strong>
        </div>

        <div class="card" style="padding:14px">
          <div class="text-xs text-muted">
            Ort
          </div>

          <strong>
            ${esc(c.location || 'Nicht festgelegt')}
          </strong>
        </div>

        <div class="card" style="padding:14px">
          <div class="text-xs text-muted">
            Ebene
          </div>

          <strong>
            ${esc(
              competitionLevelLabel(c.level)
            )}
          </strong>
        </div>

        <div class="card" style="padding:14px">
          <div class="text-xs text-muted">
            Meldungen / Ergebnisse
          </div>

          <strong>
            ${c.meldungen_count} /
            ${c.ergebnisse_count}
          </strong>
        </div>
      </div>

      <div
        class="card"
        style="padding:16px;margin-bottom:12px">

        <div
          style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px">

          <h3 style="margin:0">
            Teilnehmer
          </h3>

          <span class="badge">
            ${participants.length}
          </span>
        </div>

        ${participantHtml}
      </div>

      <div
        class="card"
        style="padding:16px;margin-bottom:12px">

        <div
          style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px">

          <h3 style="margin:0">
            Ergebnisse
          </h3>

          <span class="badge">
            ${results.length}
          </span>
        </div>

        ${results.length
          ? `
            <div
              style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px">

              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-competition-result-filter
                onclick="competitionResultFilter(this,'all')">
                Alle
              </button>

              <button
                type="button"
                class="btn btn-ghost btn-sm"
                data-competition-result-filter
                onclick="competitionResultFilter(this,'medal')">
                Medaillen
              </button>

              <button
                type="button"
                class="btn btn-ghost btn-sm"
                data-competition-result-filter
                onclick="competitionResultFilter(this,'final')">
                Finals
              </button>

              <button
                type="button"
                class="btn btn-ghost btn-sm"
                data-competition-result-filter
                onclick="competitionResultFilter(this,'relay')">
                Staffeln
              </button>

            </div>
          `
          : ''
        }

        ${results.length ? `
          <div class="form-group">
            <label for="competition-result-search">Ergebnisse filtern</label>
            <input
              id="competition-result-search"
              type="search"
              placeholder="Person, Disziplin, Platzierung oder Ergebnis-ID"
              oninput="competitionResultSearch(this)">
          </div>
        ` : ''}

        ${resultHtml}

        ${Auth.canDo('erfassen') ? `<div style="margin-top:14px">
          <button
            class="btn btn-outline btn-sm"
            onclick="competitionResultNeu('${esc(c.id)}')">
            Neues Ergebnis erfassen
          </button>
        </div>` : ''}
      </div>

      <div class="card" style="padding:16px">
        <h3 style="margin-top:0">
          Ergebnisprotokoll importieren
        </h3>

        <p class="text-muted">
          Unterst\u00fctzte Formate werden schrittweise
          erg\u00e4nzt: LENEX, DSV8, Excel/CSV und PDF.
        </p>

        <button
          class="btn btn-outline"
          type="button"
          onclick="zeigeErgebnisImport('${esc(c.id)}')">
          Datei ausw\u00e4hlen
        </button>
      </div>
    </div>

    <div class="modal-footer">
      <button
        class="btn btn-outline"
        onclick="zeigeCompetitionFormular('${esc(c.id)}')">
        Bearbeiten
      </button>

      ${Auth.canDo('erfassen') ? `
        <button
          class="btn btn-primary"
          onclick="competitionResultNeu('${esc(c.id)}')">
          Neues Ergebnis
        </button>
      ` : ''}
    </div>
  `;

  overlay.appendChild(modal);

  if (
    typeof schutzeModalVorAussenklick ===
    'function'
  ) {
    schutzeModalVorAussenklick(
      overlay,
      modal
    );
  }

  document.body.appendChild(overlay);
}


function zeigeCompetitionFormular(id = null) {
  const existing = id
    ? (window._competitionsVerwaltung || [])
        .find(item => item.id === id)
    : null;

  document.querySelectorAll('.modal-overlay')
    .forEach(item => item.remove());

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '650px';

  const sportsOptions = (window._competitionSports || [])
    .map(s => `
      <option
        value="${esc(s.id)}"
        ${existing?.sport_id === s.id ? 'selected' : ''}>
        ${esc(s.name)}
      </option>
    `)
    .join('');

  const levelOptions = Object.entries(
    COMPETITION_LEVEL_LABELS
  ).map(([value, label]) => `
    <option
      value="${value}"
      ${existing?.level === value ? 'selected' : ''}>
      ${esc(label)}
    </option>
  `).join('');

  modal.innerHTML = `
    <div class="modal-header">
      <h3>
        ${existing
          ? 'Veranstaltung bearbeiten'
          : 'Neue Veranstaltung'
        }
      </h3>

      <button
        class="btn btn-ghost btn-sm"
        onclick="this.closest('.modal-overlay').remove()">
        Schlie\u00dfen
      </button>
    </div>

    <div class="modal-body">
      <div class="form-group">
        <label>Name <span class="required">*</span></label>
        <input
          id="competition-name"
          type="text"
          value="${esc(existing?.name || '')}">
      </div>

      <div class="form-row cols-2">
        <div class="form-group">
          <label>Sportart</label>
          <select id="competition-sport">
            <option value="">Bitte ausw\u00e4hlen</option>
            ${sportsOptions}
          </select>
        </div>

        <div class="form-group">
          <label>Ebene</label>
          <select id="competition-level">
            <option value="">Bitte ausw\u00e4hlen</option>
            ${levelOptions}
          </select>
        </div>
      </div>

      <div class="form-row cols-2">
        <div class="form-group">
          <label>Beginn</label>
          <input
            id="competition-start"
            type="date"
            value="${esc(existing?.starts_on || '')}">
        </div>

        <div class="form-group">
          <label>Ende</label>
          <input
            id="competition-end"
            type="date"
            value="${esc(existing?.ends_on || '')}">
        </div>
      </div>

      <div class="form-row cols-2">
        <div class="form-group">
          <label>Ort</label>
          <input
            id="competition-location"
            type="text"
            value="${esc(existing?.location || '')}">
        </div>

        <div class="form-group">
          <label>Veranstalter</label>
          <input
            id="competition-organizer"
            type="text"
            value="${esc(existing?.organizer || '')}">
        </div>
      </div>

      <div
        id="competition-form-error"
        class="alert alert-danger"
        style="display:none">
      </div>
    </div>

    <div class="modal-footer">
      <button
        class="btn btn-ghost"
        onclick="this.closest('.modal-overlay').remove()">
        Abbrechen
      </button>

      <button
        class="btn btn-primary"
        id="competition-save-btn"
        onclick="speichereCompetition('${esc(existing?.id || '')}')">
        Speichern
      </button>
    </div>
  `;

  overlay.appendChild(modal);

  if (typeof schutzeModalVorAussenklick === 'function') {
    schutzeModalVorAussenklick(overlay, modal);
  }

  document.body.appendChild(overlay);
}


function competitionFormFehler(text) {
  const el =
    document.getElementById('competition-form-error');

  if (!el) return;

  el.textContent = text || '';
  el.style.display = text ? 'block' : 'none';
}


async function speichereCompetition(id = '') {
  const btn =
    document.getElementById('competition-save-btn');

  try {
    competitionFormFehler('');

    const name =
      document.getElementById('competition-name')
        ?.value.trim() || '';

    const startsOn =
      document.getElementById('competition-start')
        ?.value || null;

    const endsOn =
      document.getElementById('competition-end')
        ?.value || null;

    if (!name) {
      competitionFormFehler(
        'Bitte einen Veranstaltungsnamen eintragen.'
      );
      return;
    }

    if (startsOn && endsOn && endsOn < startsOn) {
      competitionFormFehler(
        'Das Enddatum darf nicht vor dem Beginn liegen.'
      );
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Speichere...';
    }

    const daten = {
      name,
      organizer:
        document.getElementById('competition-organizer')
          ?.value.trim() || null,

      location:
        document.getElementById('competition-location')
          ?.value.trim() || null,

      starts_on: startsOn,
      ends_on: endsOn,

      level:
        document.getElementById('competition-level')
          ?.value || null,

      sport_id:
        document.getElementById('competition-sport')
          ?.value || null,
    };

    let query;

    if (id) {
      query = Backend.client
        .from('competitions')
        .update(daten)
        .eq('id', id);
    } else {
      query = Backend.client
        .from('competitions')
        .insert([{
          ...daten,
          created_by: Auth.id(),
        }]);
    }

    const { error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    document.querySelectorAll('.modal-overlay')
      .forEach(item => item.remove());

    toast(
      id
        ? 'Veranstaltung aktualisiert'
        : 'Veranstaltung angelegt',
      'success'
    );

    navigateTo('veranstaltungen');

  } catch (e) {
    console.error('[Veranstaltung speichern]', e);
    competitionFormFehler(e.message);

  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Speichern';
    }
  }
}
