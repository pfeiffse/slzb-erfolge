// ============================================================
// SLZB-Erfolge v4 - Ergebnisprotokoll-Import
// Stufe 1: lokale Dateianalyse, keine Speicherung
// ============================================================

window._resultImportState = {
  competitionId: null,
  file: null,
  format: null,
  parsed: null
};


function resultImportReset() {
  window._resultImportState = {
    competitionId: null,
    file: null,
    format: null,
    parsed: null
  };
}


function resultImportFormatErkennen(file) {
  const name = String(file?.name || '').toLowerCase();

  const extension = name.includes('.')
    ? name.split('.').pop()
    : '';

  const labels = {
    lef: 'LENEX',
    lxf: 'LENEX',
    xml: 'XML / m\u00f6gliches LENEX',
    dsv: 'DSV',
    dsv8: 'DSV8',
    csv: 'CSV',
    xlsx: 'Excel',
    xls: 'Excel',
    pdf: 'PDF'
  };

  return {
    extension,
    label: labels[extension] || 'Unbekanntes Format'
  };
}


async function resultImportLenexTextLesen(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  const isZip =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4B &&
    (
      bytes[2] === 0x03 ||
      bytes[2] === 0x05 ||
      bytes[2] === 0x07
    );

  if (!isZip) {
    const text =
      new TextDecoder('utf-8')
        .decode(bytes)
        .replace(/^\uFEFF/, '');

    return {
      text,
      container: 'xml',
      entryName: file.name,
      entries: []
    };
  }

  if (typeof JSZip === 'undefined') {
    throw new Error(
      'Die LXF-Datei ist komprimiert, aber JSZip wurde nicht geladen.'
    );
  }

  const zip = await JSZip.loadAsync(buffer);

  const entries =
    Object.values(zip.files)
      .filter(entry => !entry.dir);

  if (!entries.length) {
    throw new Error(
      'Der LXF-Container enth?lt keine Datei.'
    );
  }

  const lenexEntry =
    entries.find(entry =>
      /\.lef$/i.test(entry.name)
    ) ||
    entries.find(entry =>
      /\.(xml|lxf)$/i.test(entry.name)
    );

  if (!lenexEntry) {
    throw new Error(
      'Im LXF-Container wurde keine LEF- oder XML-Datei gefunden.'
    );
  }

  const text =
    await lenexEntry.async('string');

  return {
    text: text.replace(/^\uFEFF/, ''),
    container: 'zip',
    entryName: lenexEntry.name,
    entries: entries.map(entry => entry.name)
  };
}


function resultImportXmlAnalysieren(text) {
  const parser = new DOMParser();
  const xml = parser.parseFromString(text, 'application/xml');

  const parseError = xml.querySelector('parsererror');

  if (parseError) {
    throw new Error(
      'XML konnte nicht gelesen werden: ' +
      parseError.textContent
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 250)
    );
  }

  const root = xml.documentElement;

  if (!root) {
    throw new Error('Kein XML-Wurzelelement gefunden.');
  }

  const counts = new Map();

  for (const el of xml.getElementsByTagName('*')) {
    const name = String(el.tagName || '').toUpperCase();

    counts.set(
      name,
      (counts.get(name) || 0) + 1
    );
  }

  const overview = [...counts.entries()]
    .sort((a, b) => b[1] - a[1]);

  const rootName =
    String(root.tagName || '');

  const likelyLenex =
    rootName.toUpperCase() === 'LENEX' ||
    counts.has('LENEX') ||
    (
      counts.has('MEETS') &&
      (
        counts.has('ATHLETES') ||
        counts.has('CLUBS') ||
        counts.has('RESULTS')
      )
    );

  return {
    xml,
    overview,
    rootName,
    likelyLenex,
    totalElements:
      overview.reduce((sum, x) => sum + x[1], 0)
  };
}


function resultImportStatus(text, type = 'info') {
  const el =
    document.getElementById('result-import-status');

  if (!el) return;

  el.className =
    'alert alert-' +
    (
      type === 'error'
        ? 'danger'
        : type === 'success'
          ? 'success'
          : 'info'
    );

  el.textContent = text || '';
  el.style.display = text ? 'block' : 'none';
}


function resultImportMatchByAthleteId(
  athleteId
) {
  return window._resultImportState
    ?.matching
    ?.matches
    ?.find(match =>
      String(match.athlete?.athleteId) ===
      String(athleteId)
    ) || null;
}


function resultImportAliasErgaenzen(
  aliases,
  alias
) {
  const values =
    Array.isArray(aliases)
      ? [...aliases]
      : [];

  const normalizedAlias =
    String(alias || '').trim();

  if (!normalizedAlias) {
    return values;
  }

  const exists =
    values.some(value =>
      String(value || '')
        .trim()
        .toLowerCase() ===
      normalizedAlias.toLowerCase()
    );

  if (!exists) {
    values.push(normalizedAlias);
  }

  return values;
}


async function resultImportMatchingNeuBerechnen() {
  const lenex =
    window._resultImportState?.lenex;

  if (
    !lenex ||
    typeof lenexMatchProfiles !== 'function'
  ) {
    return;
  }

  window._resultImportState.matching =
    await lenexMatchProfiles(lenex);

  resultImportVorschauRendern();
}


