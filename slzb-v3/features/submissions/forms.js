// ============================================================
// SLZB-Erfolge v3 - Meldungsformulare
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Neue Meldung ─────────────────────────────────────────────
function renderNeueMeldung() {
  if (!Auth.canDo('erfassen')) {
    return `<div class="page"><div class="alert alert-warning">Du bist nicht berechtigt, Meldungen zu erstellen.</div></div>`;
  }
  if (!APP.selectedMeldungsart) return renderMeldungsartAuswahl();
  const forms = {
    'Einzelerfolg':         renderEinzelerfolgForm,
    'Teamerfolg':           renderTeamerfolgForm,
    'Sammelmeldung':        renderSammelmeldungForm,
    'Mehrtitel-Athlet':     renderSammelmeldungForm,
    'Veranstaltungs-Bilanz':renderSammelmeldungForm,
    'Fertiger Artikel':     renderArtikelForm,
    'Minimalmeldung':       renderMinimalmeldungForm,
  };
  return (forms[APP.selectedMeldungsart]||renderMeldungsartAuswahl)();
}

function competitionMessageEventOptions() {
  const competitions = [...(window._competitionsVerwaltung || [])];
  const selectedId = String(
    APP.resultPrefill?.competition_id ||
    APP.competitionId ||
    ''
  );
  if (
    selectedId &&
    !competitions.some(item => String(item.id) === selectedId)
  ) {
    competitions.unshift({
      id: selectedId,
      name: APP.resultPrefill?.competition_name || 'Ausgewählte Veranstaltung'
    });
  }
  return competitions;
}

function competitionMessageEventOptionLabel(item, options) {
  const name = item.name || item.id;
  const duplicateName = options.some(other =>
    String(other.id) !== String(item.id) &&
    String(other.name || '').trim().toLocaleLowerCase() ===
      String(item.name || '').trim().toLocaleLowerCase()
  );
  return duplicateName ? `${name} · ${item.id}` : name;
}

function competitionMessageEventField() {
  const selectedId = String(
    APP.resultPrefill?.competition_id ||
    APP.competitionId ||
    ''
  );
  const competitions = competitionMessageEventOptions();
  const options = competitions
    .map(item => `
      <option value="${esc(item.id)}" data-name="${esc(item.name || '')}" ${String(item.id) === selectedId ? 'selected' : ''}>
        ${esc(competitionMessageEventOptionLabel(item, competitions))}
      </option>
    `)
    .join('');
  const disabled = APP.resultId ? ' disabled' : '';
  return `<div class="form-group">
    <label>Veranstaltung</label>
    <select id="f-wettbewerb-id" onchange="competitionMessageVeranstaltungWechsel(this.value)"${disabled}>
      <option value="">Keine vorhandene Veranstaltung zuordnen</option>
      ${options}
    </select>
    <input type="text" id="f-wettbewerb-text"
      placeholder="Freitext nur wenn keine vorhandene Veranstaltung passt"
      autocomplete="off" ${selectedId ? 'hidden' : ''}>
  </div>`;
}

function competitionMessageVeranstaltungWechsel(competitionId) {
  const textInput = document.getElementById('f-wettbewerb-text');
  if (!textInput) return;
  if (competitionId) textInput.value = '';
  textInput.hidden = Boolean(competitionId);
}

function competitionMessageSelectVeranstaltung(competitionId) {
  const select = document.getElementById('f-wettbewerb-id');
  if (!select) return;
  const selectedId = String(competitionId || '');
  const options = competitionMessageEventOptions();
  select.innerHTML = `
    <option value="">Keine vorhandene Veranstaltung zuordnen</option>
    ${options.map(item => `
      <option value="${esc(item.id)}" data-name="${esc(item.name || '')}">${esc(competitionMessageEventOptionLabel(item, options))}</option>
    `).join('')}
  `;
  select.value = selectedId;
  if (selectedId && !select.value) {
    select.add(new Option('Ausgewählte Veranstaltung', selectedId));
    select.value = selectedId;
  }
  competitionMessageVeranstaltungWechsel(select.value);
}

