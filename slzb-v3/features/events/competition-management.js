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
  const [
    competitionsResult,
    sportsResult,
    achievementsResult,
    resultsResult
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
      .select('id,competition_id')
  ]);

  if (competitionsResult.error) {
    throw new Error(competitionsResult.error.message);
  }

  if (sportsResult.error) {
    throw new Error(sportsResult.error.message);
  }

  if (achievementsResult.error) {
    throw new Error(achievementsResult.error.message);
  }

  if (resultsResult.error) {
    throw new Error(resultsResult.error.message);
  }

  window._competitionSports = sportsResult.data || [];

  const meldungen = new Map();
  const ergebnisse = new Map();

  for (const item of achievementsResult.data || []) {
    if (!item.competition_id) continue;

    meldungen.set(
      item.competition_id,
      (meldungen.get(item.competition_id) || 0) + 1
    );
  }

  for (const item of resultsResult.data || []) {
    if (!item.competition_id) continue;

    ergebnisse.set(
      item.competition_id,
      (ergebnisse.get(item.competition_id) || 0) + 1
    );
  }

  window._competitionsVerwaltung =
    (competitionsResult.data || []).map(c => ({
      ...c,
      meldungen_count: meldungen.get(c.id) || 0,
      ergebnisse_count: ergebnisse.get(c.id) || 0,
    }));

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
      onclick="zeigeCompetitionDetail('${esc(c.id)}')">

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
          onclick="event.stopPropagation();zeigeCompetitionDetail('${esc(c.id)}')">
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


function zeigeCompetitionDetail(id) {
  const c = (window._competitionsVerwaltung || [])
    .find(item => item.id === id);

  if (!c) {
    toast('Veranstaltung nicht gefunden', 'warning');
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';

  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '760px';

  const sport = competitionSportName(c.sport_id);

  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <h3 style="margin:0">${esc(c.name)}</h3>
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
          <div class="text-xs text-muted">Sportart</div>
          <strong>${esc(sport || 'Nicht festgelegt')}</strong>
        </div>

        <div class="card" style="padding:14px">
          <div class="text-xs text-muted">Ort</div>
          <strong>${esc(c.location || 'Nicht festgelegt')}</strong>
        </div>

        <div class="card" style="padding:14px">
          <div class="text-xs text-muted">Ebene</div>
          <strong>${esc(competitionLevelLabel(c.level))}</strong>
        </div>

        <div class="card" style="padding:14px">
          <div class="text-xs text-muted">Meldungen / Ergebnisse</div>
          <strong>
            ${c.meldungen_count} / ${c.ergebnisse_count}
          </strong>
        </div>
      </div>

      <div class="card" style="padding:16px;margin-bottom:12px">
        <h3 style="margin-top:0">Teilnehmer</h3>
        <p class="text-muted">
          Die Teilnehmerverwaltung wird im n\u00e4chsten Schritt
          mit den Athletenprofilen verbunden.
        </p>
      </div>

      <div class="card" style="padding:16px;margin-bottom:12px">
        <h3 style="margin-top:0">Ergebnisse</h3>
        <p class="text-muted">
          ${c.ergebnisse_count
            ? c.ergebnisse_count + ' strukturierte Ergebnisse vorhanden.'
            : 'Noch keine strukturierten Ergebnisse vorhanden.'
          }
        </p>
      </div>

      <div class="card" style="padding:16px">
        <h3 style="margin-top:0">Ergebnisprotokoll</h3>
        <p class="text-muted">
          LENEX, DSV8, Excel/CSV und sp\u00e4ter PDF werden hier
          angebunden.
        </p>
      </div>
    </div>

    <div class="modal-footer">
      <button
        class="btn btn-outline"
        onclick="zeigeCompetitionFormular('${esc(c.id)}')">
        Bearbeiten
      </button>

      <button
        class="btn btn-primary"
        onclick="this.closest('.modal-overlay').remove();navigateTo('ergebnis-erfassen',{competitionId:'${esc(c.id)}'})">
        + Ergebnis
      </button>
    </div>
  `;

  overlay.appendChild(modal);

  if (typeof schutzeModalVorAussenklick === 'function') {
    schutzeModalVorAussenklick(overlay, modal);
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