async function resultImportLenexZuordnungSpeichern(
  athleteId
) {
  const match =
    resultImportMatchByAthleteId(
      athleteId
    );

  const athlete =
    match?.athlete;

  const profile =
    match?.best?.profile;

  if (!athlete || !profile?.id) {
    resultImportStatus(
      'Die Profilzuordnung konnte nicht gefunden werden.',
      'error'
    );
    return;
  }

  const lenexName = [
    athlete.firstname,
    athlete.lastname
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const birthYearMatch =
    String(athlete.birthdate || '')
      .match(/^(\d{4})/);

  const birthYear =
    birthYearMatch
      ? Number(birthYearMatch[1])
      : null;

  const existingIds =
    profile.external_ids &&
    typeof profile.external_ids === 'object'
      ? profile.external_ids
      : {};

  const externalIds = {
    ...existingIds,
    lenex_athlete_id:
      String(athlete.athleteId || '')
  };

  if (athlete.license) {
    externalIds.lenex_license =
      String(athlete.license);
  }

  const updateData = {
    external_ids: externalIds,

    name_aliases:
      resultImportAliasErgaenzen(
        profile.name_aliases,
        lenexName
      ),

    aktualisiert_am:
      new Date().toISOString()
  };

  /*
   * Vorhandene Profildaten werden nicht ?berschrieben.
   */
  if (
    !profile.birth_year &&
    birthYear
  ) {
    updateData.birth_year =
      birthYear;
  }

  if (
    !String(profile.club || '').trim() &&
    String(athlete.clubName || '').trim()
  ) {
    updateData.club =
      String(athlete.clubName).trim();
  }

  resultImportStatus(
    'Profilzuordnung wird gespeichert ...'
  );

  try {
    const { error } =
      await Backend.client
        .from('athleten_profile')
        .update(updateData)
        .eq('id', profile.id);

    if (error) {
      throw new Error(error.message);
    }

    resultImportStatus(
      'Profilzuordnung gespeichert. Der Abgleich wird aktualisiert.',
      'success'
    );

    await resultImportMatchingNeuBerechnen();

  } catch (error) {
    console.error(
      '[LENEX Profilzuordnung]',
      error
    );

    resultImportStatus(
      'Profilzuordnung konnte nicht gespeichert werden: ' +
      (
        error.message ||
        'Unbekannter Fehler'
      ),
      'error'
    );
  }
}


async function resultImportEindeutigeZuordnungenSpeichern() {
  const matching =
    window._resultImportState?.matching;

  if (!matching) return;

  const matches =
    matching.matches.filter(match =>
      match.status === 'probable' &&
      match.best?.profile?.id
    );

  if (!matches.length) {
    resultImportStatus(
      'Es gibt keine ungespeicherten eindeutigen Namenstreffer.'
    );
    return;
  }

  resultImportStatus(
    matches.length +
    ' eindeutige Profilzuordnungen werden gespeichert ...'
  );

  try {
    for (const match of matches) {
      const athlete =
        match.athlete;

      const profile =
        match.best.profile;

      const lenexName = [
        athlete.firstname,
        athlete.lastname
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      const birthYearMatch =
        String(athlete.birthdate || '')
          .match(/^(\d{4})/);

      const externalIds = {
        ...(
          profile.external_ids &&
          typeof profile.external_ids === 'object'
            ? profile.external_ids
            : {}
        ),

        lenex_athlete_id:
          String(athlete.athleteId || '')
      };

      if (athlete.license) {
        externalIds.lenex_license =
          String(athlete.license);
      }

      const updateData = {
        external_ids: externalIds,

        name_aliases:
          resultImportAliasErgaenzen(
            profile.name_aliases,
            lenexName
          ),

        aktualisiert_am:
          new Date().toISOString()
      };

      if (
        !profile.birth_year &&
        birthYearMatch
      ) {
        updateData.birth_year =
          Number(birthYearMatch[1]);
      }

      if (
        !String(profile.club || '').trim() &&
        String(athlete.clubName || '').trim()
      ) {
        updateData.club =
          String(athlete.clubName).trim();
      }

      const { error } =
        await Backend.client
          .from('athleten_profile')
          .update(updateData)
          .eq('id', profile.id);

      if (error) {
        throw new Error(
          profile.name + ': ' +
          error.message
        );
      }
    }

    resultImportStatus(
      matches.length +
      ' eindeutige Profilzuordnungen wurden gespeichert.',
      'success'
    );

    await resultImportMatchingNeuBerechnen();

  } catch (error) {
    console.error(
      '[LENEX Sammelzuordnung]',
      error
    );

    resultImportStatus(
      'Die Profilzuordnungen konnten nicht vollst?ndig gespeichert werden: ' +
      (
        error.message ||
        'Unbekannter Fehler'
      ),
      'error'
    );
  }
}


function resultImportDatenschutzVorschau(
  warnings
) {
  const values =
    Array.isArray(warnings)
      ? warnings
      : [];

  if (!values.length) {
    return `
      <div
        class="alert alert-success"
        style="margin-top:14px">

        <strong>Datenschutzpr?fung:</strong>
        F?r die aktuell zugeordneten Profile wurden
        keine Eintr?ge in der Negativliste gefunden.
      </div>
    `;
  }

  const cards =
    values.map(warning => `
      <div
        style="background:#fff3f3;border:1px solid #e5a5a5;border-radius:8px;padding:12px;margin-top:8px">

        <div style="font-weight:800">
          ${esc(warning.name)}
          ${warning.klasse
            ? ' ? Klasse ' +
              esc(warning.klasse)
            : ''
          }
        </div>

        <div
          style="display:flex;flex-wrap:wrap;gap:5px;margin-top:8px">

          ${(
            warning.einschraenkungen || []
          ).map(item => `
            <span
              style="background:#E2001A;color:#fff;padding:3px 8px;border-radius:12px;font-size:.75rem">
              ${esc(item)}
            </span>
          `).join('')}
        </div>

        <div
          class="text-sm"
          style="margin-top:9px">
          Das Ergebnis darf intern gespeichert werden.
          Die genannten ?ffentlichen Ausgaben bleiben
          gesperrt.
        </div>
      </div>
    `).join('');

  return `
    <div
      class="alert alert-danger"
      style="margin-top:14px">

      <strong>
        Datenschutz-Widerspruch erkannt
      </strong>

      <div style="margin-top:5px">
        Mindestens ein zugeordnetes Profil steht auf
        der Datenschutz-Negativliste.
      </div>

      ${cards}
    </div>
  `;
}


function resultImportDatenschutzFuerProfil(
  profileName
) {
  const warnings =
    window._resultImportState
      ?.privacyWarnings || [];

  const normalized =
    String(profileName || '')
      .trim()
      .toLowerCase();

  return warnings.find(warning =>
    String(warning.name || '')
      .trim()
      .toLowerCase() === normalized
  ) || null;
}


function resultImportMatchingVorschau(matching) {
  if (!matching) return '';

  const relevantMatches =
    matching.matches
      .filter(match =>
        match.status !== 'none'
      );

  const matchHtml =
    relevantMatches.length
      ? relevantMatches.map(match => {
          const athlete =
            match.athlete || {};

          const best =
            match.best || null;

          const statusInfo = {
            secure: {
              icon: '\u2713',
              label: 'Sicher',
              color: '#22863a'
            },

            probable: {
              icon: '\u25cf',
              label: 'Eindeutiger Namenstreffer',
              color: '#b77900'
            },

            possible: {
              icon: '?',
              label: 'M?glicher Treffer',
              color: '#b45309'
            }
          };

          const info =
            statusInfo[match.status] ||
            statusInfo.possible;

          const lenexName = [
            athlete.firstname,
            athlete.lastname
          ]
            .filter(Boolean)
            .join(' ');

          const resultCount =
            matching.relevantIndividualResults
              .filter(result =>
                result.athlete?.athleteId ===
                athlete.athleteId
              )
              .length;

          const relayCount =
            matching.relevantRelayResults
              .filter(result =>
                (
                  result.relay?.participants ||
                  []
                ).some(participant =>
                  participant.athleteId ===
                  athlete.athleteId
                )
              )
              .length;

          return `
            <div
              class="card"
              style="padding:12px;margin-top:8px">

              <div
                style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">

                <div>
                  <div style="font-weight:800">
                    ${esc(
                      best?.profile?.name ||
                      'Kein Profil'
                    )}
                  </div>

                  <div
                    class="text-xs text-muted"
                    style="margin-top:2px">
                    LENEX:
                    ${esc(lenexName)}
                  </div>

                  ${athlete.birthdate
                    ? `
                      <div
                        class="text-xs text-muted">
                        Geburtsdatum LENEX:
                        ${esc(athlete.birthdate)}
                      </div>
                    `
                    : ''
                  }

                  ${athlete.clubName
                    ? `
                      <div
                        class="text-xs text-muted">
                        Verein:
                        ${esc(athlete.clubName)}
                      </div>
                    `
                    : ''
                  }
                </div>

                <span
                  class="badge"
                  style="color:${info.color}">
                  ${info.icon}
                  ${info.label}
                </span>
              </div>

              <div
                class="text-sm"
                style="margin-top:9px">

                ${resultCount}
                Einzelergebnis${resultCount === 1 ? '' : 'se'}

                ${relayCount
                  ? ' ? ' +
                    relayCount +
                    ' Staffelbeteiligung' +
                    (relayCount === 1 ? '' : 'en')
                  : ''
                }
              </div>

              <div
                class="text-xs text-muted"
                style="margin-top:5px">
                Abgleich:
                ${esc(
                  (best?.reasons || [])
                    .join(' + ') ||
                  'kein Kriterium'
                )}
              </div>

              ${[
                'probable',
                'possible'
              ].includes(match.status)
                ? `
                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    style="margin-top:10px"
                    onclick="resultImportLenexZuordnungSpeichern('${esc(athlete.athleteId)}')">
                    Zuordnung best\u00e4tigen
                  </button>
                `
                : ''
              }
            </div>
          `;
        }).join('')
      : `
          <div class="alert alert-warning">
            Kein vorhandenes Schwimmprofil konnte
            der LENEX-Datei zugeordnet werden.
          </div>
        `;

  return `
    <div
      class="card"
      style="padding:16px;margin-top:14px">

      <h3 style="margin-top:0">
        SLZB-Profilabgleich
      </h3>

      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px">

        <div class="stat-card">
          <div class="stat-value">
            ${matching.counts.secure}
          </div>
          <div class="stat-label">
            Sicher
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-value">
            ${matching.counts.probable}
          </div>
          <div class="stat-label">
            Namenstreffer
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-value">
            ${matching.counts.possible}
          </div>
          <div class="stat-label">
            M?glich
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-value">
            ${matching.counts.none}
          </div>
          <div class="stat-label">
            Nicht zugeordnet
          </div>
        </div>
      </div>

      <div
        class="alert alert-info"
        style="margin-top:14px">
        ${matching.profiles.length}
        aktive Schwimmprofile wurden mit
        ${matching.athletes.length}
        LENEX-Athleten abgeglichen.
        Es wurden noch keine Zuordnungen gespeichert.
      </div>

      ${matching.counts.probable > 0
        ? `
          <div style="margin:12px 0">
            <button
              type="button"
              class="btn btn-primary"
              onclick="resultImportEindeutigeZuordnungenSpeichern()">
              ${matching.counts.probable}
              eindeutige Namenstreffer best\u00e4tigen
            </button>
          </div>
        `
        : ''
      }

      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:8px">
        ${matchHtml}
      </div>

      <div
        style="margin-top:16px;padding-top:12px;border-top:1px solid var(--slzb-border)">

        <strong>
          Relevante Ergebnisse nach aktuellem Matching
        </strong>

        <div class="text-sm text-muted">
          ${matching.relevantIndividualResults.length}
          Einzelergebnisse ?
          ${matching.relevantRelayResults.length}
          Staffelergebnisse
        </div>
      </div>
    </div>
  `;
}


function resultImportResultKey(
  type,
  resultId
) {
  return (
    String(type || '') +
    ':' +
    String(resultId || '')
  );
}


function resultImportSelectionSet() {
  const state =
    window._resultImportState;

  if (
    !state.selectedResultKeys ||
    !(
      state.selectedResultKeys
      instanceof Set
    )
  ) {
    state.selectedResultKeys =
      new Set();
  }

  return state.selectedResultKeys;
}


function resultImportErgebnisseInitialAuswaehlen(
  matching
) {
  const selected =
    resultImportSelectionSet();

  if (selected.size > 0) {
    return;
  }

  for (
    const result of
    matching?.relevantIndividualResults || []
  ) {
    if (!resultImportIstImportierbar(result)) {
      continue;
    }

    selected.add(
      resultImportResultKey(
        'individual',
        result.resultId
      )
    );
  }

  for (
    const result of
    matching?.relevantRelayResults || []
  ) {
    if (!resultImportIstImportierbar(result)) {
      continue;
    }

    selected.add(
      resultImportResultKey(
        'relay',
        result.resultId
      )
    );
  }
}


function resultImportErgebnisToggle(
  key,
  checked
) {
  const selected =
    resultImportSelectionSet();

  if (checked) {
    selected.add(key);
  } else {
    selected.delete(key);
  }

  resultImportSelectionAnzeige();
}


function resultImportAlleErgebnisseWaehlen(
  checked
) {
  const matching =
    window._resultImportState
      ?.matching;

  const selected =
    resultImportSelectionSet();

  selected.clear();

  if (checked) {
    for (
      const result of
      matching?.relevantIndividualResults || []
    ) {
      if (!resultImportIstImportierbar(result)) {
        continue;
      }

      selected.add(
        resultImportResultKey(
          'individual',
          result.resultId
        )
      );
    }

    for (
      const result of
      matching?.relevantRelayResults || []
    ) {
      if (!resultImportIstImportierbar(result)) {
        continue;
      }

      selected.add(
        resultImportResultKey(
          'relay',
          result.resultId
        )
      );
    }
  }

  document
    .querySelectorAll(
      '.lenex-result-checkbox'
    )
    .forEach(input => {
      if (!input.disabled) {
        input.checked = checked;
      }
    });

  resultImportSelectionAnzeige();
}


function resultImportSelectionAnzeige() {
  const selected =
    resultImportSelectionSet();

  const count =
    document.getElementById(
      'lenex-selected-result-count'
    );

  if (count) {
    count.textContent =
      selected.size +
      (
        selected.size === 1
          ? ' Ergebnis ausgew?hlt'
          : ' Ergebnisse ausgew?hlt'
      );
  }

  const button =
    document.getElementById(
      'lenex-import-selected-btn'
    );

  if (button) {
    button.disabled =
      selected.size === 0;

    button.textContent =
      selected.size
        ? selected.size +
          ' Ergebnisse importieren'
        : 'Keine Ergebnisse ausgew?hlt';
  }
}


function resultImportStatusLabel(status) {
  const labels = {
    OK: 'Gewertet',
    WDR: 'Abgemeldet',
    DNS: 'Nicht angetreten',
    DSQ: 'Disqualifiziert'
  };

  return labels[status] || status || 'Gewertet';
}


function resultImportErgebnisMeta(result) {
  return [
    result.eventDate,
    result.roundLabel,
    result.swimTime,
    result.place
      ? result.place + '. Platz'
      : null,
    result.status &&
    result.status !== 'OK'
      ? resultImportStatusLabel(
          result.status
        )
      : null
  ]
    .filter(Boolean)
    .join(' \u00b7 ');
}


function resultImportEinzelProfil(result, matching) {
  const match =
    matching.matchByAthleteId.get(
      result.athlete?.athleteId
    );

  return match?.best?.profile || null;
}


function resultImportStaffelProfile(result, matching) {
  return (
    result.relay?.participants || []
  )
    .map(participant => {
      const match =
        matching.matchByAthleteId.get(
          participant.athleteId
        );

      return {
        participant,
        match,
        profile:
          match?.best?.profile || null
      };
    });
}


function resultImportEinzelResultCard(
  result,
  matching
) {
  const profile =
    resultImportEinzelProfil(
      result,
      matching
    );

  const privacyWarning =
    resultImportDatenschutzFuerProfil(
      profile?.name
    );

  const key =
    resultImportResultKey(
      'individual',
      result.resultId
    );

  const selected =
    resultImportSelectionSet()
      .has(key);

  return `
    <label
      class="card"
      style="display:flex;align-items:flex-start;gap:12px;padding:12px;cursor:pointer">

      <input
        type="checkbox"
        class="lenex-result-checkbox"
        ${selected ? 'checked' : ''}
        onchange="resultImportErgebnisToggle('${esc(key)}',this.checked)"
        style="margin-top:4px">

      <div style="min-width:0;flex:1">
        <div
          style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">

          <strong>
            ${esc(
              profile?.name ||
              [
                result.athlete?.firstname,
                result.athlete?.lastname
              ]
                .filter(Boolean)
                .join(' ')
            )}
          </strong>

          <span class="badge">
            Einzelergebnis
          </span>
        </div>

        <div style="font-weight:700;margin-top:5px">
          ${esc(result.discipline)}
        </div>

        <div class="text-sm text-muted">
          ${esc(
            resultImportErgebnisMeta(result)
          )}
        </div>

        <div
          class="text-xs text-muted"
          style="margin-top:4px">
          LENEX-Result-ID:
          ${esc(result.resultId)}
        </div>

        ${privacyWarning
          ? `
            <div
              class="alert alert-danger"
              style="margin-top:8px;padding:8px">
              Datenschutz-Widerspruch:
              nur interne Speicherung.
            </div>
          `
          : ''
        }
      </div>
    </label>
  `;
}


function resultImportStaffelResultCard(
  result,
  matching
) {
  const positions =
    resultImportStaffelProfile(
      result,
      matching
    );

  const relevantProfiles =
    positions.filter(item =>
      [
        'secure',
        'probable'
      ].includes(item.match?.status)
    );

  const privacyProfiles =
    relevantProfiles.filter(item =>
      resultImportDatenschutzFuerProfil(
        item.profile?.name
      )
    );

  const memberText =
    positions
      .map(item => {
        const lenexName = [
          item.participant?.firstname,
          item.participant?.lastname
        ]
          .filter(Boolean)
          .join(' ');

        return item.profile?.name
          ? item.profile.name +
            ' (SLZB)'
          : lenexName;
      })
      .filter(Boolean)
      .join(' \u00b7 ');

  const key =
    resultImportResultKey(
      'relay',
      result.resultId
    );

  const selected =
    resultImportSelectionSet()
      .has(key);

  return `
    <label
      class="card"
      style="display:flex;align-items:flex-start;gap:12px;padding:12px;cursor:pointer">

      <input
        type="checkbox"
        class="lenex-result-checkbox"
        ${selected ? 'checked' : ''}
        onchange="resultImportErgebnisToggle('${esc(key)}',this.checked)"
        style="margin-top:4px">

      <div style="min-width:0;flex:1">
        <div
          style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">

          <strong>
            ${esc(
              result.relay?.name ||
              'Staffel'
            )}
          </strong>

          <span class="badge">
            Staffel ?
            ${relevantProfiles.length}
            SLZB-Beteiligte
          </span>
        </div>

        <div style="font-weight:700;margin-top:5px">
          ${esc(result.discipline)}
        </div>

        <div class="text-sm text-muted">
          ${esc(
            resultImportErgebnisMeta(result)
          )}
        </div>

        <div
          class="text-sm"
          style="margin-top:6px">
          ${esc(memberText)}
        </div>

        <div
          class="text-xs text-muted"
          style="margin-top:4px">
          LENEX-Result-ID:
          ${esc(result.resultId)}
        </div>

        ${privacyProfiles.length
          ? `
            <div
              class="alert alert-danger"
              style="margin-top:8px;padding:8px">
              Datenschutz-Widerspruch bei
              ${privacyProfiles.length}
              beteiligtem SLZB-Profil.
              Nur interne Speicherung.
            </div>
          `
          : ''
        }
      </div>
    </label>
  `;
}


function resultImportIstImportierbar(result) {
  return String(result?.status || 'OK') === 'OK';
}


function resultImportMedaille(place) {
  const value = Number(place || 0);

  return (
    value === 1 ? 'Gold' :
    value === 2 ? 'Silber' :
    value === 3 ? 'Bronze' :
    'keine'
  );
}


function resultImportAktuelleCompetition() {
  const competitionId =
    window._resultImportState?.competitionId;

  return (
    window._competitionsVerwaltung || []
  ).find(item =>
    String(item.id) ===
    String(competitionId)
  ) || null;
}


function resultImportEinzelItem(result, matching) {
  const match =
    matching.matchByAthleteId.get(
      result.athlete?.athleteId
    );

  const profile =
    match?.best?.profile;

  if (
    !profile?.id ||
    !['secure', 'probable'].includes(
      match?.status
    )
  ) {
    return null;
  }

  const competition =
    resultImportAktuelleCompetition();

  return {
    result: {
      result_type: 'individual',
      athlete_profile_id: profile.id,
      event_date: result.eventDate || null,
      location:
        competition?.location || null,
      sport_id:
        competition?.sport_id || null,
      discipline:
        result.discipline || null,
      round:
        result.roundLabel ||
        result.round ||
        null,
      placement:
        result.place || null,
      medal:
        resultImportMedaille(
          result.place
        ),
      result_value: null,
      result_unit: 'Zeit',
      result_text:
        result.swimTime || null,
      title: null,
      short_info: null,
      source_url: null,
      status: 'bestaetigt',
      source_status:
        result.status || 'OK',
      source_external_id:
        String(result.resultId || ''),
      source_data: {
        format: 'LENEX',
        result_id:
          result.resultId || null,
        event_id:
          result.eventId || null,
        event_number:
          result.eventNumber || null,
        athlete_id:
          result.athlete?.athleteId ||
          null,
        license:
          result.athlete?.license ||
          null,
        swim_time:
          result.swimTime || null,
        points:
          result.points || null,
        source_status:
          result.status || 'OK',
        round_code:
          result.round || null,
        gender:
          result.gender || null,
        distance:
          result.distance || null,
        stroke:
          result.stroke || null,
        splits:
          result.splits || []
      }
    },

    participants: [{
      athlete_profile_id: profile.id,
      participant_role: 'athlete',
      position: 1,
      is_reserve: false
    }]
  };
}


function resultImportStaffelItem(result, matching) {
  const competition =
    resultImportAktuelleCompetition();

  const participantRows =
    (result.relay?.participants || [])
      .map(participant => {
        const match =
          matching.matchByAthleteId.get(
            participant.athleteId
          );

        if (
          !match?.best?.profile?.id ||
          !['secure', 'probable'].includes(
            match.status
          )
        ) {
          return null;
        }

        return {
          athlete_profile_id:
            match.best.profile.id,

          participant_role:
            'relay_member',

          position:
            participant.position || null,

          is_reserve: false
        };
      })
      .filter(Boolean);

  /*
   * Eine Staffel wird nur importiert, wenn mindestens
   * ein best?tigtes SLZB-Profil beteiligt ist.
   */
  if (!participantRows.length) {
    return null;
  }

  return {
    result: {
      result_type: 'relay',
      athlete_profile_id: null,
      event_date: result.eventDate || null,
      location:
        competition?.location || null,
      sport_id:
        competition?.sport_id || null,
      discipline:
        result.discipline || null,
      round:
        result.roundLabel ||
        result.round ||
        null,
      placement:
        result.place || null,
      medal:
        resultImportMedaille(
          result.place
        ),
      result_value: null,
      result_unit: 'Zeit',
      result_text:
        result.swimTime || null,
      title:
        result.relay?.name || null,
      short_info: null,
      source_url: null,
      status: 'bestaetigt',
      source_status:
        result.status || 'OK',
      source_external_id:
        String(result.resultId || ''),
      source_data: {
        format: 'LENEX',
        result_id:
          result.resultId || null,
        event_id:
          result.eventId || null,
        event_number:
          result.eventNumber || null,
        relay_name:
          result.relay?.name || null,
        relay_number:
          result.relay?.number || null,
        swim_time:
          result.swimTime || null,
        points:
          result.points || null,
        source_status:
          result.status || 'OK',
        round_code:
          result.round || null,
        gender:
          result.gender || null,
        distance:
          result.distance || null,
        stroke:
          result.stroke || null,
        splits:
          result.splits || [],
        relay_positions:
          result.relay?.participants || []
      }
    },

    participants: participantRows
  };
}


function resultImportItemsErzeugen() {
  const state =
    window._resultImportState;

  const matching =
    state?.matching;

  const selected =
    resultImportSelectionSet();

  if (!matching) {
    return [];
  }

  const items = [];

  for (
    const result of
    matching.relevantIndividualResults || []
  ) {
    const key =
      resultImportResultKey(
        'individual',
        result.resultId
      );

    if (
      !selected.has(key) ||
      !resultImportIstImportierbar(result)
    ) {
      continue;
    }

    const item =
      resultImportEinzelItem(
        result,
        matching
      );

    if (item) {
      items.push(item);
    }
  }

  for (
    const result of
    matching.relevantRelayResults || []
  ) {
    const key =
      resultImportResultKey(
        'relay',
        result.resultId
      );

    if (
      !selected.has(key) ||
      !resultImportIstImportierbar(result)
    ) {
      continue;
    }

    const item =
      resultImportStaffelItem(
        result,
        matching
      );

    if (item) {
      items.push(item);
    }
  }

  return items;
}


function resultImportLokaleMeldung(
  text,
  type = 'info'
) {
  const element =
    document.getElementById(
      'lenex-import-result-message'
    );

  if (!element) return;

  element.className =
    'alert alert-' +
    (
      type === 'error'
        ? 'danger'
        : type === 'success'
          ? 'success'
          : 'info'
    );

  element.textContent = text || '';
  element.style.display =
    text ? 'block' : 'none';

  element.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });
}