function competitionMessageNavigationParams() {
  return {
    ...(APP.competitionId ? { competitionId: APP.competitionId } : {}),
    ...(APP.returnToCompetitionWorkspace
      ? { returnToCompetitionWorkspace: true }
      : {}),
    ...(APP.resultId ? { resultId: APP.resultId } : {}),
    ...(APP.resultPrefill ? { resultPrefill: APP.resultPrefill } : {}),
    ...(APP.resultReturnContext
      ? { resultReturnContext: APP.resultReturnContext }
      : {}),
    ...(APP.messageReturnContext
      ? { messageReturnContext: APP.messageReturnContext }
      : {})
  };
}

function competitionMessageContextPrefill() {
  if (!document.getElementById('f-wettbewerb-id')) return;
  const apply = c => {
    if (c?.sport_id) {
      const sport = (window._competitionSports || [])
        .find(s => String(s.id) === String(c.sport_id));
      const sportInput = document.getElementById('f-sportart-text');
      if (sportInput && sport?.name && !sportInput.value) {
        sportInput.value = sport.name;
      }
    }
  };

  const selectedId = String(
    APP.resultPrefill?.competition_id ||
    APP.competitionId ||
    ''
  );
  competitionMessageSelectVeranstaltung(selectedId);
  let competition =
    (window._competitionsVerwaltung || [])
      .find(c => String(c.id) === selectedId);

  if (competition) {
    apply(competition);
  }

  if (
    (selectedId || !(window._competitionsVerwaltung || []).length) &&
    typeof ladeCompetitionVerwaltung === 'function'
  ) {
    ladeCompetitionVerwaltung().then(() => {
      competitionMessageSelectVeranstaltung(selectedId);
      competition = (window._competitionsVerwaltung || [])
        .find(c => String(c.id) === selectedId);
      apply(competition);
    }).catch(error => {
      console.error(
        '[Meldung] Veranstaltungskontext konnte nicht geladen werden:',
        error
      );
    });
  }

  if (APP.resultPrefill?.id &&
      String(APP.resultPrefill.id) === String(APP.resultId)) {
    competitionMessageResultPrefill(
      APP.resultPrefill,
      competition
    );
  }
}

function competitionMessageResultPrefill(result, competition = null) {
  const setSuggestedValue = (id, value) => {
    const input = document.getElementById(id);
    if (
      input &&
      value !== null &&
      value !== undefined &&
      value !== '' &&
      !input.value
    ) {
      input.value = String(value);
    }
  };

  const participants =
    (result.participants || [])
      .map(item => item.profile?.name)
      .filter(Boolean);

  const athleteName =
    participants.length === 1
      ? participants[0]
      : '';

  const eventName =
    competition?.name ||
    result.competition_name ||
    '';

  const placement =
    result.placement
      ? `${result.placement}. Platz`
      : '';

  const titleSuggestion =
    result.title ||
    [
      athleteName,
      placement,
      result.discipline,
      eventName
    ]
      .filter(Boolean)
      .join(' – ');

  setSuggestedValue('f-titel', titleSuggestion);
  setSuggestedValue('f-schueler-text', athleteName);
  setSuggestedValue(
    'f-team-text',
    participants.length > 1
      ? participants.join(' / ')
      : ''
  );
  setSuggestedValue('f-wettbewerb-id', result.competition_id);
  competitionMessageSelectVeranstaltung(result.competition_id);
  if (!result.competition_id) {
    setSuggestedValue('f-wettbewerb-text', eventName);
  }
  setSuggestedValue('f-datum', result.event_date);
  setSuggestedValue('f-disziplin', result.discipline);
  setSuggestedValue('f-platzierung', result.placement);
  setSuggestedValue('f-ort', result.location);
  setSuggestedValue('f-ergebnis-wert', result.result_value);
  setSuggestedValue('f-ergebnis-einheit', result.result_unit);
  setSuggestedValue('f-ergebnis-text', result.result_text);
  setSuggestedValue('f-kurzinfo', result.short_info);

  if (
    result.medal &&
    ['keine', 'Bronze', 'Silber', 'Gold'].includes(result.medal)
  ) {
    setSuggestedValue('f-medaille', result.medal);
  }

  const sport =
    (window._competitionSports || [])
      .find(item =>
        String(item.id) === String(result.sport_id)
      );
  setSuggestedValue(
    'f-sportart-text',
    sport?.name || ''
  );

  const notice =
    document.getElementById('form-errors');
  if (notice) {
    notice.innerHTML = `
      <div class="alert alert-info">
        Vorschläge aus Ergebnis-ID <code>${esc(result.id)}</code>.
        Die sportlichen Fakten bleiben im kanonischen Ergebnis gespeichert;
        nach dem Speichern wird diese Meldung über die Ergebnis-ID verknüpft.
      </div>
    `;
  }
}

