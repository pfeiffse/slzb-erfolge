// SLZB-Erfolge v4
// Sportartneutraler Startlistenimport

window._startImportState = {
  sourceText: '',
  sourceType: '',
  sourceEventId: '',
  parsed: [],
  preview: []
};


function startImportEsc(value) {
  if (
    typeof startManagementEsc ===
    'function'
  ) {
    return startManagementEsc(value);
  }

  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}


function startImportNormalize(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\u00df/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}


function startImportHash(value) {
  let hash = 2166136261;

  for (
    const char of
    String(value || '')
  ) {
    hash ^= char.charCodeAt(0);

    hash = Math.imul(
      hash,
      16777619
    );
  }

  return (
    hash >>> 0
  ).toString(36);
}


function startImportCompetition() {
  return (
    window._startManagementState
      ?.competition || null
  );
}


function startImportDateOnly(value) {
  const match =
    String(value || '')
      .match(
        /\b(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})\b/
      );

  if (!match) {
    return '';
  }

  let year =
    Number(match[3]);

  if (year < 100) {
    year += 2000;
  }

  return [
    String(year),
    String(match[2]).padStart(2, '0'),
    String(match[1]).padStart(2, '0')
  ].join('-');
}


function startImportTimeOnly(value) {
  const match =
    String(value || '')
      .match(
        /\b([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?\b/
      );

  if (!match) {
    return '';
  }

  return (
    String(match[1]).padStart(2, '0') +
    ':' +
    match[2]
  );
}


function startImportStartsAt(
  dateValue,
  timeValue
) {
  const date =
    startImportDateOnly(
      dateValue
    ) ||
    String(dateValue || '')
      .match(/^\d{4}-\d{2}-\d{2}$/)
      ? (
          startImportDateOnly(dateValue) ||
          String(dateValue || '')
        )
      : '';

  const time =
    startImportTimeOnly(
      timeValue
    ) ||
    String(timeValue || '')
      .match(/^\d{2}:\d{2}$/)
      ? (
          startImportTimeOnly(timeValue) ||
          String(timeValue || '')
        )
      : '';

  if (!date) {
    return null;
  }

  const parsed =
    new Date(
      date +
      'T' +
      (time || '00:00') +
      ':00'
    );

  return Number.isNaN(
    parsed.getTime()
  )
    ? null
    : parsed.toISOString();
}


function startImportDiscipline(value) {
  const text =
    String(value || '');

  const distance =
    text.match(
      /\b(50|100|200|300|400|500|800|1000|1500|2000|3000|5000|10000)\s*(m|meter)\b/i
    );

  if (distance) {
    return (
      distance[1] +
      ' m'
    );
  }

  const massStart =
    text.match(
      /\bmass\s*start\b/i
    );

  if (massStart) {
    return 'Mass Start';
  }

  const teamSprint =
    text.match(
      /\bteam\s*sprint\b/i
    );

  if (teamSprint) {
    return 'Team Sprint';
  }

  const mixedRelay =
    text.match(
      /\bmixed\s*relay\b|\bmixed\s*staffel\b/i
    );

  if (mixedRelay) {
    return 'Mixed Relay';
  }

  const elimination =
    text.match(
      /\belimination\b/i
    );

  if (elimination) {
    return 'Elimination';
  }

  return '';
}


function startImportLane(value) {
  const text =
    String(value || '');

  if (
    /\b(inner|innen|inside)\b/i
      .test(text)
  ) {
    return 'Innen';
  }

  if (
    /\b(outer|außen|aussen|outside)\b/i
      .test(text)
  ) {
    return 'Außen';
  }

  const lane =
    text.match(
      /\b(?:lane|bahn)\s*[:#-]?\s*(\d+)\b/i
    );

  return lane
    ? 'Bahn ' + lane[1]
    : '';
}


function startImportHeat(value) {
  const text =
    String(value || '');

  const match =
    text.match(
      /\b(pair|paar|heat|lauf|race|kampf)\s*[:#-]?\s*(\d+)\b/i
    );

  if (!match) {
    return '';
  }

  const labels = {
    pair: 'Paar',
    paar: 'Paar',
    heat: 'Lauf',
    lauf: 'Lauf',
    race: 'Rennen',
    kampf: 'Kampf'
  };

  return (
    (
      labels[
        match[1].toLowerCase()
      ] ||
      match[1]
    ) +
    ' ' +
    match[2]
  );
}


function startImportRound(value) {
  const text =
    String(value || '');

  const patterns = [
    ['Finale', /\bfinal(?:e)?\b/i],
    ['Halbfinale', /\bsemi\s*final\b|\bhalbfinale\b/i],
    ['Vorlauf', /\bpreliminar(?:y|ies)\b|\bvorlauf\b/i],
    ['Qualifikation', /\bqualification\b|\bqualifikation\b/i]
  ];

  for (
    const [label, pattern] of
    patterns
  ) {
    if (pattern.test(text)) {
      return label;
    }
  }

  return '';
}


function startImportLooksLikeParticipants(
  text
) {
  const normalized =
    String(text || '')
      .toLowerCase();

  const bestTimes =
    (
      normalized.match(
        /\b(sb|pb|season best|personal best)\b/g
      ) || []
    ).length;

  const startContext =
    /\b(startlist|start list|drawing|drawings|pair|paar|heat|lane|inner|outer)\b/i
      .test(normalized);

  return (
    bestTimes >= 3 &&
    !startContext
  );
}


function startImportExtractName(
  line,
  profiles
) {
  const normalizedLine =
    startImportNormalize(line);

  const matches = [];

  for (const profile of profiles) {
    const variants =
      [
        profile.name,
        [
          profile.vorname,
          profile.nachname
        ].filter(Boolean).join(' '),
        [
          profile.nachname,
          profile.vorname
        ].filter(Boolean).join(' ')
      ]
        .map(startImportNormalize)
        .filter(Boolean);

    const exactVariant =
      variants.find(name =>
        normalizedLine.includes(name)
      );

    if (exactVariant) {
      matches.push({
        profile,
        length:
          exactVariant.length
      });
    }
  }

  matches.sort(
    (a, b) =>
      b.length - a.length
  );

  return matches[0]
    ?.profile?.name || '';
}


function startImportSourceEventId(
  text
) {
  const value =
    String(text || '');

  const urlMatch =
    value.match(
      /speedskatingnews\.info\/events\/(\d+)/i
    );

  if (urlMatch) {
    return urlMatch[1];
  }

  const idMatch =
    value.match(
      /\bevent\s*(?:id)?\s*[:#-]?\s*(\d{3,})\b/i
    );

  return idMatch
    ? idMatch[1]
    : '';
}


function startImportDelimitedRows(
  text
) {
  const lines =
    String(text || '')
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean);

  if (lines.length < 2) {
    return [];
  }

  const first =
    lines[0];

  let delimiter = null;

  if (first.includes('\t')) {
    delimiter = '\t';
  } else if (first.includes(';')) {
    delimiter = ';';
  } else if (
    (
      first.match(/,/g) || []
    ).length >= 2
  ) {
    delimiter = ',';
  }

  if (!delimiter) {
    return [];
  }

  const headers =
    first
      .split(delimiter)
      .map(startImportNormalize);

  const findHeader =
    (...names) =>
      headers.findIndex(header =>
        names.some(name =>
          header ===
          startImportNormalize(name)
        )
      );

  const indexes = {
    name:
      findHeader(
        'name',
        'athlete',
        'athlet',
        'person',
        'teilnehmer'
      ),

    discipline:
      findHeader(
        'discipline',
        'disziplin',
        'distance',
        'strecke',
        'event'
      ),

    date:
      findHeader(
        'date',
        'datum'
      ),

    time:
      findHeader(
        'time',
        'uhrzeit',
        'startzeit'
      ),

    round:
      findHeader(
        'round',
        'runde',
        'phase'
      ),

    heat:
      findHeader(
        'heat',
        'lauf',
        'pair',
        'paar',
        'race'
      ),

    lane:
      findHeader(
        'lane',
        'bahn',
        'position'
      ),

    number:
      findHeader(
        'start number',
        'startnummer',
        'bib',
        'nummer'
      )
  };

  if (
    indexes.name < 0 ||
    indexes.discipline < 0
  ) {
    return [];
  }

  return lines
    .slice(1)
    .map((line, index) => {
      const cols =
        line
          .split(delimiter)
          .map(value =>
            value.trim()
          );

      return {
        athleteName:
          cols[indexes.name] || '',

        discipline:
          cols[indexes.discipline] || '',

        date:
          indexes.date >= 0
            ? cols[indexes.date] || ''
            : '',

        time:
          indexes.time >= 0
            ? cols[indexes.time] || ''
            : '',

        round:
          indexes.round >= 0
            ? cols[indexes.round] || ''
            : '',

        heatLabel:
          indexes.heat >= 0
            ? cols[indexes.heat] || ''
            : '',

        laneLabel:
          indexes.lane >= 0
            ? cols[indexes.lane] || ''
            : '',

        startNumber:
          indexes.number >= 0
            ? cols[indexes.number] || ''
            : '',

        raw:
          line,

        sourceRow:
          index + 2
      };
    })
    .filter(row =>
      row.athleteName &&
      row.discipline
    );
}


function startImportSpeedSkatingRows(
  text,
  profiles
) {
  if (
    startImportLooksLikeParticipants(
      text
    )
  ) {
    throw new Error(
      'Die eingefügten Daten sehen nach einer Teilnehmer-/Bestzeitenliste aus. ' +
      'SB- und PB-Werte sind keine bestätigten Starts.'
    );
  }

  const lines =
    String(text || '')
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean);

  const rows = [];

  let currentDiscipline = '';
  let currentRound = '';
  let currentHeat = '';
  let currentDate = '';
  let currentTime = '';

  for (
    let index = 0;
    index < lines.length;
    index++
  ) {
    const line =
      lines[index];

    const discipline =
      startImportDiscipline(line);

    if (discipline) {
      currentDiscipline =
        discipline;
    }

    const round =
      startImportRound(line);

    if (round) {
      currentRound =
        round;
    }

    const heat =
      startImportHeat(line);

    if (heat) {
      currentHeat =
        heat;
    }

    const date =
      startImportDateOnly(line);

    if (date) {
      currentDate =
        date;
    }

    const time =
      startImportTimeOnly(line);

    if (time) {
      currentTime =
        time;
    }

    const athleteName =
      startImportExtractName(
        line,
        profiles
      );

    if (!athleteName) {
      continue;
    }

    const context =
      [
        lines[index - 2] || '',
        lines[index - 1] || '',
        line,
        lines[index + 1] || '',
        lines[index + 2] || ''
      ].join(' | ');

    const rowDiscipline =
      startImportDiscipline(context) ||
      currentDiscipline;

    const rowHeat =
      startImportHeat(context) ||
      currentHeat;

    const rowLane =
      startImportLane(context);

    const rowTime =
      startImportTimeOnly(context) ||
      currentTime;

    if (!rowDiscipline) {
      continue;
    }

    /*
     * Ohne Startkontext keinen Import aus freiem Text.
     */
    if (
      !rowHeat &&
      !rowLane &&
      !rowTime &&
      !/\bstartlist|drawing|drawings\b/i
        .test(text)
    ) {
      continue;
    }

    rows.push({
      athleteName,
      discipline:
        rowDiscipline,

      date:
        currentDate,

      time:
        rowTime,

      round:
        startImportRound(context) ||
        currentRound,

      heatLabel:
        rowHeat,

      laneLabel:
        rowLane,

      startNumber:
        '',

      raw:
        context,

      sourceRow:
        index + 1
    });
  }

  const unique =
    new Map();

  for (const row of rows) {
    const key =
      [
        startImportNormalize(
          row.athleteName
        ),
        startImportNormalize(
          row.discipline
        ),
        row.date,
        row.time,
        startImportNormalize(
          row.heatLabel
        ),
        startImportNormalize(
          row.laneLabel
        )
      ].join('|');

    if (!unique.has(key)) {
      unique.set(
        key,
        row
      );
    }
  }

  return [...unique.values()];
}


function startImportProfiles() {
  const state =
    window._startManagementState ||
    {};

  const participantProfiles =
    (state.participants || [])
      .map(item =>
        item.profile
      )
      .filter(Boolean);

  const allProfiles =
    state.profiles || [];

  const byId =
    new Map();

  for (
    const profile of
    [
      ...participantProfiles,
      ...allProfiles
    ]
  ) {
    byId.set(
      String(profile.id),
      profile
    );
  }

  return {
    participantProfiles,
    allProfiles:
      [...byId.values()]
  };
}


function startImportMatchProfile(
  athleteName
) {
  const {
    participantProfiles,
    allProfiles
  } = startImportProfiles();

  const target =
    startImportNormalize(
      athleteName
    );

  const score =
    profile => {
      const names =
        [
          profile.name,
          [
            profile.vorname,
            profile.nachname
          ].filter(Boolean).join(' '),
          [
            profile.nachname,
            profile.vorname
          ].filter(Boolean).join(' ')
        ]
          .map(startImportNormalize)
          .filter(Boolean);

      if (names.includes(target)) {
        return 100;
      }

      if (
        names.some(name =>
          name.includes(target) ||
          target.includes(name)
        )
      ) {
        return 60;
      }

      const targetParts =
        new Set(
          target.split(' ')
        );

      const overlap =
        Math.max(
          0,
          ...names.map(name =>
            name
              .split(' ')
              .filter(part =>
                targetParts.has(part)
              )
              .length
          )
        );

      return overlap >= 2
        ? 40
        : 0;
    };

  const rank =
    profiles =>
      profiles
        .map(profile => ({
          profile,
          score:
            score(profile)
        }))
        .filter(item =>
          item.score > 0
        )
        .sort(
          (a, b) =>
            b.score - a.score
        );

  const participantMatches =
    rank(
      participantProfiles
    );

  if (
    participantMatches[0]?.score === 100 &&
    (
      !participantMatches[1] ||
      participantMatches[0].score >
      participantMatches[1].score
    )
  ) {
    return {
      status: 'secure',
      profile:
        participantMatches[0]
          .profile,

      candidates:
        participantMatches
    };
  }

  if (participantMatches.length) {
    return {
      status: 'review',
      profile:
        participantMatches[0]
          .profile,

      candidates:
        participantMatches
    };
  }

  const allMatches =
    rank(
      allProfiles
    );

  if (
    allMatches[0]?.score === 100 &&
    (
      !allMatches[1] ||
      allMatches[0].score >
      allMatches[1].score
    )
  ) {
    return {
      status: 'review',
      profile:
        allMatches[0].profile,

      candidates:
        allMatches,

      outsideCompetition:
        true
    };
  }

  return {
    status:
      allMatches.length
        ? 'review'
        : 'none',

    profile:
      allMatches[0]
        ?.profile || null,

    candidates:
      allMatches
  };
}


function startImportSourceKey(
  row,
  eventId
) {
  const raw =
    [
      eventId || '',
      row.athleteName || '',
      row.discipline || '',
      row.date || '',
      row.time || '',
      row.round || '',
      row.heatLabel || '',
      row.laneLabel || '',
      row.startNumber || ''
    ].join('|');

  return (
    'ssn-' +
    startImportHash(raw)
  );
}


function startImportExistingStatus(
  item
) {
  const entries =
    window._startManagementState
      ?.entries || [];


  /*
   * Zuerst stabilen source_key verwenden.
   */
  let existing =
    entries.find(entry =>
      entry.source_type ===
        item.sourceType &&
      entry.source_key ===
        item.sourceKey
    );


  /*
   * Fallback:
   * Person + Disziplin + Wettkampftag.
   *
   * Dadurch können auch bestehende Datensätze
   * aktualisiert werden, deren source_key sich wegen
   * nachträglich ergänzter Details verändert hat.
   */
  if (!existing) {

    existing =
      entries.find(entry => {

        const profileIds =
          [
            entry.athlete_profile_id,
            ...(
              entry.entry_participants ||
              []
            ).map(link =>
              link.athlete_profile_id
            )
          ]
            .filter(Boolean)
            .map(String);


        const sameProfile =
          item.profile?.id &&
          profileIds.includes(
            String(item.profile.id)
          );


        const sameDiscipline =
          startImportNormalize(
            entry.discipline
          ) ===
          startImportNormalize(
            item.discipline
          );


        const existingDate =
          String(
            entry.start_date ||
            ''
          );


        const incomingDate =
          String(
            item.date ||
            ''
          );


        return (
          sameProfile &&
          sameDiscipline &&
          (
            !existingDate ||
            !incomingDate ||
            existingDate ===
              incomingDate
          )
        );
      });
  }


  if (!existing) {
    return {
      status:
        'new',

      entry:
        null,

      changes:
        []
    };
  }


  const comparison =
    startImportExistingComparison(
      existing,
      item
    );


  return {
    status:
      comparison.status,

    entry:
      existing,

    changes:
      comparison.changes
  };
}

function startImportBuildPreview(
  rows,
  sourceType,
  sourceEventId
) {
  return rows.map(
    (row, index) => {
      const match =
        startImportMatchProfile(
          row.athleteName
        );

      const sourceKey =
        startImportSourceKey(
          row,
          sourceEventId
        );

      const item = {
        index,
        selected:
          match.status === 'secure',

        athleteName:
          row.athleteName,

        discipline:
          row.discipline,

        round:
          row.round || '',

        startsAt:
          startImportStartsAtSafe(
          row.date,
          row.time
        ),

        date:
          row.date || '',

        time:
          row.time || '',

        heatLabel:
          row.heatLabel || '',

        laneLabel:
          row.laneLabel || '',

        startNumber:
          row.startNumber || '',

        sourceType,
        sourceEventId,
        sourceKey,

        sourceData: {
          raw:
            row.raw || '',

          sourceRow:
            row.sourceRow || null,

          original:
            row
        },

        matchStatus:
          match.status,

        profile:
          match.profile,

        candidates:
          match.candidates || [],

        outsideCompetition:
          Boolean(
            match.outsideCompetition
          )
      };

      const existing =
        startImportExistingStatus(
          item
        );

      item.existingStatus =
        existing.status;

      item.existingEntry =
        existing.entry;

      item.changes =
        existing.changes || [];

      if (
        item.existingStatus ===
        'changed'
      ) {
        item.selected = true;
      }

      if (
        item.existingStatus ===
        'duplicate'
      ) {
        item.selected = false;
      }

      return item;
    }
  );
}


function startImportStatusInfo(
  item
) {
  if (
    item.existingStatus ===
    'changed'
  ) {
    return {
      label:
        'Geändert',

      color:
        '#b54708'
    };
  }

  if (
    item.existingStatus ===
    'duplicate'
  ) {
    return {
      label:
        'Bereits vorhanden',

      color:
        '#667085'
    };
  }

  if (
    item.matchStatus ===
    'secure'
  ) {
    return {
      label:
        'Sicher erkannt',

      color:
        '#177245'
    };
  }

  if (
    item.matchStatus ===
    'review'
  ) {
    return {
      label:
        item.outsideCompetition
          ? 'Profil nicht im Team'
          : 'Zuordnung prüfen',

      color:
        '#9a6700'
    };
  }

  return {
    label:
      'Kein Profil',

    color:
      '#b42318'
  };
}

function startImportChangesHtml(
  item
) {
  const changes =
    item.changes || [];

  if (
    item.existingStatus !==
      'changed' ||
    !changes.length
  ) {
    return '';
  }

  return (
    '<div style="' +
      'margin-top:8px;' +
      'padding:8px 10px;' +
      'border-radius:7px;' +
      'background:#fff7ed;' +
      'color:#9a3412;' +
      'font-size:.78rem">' +

      changes.map(change =>
        '<div>' +
          '<strong>' +
            startImportEsc(
              change.label
            ) +
          ':</strong> ' +

          startImportEsc(
            change.oldValue ||
            '—'
          ) +

          ' → ' +

          startImportEsc(
            change.newValue ||
            '—'
          ) +
        '</div>'
      ).join('') +

    '</div>'
  );
}


function startImportPreviewHtml() {
  const preview =
    window._startImportState
      .preview || [];

  if (!preview.length) {
    return `
      <div
        class="alert alert-warning">
        Keine importierbaren Starts erkannt.
      </div>
    `;
  }

  return `
    <div
      style="
        display:grid;
        gap:8px">

      ${preview.map(item => {
        const status =
          startImportStatusInfo(
            item
          );

        return `
          <label
            style="
              display:grid;
              grid-template-columns:
                auto minmax(0,1fr) auto;
              gap:10px;
              align-items:start;
              padding:11px;
              border:
                1px solid var(--slzb-border);
              border-radius:9px">

            <input
              type="checkbox"
              class="start-import-select"
              data-index="${item.index}"
              ${item.selected
                ? 'checked'
                : ''
              }
              ${(
                  item.existingStatus ===
                    'duplicate' ||
                  item.matchStatus ===
                    'none'
                )
                  ? 'disabled'
                  : ''
              }>

            <div style="min-width:0">
              <strong>
                ${startImportEsc(
                  item.athleteName
                )}
              </strong>

              <div
                style="
                  margin-top:3px;
                  font-size:.86rem">
                ${startImportEsc(
                  item.discipline
                )}

                ${item.round
                  ? ' · ' +
                    startImportEsc(
                      item.round
                    )
                  : ''
                }
              </div>

              <div
                class="text-xs text-muted"
                style="margin-top:3px">

                ${[
                  item.date,
                  item.time,
                  item.heatLabel,
                  item.laneLabel,
                  item.startNumber
                    ? 'Startnr. ' +
                      item.startNumber
                    : ''
                ]
                  .filter(Boolean)
                  .map(startImportEsc)
                  .join(' · ') ||
                  'Zeit und Detailzuordnung offen'
                }
              </div>

              <div
                class="text-xs"
                style="margin-top:5px">
                Profil:
                <strong>
                  ${startImportEsc(
                    item.profile?.name ||
                    'nicht zugeordnet'
                  )}
                </strong>
              </div>
            </div>

            ${startImportChangesHtml(item)}

            <span
              style="
                padding:3px 8px;
                border-radius:999px;
                background:${status.color}18;
                color:${status.color};
                font-size:.72rem;
                font-weight:800">
              ${startImportEsc(
                status.label
              )}
            </span>
          </label>
        `;
      }).join('')}
    </div>
  `;
}


function startImportPreviewRender() {
  const target =
    document.getElementById(
      'start-import-preview'
    );

  if (target) {
    target.innerHTML =
      startImportPreviewHtml();
  }

  const saveButton =
    document.getElementById(
      'start-import-save'
    );

  if (saveButton) {
    saveButton.disabled =
      !window._startImportState
        .preview
        .some(item =>
          item.selected &&
          item.profile?.id &&
          item.existingStatus !==
            'duplicate'
        );
  }
}


async function startImportAnalyze() {
  const text =
    document.getElementById(
      'start-import-text'
    )?.value || '';

  if (!text.trim()) {
    toast(
      'Bitte Startlistendaten einfügen.',
      'warning'
    );

    return;
  }

  const {
    participantProfiles,
    allProfiles
  } = startImportProfiles();

  const profiles =
    participantProfiles.length
      ? participantProfiles
      : allProfiles;

  let rows =
    startImportDelimitedRows(
      text
    );

  let sourceType =
    rows.length
      ? 'generic_text'
      : 'speedskatingnews';

  if (!rows.length) {
    rows =
      startImportSpeedSkatingRows(
        text,
        profiles
      );
  }

  if (!rows.length) {
    throw new Error(
      'Keine Startlisteneinträge erkannt. ' +
      'Bitte eine echte Startlist-/Drawings-Ansicht und keine reine Participants-Tabelle einfügen.'
    );
  }

  const sourceEventId =
    startImportSourceEventId(
      text
    );

  window._startImportState
    .sourceText =
      text;

  window._startImportState
    .sourceType =
      sourceType;

  window._startImportState
    .sourceEventId =
      sourceEventId;

  window._startImportState
    .parsed =
      rows;

  window._startImportState
    .preview =
      startImportBuildPreview(
        rows,
        sourceType,
        sourceEventId
      );

  const sourceLabel =
    document.getElementById(
      'start-import-source-label'
    );

  if (sourceLabel) {
    sourceLabel.textContent =
      sourceType ===
        'speedskatingnews'
          ? 'SpeedSkatingNews'
          : 'Tabellen-/Textimport';
  }

  startImportPreviewRender();
}


async function startImportFileRead(
  file
) {
  if (!file) {
    return;
  }

  const text =
    await file.text();

  const textarea =
    document.getElementById(
      'start-import-text'
    );

  if (textarea) {
    textarea.value =
      text;
  }

  await startImportAnalyze();
}


async function startImportSave() {
  toast(
    'Startimport ist bis zu einem atomaren Serverpfad vorübergehend gesperrt.',
    'warning'
  );
  return;

  const competition =
    startImportCompetition();

  if (!competition) {
    toast(
      'Keine Veranstaltung ausgewählt.',
      'warning'
    );

    return;
  }

  document
    .querySelectorAll(
      '.start-import-select'
    )
    .forEach(input => {
      const item =
        window._startImportState
          .preview[
            Number(
              input.dataset.index
            )
          ];

      if (item) {
        item.selected =
          input.checked;
      }
    });

  const selected =
    window._startImportState
      .preview
      .filter(item =>
        item.selected &&
        item.profile?.id &&
        item.existingStatus !==
          'duplicate'
      );

  if (!selected.length) {
    toast(
      'Keine importierbaren Starts ausgewählt.',
      'warning'
    );

    return;
  }

  let imported = 0;
  let createdCount = 0;
  let updatedCount = 0;
  const errors = [];

  for (const item of selected) {
    try {
      const payload = {
        competition_id:
          competition.id,

        athlete_profile_id:
          item.profile.id,

        discipline:
          item.discipline,

        round:
          item.round || null,
        start_date:
          item.date || null,


        starts_at:
          item.startsAt,

        start_number:
          item.startNumber || null,

        status:
          'geplant',

        notiz:
          null,

        entry_type:
          'individual',

        section_label:
          null,

        heat_label:
          item.heatLabel || null,

        lane_label:
          item.laneLabel || null,

        group_label:
          null,

        sequence_number:
      startImportSequenceNumber(
        item.heatLabel
      ),

        source_type:
          item.sourceType,

        source_event_id:
          item.sourceEventId || null,

        source_external_id:
          null,

        source_key:
          item.sourceKey,

        source_data:
          item.sourceData,

        imported_at:
          new Date().toISOString(),

        updated_at:
          new Date().toISOString(),

        created_by:
          Auth.id()
      };

      if (
        item.existingStatus === 'changed' &&
        item.existingEntry?.id
      ) {
        const updatePayload =
          startImportUpdatePayload(
            item
          );

        const updateResult =
          await Backend.client
            .from('competition_entries')
            .update(updatePayload)
            .eq(
              'id',
              item.existingEntry.id
            )
            .select('id')
            .single();

        if (updateResult.error) {
          throw updateResult.error;
        }

        console.info(
          '[Startimport] Aktualisiert:',
          item.athleteName,
          item.changes
        );

        imported++;
        updatedCount++;

        continue;
      }

      const existingResult =
        await Backend.client
          .from('competition_entries')
          .select('id')
          .eq(
            'competition_id',
            competition.id
          )
          .eq(
            'source_type',
            item.sourceType
          )
          .eq(
            'source_key',
            item.sourceKey
          )
          .maybeSingle();

      if (existingResult.error) {
        throw existingResult.error;
      }

      if (existingResult.data?.id) {
        item.existingStatus =
          'duplicate';

        item.selected =
          false;

        console.info(
          '[Startimport] Bereits vorhanden:',
          item.athleteName
        );

        continue;
      }

      const entryResult =
        await Backend.client
          .from('competition_entries')
          .insert([payload])
          .select('id')
          .single();

      if (entryResult.error) {
        if (
          String(
            entryResult.error.code || ''
          ) === '23505'
        ) {
          item.existingStatus =
            'duplicate';

          item.selected =
            false;

          continue;
        }

        throw entryResult.error;
      }

      const entry =
        entryResult.data;

      if (!entry?.id) {
        throw Error(
          'Gespeicherter Start besitzt keine ID.'
        );
      }

      const participantResult =
        await Backend.client
          .from(
            'competition_entry_participants'
          )
          .insert([{
            entry_id:
              entry.id,

            athlete_profile_id:
              item.profile.id,

            participant_role:
              'Athlet',

            position:
              1,

            is_reserve:
              false,

            created_by:
              Auth.id()
          }]);

      if (participantResult.error) {
        const rollback =
          await Backend.client
            .from('competition_entries')
            .delete()
            .eq(
              'id',
              entry.id
            );

        if (rollback.error) {
          console.error(
            '[Startimport Rollback]',
            rollback.error
          );
        }

        throw participantResult.error;
      }

      console.info(
        '[Startimport] Gespeichert:',
        {
          entryId:
            entry.id,

          athlete:
            item.athleteName,

          sourceKey:
            item.sourceKey
        }
      );

      imported++;
      createdCount++;

    } catch (error) {
      errors.push(
        item.athleteName +
        ': ' +
        (
          error.message ||
          String(error)
        )
      );
    }
  }

  if (imported) {
    await startManagementDatenLaden(
      competition.id
    );

    startManagementRender();
  }

  if (!errors.length) {
    document.getElementById(
      'start-import-overlay'
    )?.remove();

    const successParts = [];

    if(createdCount){
      successParts.push(
        createdCount+' neu'
      );
    }

    if(updatedCount){
      successParts.push(
        updatedCount+' aktualisiert'
      );
    }

    toast(
      successParts.join(' · ')+'.',
      'success'
    );

    return;
  }

  toast(
    imported +
    ' Starts importiert, ' +
    errors.length +
    ' Fehler. Details in der Konsole.',
    imported
      ? 'warning'
      : 'danger'
  );

  console.error(
    '[Startimport]',
    errors
  );
}


function startImportOeffnen() {
  toast(
    'Startimport ist bis zu einem atomaren Serverpfad vorübergehend gesperrt.',
    'warning'
  );
  return;

  const competition =
    startImportCompetition();

  if (!competition) {
    toast(
      'Keine Veranstaltung ausgewählt.',
      'warning'
    );

    return;
  }

  window._startImportState = {
    sourceText: '',
    sourceType: '',
    sourceEventId: '',
    parsed: [],
    preview: []
  };

  document.getElementById(
    'start-import-overlay'
  )?.remove();

  const overlay =
    document.createElement('div');

  overlay.id =
    'start-import-overlay';

  overlay.className =
    'modal-overlay active';

  const modal =
    document.createElement('div');

  modal.className =
    'modal modal-xl';

  modal.style.maxWidth =
    '960px';

  modal.style.width =
    'min(960px,96vw)';

  modal.style.maxHeight =
    '94vh';

  modal.style.overflow =
    'auto';

  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <div class="text-xs text-muted">
          Startlistenimport
        </div>

        <h2 style="margin:3px 0 0">
          ${startImportEsc(
            competition.name
          )}
        </h2>
      </div>

      <button
        type="button"
        class="btn btn-ghost"
        id="start-import-close">
        Schließen
      </button>
    </div>

    <div class="modal-body">
      <div class="alert alert-info">
        Füge eine echte Startlist-/Drawings-Ansicht
        oder eine Tabelle mit mindestens
        <strong>Name</strong> und
        <strong>Disziplin</strong> ein.
        Participants-, SB- und PB-Übersichten werden
        nicht als bestätigte Starts importiert.
      </div>

      <div class="form-group">
        <label for="start-import-text">
          Startlistendaten
        </label>

        <textarea
          id="start-import-text"
          class="form-control"
          rows="12"
          placeholder="Text aus SpeedSkatingNews einfügen oder Datei auswählen …"></textarea>
      </div>

      <div
        style="
          display:flex;
          gap:8px;
          flex-wrap:wrap;
          align-items:center;
          margin-bottom:16px">

        <button
          type="button"
          class="btn btn-primary"
          id="start-import-analyze">
          Analysieren
        </button>

        <label
          class="btn btn-outline"
          style="cursor:pointer">
          Datei auswählen

          <input
            id="start-import-file"
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/plain,text/csv"
            hidden>
        </label>

        <span class="text-sm text-muted">
          Erkannte Quelle:
          <strong id="start-import-source-label">
            noch nicht analysiert
          </strong>
        </span>
      </div>

      <div id="start-import-preview"></div>
    </div>

    <div class="modal-footer">
      <button
        type="button"
        class="btn btn-ghost"
        id="start-import-cancel">
        Abbrechen
      </button>

      <button
        type="button"
        class="btn btn-primary"
        id="start-import-save"
        disabled>
        Ausgewählte Starts importieren
      </button>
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

  const close =
    () => overlay.remove();

  modal
    .querySelector(
      '#start-import-close'
    )
    ?.addEventListener(
      'click',
      close
    );

  modal
    .querySelector(
      '#start-import-cancel'
    )
    ?.addEventListener(
      'click',
      close
    );

  modal
    .querySelector(
      '#start-import-analyze'
    )
    ?.addEventListener(
      'click',
      async () => {
        try {
          await startImportAnalyze();
        } catch (error) {
          toast(
            error.message,
            'warning'
          );
        }
      }
    );

  modal
    .querySelector(
      '#start-import-file'
    )
    ?.addEventListener(
      'change',
      async event => {
        try {
          await startImportFileRead(
            event.target.files?.[0]
          );
        } catch (error) {
          toast(
            error.message,
            'warning'
          );
        }
      }
    );

  modal
    .querySelector(
      '#start-import-save'
    )
    ?.addEventListener(
      'click',
      startImportSave
    );

  modal.addEventListener(
    'change',
    event => {
      if (
        event.target.matches(
          '.start-import-select'
        )
      ) {
        const item =
          window._startImportState
            .preview[
              Number(
                event.target.dataset.index
              )
            ];

        if (item) {
          item.selected =
            event.target.checked;
        }

        startImportPreviewRender();
      }
    }
  );
}


function startImportSequenceNumber(
  value
) {
  const text =
    String(value || '')
      .trim();

  if (!text) {
    return null;
  }

  const match =
    text.match(
      /\b(\d+)\b/
    );

  if (!match) {
    return null;
  }

  const number =
    Number(match[1]);

  return Number.isInteger(number) &&
    number > 0
      ? number
      : null;
}


function startImportStartsAtSafe(
  dateValue,
  timeValue
) {
  const date =
    String(dateValue || '')
      .trim();

  const time =
    String(timeValue || '')
      .trim();

  /*
   * Keine bekannte Uhrzeit:
   * kein künstliches 00:00 erzeugen.
   */
  if (!date || !time) {
    return null;
  }

  return startImportStartsAt(
    date,
    time
  );
}


function startImportComparableValue(
  value
) {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  return String(value)
    .trim();
}


function startImportExistingChanges(
  existing,
  item
) {
  if (
    !existing ||
    !item
  ) {
    return [];
  }

  const incomingSequence =
    startImportSequenceNumber(
      item.heatLabel
    );


  const fields = [
    {
      key:
        'start_date',

      label:
        'Datum',

      oldValue:
        existing.start_date,

      newValue:
        item.date
    },

    {
      key:
        'starts_at',

      label:
        'Startzeit',

      oldValue:
        existing.starts_at,

      newValue:
        item.startsAt
    },

    {
      key:
        'round',

      label:
        'Runde',

      oldValue:
        existing.round,

      newValue:
        item.round
    },

    {
      key:
        'heat_label',

      label:
        'Paar / Lauf',

      oldValue:
        existing.heat_label,

      newValue:
        item.heatLabel
    },

    {
      key:
        'lane_label',

      label:
        'Bahn',

      oldValue:
        existing.lane_label,

      newValue:
        item.laneLabel
    },

    {
      key:
        'start_number',

      label:
        'Startnummer',

      oldValue:
        existing.start_number,

      newValue:
        item.startNumber
    },

    {
      key:
        'group_label',

      label:
        'Gruppe',

      oldValue:
        existing.group_label,

      newValue:
        item.groupLabel
    },

    {
      key:
        'sequence_number',

      label:
        'Reihenfolge',

      oldValue:
        existing.sequence_number,

      newValue:
        incomingSequence
    }
  ];


  return fields
    .filter(field => {

      const oldValue =
        startImportComparableValue(
          field.oldValue
        );

      const newValue =
        startImportComparableValue(
          field.newValue
        );


      /*
       * Leere Werte des Imports überschreiben zunächst
       * keine bestehenden Informationen.
       *
       * Beispiel:
       * Eine spätere Datei ohne Bahnangabe darf eine
       * bereits bekannte Bahn nicht löschen.
       */
      if (
        newValue === ''
      ) {
        return false;
      }


      return (
        oldValue !==
        newValue
      );
    })
    .map(field => ({
      key:
        field.key,

      label:
        field.label,

      oldValue:
        startImportComparableValue(
          field.oldValue
        ),

      newValue:
        startImportComparableValue(
          field.newValue
        )
    }));
}


function startImportExistingComparison(
  existing,
  item
) {
  const changes =
    startImportExistingChanges(
      existing,
      item
    );


  return {
    changed:
      changes.length > 0,

    changes:
      changes,

    status:
      changes.length
        ? 'changed'
        : 'duplicate'
  };
}


function startImportUpdatePayload(
  item
) {
  const payload = {
    updated_at:
      new Date().toISOString(),

    imported_at:
      new Date().toISOString()
  };


  /*
   * Nur tatsächlich vorhandene Importwerte
   * in das UPDATE übernehmen.
   */

  if (item.date) {
    payload.start_date =
      item.date;
  }


  if (item.startsAt) {
    payload.starts_at =
      item.startsAt;
  }


  if (item.round) {
    payload.round =
      item.round;
  }


  if (item.heatLabel) {
    payload.heat_label =
      item.heatLabel;
  }


  if (item.laneLabel) {
    payload.lane_label =
      item.laneLabel;
  }


  if (item.startNumber) {
    payload.start_number =
      item.startNumber;
  }


  if (item.groupLabel) {
    payload.group_label =
      item.groupLabel;
  }


  const sequenceNumber =
    startImportSequenceNumber(
      item.heatLabel
    );


  if (sequenceNumber) {
    payload.sequence_number =
      sequenceNumber;
  }


  if (item.sourceEventId) {
    payload.source_event_id =
      item.sourceEventId;
  }


  /*
   * Quelldaten dürfen aktualisiert werden.
   */
  if (item.sourceData) {
    payload.source_data =
      item.sourceData;
  }


  return payload;
}


function startImportUpdatePayload(
  item
) {
  const payload = {
    updated_at:
      new Date().toISOString(),

    imported_at:
      new Date().toISOString()
  };


  /*
   * Nur tatsächlich vorhandene Importwerte
   * in das UPDATE übernehmen.
   */

  if (item.date) {
    payload.start_date =
      item.date;
  }


  if (item.startsAt) {
    payload.starts_at =
      item.startsAt;
  }


  if (item.round) {
    payload.round =
      item.round;
  }


  if (item.heatLabel) {
    payload.heat_label =
      item.heatLabel;
  }


  if (item.laneLabel) {
    payload.lane_label =
      item.laneLabel;
  }


  if (item.startNumber) {
    payload.start_number =
      item.startNumber;
  }


  if (item.groupLabel) {
    payload.group_label =
      item.groupLabel;
  }


  const sequenceNumber =
    startImportSequenceNumber(
      item.heatLabel
    );


  if (sequenceNumber) {
    payload.sequence_number =
      sequenceNumber;
  }


  if (item.sourceEventId) {
    payload.source_event_id =
      item.sourceEventId;
  }


  /*
   * Quelldaten dürfen aktualisiert werden.
   */
  if (item.sourceData) {
    payload.source_data =
      item.sourceData;
  }


  return payload;
}