async function resultImportAusgewaehlteErgebnisse() {
  const state =
    window._resultImportState;

  const competitionId =
    state?.competitionId;

  const items =
    resultImportItemsErzeugen();

  if (!competitionId) {
    resultImportStatus(
      'Die Zielveranstaltung fehlt.',
      'error'
    );
    return;
  }

  if (!items.length) {
    resultImportStatus(
      'Es wurden keine importierbaren Ergebnisse ausgew?hlt.',
      'error'
    );
    return;
  }

  const button =
    document.getElementById(
      'lenex-import-selected-btn'
    );

  if (button) {
    button.disabled = true;
    button.textContent =
      'Importiere ' +
      items.length +
      ' Ergebnisse ...';
  }

  resultImportStatus(
    items.length +
    ' Ergebnisse werden importiert ...'
  );

  try {
    const { data, error } =
      await Backend.client.rpc(
        'import_competition_results_with_participants',
        {
          p_competition_id:
            competitionId,
          p_items: items
        }
      );

    if (error) {
      throw new Error(error.message);
    }

    const imported =
      Number(data?.imported || 0);

    const duplicates =
      Number(data?.duplicates || 0);

    const participants =
      Number(data?.participants || 0);

    const successMessage =
      imported +
      ' Ergebnisse importiert. ' +
      duplicates +
      ' Dubletten ?bersprungen. ' +
      participants +
      ' Profilverkn?pfungen gespeichert.';

    resultImportStatus(
      successMessage,
      'success'
    );

    resultImportLokaleMeldung(
      successMessage,
      imported > 0
        ? 'success'
        : 'info'
    );

    /*
     * Bereits importierte Schl?ssel aus der aktuellen
     * Auswahl entfernen.
     */
    if (imported > 0) {
      state.selectedResultKeys =
        new Set();
    }

    if (
      typeof ladeCompetitionVerwaltung ===
      'function'
    ) {
      await ladeCompetitionVerwaltung();
    }

    if (button) {
      button.disabled = true;
      button.textContent =
        imported > 0
          ? 'Import abgeschlossen'
          : 'Keine neuen Ergebnisse';
    }

  } catch (error) {
    console.error(
      '[LENEX Ergebnisimport]',
      error
    );

    const errorMessage =
      'Ergebnisimport fehlgeschlagen: ' +
      (
        error.message ||
        'Unbekannter Fehler'
      );

    resultImportStatus(
      errorMessage,
      'error'
    );

    resultImportLokaleMeldung(
      errorMessage,
      'error'
    );

    if (button) {
      button.disabled = false;
      button.textContent =
        items.length +
        ' Ergebnisse importieren';
    }
  }
}


