// ============================================================
// SLZB-Erfolge v4 - Zentrale Ergebniserfassung
// ============================================================

async function renderErgebnisErfassung() {
  try {
    const [profile, competitionsResult, sportsResult] = await Promise.all([
      ladeAthletenProfile(),
      Backend.client
        .from('competitions')
        .select('id,name,location,starts_on,ends_on,level,sport_id')
        .order('starts_on', { ascending: false })
        .limit(100),
      Backend.client
        .from('sports')
        .select('id,name')
        .order('name')
    ]);

    if (competitionsResult.error) {
      throw new Error(competitionsResult.error.message);
    }

    if (sportsResult.error) {
      throw new Error(sportsResult.error.message);
    }

    window._ergebnisProfile = profile || [];
    window._ergebnisCompetitions = competitionsResult.data || [];
    window._ergebnisSports = sportsResult.data || [];

    const heute =
      new Date().toISOString().slice(0, 10);

    const initialCompetitionId =
      APP.competitionId || '';

    const initialCompetition =
      initialCompetitionId
        ? window._ergebnisCompetitions.find(
            c => c.id === initialCompetitionId
          )
        : null;


    const profilSportId = profil => {
      const profilSport =
        String(profil?.sportart || '')
          .trim()
          .toLowerCase();

      if (!profilSport) return '';

      const sport = window._ergebnisSports.find(
        item =>
          String(item.name || '')
            .trim()
            .toLowerCase() === profilSport
      );

      return sport?.id || '';
    };


    const profilOptionen = window._ergebnisProfile
      .map(p => `
        <option
          value="${esc(p.id)}"
          data-sport="${esc(p.sportart || '')}" data-sport-id="${esc(profilSportId(p))}">
          ${esc(p.name)}
          ${p.sportart ? ' \u00b7 ' + esc(p.sportart) : ''}
        </option>
      `)
      .join('');

    const teilnehmerOptionen = window._ergebnisProfile
      .map(p => `
        <label
          class="result-participant-option"
          data-sport-id="${esc(profilSportId(p))}"
          data-search="${esc(
            [p.name, p.sportart, p.klasse, p.kader]
              .filter(Boolean)
              .join(' ')
              .toLowerCase()
          )}"
          style="display:flex;align-items:center;gap:10px;padding:9px 10px;border:1px solid var(--slzb-border);border-radius:8px;cursor:pointer">

          <input
            type="checkbox"
            class="result-participant-checkbox"
            value="${esc(p.id)}"
            onchange="ergebnisTeilnehmerGeaendert()">

          <span>
            <strong>${esc(p.name)}</strong>
            ${p.sportart
              ? '<span class="text-muted"> ? ' + esc(p.sportart) + '</span>'
              : ''}
            ${p.klasse
              ? '<span class="text-xs text-muted"> ? ' + esc(p.klasse) + '</span>'
              : ''}
          </span>
        </label>
      `)
      .join('');


    const veranstaltungsOptionen = window._ergebnisCompetitions
      .map(c => {
        const datum = c.starts_on
          ? new Date(c.starts_on + 'T00:00:00').toLocaleDateString('de-DE')
          : '';

        return `
          <option value="${esc(c.id)}" ${c.id === initialCompetitionId ? 'selected' : ''}>
            ${esc(c.name)}${datum ? ' \u00b7 ' + datum : ''}
          </option>
        `;
      })
      .join('');

    const sportOptionen = window._ergebnisSports
      .map(s => `
        <option value="${esc(s.id)}" ${s.id === initialCompetition?.sport_id ? 'selected' : ''}>
          ${esc(s.name)}
        </option>
      `)
      .join('');

    return `
      <div class="page">
        <div class="page-header">
          <div>
            <h1>Ergebnis erfassen</h1>
            <p class="text-muted">
              Sportliches Ergebnis zentral erfassen.
              Eine Veranstaltung kann, muss aber noch nicht angelegt sein.
            </p>
          </div>

          <button
            class="btn btn-ghost"
            onclick="navigateTo('dashboard')">
            \u2190 Zur\u00fcck
          </button>
        </div>

        <div class="card" style="max-width:900px;margin:0 auto">
          <div class="card-header">
            <h2 id="result-form-title">Einzelergebnis</h2>
          </div>

          <div style="padding:20px">

                        <div class="form-group">
              <label>
                Ergebnisart
                <span class="required">*</span>
              </label>

              <select
                id="result-type"
                onchange="ergebnisTypWechseln(this.value)">
                <option value="individual">Einzelergebnis</option>
                <option value="relay">Staffel</option>
                <option value="team">Mannschaftswertung</option>
                <option value="match">Spiel / Begegnung</option>
                <option value="ranking">Gesamtwertung</option>
                <option value="summary">Sammelergebnis</option>
              </select>
            </div>

            <div
              class="form-group"
              id="result-athlete-single-group">

              <label>
                Sportler/in
                <span class="required">*</span>
              </label>

              <select
                id="result-athlete"
                onchange="ergebnisAthletWechseln(this.value)">
                <option value="">Bitte ausw\u00e4hlen</option>
                ${profilOptionen}
              </select>

              <div
                style="display:flex;align-items:center;gap:8px;margin-top:8px;flex-wrap:wrap">

                <button
                  type="button"
                  class="btn btn-outline btn-sm"
                  onclick="ergebnisNeuesProfilAnlegen()">
                  + Neues Sportlerprofil
                </button>

                <span class="text-xs text-muted">
                  Falls die Person noch nicht angelegt ist
                </span>
              </div>
            </div>

            <div
              class="form-group"
              id="result-participants-group"
              style="display:none">

              <label id="result-participants-label">
                Beteiligte Sportler/innen
              </label>

              <input
                id="result-participant-search"
                type="search"
                placeholder="Sportler suchen ..."
                oninput="ergebnisTeilnehmerFiltern(this.value)"
                style="margin-bottom:8px">

              <div
                id="result-participants-list"
                style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;max-height:320px;overflow:auto;padding:2px">
                ${teilnehmerOptionen}
              </div>

              <div
                id="result-participants-count"
                class="text-xs text-muted mt-1">
                0 ausgew\u00e4hlt
              </div>

              <label
                id="result-other-sports-label"
                class="text-xs text-muted"
                style="display:flex;align-items:center;gap:7px;margin-top:8px;cursor:pointer">

                <input
                  id="result-show-other-sports"
                  type="checkbox"
                  onchange="ergebnisProfileFiltern()">

                Profile anderer Sportarten anzeigen
              </label>

              <div
                id="result-participants-help"
                class="text-xs text-muted mt-1">
              </div>
            </div>

            <div class="form-group">
              <label>Veranstaltung</label>

              <select
                id="result-competition"
                onchange="ergebnisVeranstaltungWechseln(this.value)">
                <option value="">
                  Keine / noch nicht angelegt
                </option>
                ${veranstaltungsOptionen}
              </select>
            </div>

            <div
              class="form-group"
              id="result-competition-free-group" style="${initialCompetition ? 'display:none' : ''}">

              <label>
                Veranstaltungsname
                <span class="required">*</span>
              </label>

              <input
                id="result-competition-name"
                type="text"
                placeholder="z. B. Junioren-Weltcup Innsbruck">

              <div class="text-xs text-muted mt-1">
                Wird verwendet, solange keine Veranstaltung
                in der Plattform angelegt ist.
              </div>
            </div>

            <div class="form-row cols-2">
              <div
                class="form-group"
                id="result-level-input-group" style="${initialCompetition ? 'display:none' : ''}">

                <label>Ebene</label>

                <select id="result-level">
                  <option value="">Bitte ausw\u00e4hlen</option>
                  <option value="school">Schule</option>
                  <option value="regional">
                    Regional-/Bezirksebene
                  </option>
                  <option value="state">Landesebene</option>
                  <option value="national">Bundesebene</option>
                  <option value="international">
                    International
                  </option>
                  <option value="european">
                    Europameisterschaft
                  </option>
                  <option value="world">
                    Weltmeisterschaft
                  </option>
                  <option value="olympic">
                    Olympisch/Paralympisch
                  </option>
                </select>

                <div class="text-xs text-muted mt-1">
                  Bei einer neuen Veranstaltung bitte die
                  Ebene festlegen.
                </div>
              </div>

              <div class="form-group">
                <label>Ebene der Veranstaltung</label>

                <div
                  id="result-level-display"
                  style="min-height:42px;display:flex;align-items:center;padding:9px 12px;border:1px solid #dfe5ec;border-radius:8px;background:#f7f9fc">
                  ${esc(competitionLevelLabelForResult(initialCompetition?.level))}
                </div>
              </div>
            </div>

            <div class="form-row cols-3">
              <div class="form-group">
                <label>
                  Datum
                  <span class="required">*</span>
                </label>

                <input
                  id="result-date"
                  type="date"
                  value="${initialCompetition?.starts_on || heute}">
              </div>

              <div class="form-group">
                <label>Sportart</label>

                <select id="result-sport" onchange="ergebnisSportWechseln(this.value)">
                  <option value="">-</option>
                  ${sportOptionen}
                </select>
              </div>

              <div class="form-group">
                <label>Ort</label>

                <input
                  id="result-location"
                  type="text"
                  value="${esc(initialCompetition?.location || '')}"
                  placeholder="z. B. Berlin">
              </div>
            </div>

<div class="form-row cols-2">
              <div class="form-group">
                <label>Disziplin</label>
                <input
                  id="result-discipline"
                  type="text"
                  placeholder="z.B. 500 m">
              </div>

              <div class="form-group">
                <label>Runde</label>
                <input
                  id="result-round"
                  type="text"
                  placeholder="z.B. Finale">
              </div>
            </div>

            <div class="form-row cols-3">
              <div class="form-group">
                <label>Platzierung</label>
                <input
                  id="result-placement"
                  type="number"
                  min="1"
                  placeholder="1"
                  oninput="ergebnisPlatzSynchronisieren(this.value)">
              </div>

              <div class="form-group">
                <label>Medaille</label>
                <select id="result-medal">
                  <option value="keine">keine</option>
                  <option value="Gold">Gold</option>
                  <option value="Silber">Silber</option>
                  <option value="Bronze">Bronze</option>
                </select>
              </div>

              <div class="form-group">
                <label>Status</label>
                <select id="result-status">
                  <option value="vorlaeufig">vorl\u00e4ufig</option>
                  <option value="bestaetigt">best\u00e4tigt</option>
                  <option value="veroeffentlicht">ver\u00f6ffentlicht</option>
                  <option value="korrigiert">korrigiert</option>
                </select>
              </div>
            </div>

            <div class="form-row cols-2">
              <div class="form-group">
                <label>Ergebnis / Spielstand</label>
                <input
                  id="result-text"
                  type="text"
                  placeholder="z. B. 15:12, 10,85 oder DNF">
              </div>

              <div class="form-group">
                <label>Einheit</label>
                <input
                  id="result-unit"
                  type="text"
                  placeholder="z. B. Punkte, Tore, Sekunden, Meter">
              </div>
            </div>

            <div class="form-group">
              <label>Numerischer Wert <span class="text-muted">(optional)</span></label>
              <input
                id="result-value"
                type="number"
                step="any"
                placeholder="z. B. 10.85">
              <div class="text-muted text-xs mt-1">
                Nur für statistische Auswertungen bei eindeutig numerischen Leistungen.
              </div>
            </div>

            <div class="form-group">
              <label>Kurzinfo</label>
              <textarea
                id="result-short-info"
                rows="3"
                placeholder="Optionaler Hinweis zum Ergebnis"></textarea>
            </div>

            <div
              id="result-error"
              class="alert alert-danger"
              style="display:none;margin-bottom:16px">
            </div>

            <div
              class="flex gap-2"
              style="justify-content:flex-end;flex-wrap:wrap">
              <button
                class="btn btn-ghost"
                onclick="navigateTo('dashboard')">
                Abbrechen
              </button>

              <button
                class="btn btn-primary"
                id="result-save-btn"
                onclick="speichereZentralesErgebnis()">
                Ergebnis speichern
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

  } catch (e) {
    console.error('[Ergebnisse]', e);

    return `
      <div class="page">
        <div class="alert alert-danger">
          Ergebnisformular konnte nicht geladen werden:
          ${esc(e.message)}
        </div>
      </div>
    `;
  }
}


function ergebnisNeuesProfilAnlegen() {
  if (typeof zeigeAthletProfilFormular !== 'function') {
    ergebnisFehler('Die Profilverwaltung ist nicht verf\u00fcgbar.');
    return;
  }

  zeigeAthletProfilFormular(null, {
    onSaved: async profil => {
      if (!profil?.id) {
        throw new Error('Das neue Profil besitzt keine ID.');
      }

      window._ergebnisProfile = [
        ...(window._ergebnisProfile || [])
          .filter(p => p.id !== profil.id),
        profil
      ];

      window._ergebnisProfile.sort((a, b) =>
        String(a.name || '').localeCompare(
          String(b.name || ''),
          'de'
        )
      );

      const select =
        document.getElementById('result-athlete');

      if (!select) return;

      let option = [...select.options]
        .find(o => o.value === profil.id);

      if (!option) {
        option = document.createElement('option');
        option.value = profil.id;
        select.appendChild(option);
      }

      option.textContent =
        profil.name +
        (profil.sportart ? ' \u00b7 ' + profil.sportart : '');

      select.value = profil.id;

      ergebnisAthletWechseln(profil.id);

      toast(
        'Profil angelegt und f\u00fcr das Ergebnis ausgew\u00e4hlt',
        'success'
      );
    }
  });
}



const ERGEBNIS_LEVEL_LABELS = {
  school: 'Schule',
  regional: 'Regional-/Bezirksebene',
  state: 'Landesebene',
  national: 'Bundesebene',
  international: 'International',
  european: 'Europameisterschaft',
  world: 'Weltmeisterschaft',
  olympic: 'Olympisch/Paralympisch',
};


function competitionLevelLabelForResult(level) {
  return ERGEBNIS_LEVEL_LABELS[level] ||
    level ||
    'Noch nicht festgelegt';
}



function ergebnisTypWechseln(resultType) {
  const type = resultType || 'individual';

  const singleGroup =
    document.getElementById(
      'result-athlete-single-group'
    );

  const participantsGroup =
    document.getElementById(
      'result-participants-group'
    );

  const participantsLabel =
    document.getElementById(
      'result-participants-label'
    );

  const participantsHelp =
    document.getElementById(
      'result-participants-help'
    );

  const title =
    document.getElementById(
      'result-form-title'
    );

  const usesSingle =
    type === 'individual';

  const usesParticipants = [
    'relay',
    'team',
    'match',
    'ranking'
  ].includes(type);

  if (singleGroup) {
    singleGroup.style.display =
      usesSingle ? '' : 'none';
  }

  if (participantsGroup) {
    participantsGroup.style.display =
      usesParticipants ? '' : 'none';
  }

  const labels = {
    individual: 'Einzelergebnis',
    relay: 'Staffelergebnis',
    team: 'Mannschaftsergebnis',
    match: 'Spiel / Begegnung',
    ranking: 'Gesamtwertung',
    summary: 'Sammelergebnis'
  };

  if (title) {
    title.textContent =
      labels[type] || 'Ergebnis erfassen';
  }

  if (participantsLabel) {
    participantsLabel.textContent =
      type === 'relay'
        ? 'Staffelmitglieder *'
        : type === 'team'
          ? 'Teammitglieder *'
          : type === 'ranking'
            ? 'Beteiligte Sportler/innen *'
            : 'Beteiligte Sportler/innen (optional)';
  }

  if (participantsHelp) {
    const help = {
      relay:
        'Mindestens zwei Profile ausw\u00e4hlen. ' +
        'Die Reihenfolge der Auswahl wird als Staffelreihenfolge verwendet.',

      team:
        'Mindestens zwei Profile ausw\u00e4hlen.',

      match:
        'Bei Spielen und Begegnungen ist die Auswahl optional.',

      ranking:
        'Mindestens ein Profil ausw\u00e4hlen.'
    };

    participantsHelp.textContent =
      help[type] || '';
  }

  ergebnisTeilnehmerGeaendert();
  ergebnisProfileFiltern();
}


function ergebnisLevelAnzeigen(level) {
  const display =
    document.getElementById('result-level-display');

  if (!display) return;

  display.textContent =
    ERGEBNIS_LEVEL_LABELS[level] ||
    level ||
    'Noch nicht festgelegt';
}


function ergebnisAktuelleSportId() {
  return document.getElementById('result-sport')
    ?.value || '';
}


function ergebnisProfileFiltern() {
  const sportId =
    ergebnisAktuelleSportId();

  const showOtherSports =
    document.getElementById(
      'result-show-other-sports'
    )?.checked || false;

  const search =
    String(
      document.getElementById(
        'result-participant-search'
      )?.value || ''
    )
      .trim()
      .toLowerCase();

  /*
   * Mehrfachauswahl
   */
  document
    .querySelectorAll(
      '.result-participant-option'
    )
    .forEach(item => {
      const itemSportId =
        item.dataset.sportId || '';

      const matchesSport =
        !sportId ||
        showOtherSports ||
        itemSportId === sportId;

      const matchesSearch =
        !search ||
        String(item.dataset.search || '')
          .includes(search);

      item.style.display =
        matchesSport && matchesSearch
          ? 'flex'
          : 'none';
    });

  /*
   * Einzelprofil-Dropdown
   */
  const athleteSelect =
    document.getElementById(
      'result-athlete'
    );

  if (athleteSelect) {
    [...athleteSelect.options]
      .forEach(option => {
        if (!option.value) {
          option.hidden = false;
          return;
        }

        const optionSportId =
          option.dataset.sportId || '';

        option.hidden =
          Boolean(
            sportId &&
            !showOtherSports &&
            optionSportId !== sportId
          );
      });

    const selectedOption =
      athleteSelect.options[
        athleteSelect.selectedIndex
      ];

    if (
      selectedOption?.value &&
      selectedOption.hidden
    ) {
      athleteSelect.value = '';
    }
  }

  const label =
    document.getElementById(
      'result-other-sports-label'
    );

  if (label) {
    label.style.display =
      sportId ? 'flex' : 'none';
  }
}


function ergebnisTeilnehmerGeaendert() {
  const checked = [
    ...document.querySelectorAll(
      '.result-participant-checkbox:checked'
    )
  ];

  const count =
    document.getElementById('result-participants-count');

  if (count) {
    count.textContent =
      checked.length + ' ausgew\u00e4hlt';
  }
}


function ergebnisTeilnehmerFiltern(value) {
  ergebnisProfileFiltern();
}


function ergebnisAusgewaehlteTeilnehmer() {
  return [
    ...document.querySelectorAll(
      '.result-participant-checkbox:checked'
    )
  ].map((checkbox, index) => ({
    athlete_profile_id: checkbox.value,
    position: index + 1
  }));
}


function ergebnisPlatzSynchronisieren(value) {
  const platz = Number(value);
  const select = document.getElementById('result-medal');

  if (!select) return;

  select.value =
    platz === 1 ? 'Gold' :
    platz === 2 ? 'Silber' :
    platz === 3 ? 'Bronze' :
    'keine';
}


function ergebnisSportWechseln(sportId) {
  const checkbox =
    document.getElementById(
      'result-show-other-sports'
    );

  if (checkbox) {
    checkbox.checked = false;
  }

  ergebnisProfileFiltern();
}


function ergebnisAthletWechseln(profileId) {
  const profil = (window._ergebnisProfile || [])
    .find(p => p.id === profileId);

  if (!profil || !profil.sportart) return;

  const sportSelect = document.getElementById('result-sport');
  if (!sportSelect) return;

  const sport = (window._ergebnisSports || [])
    .find(s =>
      String(s.name || '').toLowerCase() ===
      String(profil.sportart || '').toLowerCase()
    );

  if (sport) {
    sportSelect.value = sport.id;
  }
}


function ergebnisVeranstaltungWechseln(competitionId) {
  const freeGroup =
    document.getElementById('result-competition-free-group');

  const nameInput =
    document.getElementById('result-competition-name');

  if (!competitionId) {
    if (freeGroup) freeGroup.style.display = '';
    if (nameInput) nameInput.value = '';

    const levelGroup =
      document.getElementById('result-level-input-group');

    if (levelGroup) {
      levelGroup.style.display = '';
    }

    const levelSelect =
      document.getElementById('result-level');

    if (levelSelect) {
      levelSelect.value = '';
    }

    ergebnisLevelAnzeigen('');

    return;
  }

  const competition = (window._ergebnisCompetitions || [])
    .find(c => c.id === competitionId);

  if (!competition) return;

  if (freeGroup) freeGroup.style.display = 'none';
  if (nameInput) nameInput.value = competition.name || '';

  const dateInput = document.getElementById('result-date');
  const locationInput = document.getElementById('result-location');
  const sportInput = document.getElementById('result-sport');

  if (dateInput && competition.starts_on) {
    dateInput.value = competition.starts_on;
  }

  if (locationInput && competition.location) {
    locationInput.value = competition.location;
  }

  if (sportInput && competition.sport_id) {
    sportInput.value = competition.sport_id;
  }

  const otherSports =
    document.getElementById(
      'result-show-other-sports'
    );

  if (otherSports) {
    otherSports.checked = false;
  }

  ergebnisProfileFiltern();

  const levelGroup =
    document.getElementById('result-level-input-group');

  if (levelGroup) {
    levelGroup.style.display = 'none';
  }

  const levelSelect =
    document.getElementById('result-level');

  if (levelSelect) {
    levelSelect.value = competition.level || '';
  }

  ergebnisLevelAnzeigen(
    competition.level || ''
  );
}


function ergebnisFehler(text) {
  const el = document.getElementById('result-error');
  if (!el) return;

  el.textContent = text || '';
  el.style.display = text ? 'block' : 'none';
}


async function speichereZentralesErgebnis() {
  const btn =
    document.getElementById('result-save-btn');

  try {
    ergebnisFehler('');

    const resultType =
      document.getElementById('result-type')
        ?.value || 'individual';

    const athleteId =
      document.getElementById('result-athlete')
        ?.value || '';

    let competitionId =
      document.getElementById('result-competition')
        ?.value || '';

    const competitionName =
      document.getElementById(
        'result-competition-name'
      )?.value.trim() || '';

    const eventDate =
      document.getElementById('result-date')
        ?.value || '';

    const sportId =
      document.getElementById('result-sport')
        ?.value || null;

    const location =
      document.getElementById('result-location')
        ?.value.trim() || null;

    let participants = [];

    if (resultType === 'individual') {
      if (!athleteId) {
        ergebnisFehler(
          'Bitte einen Sportler oder eine ' +
          'Sportlerin ausw\u00e4hlen.'
        );
        return;
      }

      participants = [{
        athlete_profile_id: athleteId,
        position: 1
      }];

    } else if (
      ['relay', 'team', 'match', 'ranking']
        .includes(resultType)
    ) {
      participants =
        ergebnisAusgewaehlteTeilnehmer();
    }

    if (
      ['relay', 'team'].includes(resultType) &&
      participants.length < 2
    ) {
      ergebnisFehler(
        'Bitte mindestens zwei beteiligte ' +
        'Sportler/innen ausw\u00e4hlen.'
      );
      return;
    }

    if (
      resultType === 'ranking' &&
      participants.length < 1
    ) {
      ergebnisFehler(
        'Bitte mindestens ein beteiligtes ' +
        'Profil ausw\u00e4hlen.'
      );
      return;
    }

    if (!competitionId && !competitionName) {
      ergebnisFehler(
        'Bitte eine Veranstaltung ausw\u00e4hlen ' +
        'oder einen Veranstaltungsnamen eintragen.'
      );
      return;
    }

    if (!eventDate) {
      ergebnisFehler(
        'Bitte ein Datum angeben.'
      );
      return;
    }

    const placementRaw =
      document.getElementById('result-placement')
        ?.value || '';

    const valueRaw =
      document.getElementById('result-value')
        ?.value || '';

    const placement =
      placementRaw
        ? Number(placementRaw)
        : null;

    if (
      placement !== null &&
      (
        !Number.isInteger(placement) ||
        placement < 1
      )
    ) {
      ergebnisFehler(
        'Die Platzierung muss eine ganze Zahl ' +
        'ab 1 sein.'
      );
      return;
    }

    const numericValue =
      valueRaw
        ? Number(valueRaw)
        : null;

    if (
      numericValue !== null &&
      !Number.isFinite(numericValue)
    ) {
      ergebnisFehler(
        'Der numerische Wert ist ung\u00fcltig.'
      );
      return;
    }

    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Speichere...';
    }

    /*
     * Bei einer freien Eingabe wird zun?chst eine
     * echte Veranstaltung angelegt.
     */
    if (!competitionId) {
      const level =
        document.getElementById('result-level')
          ?.value || '';

      if (!level) {
        ergebnisFehler(
          'Bitte f\u00fcr die neue Veranstaltung ' +
          'eine Ebene ausw\u00e4hlen.'
        );
        return;
      }

      const { data: competition, error } =
        await Backend.client
          .from('competitions')
          .insert([{
            name: competitionName,
            location,
            starts_on: eventDate,
            ends_on: eventDate,
            level,
            sport_id: sportId,
            created_by: Auth.id()
          }])
          .select()
          .single();

      if (error) {
        throw new Error(
          'Veranstaltung konnte nicht angelegt ' +
          'werden: ' +
          error.message
        );
      }

      competitionId = competition.id;
    }

    const roleByType = {
      individual: 'athlete',
      relay: 'relay_member',
      team: 'team_member',
      match: 'player',
      ranking: 'athlete'
    };

    const participantRows =
      participants.map((participant, index) => ({
        athlete_profile_id:
          participant.athlete_profile_id,

        participant_role:
          roleByType[resultType] || 'athlete',

        position:
          participant.position || index + 1,

        is_reserve: false
      }));

    const resultData = {
      result_type: resultType,
      competition_id: competitionId,
      competition_name: null,

      athlete_profile_id:
        resultType === 'individual'
          ? athleteId
          : null,

      event_date: eventDate,
      location,
      sport_id: sportId,

      discipline:
        document.getElementById(
          'result-discipline'
        )?.value.trim() || null,

      round:
        document.getElementById(
          'result-round'
        )?.value.trim() || null,

      placement,
      medal:
        document.getElementById(
          'result-medal'
        )?.value || 'keine',

      result_value: numericValue,

      result_unit:
        document.getElementById(
          'result-unit'
        )?.value.trim() || null,

      result_text:
        document.getElementById(
          'result-text'
        )?.value.trim() || null,

      short_info:
        document.getElementById(
          'result-short-info'
        )?.value.trim() || null,

      status:
        document.getElementById(
          'result-status'
        )?.value || 'vorlaeufig'
    };

    const { data, error } =
      await Backend.client.rpc(
        'create_competition_result_with_participants',
        {
          p_result: resultData,
          p_participants: participantRows
        }
      );

    if (error) {
      throw new Error(error.message);
    }

    toast(
      'Ergebnis gespeichert',
      'success'
    );

    console.info(
      '[Ergebnisse] Gespeichert:',
      data?.id,
      resultType,
      participantRows.length
    );

    navigateTo('dashboard');

  } catch (e) {
    console.error(
      '[Ergebnisse] Speichern fehlgeschlagen:',
      e
    );

    ergebnisFehler(
      e.message ||
      'Ergebnis konnte nicht gespeichert werden.'
    );

  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Ergebnis speichern';
    }
  }
}