function competitionMessageAbbrechen() {
  const context =
    APP.resultReturnContext;

  APP.selectedMeldungsart = null;
  if (context?.kind === 'result') {
    navigateTo('dashboard', {
      competitionId: context.competitionId || null,
      resultReturnContext: { ...context }
    });
    return;
  }

  if (APP.messageReturnContext?.kind === 'overview') {
    const returnContext = APP.messageReturnContext;
    navigateTo('meine-meldungen', {
      ...(returnContext.competitionId
        ? { competitionId: returnContext.competitionId }
        : {}),
      ...(returnContext.returnToCompetitionWorkspace
        ? { returnToCompetitionWorkspace: true }
        : {})
    });
    return;
  }

  if (APP.returnToCompetitionWorkspace) {
    competitionWorkspaceReturn();
    return;
  }

  navigateTo('neue-meldung', competitionMessageNavigationParams());
}

function competitionMessageNachSpeichern() {
  APP.selectedMeldungsart = null;
  if (
    APP.resultReturnContext?.kind === 'result' ||
    APP.messageReturnContext?.kind === 'overview'
  ) {
    competitionMessageAbbrechen();
    return;
  }
  if (APP.returnToCompetitionWorkspace) {
    competitionWorkspaceReturn();
    return;
  }
  navigateTo('meine-meldungen');
}

function competitionMessageAusUebersicht() {
  if (!Auth.canDo('erfassen')) {
    toast('Du bist nicht berechtigt, Meldungen zu erstellen.', 'warning');
    return;
  }
  APP.selectedMeldungsart = null;
  const returnContext = {
    kind: 'overview',
    competitionId: APP.competitionId || null,
    returnToCompetitionWorkspace: Boolean(APP.returnToCompetitionWorkspace)
  };
  navigateTo('neue-meldung', {
    ...(returnContext.competitionId
      ? { competitionId: returnContext.competitionId }
      : {}),
    ...(returnContext.returnToCompetitionWorkspace
      ? { returnToCompetitionWorkspace: true }
      : {}),
    messageReturnContext: returnContext
  });
}


// Meldungsart-Auswahl Modal