function resultImportErgebnisVorschau(
  matching
) {
  if (!matching) return '';

  resultImportErgebnisseInitialAuswaehlen(
    matching
  );

  const individualResults =
    matching.relevantIndividualResults || [];

  const relayResults =
    matching.relevantRelayResults || [];

  const total =
    individualResults.length +
    relayResults.length;

  if (!total) {
    return `
      <div
        class="card"
        style="padding:16px;margin-top:14px">

        <h3 style="margin-top:0">
          Ergebnisse zum Import
        </h3>

        <div class="alert alert-warning">
          F?r die aktuell best?tigten Profile wurden
          keine relevanten Ergebnisse gefunden.
        </div>
      </div>
    `;
  }

  const individualHtml =
    individualResults
      .slice()
      .sort((a, b) =>
        String(a.eventDate || '')
          .localeCompare(
            String(b.eventDate || '')
          ) ||
        Number(a.eventNumber || 0) -
        Number(b.eventNumber || 0)
      )
      .map(result =>
        resultImportEinzelResultCard(
          result,
          matching
        )
      )
      .join('');

  const relayHtml =
    relayResults
      .slice()
      .sort((a, b) =>
        String(a.eventDate || '')
          .localeCompare(
            String(b.eventDate || '')
          ) ||
        Number(a.eventNumber || 0) -
        Number(b.eventNumber || 0)
      )
      .map(result =>
        resultImportStaffelResultCard(
          result,
          matching
        )
      )
      .join('');

  return `
    <div
      class="card"
      style="padding:16px;margin-top:14px">

      <div
        style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">

        <div>
          <h3 style="margin:0">
            Ergebnisse zum Import
          </h3>

          <div class="text-sm text-muted">
            ${individualResults.length}
            Einzelergebnisse ?
            ${relayResults.length}
            Staffelergebnisse
          </div>
        </div>

        <label
          class="text-sm"
          style="display:flex;align-items:center;gap:7px;cursor:pointer">

          <input
            type="checkbox"
            checked
            onchange="resultImportAlleErgebnisseWaehlen(this.checked)">

          Alle ausw?hlen
        </label>
      </div>

      <div
        id="lenex-selected-result-count"
        class="alert alert-info"
        style="margin-top:12px">
        ${resultImportSelectionSet().size}
        Ergebnisse ausgew?hlt
      </div>

      ${individualResults.length
        ? `
          <h4 style="margin:16px 0 8px">
            Einzelergebnisse
          </h4>

          <div
            style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:8px">
            ${individualHtml}
          </div>
        `
        : ''
      }

      ${relayResults.length
        ? `
          <h4 style="margin:18px 0 8px">
            Staffelergebnisse
          </h4>

          <div
            style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:8px">
            ${relayHtml}
          </div>
        `
        : ''
      }

      <div
        style="margin-top:16px;padding-top:14px;border-top:1px solid var(--slzb-border)">

        <div
          id="lenex-import-result-message"
          style="display:none;margin-bottom:12px">
        </div>

        <button
          id="lenex-import-selected-btn"
          type="button"
          class="btn btn-primary"
          onclick="resultImportAusgewaehlteErgebnisse()"
          ${resultImportSelectionSet().size
            ? ''
            : 'disabled'
          }>

          ${resultImportSelectionSet().size}
          Ergebnisse importieren
        </button>

        <div
          class="text-xs text-muted"
          style="margin-top:7px">
          Bereits importierte LENEX-Result-IDs werden
          automatisch als Dubletten ?bersprungen.
        </div>
      </div>
    </div>
  `;
}


