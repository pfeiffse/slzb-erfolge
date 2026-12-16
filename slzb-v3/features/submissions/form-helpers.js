// ============================================================
// SLZB-Erfolge v3 - Formular-Interaktionen und Validierung
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// Auto-Fill: Sportart aus Profil wenn Athlet-Name eingegeben
let _autoFillTimer = null;
async function fuelleAthletAusProfil(name) {
  clearTimeout(_autoFillTimer);
  if (!name || name.length < 3) return;
  _autoFillTimer = setTimeout(async () => {
    try {
      const profile = await ladeAthletenProfile(name);
      if (!profile.length) return;
      // Bestes Match: exakter Name bevorzugt
      const profil = profile.find(p => p.name.toLowerCase() === name.toLowerCase()) || profile[0];
      // Sportart vorausfüllen wenn noch leer
      const sportartEl = document.getElementById('f-sportart-text');
      if (sportartEl && !sportartEl.value && profil.sportart) {
        sportartEl.value = profil.sportart;
      }
      // Profil-ID für spätere Verknüpfung merken
      window._letzteProfilId = profil.id;
      // Visueller Hinweis
      const athletEl = document.getElementById('f-schueler-text');
      if (athletEl) {
        const hint = athletEl.closest('.form-group')?.querySelector('.field-hint');
        if (hint) {
          hint.innerHTML = `<span style="color:#4caf50">✅ Profil gefunden: ${esc(profil.name)}${profil.sportart?' · '+esc(profil.sportart):''}</span>`;
        }
      }
    } catch(e) { window._letzteProfilId = null; }
  }, 600);
}

// ── Interaktionen ────────────────────────────────────────────
function switchTab(id) {
  document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  const panel=document.getElementById('tab-'+id); if(panel) panel.classList.add('active');
  document.querySelectorAll('.tab-btn').forEach(b=>{
    if(b.getAttribute('onclick')?.includes(`'${id}'`)) b.classList.add('active');
  });
  // Autosave starten wenn Bearbeiten-Tab geöffnet wird
  if (id === 'bearbeiten' && typeof initAutosave === 'function') {
    setTimeout(initAutosave, 100);
  }
  // Zeichen-Zähler und Validierung initialisieren
  if (typeof initZeichenZaehler === 'function') setTimeout(initZeichenZaehler, 100);
  if (typeof initFormValidierung === 'function') setTimeout(initFormValidierung, 100);
}


function removeSchuelerVonTeam(id) {
  APP._teamBeteiligte=APP._teamBeteiligte.filter(b=>b.schuelerId!==id);
  renderTeamBeteiligteUI();
}
function renderTeamBeteiligteUI() {
  const c=document.getElementById('team-beteiligte-liste'); if(!c) return;
  if(!APP._teamBeteiligte.length){c.innerHTML='<p class="text-muted text-sm">Noch keine Beteiligten.</p>';return;}
  const hatFehlende=APP._teamBeteiligte.some(b=>{const s=SLZB_DB.getSchueler(b.schuelerId);return !s?.ew?.foto||s?.ewWiderruf;});
  c.innerHTML=`<div class="schueler-chips">
    ${APP._teamBeteiligte.map(b=>{
      const s=SLZB_DB.getSchueler(b.schuelerId);
      const ok=s?.ew?.foto&&!s?.ewWiderruf;
      return`<div class="schueler-chip">
        <span>${esc(s?.anzeigename||b.schuelerId)}</span>
        <span class="text-xs text-muted">(${esc(b.rolle)})</span>
        <span class="chip-status">${ok?'✅':'⚠️'}</span>
        <span class="chip-remove" onclick="removeSchuelerVonTeam('${b.schuelerId}')">✕</span>
      </div>`;}).join('')}
    </div>
    ${hatFehlende?'<div class="alert alert-warning mt-2"><span class="alert-icon">⚠️</span><span>Mindestens eine Person hat keine Fotofreigabe. Teamfotos dürfen nicht verwendet werden.</span></div>':''}`;
}