// Sportmeldungsart-Auswahl (nur Sporterfolge)
function zeigeSportmeldungsartAuswahl() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '520px';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>&#127941; Sporterfolg melden</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">&#10005;</button>
    </div>
    <div class="modal-body">
      <p style="font-size:.85rem;color:var(--slzb-text-muted);margin-bottom:16px">
        Welche Art von Sporterfolg möchtest du melden?
      </p>
      <div class="meldungsart-grid">
        ${[
          {art:'Einzelerfolg',     icon:'&#127941;', desc:'Ein Schüler, ein Ergebnis',           empfohlen:true},
          {art:'Teamerfolg',       icon:'&#127942;', desc:'Mehrere Schüler, gemeinsames Ergebnis',empfohlen:true},
          {art:'Sammelmeldung',    icon:'&#128202;', desc:'Mehrere Erfolge auf einmal eingeben',  empfohlen:true},
          {art:'Mehrtitel-Athlet', icon:'&#127941;', desc:'Ein Athlet, mehrere Titel'},
          {art:'Veranstaltungs-Bilanz', icon:'&#127963;', desc:'Gesamtergebnis einer Veranstaltung'},
          {art:'Minimalmeldung',   icon:'&#9889;',   desc:'Schnellmeldung, Details folgen später'},
        ].map(m=>`<div class="meldungsart-card" onclick="APP.selectedMeldungsart='${m.art}';navigateTo('neue-meldung',competitionMessageNavigationParams());this.closest('.modal-overlay').remove()">
          ${m.empfohlen?'<div style=\"position:absolute;top:6px;right:6px;background:#E2001A;color:#fff;font-size:.6rem;font-weight:700;padding:1px 5px;border-radius:8px\">&#9733; Häufig</div>':''}
          <div class="meldungsart-icon">${m.icon}</div>
          <div class="meldungsart-title">${m.art}</div>
          <div class="meldungsart-desc">${m.desc}</div>
        </div>`).join('')}
      </div>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function zeigeMeldungsartAuswahl() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '460px';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>&#8942; Weitere Meldungsarten</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">&#10005;</button>
    </div>
    <div class="modal-body">
      <p style="font-size:.85rem;color:var(--slzb-text-muted);margin-bottom:16px">
        Sonstige Ausgaben und spezielle Meldungsarten:
      </p>
      ${Auth.canDo('nichtSport') ? `
      <div style="margin-bottom:16px">
        <p style="font-size:.75rem;font-weight:700;color:var(--slzb-text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Sonstige Ausgaben</p>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="navigateTo('jubilaeum');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#127941;</span>
            <div style="text-align:left"><div style="font-weight:700">Jubiläum / Ehrung</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Besondere Anlässe und Ehrungen</div></div>
          </button>
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="navigateTo('schulnachrichten');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#128240;</span>
            <div style="text-align:left"><div style="font-weight:700">Schulnachricht / Foto-Karussell</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Ankündigungen, Events, Fotos</div></div>
          </button>
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="navigateTo('countdown');this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#9203;</span>
            <div style="text-align:left"><div style="font-weight:700">Countdown-Poster</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Veranstaltung ankündigen</div></div>
          </button>
        </div>
      </div>` : ''}
      <div>
        <p style="font-size:.75rem;font-weight:700;color:var(--slzb-text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Spezielle Meldungsarten</p>
        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="APP.selectedMeldungsart='Fertiger Artikel';navigateTo('neue-meldung',competitionMessageNavigationParams());this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#128240;</span>
            <div style="text-align:left"><div style="font-weight:700">Fertiger Artikel</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Text hochladen, KI extrahiert Daten</div></div>
          </button>
          <button class="btn btn-outline" style="justify-content:flex-start;gap:12px;padding:12px 16px"
            onclick="APP.selectedMeldungsart='Minimalmeldung';navigateTo('neue-meldung',competitionMessageNavigationParams());this.closest('.modal-overlay').remove()">
            <span style="font-size:1.2rem">&#9889;</span>
            <div style="text-align:left"><div style="font-weight:700">Minimalmeldung</div><div style="font-size:.75rem;color:var(--slzb-text-muted)">Schnellmeldung, Details folgen später</div></div>
          </button>
        </div>
      </div>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}