function resultImportLenexVorschau(lenex) {
  if (!lenex) return '';

  const s = lenex.statistics;
  const meet = lenex.meet;

  const statusRows =
    s.statuses
      .map(item => `
        <tr>
          <td>${esc(item.status)}</td>
          <td style="text-align:right">
            ${item.count}
          </td>
        </tr>
      `)
      .join('');

  const individualExamples =
    lenex.individualResults
      .slice(0, 5)
      .map(result => `
        <div
          style="padding:10px 0;border-bottom:1px solid var(--slzb-border)">

          <div style="font-weight:700">
            ${esc(result.discipline)}
          </div>

          <div class="text-sm text-muted">
            ${esc(
              [
                result.eventDate,
                result.roundLabel,
                result.swimTime,
                result.place
                  ? result.place + '. Platz'
                  : null,
                result.status !== 'OK'
                  ? result.status
                  : null
              ]
                .filter(Boolean)
                .join(' ? ')
            )}
          </div>
        </div>
      `)
      .join('');

  const relayExamples =
    lenex.relayResults
      .slice(0, 3)
      .map(result => `
        <div
          style="padding:10px 0;border-bottom:1px solid var(--slzb-border)">

          <div style="font-weight:700">
            ${esc(result.discipline)}
          </div>

          <div class="text-sm text-muted">
            ${esc(
              [
                result.eventDate,
                result.swimTime,
                result.place
                  ? result.place + '. Platz'
                  : null,
                result.relay.participants.length +
                  ' Staffelpositionen'
              ]
                .filter(Boolean)
                .join(' ? ')
            )}
          </div>
        </div>
      `)
      .join('');

  return `
    <div
      class="card"
      style="padding:16px;margin-top:14px">

      <div
        style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">

        <div>
          <div class="text-xs text-muted">
            Erkannte Veranstaltung
          </div>

          <h3 style="margin:3px 0 0">
            ${esc(
              meet.name ||
              'Veranstaltung ohne Namen'
            )}
          </h3>

          <div class="text-sm text-muted">
            ${esc(
              [
                meet.startsOn &&
                meet.endsOn &&
                meet.startsOn !== meet.endsOn
                  ? meet.startsOn +
                    ' bis ' +
                    meet.endsOn
                  : meet.startsOn,

                meet.city,
                meet.courseLabel
              ]
                .filter(Boolean)
                .join(' ? ')
            )}
          </div>
        </div>

        <span class="badge">
          LENEX ${esc(lenex.version)}
        </span>
      </div>

      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-top:16px">

        <div class="stat-card">
          <div class="stat-value">
            ${s.athletes}
          </div>
          <div class="stat-label">
            Athleten
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-value">
            ${s.events}
          </div>
          <div class="stat-label">
            Wettk?mpfe
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-value">
            ${s.individualResults}
          </div>
          <div class="stat-label">
            Einzelresultate
          </div>
        </div>

        <div class="stat-card">
          <div class="stat-value">
            ${s.relayResults}
          </div>
          <div class="stat-label">
            Staffelresultate
          </div>
        </div>
      </div>

      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-top:18px">

        <div>
          <h4>Statusverteilung</h4>

          <table class="table">
            <thead>
              <tr>
                <th>Status</th>
                <th style="text-align:right">
                  Anzahl
                </th>
              </tr>
            </thead>

            <tbody>
              ${statusRows}
            </tbody>
          </table>
        </div>

        <div>
          <h4>Erkannte Verkn?pfungen</h4>

          <div class="text-sm">
            <p>
              <strong>
                ${s.rankings}
              </strong>
              Platzierungen ?ber
              RANKING.resultid
            </p>

            <p>
              <strong>
                ${s.relayPositions}
              </strong>
              Staffelpositionen ?ber
              RELAYPOSITION.athleteid
            </p>

            <p>
              <strong>
                ${s.splits}
              </strong>
              Zwischenzeiten
            </p>
          </div>
        </div>
      </div>

      <div style="margin-top:18px">
        <h4>Beispiele Einzelergebnisse</h4>
        ${individualExamples}
      </div>

      <div style="margin-top:18px">
        <h4>Beispiele Staffelergebnisse</h4>
        ${relayExamples}
      </div>

      <div
        class="alert alert-info"
        style="margin-top:16px">
        Noch wurden keine Profile zugeordnet und keine
        Ergebnisse gespeichert.
      </div>
    </div>
  `;
}