function addBildRow() {
  const id=++APP._bildZaehler;
  const c=document.getElementById('bilder-liste'); if(!c) return;
  const div=document.createElement('div');
  div.id=`bild-row-${id}`; div.className='card mb-2'; div.style.padding='14px';
  div.innerHTML=`<div class="flex items-center gap-2 mb-2">
    <strong class="text-sm">Bild ${id}</strong>
    <span id="bild-info-${id}" style="font-size:.75rem;color:var(--slzb-text-muted)"></span>
    <button class="btn btn-ghost btn-sm" onclick="document.getElementById('bild-row-${id}').remove()">✕</button>
  </div>
  <div id="bild-preview-${id}" style="display:none;margin-bottom:10px">
    <img style="max-height:120px;max-width:100%;border-radius:6px;object-fit:contain;background:#f0f0f0" alt="Vorschau">
  </div>
  <div class="form-row cols-3">
    <div class="form-group">
      <label>Datei <span style="font-size:.72rem;color:var(--slzb-text-muted)">(max. 10 MB)</span></label>
      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif"
        id="bild-file-${id}"
        onchange="bildDateiGewaehlt(this, ${id})">
      <div id="bild-fehler-${id}" style="color:#E2001A;font-size:.75rem;margin-top:3px;display:none"></div>
    </div>
    <div class="form-group"><label>Urheber / Fotograf <span class="required">*</span></label>
      <input type="text" id="bild-urheber-${id}" placeholder="Name des Fotografen"></div>
    <div class="form-group"><label>Quelle</label>
      <input type="text" id="bild-quelle-${id}" placeholder="z.B. SLZB-Archiv" value="SLZB-Archiv"></div>
  </div>
  <div class="form-row cols-2">
    <div class="form-group"><label>Bildunterschrift</label><input type="text" id="bild-caption-${id}"></div>
    <div class="form-group"><label>Alternativtext</label><input type="text" id="bild-alt-${id}"></div>
  </div>`;
  c.appendChild(div);
}

// Datei-Validierung bei Auswahl
function bildDateiGewaehlt(input, id) {
  const fehlerEl = document.getElementById(`bild-fehler-${id}`);
  const infoEl   = document.getElementById(`bild-info-${id}`);
  const prevEl   = document.getElementById(`bild-preview-${id}`);
  if (!input.files?.length) return;
  const datei = input.files[0];

  // Format prüfen
  const erlaubteTypen = ['image/jpeg','image/png','image/webp','image/gif'];
  if (!erlaubteTypen.includes(datei.type)) {
    fehlerEl.textContent = `❌ Ungültiges Format: ${datei.type || 'unbekannt'}. Erlaubt: JPG, PNG, WebP, GIF`;
    fehlerEl.style.display = 'block';
    input.value = '';
    if (prevEl) prevEl.style.display = 'none';
    return;
  }

  // Größe prüfen
  const maxMB = 10;
  if (datei.size > maxMB * 1024 * 1024) {
    const istMB = (datei.size / 1024 / 1024).toFixed(1);
    fehlerEl.textContent = `❌ Datei zu groß: ${istMB} MB (max. ${maxMB} MB)`;
    fehlerEl.style.display = 'block';
    input.value = '';
    if (prevEl) prevEl.style.display = 'none';
    return;
  }

  // Alles OK
  fehlerEl.style.display = 'none';
  const kb = datei.size < 1024*1024
    ? Math.round(datei.size/1024) + ' KB'
    : (datei.size/1024/1024).toFixed(1) + ' MB';
  if (infoEl) infoEl.textContent = `✓ ${datei.name} (${kb})`;

  // Vorschau
  if (prevEl) {
    const reader = new FileReader();
    reader.onload = e => {
      const img = prevEl.querySelector('img');
      if (img) { img.src = e.target.result; prevEl.style.display = 'block'; }
    };
    reader.readAsDataURL(datei);
  }
}

function leseDatenAusFormular(meldungsart) {
  const sportartText=document.getElementById('f-sportart-text')?.value?.trim()||'';
  const competitionSelect=document.getElementById('f-wettbewerb-id');
  const competitionId=competitionSelect?.value?.trim()||null;
  const wettbewerbText=competitionId
    ? competitionSelect.selectedOptions?.[0]?.dataset?.name||
      competitionSelect.selectedOptions?.[0]?.textContent?.trim()||''
    : document.getElementById('f-wettbewerb-text')?.value?.trim()||'';
  const sp=SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportartText.toLowerCase());
  return {
    titel:           document.getElementById('f-titel')?.value?.trim()||'',
    sportartId:      sp?.id||null, sportartText,
    disziplin:       document.getElementById('f-disziplin')?.value||'',
    wettbewerbId:    competitionId || null,
    wettbewerbText,
    datum:           document.getElementById('f-datum')?.value||null,
    datumBis:        document.getElementById('f-datum-bis')?.value||null,
    ort:             document.getElementById('f-ort')?.value||'',
    ebene:           document.getElementById('f-ebene')?.value||'',
    platzierung:     document.getElementById('f-platzierung')?.value?Number(document.getElementById('f-platzierung').value):null,
    medaille:        document.getElementById('f-medaille')?.value||'keine',
    ergebnisWert:    document.getElementById('f-ergebnis-wert')?.value?Number(document.getElementById('f-ergebnis-wert').value):null,
    ergebnisEinheit: document.getElementById('f-ergebnis-einheit')?.value||'',
    ergebnisText:    document.getElementById('f-ergebnis-text')?.value||'',
    kurzinfo:        document.getElementById('f-kurzinfo')?.value||'',
    quelleUrl:       document.getElementById('f-quelle')?.value||'',
    videoUrl:        document.getElementById('f-video-url')?.value?.trim()||null,
    meldungsart,
  };
}