function renderMeldungsartAuswahl() {
  const competition = (window._competitionsVerwaltung || [])
    .find(c => String(c.id) === String(APP.competitionId));
  const sportArten = [
    {art:'Einzelerfolg',icon:'🏅',desc:'Ein Schüler, ein Wettbewerb, ein Ergebnis.'},
    {art:'Teamerfolg',icon:'🏆',desc:'Mehrere Schüler, Team/Mannschaft.'},
    {art:'Sammelmeldung',icon:'📊',desc:'CSV-Import oder Schnelleingabe.'},
    {art:'Mehrtitel-Athlet',icon:'🏅',desc:'Ein Athlet, mehrere Titel/Disziplinen auf einmal.'},
    {art:'Veranstaltungs-Bilanz',icon:'🏟️',desc:'Mehrere Athleten, eine Veranstaltung – ein Poster.'},
    {art:'Fertiger Artikel',icon:'📰',desc:'Artikeltext einreichen.'},
    {art:'Minimalmeldung',icon:'⚡',desc:'Schnellmeldung. Status: Unvollständig.'},
  ];
  const nichtSportArten = [
    {art:'Jubiläum',icon:'🏅',desc:'Jubiläum, Ehrung oder Festveranstaltung.',fn:"navigateTo('jubilaeum')"},
    {art:'Schulnachricht',icon:'📰',desc:'Ankündigung oder Information.',fn:"navigateTo('schulnachrichten')"},
    {art:'Countdown-Ankündigung',icon:'⏳',desc:'Veranstaltung ankündigen.',fn:"navigateTo('countdown')"},
  ];
  const kannNichtSport = Auth.canDo('nichtSport');
  return `<div class="page">
    <div class="page-header">
      <div>
        <h1>Neue Meldung</h1>
        ${APP.competitionId ? `<p class="text-muted">${competition?.name ? `<strong>Veranstaltung: ${esc(competition.name)}</strong><br>` : ''}Veranstaltungskontext wird für diese Meldung erhalten.</p>` : ''}
      </div>
      ${APP.messageReturnContext?.kind === 'overview'
        ? '<button class="btn btn-ghost btn-sm" onclick="competitionMessageAbbrechen()">← Zurück zu Meldungen</button>'
        : APP.returnToCompetitionWorkspace
          ? '<button class="btn btn-ghost btn-sm" onclick="competitionMessageAbbrechen()">← Zurück zur Veranstaltung</button>'
          : ''}
    </div>
    <h2 style="margin:0 0 12px;font-size:.85rem;color:#888;font-weight:700;letter-spacing:2px;text-transform:uppercase">Sportliche Erfolge</h2>
    <div class="meldungsart-grid">
      ${sportArten.map(m=>`<div class="meldungsart-card" onclick="APP.selectedMeldungsart='${m.art}';navigateTo('neue-meldung',competitionMessageNavigationParams())">
        <div class="meldungsart-icon">${m.icon}</div>
        <div class="meldungsart-title">${m.art}</div>
        <div class="meldungsart-desc">${m.desc}</div>
      </div>`).join('')}
    </div>
    ${kannNichtSport?`
    <h2 style="margin:24px 0 12px;font-size:.85rem;color:#888;font-weight:700;letter-spacing:2px;text-transform:uppercase">Sonstige Ausgaben</h2>
    <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
      <span>Diese Meldungen werden zur Prüfung an die Redaktion weitergeleitet.</span></div>
    <div class="meldungsart-grid">
      ${nichtSportArten.map(m=>`<div class="meldungsart-card" onclick="${m.fn}" style="border-color:rgba(201,162,39,0.4)">
        <div class="meldungsart-icon">${m.icon}</div>
        <div class="meldungsart-title">${m.art}</div>
        <div class="meldungsart-desc">${m.desc}</div>
      </div>`).join('')}
    </div>`:''}
  </div>`;
}


function formularKopf(titel, icon) {
  return `<div class="page-header flex items-center gap-3">
    <button class="btn btn-ghost btn-sm" onclick="competitionMessageAbbrechen()">${APP.resultReturnContext?.kind === 'result' ? '← Zurück zum Ergebnis' : APP.messageReturnContext?.kind === 'overview' ? '← Zurück zu Meldungen' : APP.returnToCompetitionWorkspace ? '← Zurück zur Veranstaltung' : '← Zurück'}</button>
    <div><h1>${icon} ${titel}</h1></div>
  </div>`;
}