function resultImportVorschauRendern() {
  const state = window._resultImportState;

  const host =
    document.getElementById('result-import-preview');

  if (!host || !state.file) return;

  let analyse = '';

  if (state.parsed) {
    const rows = state.parsed.overview
      .slice(0, 25)
      .map(([name, count]) => `
        <tr>
          <td>${esc(name)}</td>
          <td style="text-align:right">${count}</td>
        </tr>
      `)
      .join('');

    analyse = `
      <div
        class="alert ${state.parsed.likelyLenex
          ? 'alert-success'
          : 'alert-info'
        }"
        style="margin-top:14px">

        ${state.parsed.likelyLenex
          ? 'LENEX-Struktur erkannt.'
          : 'G\u00fcltiges XML erkannt. LENEX noch nicht eindeutig.'
        }
      </div>

      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin-top:12px">

        <div class="card" style="padding:12px">
          <div class="text-xs text-muted">Wurzelelement</div>
          <strong>${esc(state.parsed.rootName)}</strong>
        </div>

        <div class="card" style="padding:12px">
          <div class="text-xs text-muted">XML-Elemente</div>
          <strong>${state.parsed.totalElements}</strong>
        </div>
      </div>

      <div style="max-height:320px;overflow:auto;margin-top:14px">
        <table class="table">
          <thead>
            <tr>
              <th>Element</th>
              <th style="text-align:right">Anzahl</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
    `;
  }

  host.innerHTML = `
    <div class="card" style="padding:16px">
      <div style="font-weight:800">
        ${esc(state.file.name)}
      </div>

      <div class="text-sm text-muted">
        ${esc(state.format?.label || '')}
        ?
        ${Math.max(1, Math.round(state.file.size / 1024))} KB
      </div>

      ${analyse}
      ${resultImportLenexVorschau(state.lenex)}
      ${resultImportMatchingVorschau(state.matching)}
      ${resultImportDatenschutzVorschau(state.privacyWarnings)}
      ${resultImportErgebnisVorschau(state.matching)}
    </div>
  `;
}


