// SLZB-Erfolge v4
// Sportartneutrale Startverwaltung

window._startManagementState = {
  competition: null,
  entries: [],
  profiles: [],
  participants: [],
  filter: 'all',
  editingEntryId: null,
  editingEntryVersion: null
};


function startManagementEsc(value) {
  if (typeof esc === 'function') {
    return esc(value ?? '');
  }

  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


function startManagementCompetition(
  competitionId
) {
  return (
    window._competitionsVerwaltung || []
  ).find(item =>
    String(item.id) ===
    String(competitionId)
  ) || null;
}


function startManagementInactiveStatus(
  status
) {
  return [
    'abgesagt',
    'gestrichen',
    'abgemeldet',
    'cancelled',
    'canceled',
    'zurueckgezogen',
    'zurückgezogen'
  ].includes(
    String(status || '')
      .trim()
      .toLowerCase()
  );
}


function startManagementEntryTypeLabel(
  type
) {
  const labels = {
    individual: 'Einzelstart',
    relay: 'Staffel',
    team: 'Team',
    pair: 'Paar/Doppel',
    double: 'Doppel',
    boat: 'Boot',
    other: 'Sonstiger Start'
  };

  return labels[type] ||
    labels.individual;
}


function startManagementDatumZeit(
  value
) {
  if (!value) {
    return {
      date: '',
      time: '',
      display: 'Zeit offen'
    };
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return {
      date: '',
      time: '',
      display: String(value)
    };
  }

  const localDate = [
    date.getFullYear(),
    String(
      date.getMonth() + 1
    ).padStart(2, '0'),
    String(
      date.getDate()
    ).padStart(2, '0')
  ].join('-');

  const localTime = [
    String(
      date.getHours()
    ).padStart(2, '0'),
    String(
      date.getMinutes()
    ).padStart(2, '0')
  ].join(':');

  return {
    date: localDate,
    time: localTime,
    display:
      date.toLocaleDateString(
        'de-DE',
        {
          weekday: 'short',
          day: '2-digit',
          month: '2-digit'
        }
      ) +
      ' · ' +
      date.toLocaleTimeString(
        'de-DE',
        {
          hour: '2-digit',
          minute: '2-digit'
        }
      )
  };
}


function startManagementPersonen(
  entry
) {
  const names = [];

  for (
    const participant of
    entry.entry_participants || []
  ) {
    const name =
      participant.profile?.name ||
      '';

    if (
      name &&
      !names.includes(name)
    ) {
      names.push(name);
    }
  }

  if (
    !names.length &&
    entry.profile?.name
  ) {
    names.push(
      entry.profile.name
    );
  }

  return names;
}


function startManagementDetails(
  entry
) {
  const details = [];

  if (entry.section_label) {
    details.push(
      entry.section_label
    );
  }

  if (entry.heat_label) {
    details.push(
      entry.heat_label
    );
  }

  if (entry.lane_label) {
    details.push(
      entry.lane_label
    );
  }

  if (entry.group_label) {
    details.push(
      entry.group_label
    );
  }

  if (entry.start_number) {
    details.push(
      'Startnr. ' +
      entry.start_number
    );
  }

  return details;
}

async function startManagementDatenLaden(
  competitionId
) {
  const [
    entriesResult,
    participantLinksResult,
    competitionParticipantsResult,
    profilesResult
  ] = await Promise.all([
    Backend.client
      .from('competition_entries')
      .select('*')
      .eq(
        'competition_id',
        competitionId
      )
      .order(
        'start_date',
        {
          ascending: true,
          nullsFirst: false
        }
      )
      .order(
        'starts_at',
        {
          ascending: true,
          nullsFirst: false
        }
      )
      .order(
        'sequence_number',
        {
          ascending: true,
          nullsFirst: false
        }
      ),

    Backend.client
      .from(
        'competition_entry_participants'
      )
      .select(
        'id,entry_id,athlete_profile_id,' +
        'participant_role,position,' +
        'is_reserve,created_at'
      ),

    Backend.client
      .from(
        'competition_participants'
      )
      .select(
        'id,competition_id,' +
        'athlete_profile_id,status,' +
        'klasse,kader'
      )
      .eq(
        'competition_id',
        competitionId
      ),

    Backend.client
      .from('athleten_profile')
      .select(
        'id,name,vorname,nachname,' +
        'sportart,klasse,kader,' +
        'bild_url,aktiv'
      )
      .eq('aktiv', true)
      .order('name')
  ]);

  if (entriesResult.error) {
    throw new Error(
      entriesResult.error.message
    );
  }

  if (
    participantLinksResult.error
  ) {
    throw new Error(
      participantLinksResult.error.message
    );
  }

  if (
    competitionParticipantsResult.error
  ) {
    throw new Error(
      competitionParticipantsResult
        .error.message
    );
  }

  if (profilesResult.error) {
    throw new Error(
      profilesResult.error.message
    );
  }

  const profiles =
    profilesResult.data || [];

  const profileById =
    new Map(
      profiles.map(profile => [
        String(profile.id),
        profile
      ])
    );

  const entryIds =
    new Set(
      (entriesResult.data || [])
        .map(entry =>
          String(entry.id)
        )
    );

  const linksByEntry =
    new Map();

  for (
    const link of
    participantLinksResult.data || []
  ) {
    const entryId =
      String(link.entry_id || '');

    if (
      !entryIds.has(entryId)
    ) {
      continue;
    }

    if (
      !linksByEntry.has(entryId)
    ) {
      linksByEntry.set(
        entryId,
        []
      );
    }

    linksByEntry
      .get(entryId)
      .push({
        ...link,

        profile:
          profileById.get(
            String(
              link.athlete_profile_id
            )
          ) || null
      });
  }

  const entries =
    (entriesResult.data || [])
      .map(entry => ({
        ...entry,

        profile:
          profileById.get(
            String(
              entry.athlete_profile_id ||
              ''
            )
          ) || null,

        entry_participants:
          (
            linksByEntry.get(
              String(entry.id)
            ) || []
          )
            .sort((a, b) =>
              Number(a.position || 999) -
              Number(b.position || 999)
            )
      }));

  const competitionParticipants =
    (
      competitionParticipantsResult
        .data || []
    )
      .filter(item =>
        !startManagementInactiveStatus(
          item.status
        )
      )
      .map(item => ({
        ...item,

        profile:
          profileById.get(
            String(
              item.athlete_profile_id
            )
          ) || null
      }))
      .filter(item =>
        Boolean(item.profile)
      )
      .sort((a, b) =>
        String(a.profile.name || '')
          .localeCompare(
            String(
              b.profile.name || ''
            ),
            'de'
          )
      );

  window._startManagementState.entries =
    entries;

  window._startManagementState.profiles =
    profiles;

  window._startManagementState
    .participants =
      competitionParticipants;

  return {
    entries,
    profiles,
    competitionParticipants
  };
}


function startManagementFilter(
  entry
) {
  const filter =
    window._startManagementState
      .filter;

  if (filter === 'all') {
    return true;
  }

  if (filter === 'without-time') {
    return !entry.starts_at;
  }

  if (filter === 'problems') {
    return (
      !entry.discipline ||
      !startManagementPersonen(
        entry
      ).length ||
      startManagementInactiveStatus(
        entry.status
      )
    );
  }

  if (filter === 'today') {
    if (!entry.starts_at) {
      return false;
    }

    const entryDate =
      new Date(entry.starts_at);

    const today =
      new Date();

    return (
      entryDate.getFullYear() ===
        today.getFullYear() &&
      entryDate.getMonth() ===
        today.getMonth() &&
      entryDate.getDate() ===
        today.getDate()
    );
  }

  return true;
}


function startManagementListeHtml() {
  const entries =
    window._startManagementState
      .entries
      .filter(
        startManagementFilter
      );

  if (!entries.length) {
    return `
      <div
        class="card"
        style="
          padding:30px;
          text-align:center">

        <div
          style="
            font-size:2rem;
            margin-bottom:8px">
          🗓️
        </div>

        <strong>
          Keine Starts in dieser Ansicht
        </strong>

        <div
          class="text-sm text-muted"
          style="margin-top:6px">
          Lege einen Start manuell an oder
          importiere später eine Startliste.
        </div>
      </div>
    `;
  }

  const grouped =
    new Map();

  for (const entry of entries) {
    const dateInfo =
      startManagementDatumZeit(
        entry.starts_at
      );

    const key =
      entry.start_date ||
      dateInfo.date ||
      'without-date';

    if (!grouped.has(key)) {
      grouped.set(
        key,
        []
      );
    }

    grouped
      .get(key)
      .push(entry);
  }

  return [...grouped.entries()]
    .map(([dateKey, rows]) => {
      const dateLabel =
        dateKey === 'without-date'
          ? 'Ohne Datum oder Uhrzeit'
          : new Date(
              dateKey + 'T12:00:00'
            ).toLocaleDateString(
              'de-DE',
              {
                weekday: 'long',
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
              }
            );

      return `
        <section style="margin-bottom:22px">
          <h3
            style="
              margin:0 0 10px;
              text-transform:capitalize">
            ${startManagementEsc(
              dateLabel
            )}
          </h3>

          <div
            style="
              display:grid;
              gap:9px">

            ${rows.map(
              startManagementKarteHtml
            ).join('')}
          </div>
        </section>
      `;
    })
    .join('');
}


function startManagementKarteHtml(
  entry
) {
  const dateInfo =
    startManagementDatumZeit(
      entry.starts_at
    );

  const people =
    startManagementPersonen(
      entry
    );

  const details =
    startManagementDetails(
      entry
    );

  const inactive =
    startManagementInactiveStatus(
      entry.status
    );
  const participantProfileIds =
    startManagementParticipantProfileIds(
      entry
    );

  return `
    <div
      class="card"
      style="
        display:grid;
        grid-template-columns:
          minmax(90px,auto) 1fr auto;
        gap:14px;
        align-items:center;
        padding:13px;
        ${inactive
          ? 'opacity:.62;'
          : ''
        }">

      <div
        style="
          min-width:92px;
          font-weight:950;
          color:#78d5ff;
          font-size:1.15rem">

        ${startManagementEsc(
          dateInfo.time ||
          'offen'
        )}
      </div>

      <div style="min-width:0">
        <div
          style="
            display:flex;
            gap:7px;
            align-items:center;
            flex-wrap:wrap">

          <strong>
            ${startManagementEsc(
              entry.discipline
            )}
          </strong>

          ${entry.round
            ? `
              <span
                style="
                  padding:2px 7px;
                  border-radius:999px;
                  background:
                    var(--slzb-bg-secondary);
                  font-size:.75rem">
                ${startManagementEsc(
                  entry.round
                )}
              </span>
            `
            : ''
          }

          <span
            class="text-xs text-muted">
            ${startManagementEsc(
              startManagementEntryTypeLabel(
                entry.entry_type
              )
            )}
          </span>
        </div>

        <div
          class="text-sm"
          style="margin-top:4px">

          ${people.length
            ? people
                .map(
                  startManagementEsc
                )
                .join(' · ')
            : '<span style="color:#E2001A">Keine Person zugeordnet</span>'
          }
        </div>

        ${details.length
          ? `
            <div
              class="text-xs text-muted"
              style="margin-top:4px">
              ${details
                .map(
                  startManagementEsc
                )
                .join(' · ')}
            </div>
          `
          : ''
        }

        ${entry.notiz
          ? `
            <div
              class="text-xs text-muted"
              style="margin-top:4px">
              ${startManagementEsc(
                entry.notiz
              )}
            </div>
          `
          : ''
        }
      </div>

      <div
        style="
          display:flex;
          gap:6px;
          align-items:center">

        <button
          type="button"
          class="btn btn-ghost btn-sm"
          onclick="
            startManagementFormOeffnen(
              '${startManagementEsc(
                entry.id
              )}'
            )
          ">
          Bearbeiten
        </button>

        <button
          type="button"
          class="btn btn-outline btn-sm"
          ${participantProfileIds.length ? '' : 'disabled'}
          title="${participantProfileIds.length
            ? 'Ergebnis mit den explizit verknüpften Profilen erfassen'
            : 'Für diesen Start sind keine Profil-IDs verknüpft'}"
          onclick="startManagementErgebnisErfassen('${startManagementEsc(entry.id)}')">
          Ergebnis erfassen
        </button>

        <button
          type="button"
          class="btn btn-ghost btn-sm"
          style="color:#E2001A"
          onclick="
            startManagementLoeschen(
              '${startManagementEsc(
                entry.id
              )}'
            )
          ">
          Löschen
        </button>
      </div>
    </div>
  `;
}

function startManagementParticipantProfileIds(entry) {
  return [...new Set([
    entry?.athlete_profile_id,
    ...(entry?.entry_participants || [])
      .map(item => item.athlete_profile_id)
  ]
    .map(value => String(value || ''))
    .filter(Boolean))];
}

function startManagementErgebnisErfassen(entryId) {
  if (!Auth.canDo('erfassen')) {
    toast('Du bist nicht berechtigt, Ergebnisse zu erfassen.', 'warning');
    return;
  }

  const state =
    window._startManagementState;

  const entry =
    state?.entries?.find(
      item => String(item.id) === String(entryId)
    );

  const competition =
    state?.competition;

  if (!entry?.id || !competition?.id) {
    toast('Start oder Veranstaltung konnte nicht eindeutig geladen werden.', 'warning');
    return;
  }

  const participantProfileIds =
    startManagementParticipantProfileIds(entry);

  if (!participantProfileIds.length) {
    toast('Für diesen Start sind keine Profil-IDs verknüpft. Bitte keine Zuordnung über Namen vornehmen.', 'warning');
    return;
  }

  const rawType =
    String(entry.entry_type || '').toLowerCase();

  const startResultType =
    ['relay', 'team', 'match', 'ranking'].includes(rawType)
      ? rawType
      : 'individual';

  const returnToWorkspace =
    Boolean(
      window._competitionWorkspaceContext?.active
    );

  document.querySelectorAll('.modal-overlay')
    .forEach(overlay => overlay.remove());

  navigateTo('ergebnis-erfassen', {
    competitionId: String(competition.id),
    startId: String(entry.id),
    startDiscipline: entry.discipline || '',
    startDate: entry.start_date ||
      (entry.starts_at
        ? String(entry.starts_at).slice(0, 10)
        : ''),
    startResultType,
    participantProfileIds,
    athleteProfileId:
      participantProfileIds.length === 1
        ? participantProfileIds[0]
        : null,
    resultReturnContext: {
      kind: 'start',
      competitionId: String(competition.id),
      entryId: String(entry.id),
      returnToWorkspace
    }
  });
}


function startManagementRender() {
  const list =
    document.getElementById(
      'start-management-list'
    );

  if (list) {
    list.innerHTML =
      startManagementListeHtml();
  }

  document
    .querySelectorAll(
      '[data-start-filter]'
    )
    .forEach(button => {
      const active =
        button.dataset.startFilter ===
        window._startManagementState
          .filter;

      button.classList.toggle(
        'btn-primary',
        active
      );

      button.classList.toggle(
        'btn-ghost',
        !active
      );
    });
}


function startManagementFilterSetzen(
  filter
) {
  window._startManagementState.filter =
    filter;

  startManagementRender();
}


async function startsVerwaltungOeffnen(
  competitionId
) {
  const competition =
    startManagementCompetition(
      competitionId
    );

  if (!competition) {
    toast(
      'Veranstaltung wurde nicht gefunden.',
      'warning'
    );

    return;
  }

  window._startManagementState
    .competition =
      competition;

  try {
    await startManagementDatenLaden(
      competition.id
    );
  } catch (error) {
    console.error(
      '[Startverwaltung]',
      error
    );

    toast(
      'Starts konnten nicht geladen werden: ' +
      error.message,
      'danger'
    );

    return;
  }

  document.getElementById(
    'start-management-overlay'
  )?.remove();

  const overlay =
    document.createElement('div');

  overlay.id =
    'start-management-overlay';

  overlay.className =
    'modal-overlay active';

  const modal =
    document.createElement('div');

  modal.className =
    'modal modal-xl';

  modal.style.maxWidth =
    '1120px';

  modal.style.width =
    'min(1120px,96vw)';

  modal.style.maxHeight =
    '94vh';

  modal.style.overflow =
    'auto';

  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="text-xs text-muted">
          Startverwaltung
        </div>

        <h2 style="margin:3px 0 0">
          ${startManagementEsc(
            competition.name
          )}
        </h2>
      </div>

      <button
        type="button"
        class="btn btn-ghost"
        id="start-management-close">
        Schließen
      </button>
    </div>

    <div class="modal-body">
      <div
        style="
          display:flex;
          justify-content:space-between;
          align-items:center;
          gap:10px;
          flex-wrap:wrap;
          margin-bottom:14px">

        <div
          style="
            display:flex;
            gap:6px;
            flex-wrap:wrap">

          <button
            type="button"
            class="btn btn-primary btn-sm"
            data-start-filter="all"
            onclick="
              startManagementFilterSetzen(
                'all'
              )
            ">
            Alle
          </button>

          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-start-filter="today"
            onclick="
              startManagementFilterSetzen(
                'today'
              )
            ">
            Heute
          </button>

          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-start-filter="without-time"
            onclick="
              startManagementFilterSetzen(
                'without-time'
              )
            ">
            Ohne Zeit
          </button>

          <button
            type="button"
            class="btn btn-ghost btn-sm"
            data-start-filter="problems"
            onclick="
              startManagementFilterSetzen(
                'problems'
              )
            ">
            Probleme
          </button>
        </div>

        <div
          style="
            display:flex;
            gap:8px">

          <button
            type="button"
            class="btn btn-outline"
            id="start-management-import"
            disabled
            title="Startimport ist bis zu einem atomaren Serverpfad vorübergehend gesperrt.">
            Importieren (derzeit gesperrt)
          </button>

          <button
            type="button"
            class="btn btn-primary"
            disabled
            title="Neue Starts können derzeit nicht sicher gespeichert werden.">
            + Start (derzeit nicht verfügbar)
          </button>
        </div>
      </div>

      <div
        id="start-management-list">
      </div>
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

  document.body.appendChild(
    overlay
  );

  modal
    .querySelector(
      '#start-management-close'
    )
    ?.addEventListener(
      'click',
      () => overlay.remove()
    );

  startManagementRender();
}


function startManagementVersionGueltig(version) {
  return typeof version === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/i.test(version) &&
    Number.isFinite(Date.parse(version)) &&
    Date.parse(version) < 8640000000000000;
}


function startManagementFormOeffnen(
  entryId = null
) {
  const entry =
    entryId
      ? window._startManagementState
          .entries
          .find(item =>
            String(item.id) ===
            String(entryId)
          )
      : null;

  if (!entry) {
    toast('Neue Starts können derzeit nicht sicher gespeichert werden.', 'danger');
    return;
  }

  window._startManagementState.editingEntryId = entry.id;
  window._startManagementState.editingEntryVersion = entry.updated_at;

  const dateInfo = startManagementDatumZeit(entry.starts_at);
  const names = (entry.entry_participants || []).map(
    item => item.profile?.name || 'Profil nicht verfügbar'
  );
  if (!names.length && entry.athlete_profile_id) {
    names.push(entry.profile?.name || 'Profil nicht verfügbar');
  }
  const validVersion = startManagementVersionGueltig(entry.updated_at);

  document.getElementById(
    'start-form-overlay'
  )?.remove();

  const overlay =
    document.createElement('div');

  overlay.id =
    'start-form-overlay';

  overlay.className =
    'modal-overlay active';

  const modal =
    document.createElement('div');

  modal.className =
    'modal';

  modal.style.maxWidth =
    '760px';

  modal.style.width =
    'min(760px,95vw)';

  modal.style.maxHeight =
    '94vh';

  modal.style.overflow =
    'auto';

  modal.innerHTML = `
    <div class="modal-header">
      <h2>
        Start bearbeiten
      </h2>

      <button
        type="button"
        class="btn btn-ghost"
        id="start-form-close">
        Schließen
      </button>
    </div>

    <form id="start-management-form">
      <div class="modal-body">

        <p role="status" class="text-muted">
          Startart und Personenzuordnung können derzeit nicht geändert werden. Andere Startdaten bleiben bearbeitbar.
          ${validVersion ? '' : 'Speichern ist nicht möglich: Versionsstand fehlt. Bitte neu laden.'}
        </p>

        <div class="form-group">
          <strong>Startart:</strong>
          ${startManagementEsc(startManagementEntryTypeLabel(entry.entry_type))}
        </div>
        <div class="form-group">
          <strong>Personen:</strong>
          ${names.length ? names.map(startManagementEsc).join(' · ') : 'Keine Person zugeordnet'}
        </div>

        <div
          style="
            display:grid;
            grid-template-columns:
              1fr 1fr;
            gap:12px">

          <div class="form-group">
            <label for="start-discipline">
              Disziplin *
            </label>

            <input
              id="start-discipline"
              class="form-control"
              required
              value="${startManagementEsc(
                entry?.discipline || ''
              )}"
              placeholder="z. B. 500 m, Weitsprung, -66 kg">
          </div>

          <div class="form-group">
            <label for="start-round">
              Phase / Runde
            </label>

            <input
              id="start-round"
              class="form-control"
              value="${startManagementEsc(
                entry?.round || ''
              )}"
              placeholder="z. B. Vorlauf, Finale">
          </div>

          <div class="form-group">
            <label for="start-date">
              Datum
            </label>

            <input
              id="start-date"
              type="date"
              class="form-control"
              value="${startManagementEsc(
                entry?.start_date ||
                dateInfo.date
              )}">
          </div>

          <div class="form-group">
            <label for="start-time">
              Startzeit
            </label>

            <input
              id="start-time"
              type="time"
              class="form-control"
              value="${startManagementEsc(
                dateInfo.time
              )}">
          </div>
        </div>

        <details
          style="
            margin-top:8px;
            padding:12px;
            border:
              1px solid var(--slzb-border);
            border-radius:9px">

          <summary
            style="
              cursor:pointer;
              font-weight:800">
            Weitere Wettkampfdaten
          </summary>

          <div
            style="
              display:grid;
              grid-template-columns:
                1fr 1fr;
              gap:12px;
              margin-top:14px">

            <div class="form-group">
              <label for="start-number">
                Startnummer
              </label>

              <input
                id="start-number"
                class="form-control"
                value="${startManagementEsc(
                  entry?.start_number || ''
                )}">
            </div>

            <div class="form-group">
              <label for="start-section">
                Abschnitt
              </label>

              <input
                id="start-section"
                class="form-control"
                value="${startManagementEsc(
                  entry?.section_label || ''
                )}"
                placeholder="z. B. Abschnitt 2, Wettkampftag 1">
            </div>

            <div class="form-group">
              <label for="start-heat">
                Lauf / Paar / Heat / Kampf
              </label>

              <input
                id="start-heat"
                class="form-control"
                value="${startManagementEsc(
                  entry?.heat_label || ''
                )}">
            </div>

            <div class="form-group">
              <label for="start-lane">
                Bahn / Position / Matte
              </label>

              <input
                id="start-lane"
                class="form-control"
                value="${startManagementEsc(
                  entry?.lane_label || ''
                )}">
            </div>

            <div class="form-group">
              <label for="start-group">
                Gruppe / Kategorie
              </label>

              <input
                id="start-group"
                class="form-control"
                value="${startManagementEsc(
                  entry?.group_label || ''
                )}">
            </div>

            <div class="form-group">
              <label for="start-sequence">
                Reihenfolge
              </label>

              <input
                id="start-sequence"
                type="number"
                min="1"
                step="1"
                class="form-control"
                value="${startManagementEsc(
                  entry?.sequence_number || ''
                )}">
            </div>
          </div>

          <div class="form-group">
            <label for="start-note">
              Notiz
            </label>

            <textarea
              id="start-note"
              class="form-control"
              rows="3">${startManagementEsc(
                entry?.notiz || ''
              )}</textarea>
          </div>
        </details>
      </div>

      <div class="modal-footer">
        <button
          type="button"
          class="btn btn-ghost"
          id="start-form-cancel">
          Abbrechen
        </button>

        <button
          type="submit"
          class="btn btn-primary"
          ${validVersion ? '' : 'disabled'}>
          Speichern
        </button>
      </div>
    </form>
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

  document.body.appendChild(
    overlay
  );

  const close = () =>
    overlay.remove();

  modal
    .querySelector(
      '#start-form-close'
    )
    ?.addEventListener(
      'click',
      close
    );

  modal
    .querySelector(
      '#start-form-cancel'
    )
    ?.addEventListener(
      'click',
      close
    );

  modal
    .querySelector(
      '#start-management-form'
    )
    ?.addEventListener(
      'submit',
      startManagementSpeichern
    );
}


async function startManagementSpeichern(
  event
) {
  event.preventDefault();

  const state =
    window._startManagementState;

  const competition =
    state.competition;

  if (!competition) {
    return;
  }

  const entry = state.entries.find(item =>
    String(item.id) === String(state.editingEntryId)
  );
  if (!entry) {
    toast(
      'Neue Starts können derzeit nicht sicher gespeichert werden.',
      'danger'
    );
    return;
  }

  const version = state.editingEntryVersion;
  if (!startManagementVersionGueltig(version)) {
    toast(
      'Start kann ohne gültigen Versionsstand nicht sicher gespeichert werden. Bitte neu laden.',
      'danger'
    );
    return;
  }

  const discipline =
    document.getElementById(
      'start-discipline'
    )?.value.trim() || '';

  if (!discipline) {
    toast(
      'Bitte eine Disziplin eingeben.',
      'warning'
    );

    return;
  }

  const date =
    document.getElementById(
      'start-date'
    )?.value || '';

  const time =
    document.getElementById(
      'start-time'
    )?.value || '';

  let startsAt =
    null;

  if (date) {
    startsAt =
      new Date(
        date +
        'T' +
        (time || '00:00') +
        ':00'
      ).toISOString();
  }

  const payload = {
    discipline,

    round:
      document.getElementById(
        'start-round'
      )?.value.trim() || null,

    start_date:
      date || null,

    starts_at:
      startsAt,

    start_number:
      document.getElementById(
        'start-number'
      )?.value.trim() || null,

    notiz:
      document.getElementById(
        'start-note'
      )?.value.trim() || null,

    section_label:
      document.getElementById(
        'start-section'
      )?.value.trim() || null,

    heat_label:
      document.getElementById(
        'start-heat'
      )?.value.trim() || null,

    lane_label:
      document.getElementById(
        'start-lane'
      )?.value.trim() || null,

    group_label:
      document.getElementById(
        'start-group'
      )?.value.trim() || null,

    sequence_number:
      Number(
        document.getElementById(
          'start-sequence'
        )?.value || 0
      ) || null,

    updated_at:
      new Date(Math.max(Date.now(), Date.parse(version) + 1)).toISOString()
  };

  try {
    const updateResult =
      await Backend.client
        .from('competition_entries')
        .update(payload)
        .eq('id', entry.id)
        .eq('competition_id', competition.id)
        .eq('updated_at', version)
        .select('id');

    if (updateResult.error) {
      throw updateResult.error;
    }

    if (Array.isArray(updateResult.data) && updateResult.data.length === 0) {
      toast(
        'Start wurde zwischenzeitlich geändert oder ist nicht mehr verfügbar. Bitte neu laden und den Stand prüfen.',
        'danger'
      );
      return;
    }

    if (!Array.isArray(updateResult.data) || updateResult.data.length !== 1) {
      throw new Error('Das Speicherergebnis konnte nicht überprüft werden');
    }

    document.getElementById(
      'start-form-overlay'
    )?.remove();

    await startManagementDatenLaden(
      competition.id
    );

    startManagementRender();

    toast(
      'Start wurde gespeichert.',
      'success'
    );

  } catch (error) {
    console.error(
      '[Start speichern]',
      error
    );

    toast(
      'Speicherstatus unklar: ' +
      (
        error.message ||
        'Unbekannter Fehler'
      ) + '. Bitte vor erneutem Speichern neu laden und den Stand prüfen.',
      'danger'
    );
  }
}


async function startManagementLoeschen(
  entryId
) {
  if (
    !confirm(
      'Diesen Start wirklich löschen?'
    )
  ) {
    return;
  }

  try {
    const result =
      await Backend.client
        .from('competition_entries')
        .delete()
        .eq('id', entryId);

    if (result.error) {
      throw result.error;
    }

    await startManagementDatenLaden(
      window._startManagementState
        .competition.id
    );

    startManagementRender();

    toast(
      'Start wurde gelöscht.',
      'success'
    );

  } catch (error) {
    console.error(
      '[Start löschen]',
      error
    );

    toast(
      'Start konnte nicht gelöscht werden: ' +
      error.message,
      'danger'
    );
  }
}