function bilderBlock() {
  return `<div class="card mb-3">
    <div class="card-header"><h2>📷 Bilder <span class="text-muted text-sm">(optional, 0–n)</span></h2></div>
    <div class="card-body">
      <div class="alert alert-info"><span class="alert-icon">ℹ️</span>
        <span>Bilder nur hochladen wenn Nutzungsrechte vorhanden. <strong>Urheber und Quelle sind Pflichtfelder.</strong></span></div>
      <div class="alert alert-warning mt-2"><span class="alert-icon">⚠️</span>
        <span><strong>Teamfoto-Regel:</strong> Fehlt für eine abgebildete Person die Einwilligung, darf das Bild nicht verwendet werden.</span></div>
      <div id="bilder-liste"></div>
      <button class="btn btn-ghost btn-sm mt-2" onclick="addBildRow()">+ Bild hinzufügen</button>
    </div>
  </div>`;
}



// Kompakter Bilder-Block für Minimalmeldung (ohne Teamfoto-Warnung)
function bilderBlockKompakt() {
  return `<div id="bilder-liste"></div>
    <button class="btn btn-ghost btn-sm mt-2" onclick="addBildRow()">+ Bild hinzufügen</button>
    <div class="form-hint" style="margin-top:6px">JPG, PNG, WebP · max. 10 MB · Urheber erforderlich</div>`;
}

function kerndatenFelder(extra='') {
  return `<div id="form-errors"></div>

  <!-- Pflichtfelder -->
  <div class="form-group">
    <label>Titel <span class="required">*</span>
      <span style="font-weight:400;color:#888;font-size:.8rem"> – z.B. "Max Mustermann – 1. Platz 100m Rücken"</span>
    </label>
    <input type="text" id="f-titel" placeholder="z.B. Landesmeister 100m Sprint 2026" maxlength="300" style="font-size:1rem;padding:10px 12px">
  </div>
  <div class="form-row cols-2">
    <div class="form-group"><label>Sportart <span class="required">*</span></label>
      <input type="text" id="f-sportart-text" placeholder="z.B. Schwimmen" autocomplete="off"></div>
    <div class="form-group"><label>Datum <span class="required">*</span></label>
      <input type="date" id="f-datum"></div>
  </div>
  <div class="form-row cols-2">
    <div class="form-group"><label>Platzierung</label>
      <input type="number" id="f-platzierung" min="1" placeholder="1" oninput="syncPlatzMedaille(this.value)"></div>
    ${competitionMessageEventField()}
  </div>

  <!-- Weitere Details ausklappbar -->
  <details style="margin-top:8px;border:1px solid var(--slzb-border);border-radius:8px;padding:0">
    <summary style="padding:10px 14px;cursor:pointer;font-weight:600;color:var(--slzb-primary);list-style:none;display:flex;align-items:center;gap:8px">
      <span>⚙️ Weitere Details</span>
      <span style="font-weight:400;font-size:.8rem;color:#888">(Disziplin, Ort, Ebene, Ergebnis...)</span>
    </summary>
    <div style="padding:12px 14px;border-top:1px solid var(--slzb-border)">
      <div class="form-row cols-2">
        <div class="form-group"><label>Disziplin</label>
          <input type="text" id="f-disziplin" placeholder="z.B. 100m Sprint" autocomplete="off"></div>
        <div class="form-group"><label>Ort</label>
          <input type="text" id="f-ort" placeholder="z.B. Berlin"></div>
      </div>
      <div class="form-row cols-2">
        <div class="form-group"><label>Ebene</label>
          <select id="f-ebene"><option value="">–</option>${ebeneOptions()}</select></div>
        <div class="form-group"><label>Medaille</label>
          <select id="f-medaille" onchange="syncMedaillePlatz(this.value)">${['keine','Bronze','Silber','Gold'].map(m=>`<option>${m}</option>`).join('')}</select></div>
      </div>
      <div class="form-row cols-3">
        <div class="form-group"><label>Ergebnis (Wert)</label>
          <input type="number" id="f-ergebnis-wert" step="0.001" placeholder="10.85"></div>
        <div class="form-group"><label>Einheit</label>
          <input type="text" id="f-ergebnis-einheit" placeholder="Sek / m / Pkt"></div>
        <div class="form-group"><label>Ergebnis (Text)</label>
          <input type="text" id="f-ergebnis-text" placeholder="z.B. Neuer Schulrekord"></div>
      </div>
      <div class="form-group"><label>Kurzinfo</label>
        <textarea id="f-kurzinfo" rows="2" placeholder="Kurze Beschreibung..."></textarea></div>
    </div>
  </details>
  ${extra}`;
}