// ══════════════════════════════════════════════════════════════
// EINHEITLICHES VALIDIERUNGSSCHEMA
// Wird sowohl im Frontend als auch als Referenz für Backend genutzt
// ══════════════════════════════════════════════════════════════

const VALIDIERUNGSREGELN = {
  einzelerfolg: {
    titel:       { pflicht: true,  min: 3,   max: 200, label: 'Titel' },
    sportartText:{ pflicht: true,  min: 2,   max: 50,  label: 'Sportart' },
    datum:       { pflicht: true,  typ: 'datum', label: 'Datum' },
    athletText:  { pflicht: true,  min: 2,   max: 100, label: 'Athlet/Team',
                   hinweis: 'Name des Athleten oder Teams' },
    platzierung: { pflicht: false, min: 1,   max: 999, typ: 'zahl', label: 'Platzierung' },
    medaille:    { pflicht: false, werte: ['Gold','Silber','Bronze','keine'], label: 'Medaille' },
  },
  teamerfolg: {
    titel:       { pflicht: true,  min: 3,   max: 200, label: 'Titel' },
    sportartText:{ pflicht: true,  min: 2,   max: 50,  label: 'Sportart' },
    datum:       { pflicht: true,  typ: 'datum', label: 'Datum' },
    teamName:    { pflicht: true,  min: 2,   max: 100, label: 'Team/Mannschaft' },
  },
  athletenProfil: {
    vorname:     { pflicht: true,  min: 1,   max: 50,  label: 'Vorname' },
    nachname:    { pflicht: true,  min: 1,   max: 50,  label: 'Nachname' },
    sportart:    { pflicht: false, min: 2,   max: 50,  label: 'Sportart' },
  },
}

// ── Schema-Erweiterungen für alle Formulare ──────────────────────
// Modular: bestehende Regeln bleiben unverändert

Object.assign(VALIDIERUNGSREGELN, {

  // Minimalmeldung: nur Kurzinfo + Sportart + Datum Pflicht, Titel optional (wird auto-generiert)
  minimalmeldung: {
    kurzinfo:    { pflicht: true,  min: 5,   max: 500, label: 'Kurzinfo' },
    sportartText:{ pflicht: true,  min: 2,   max: 50,  label: 'Sportart' },
    datum:       { pflicht: true,  typ: 'datum', label: 'Datum' },
    titel:       { pflicht: false, min: 0,   max: 200, label: 'Titel' },
  },

  athletenProfil: {
    vorname:  { pflicht: true,  min: 1, max: 50,  label: 'Vorname' },
    nachname: { pflicht: true,  min: 1, max: 50,  label: 'Nachname' },
    sportart: { pflicht: false, min: 2, max: 50,  label: 'Sportart' },
    klasse:   { pflicht: false, min: 1, max: 20,  label: 'Klasse' },
    kader:    { pflicht: false, min: 2, max: 100, label: 'Kader' },
  },

  veranstaltung: {
    veranstaltung: { pflicht: true,  min: 3, max: 100, label: 'Veranstaltungsname' },
    sportart:      { pflicht: false, min: 2, max: 50,  label: 'Sportart' },
    ort:           { pflicht: false, min: 2, max: 100, label: 'Ort' },
  },

  ergebnisUpdate: {
    athlet:      { pflicht: true,  label: 'Athlet' },
    platzierung: { pflicht: true,  min: 1, max: 999, typ: 'zahl', label: 'Platzierung' },
    wettbewerb:  { pflicht: true,  min: 3, max: 100, label: 'Wettbewerb' },
    disziplin:   { pflicht: false, min: 1, max: 50,  label: 'Disziplin' },
  },

  schnellMeldung: {
    wettbewerb:  { pflicht: true,  min: 3, max: 100, label: 'Wettbewerb' },
    platzierung: { pflicht: true,  min: 1, max: 999, typ: 'zahl', label: 'Platzierung' },
  },

  votingKampagne: {
    titel: { pflicht: true, min: 3, max: 100, label: 'Titel der Abstimmung' },
    monat: { pflicht: true, label: 'Monat' },
  },

  teamerfolg: {
    titel:       { pflicht: true, min: 3, max: 200, label: 'Titel' },
    sportartText:{ pflicht: true, min: 2, max: 50,  label: 'Sportart' },
    datum:       { pflicht: true, typ: 'datum',     label: 'Datum' },
  },
});