async function resultImportDateiWaehlen(file) {
  if (!file) return;

  const competitionId =
    window._resultImportState.competitionId;

  resultImportReset();
  window._resultImportState.competitionId = competitionId;

  window._resultImportState.file = file;
  window._resultImportState.format =
    resultImportFormatErkennen(file);

  window._resultImportState.selectedResultKeys =
    new Set();

  try {
    const extension =
      window._resultImportState.format.extension;

    if (['lef', 'lxf', 'xml'].includes(extension)) {
      resultImportStatus(
        'XML/LENEX wird lokal analysiert ...'
      );

      const lenexFile =
        await resultImportLenexTextLesen(file);

      window._resultImportState.parsed = {
        ...resultImportXmlAnalysieren(
          lenexFile.text
        ),
        container: lenexFile.container,
        entryName: lenexFile.entryName,
        entries: lenexFile.entries
      };

      if (
        window._resultImportState
          .parsed.likelyLenex &&
        typeof lenexParse === 'function'
      ) {
        window._resultImportState.lenex =
          lenexParse(
            window._resultImportState
              .parsed.xml
          );

        if (
          typeof lenexMatchProfiles ===
          'function'
        ) {
          window._resultImportState.matching =
            await lenexMatchProfiles(
              window._resultImportState.lenex
            );

          if (
            typeof pruefeDatenschutz ===
            'function'
          ) {
            const matchedNames = [
              ...new Set(
                window._resultImportState
                  .matching.matches
                  .filter(match =>
                    ['secure', 'probable'].includes(
                      match.status
                    ) &&
                    match.best?.profile?.name
                  )
                  .map(match =>
                    match.best.profile.name
                  )
              )
            ];

            window._resultImportState
              .privacyWarnings =
                await pruefeDatenschutz(
                  matchedNames
                );
          } else {
            window._resultImportState
              .privacyWarnings = [];
          }
        }
      }

      resultImportStatus(
        'Datei analysiert. Es wurden keine Daten gespeichert.',
        'success'
      );

    } else {
      resultImportStatus(
        window._resultImportState.format.label +
        ' erkannt. Der Parser f\u00fcr dieses Format folgt sp\u00e4ter.'
      );
    }

    resultImportVorschauRendern();

  } catch (e) {
    console.error('[Ergebnisimport]', e);

    resultImportStatus(
      e.message || 'Datei konnte nicht analysiert werden.',
      'error'
    );
  }
}