function bindKerndatenAC() {
  setTimeout(()=>{
    bindSportartAC('f-sportart-text','f-disziplin');
    bindAutocomplete('f-wettbewerb-text', SLZB_DB.wettbewerbe.map(w=>w.name));
  },100);
}


// Auto-Titel-Generierung
function autoGeneriereErfolgsTitel() {
  const titelEl = document.getElementById('f-titel');
  if (!titelEl || titelEl.dataset.manuell === '1') return; // Manuell eingegeben → nicht überschreiben
  
  const athlet = document.getElementById('f-schueler-text')?.value.trim();
  const platz = document.getElementById('f-platzierung')?.value;
  const wettbewerb = document.getElementById('f-wettbewerb-text')?.value.trim();
  const disziplin = document.getElementById('f-disziplin')?.value.trim();
  
  if (!athlet && !wettbewerb) return;
  
  const mi = {1:'Gold',2:'Silber',3:'Bronze'};
  const platzText = platz ? (mi[platz] ? mi[platz]+' bei' : platz+'. Platz bei') : 'Erfolg bei';
  const titel = [
    athlet || '',
    platzText,
    disziplin ? disziplin+' –' : '',
    wettbewerb || '',
  ].filter(Boolean).join(' ').replace(/\s+/g,' ').trim();
  
  if (titel.length > 5) titelEl.value = titel;
}