// Hilfsfunktion: Formular-Felder validieren und Fehler anzeigen
function zeigeValidierungsFehler(fehler, containerId) {
  const el = containerId ? document.getElementById(containerId) : null;
  if (!fehler.length) {
    if (el) el.innerHTML = '';
    return true;
  }
  const html = `<div class="alert alert-danger">
    <span class="alert-icon">❌</span>
    <ul style="margin:0;padding-left:16px">
      ${fehler.map(f => `<li>${esc(f)}</li>`).join('')}
    </ul>
  </div>`;
  if (el) el.innerHTML = html;
  else toast(fehler[0], 'danger');
  return false;
}

;

// Einheitliche Validierungsfunktion
function validiereNachSchema(daten, schema) {
  const fehler = [];
  for (const [feld, regel] of Object.entries(schema)) {
    const wert = daten[feld];
    const leer = !wert?.toString().trim();

    if (regel.pflicht && leer) {
      fehler.push(`${regel.label} ist ein Pflichtfeld`);
      // Visuelles Feedback
      const el = document.getElementById('f-' + feld) ||
                 document.getElementById('ap-' + feld) ||
                 document.getElementById(feld);
      if (el) {
        el.classList.add('error');
        el.addEventListener('input', () => el.classList.remove('error'), { once: true });
      }
      continue;
    }
    if (leer) continue; // Optional und leer → OK

    const str = wert.toString().trim();
    if (regel.min && str.length < regel.min)
      fehler.push(`${regel.label} muss mindestens ${regel.min} Zeichen haben`);
    if (regel.max && str.length > regel.max)
      fehler.push(`${regel.label} darf maximal ${regel.max} Zeichen haben`);
    if (regel.typ === 'datum') {
      const d = new Date(str);
      if (isNaN(d)) fehler.push(`${regel.label} ist kein gültiges Datum`);
      else if (d > new Date(Date.now() + 365*24*60*60*1000))
        fehler.push(`${regel.label} liegt mehr als 1 Jahr in der Zukunft`);
      else if (d < new Date('2000-01-01'))
        fehler.push(`${regel.label} vor dem Jahr 2000`);
    }
    if (regel.typ === 'zahl') {
      const n = parseInt(str);
      if (isNaN(n)) fehler.push(`${regel.label} muss eine Zahl sein`);
      else if (regel.min && n < regel.min) fehler.push(`${regel.label} muss mindestens ${regel.min} sein`);
      else if (regel.max && n > regel.max) fehler.push(`${regel.label} darf maximal ${regel.max} sein`);
    }
    if (regel.werte && !regel.werte.includes(str))
      fehler.push(`${regel.label}: ungültiger Wert "${str}"`);
  }

  // Medaille ↔ Platz Konsistenz
  if (daten.medaille && daten.medaille !== 'keine' && daten.platzierung) {
    const erwarteterPlatz = {Gold:1, Silber:2, Bronze:3};
    const erwartet = erwarteterPlatz[daten.medaille];
    if (erwartet && daten.platzierung !== erwartet) {
      fehler.push(`${daten.medaille} entspricht normalerweise Platz ${erwartet} (aktuell: ${daten.platzierung})`);
    }
  }
  return fehler;
}

function validiereFormular(daten, meldungsart) {
  const fehler=[];
  // Titel: Pflichtfeld außer bei Minimalmeldung (dort wird er auto-generiert)
  if(meldungsart !== 'Minimalmeldung' && !daten.titel?.trim()) fehler.push('Titel ist Pflichtfeld');
  if(!daten.sportartId&&!daten.sportartText) fehler.push('Sportart ist Pflichtfeld');
  if(!daten.datum) fehler.push('Datum ist Pflichtfeld');
  else {
    const d=new Date(daten.datum);
    if(isNaN(d)) fehler.push('Datum ist ungültig');
    else if(d>new Date(Date.now()+365*24*60*60*1000)) fehler.push('Datum liegt mehr als 1 Jahr in der Zukunft');
    else if(d<new Date('2000-01-01')) fehler.push('Datum vor dem Jahr 2000');
  }
  if(daten.platzierung!==null&&daten.platzierung<1) fehler.push('Platzierung muss mindestens 1 sein');
  if(meldungsart==='Minimalmeldung'&&!daten.kurzinfo?.trim()) fehler.push('Kurzinfo ist Pflichtfeld');
  return fehler;
}