function resultImportDrop(event) {
  event.preventDefault();

  resultImportDateiWaehlen(
    event.dataTransfer?.files?.[0]
  );
}


function zeigeErgebnisImport(competitionId) {
  const competition =
    (window._competitionsVerwaltung || [])
      .find(c => c.id === competitionId);

  if (!competition) {
    toast('Veranstaltung nicht gefunden', 'warning');
    return;
  }

  resultImportReset();
  window._resultImportState.competitionId = competitionId;

  document.querySelectorAll('.modal-overlay')
    .forEach(el => el.remove());

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '820px';
  modal.style.maxHeight = '92vh';
  modal.style.overflow = 'auto';

  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <h3 style="margin:0">
          Ergebnisprotokoll importieren
        </h3>
        <div class="text-sm text-muted">
          ${esc(competition.name)}
        </div>
      </div>

      <button
        class="btn btn-ghost btn-sm"
        onclick="this.closest('.modal-overlay').remove()">
        Schlie\u00dfen
      </button>
    </div>

    <div class="modal-body">

      <div class="alert alert-info">
        Die Datei wird ausschlie\u00dflich lokal im Browser analysiert.
        In dieser Stufe werden keine Ergebnisse gespeichert.
      </div>

      <label
        for="result-import-file"
        ondragover="event.preventDefault()"
        ondrop="resultImportDrop(event)"
        style="display:block;border:2px dashed var(--slzb-border);border-radius:12px;padding:34px 20px;text-align:center;cursor:pointer">

        <div style="font-size:2rem;margin-bottom:8px">
          \u{1F4C4}
        </div>

        <div style="font-weight:800">
          Ergebnisdatei ausw\u00e4hlen
        </div>

        <div class="text-sm text-muted">
          oder hierher ziehen
        </div>

        <div class="text-xs text-muted" style="margin-top:10px">
          LENEX (.lef, .lxf, .xml) \u00b7 DSV8 \u00b7 Excel/CSV \u00b7 PDF
        </div>
      </label>

      <input
        id="result-import-file"
        type="file"
        accept=".lef,.lxf,.xml,.dsv,.dsv8,.csv,.xlsx,.xls,.pdf"
        style="display:none"
        onchange="resultImportDateiWaehlen(this.files[0])">

      <div
        id="result-import-status"
        style="display:none;margin-top:14px">
      </div>

      <div
        id="result-import-preview"
        style="margin-top:14px">
      </div>

    </div>

    <div class="modal-footer">
      <button
        class="btn btn-ghost"
        onclick="this.closest('.modal-overlay').remove()">
        Schlie\u00dfen
      </button>

      <button
        class="btn btn-primary"
        disabled
        title="Speichern wird nach dem fachlichen Parser freigeschaltet">
        Import pr\u00fcfen
      </button>
    </div>
  `;

  overlay.appendChild(modal);

  if (typeof schutzeModalVorAussenklick === 'function') {
    schutzeModalVorAussenklick(overlay, modal);
  }

  document.body.appendChild(overlay);
}