function renderEinzelerfolgForm() {
  const html = `<div class="page">
    ${formularKopf('Einzelerfolg melden','🏅')}
    <div class="card mb-3">
      <div class="card-header"><h2>Kerndaten</h2></div>
      <div class="card-body">
        ${kerndatenFelder(`
        <div class="form-group">
          <label>Athlet/in <span class="required">*</span> <span class="hint">(Name erscheint auf dem Poster)</span></label>
          <input type="text" id="f-schueler-text"
            placeholder="z.B. Max Mustermann" autocomplete="off"
            style="border-left:3px solid #E2001A">
        </div>
        <div class="form-group"><label>Quell-URL</label>
          <input type="url" id="f-quelle" placeholder="https://..."></div>\n          <div class=\"form-group\"><label>Video-URL <span class=\"text-muted text-xs\">(YouTube/Vimeo, optional)</span></label>\n          <input type=\"url\" id=\"f-video-url\" placeholder=\"https://www.youtube.com/watch?v=...\" oninput=\"videoUrlVorschauInline(this)\">\n          <div id=\"f-video-status\" class=\"text-xs mt-1\" style=\"color:#888\"></div></div>`)}
      </div>
    </div>
    ${bilderBlock()}
    <div class="card"><div class="card-footer">
      <button class="btn btn-ghost" onclick="competitionMessageAbbrechen()">Abbrechen</button>
      <button class="btn btn-outline" onclick="speichereErfolg('Entwurf','Einzelerfolg')">💾 Entwurf</button>
      <button class="btn btn-primary" onclick="speichereErfolg('Eingereicht','Einzelerfolg')">📤 Einreichen</button>
    </div></div>
  </div>`;
  setTimeout(()=>{
    bindKerndatenAC();
    // Smarte Defaults setzen
    const datumEl = document.getElementById('f-datum');
    if (datumEl && !datumEl.value) {
      datumEl.value = new Date().toISOString().slice(0,10); // Heute
    }
    const ebeneEl = document.getElementById('f-ebene');
    if (ebeneEl && !ebeneEl.value) {
      ebeneEl.value = 'Bundesebene'; // Häufigster Wert
    }
    // Sportart aus letzter Meldung vorausfüllen
    const letztesMeldung = APP._erfolgeCache?.find(e => e.melderId === Auth.id());
    if (letztesMeldung?.sportartText) {
      const sportEl = document.getElementById('f-sportart-text');
      if (sportEl && !sportEl.value) sportEl.value = letztesMeldung.sportartText;
    }
  }, 100);
  return html;
}

function renderTeamerfolgForm() {
  APP._teamBeteiligte = [];
  const html = `<div class="page">
    ${formularKopf('Teamerfolg melden','🏆')}
    <div class="card mb-3">
      <div class="card-header"><h2>Team & Kerndaten</h2></div>
      <div class="card-body">
        ${kerndatenFelder(`
        <div class="form-group">
          <label>Team / Mannschaft <span class="hint">(Freitext)</span></label>
          <input type="text" id="f-team-text"
            placeholder="z.B. Staffel 4×100m Männer" autocomplete="off">
        </div>`)}
      </div>
    </div>
    <div class="card mb-3">
      <div class="card-header"><h2>👥 Beteiligte Personen</h2></div>
      <div class="card-body">
        <div class="alert alert-info"><span class="alert-icon">ℹ️</span>
          <span>Namen als Freitext – keine Vorregistrierung nötig.</span></div>
        <div class="form-row cols-2 mt-3">
          <div class="form-group"><label>Name hinzufügen</label>
            <input type="text" id="schueler-add-text"
              placeholder="z.B. Max M., Klasse 10a" autocomplete="off"></div>
          <div class="form-group"><label>Rolle</label>
            <select id="schueler-add-rolle">
              ${['Athlet','Kapitän','Ersatz','Trainer','Betreuer','Sonstiges'].map(r=>`<option>${r}</option>`).join('')}
            </select></div>
        </div>
        <button class="btn btn-outline btn-sm mb-3" onclick="addFreitextZuTeam()">+ Hinzufügen</button>
        <div id="team-beteiligte-liste"><p class="text-muted text-sm">Noch keine Beteiligten.</p></div>
      </div>
    </div>
    ${bilderBlock()}
    <div class="card"><div class="card-footer">
      <button class="btn btn-ghost" onclick="competitionMessageAbbrechen()">Abbrechen</button>
      <button class="btn btn-outline" onclick="speichereTeamerfolg('Entwurf')">💾 Entwurf</button>
      <button class="btn btn-primary" onclick="speichereTeamerfolg('Eingereicht')">📤 Einreichen</button>
    </div></div>
  </div>`;
  setTimeout(()=>{ bindKerndatenAC(); }, 100);
  return html;
}

function addFreitextZuTeam() {
  const text = document.getElementById('schueler-add-text')?.value?.trim()||'';
  const rolle = document.getElementById('schueler-add-rolle')?.value||'Athlet';
  if (!text) { toast('Bitte Name eingeben','warning'); return; }
  if (APP._teamBeteiligte.find(b=>b.anzeigename===text)) { toast('Name bereits in der Liste','warning'); return; }
  APP._teamBeteiligte.push({ schuelerId:null, anzeigename:text, rolle, einwilligungsstatus:'Nicht geprüft' });
  renderTeamBeteiligteFreitext();
  document.getElementById('schueler-add-text').value='';
}
function removeFreitextVonTeam(name) {
  APP._teamBeteiligte = APP._teamBeteiligte.filter(b=>b.anzeigename!==name);
  renderTeamBeteiligteFreitext();
}
function renderTeamBeteiligteFreitext() {
  const c = document.getElementById('team-beteiligte-liste'); if(!c) return;
  if (!APP._teamBeteiligte.length) { c.innerHTML='<p class="text-muted text-sm">Noch keine Beteiligten.</p>'; return; }
  c.innerHTML=`<div class="schueler-chips">
    ${APP._teamBeteiligte.map(b=>`<div class="schueler-chip">
      <span>${esc(b.anzeigename)}</span>
      <span class="text-xs text-muted">(${esc(b.rolle)})</span>
      <span class="chip-remove" onclick="removeFreitextVonTeam('${esc(b.anzeigename)}')">✕</span>
    </div>`).join('')}
  </div>`;
}
