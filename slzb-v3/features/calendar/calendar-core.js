// ============================================================
// SLZB-Erfolge v3 - Kalender-Kern
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// KALENDER-ANSICHT
// ══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════════════
// KALENDER-VERWALTUNG
// ══════════════════════════════════════════════════════════════

// Benutzerdefinierte Kalender-Einträge aus Supabase laden
async function ladeKalenderEintraege() {
  try {
    const { data, error } = await Backend.client
      .from('kalender_eintraege')
      .select('*')
      .order('datum');
    if (error) { console.warn('Kalender laden:', error.message); return []; }
    return (data||[]).map(e => ({
      datum: e.datum,
      datumBis: e.datum_bis || null,
      datumAnzeige: e.datum_anzeige || new Date(e.datum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}),
      sportart: e.sportart,
      veranstaltung: e.veranstaltung,
      ort: e.ort || '',
      klasse: e.klasse || '',
      teilnahme: e.teilnahme || 'Ja',
      prioritaet: e.prioritaet || 4,
      prioritaetText: e.prioritaet_text || '4 – Regulär',
      _id: e.id,
      _eigener: e.erstellt_von === Auth.id(),
    }));
  } catch(e) { return []; }
}

// Neuen Kalender-Eintrag erstellen / bearbeiten
function zeigeKalenderEintragModal(eintrag = null) {
  const istNeu = !eintrag;
  const istSlzbTermin = eintrag && !eintrag._eigener && !eintrag._id;
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '560px';

  const sportartOptionen = SLZB_DB.sportarten.map(s =>
    `<option value="${esc(s.name)}" ${eintrag?.sportart===s.name?'selected':''}>${esc(s.name)}</option>`
  ).join('');

  const prioOptionen = [
    {v:1, t:'1 – Meisterschaft / Olympia / Finale'},
    {v:2, t:'2 – Wettkampf / Qualifikation / Rangliste'},
    {v:3, t:'3 – Lehrgang / Sichtung / Trainingslager'},
    {v:4, t:'4 – Regulär'},
  ].map(p => `<option value="${p.v}" ${eintrag?.prioritaet==p.v?'selected':''}>${p.t}</option>`).join('');

  modal.innerHTML = `
    <div class="modal-header">
      <h3>${istNeu ? '➕ Neuer Kalender-Eintrag' : '✏️ Eintrag bearbeiten'}</h3>
      ${istSlzbTermin ? '<div style="font-size:.75rem;color:rgba(255,255,255,.6);margin-top:2px">Wird als eigener Eintrag gespeichert</div>' : ''}
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="form-row cols-2">
        <div class="form-group">
          <label style="font-weight:600">Datum <span class="required">*</span></label>
          <input type="date" id="ke-datum" value="${eintrag?.datum||''}" style="width:100%">
          <input type="hidden" id="ke-original-name" value="${eintrag?.veranstaltung||''}">
          <input type="hidden" id="ke-ist-slzb-termin" value="${istSlzbTermin?'1':'0'}">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Datum bis <span class="text-muted text-xs">(optional)</span></label>
          <input type="date" id="ke-datum-bis" value="${eintrag?.datumBis||''}" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Sportart <span class="required">*</span></label>
          <select id="ke-sportart" style="width:100%">
            <option value="">– wählen –</option>
            ${sportartOptionen}
          </select>
        </div>
        <div class="form-group">
          <label style="font-weight:600">Priorität</label>
          <select id="ke-prio" style="width:100%">${prioOptionen}</select>
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label style="font-weight:600">Veranstaltungsname <span class="required">*</span></label>
          <input type="text" id="ke-veranstaltung" value="${esc(eintrag?.veranstaltung||'')}" placeholder="z.B. Deutsche Meisterschaften" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Ort</label>
          <input type="text" id="ke-ort" value="${esc(eintrag?.ort||'')}" placeholder="z.B. Berlin" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Klasse / Kader</label>
          <input type="text" id="ke-klasse" value="${esc(eintrag?.klasse||'')}" placeholder="z.B. U20 Kader" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Land <span style="font-size:.72rem;color:var(--slzb-text-muted)">(für Flagge)</span></label>
          <input type="text" id="ke-land" value="${esc(eintrag?.land||'')}" placeholder="z.B. Kanada, Österreich, USA..."
            style="width:100%"
            oninput="const f=document.getElementById('ke-flagge-preview');if(f)f.textContent=(typeof ortZuFlagge==='function'?ortZuFlagge(this.value||document.getElementById('ke-ort')?.value||'')||'🌍':'🌍')">
          <div id="ke-flagge-preview" style="font-size:1.8rem;margin-top:4px">${typeof ortZuFlagge==='function'?ortZuFlagge(eintrag?.land||eintrag?.ort||'')||'':''}
          </div>
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label style="font-weight:600">Link zur Veranstaltung / Livestream <span style="font-size:.72rem;color:var(--slzb-text-muted)">(optional)</span></label>
          <div style="display:flex;gap:6px;align-items:center">
            <input type="url" id="ke-link" value="${esc(eintrag?.link||'')}" placeholder="https://..."
              style="flex:1"
              oninput="document.getElementById('ke-link-vorschlag').style.display='none'">
            <button type="button" class="btn btn-ghost btn-sm" style="white-space:nowrap;font-size:.72rem"
              onclick="const v=document.getElementById('ke-veranstaltung')?.value;const s=document.getElementById('ke-sportart')?.value;const url=typeof veranstalterLinkVorschlag==='function'?veranstalterLinkVorschlag(v,s):null;if(url){document.getElementById('ke-link').value=url;toast('🔗 Link vorgeschlagen','info');}else{toast('Kein Vorschlag für diese Veranstaltung','warning');}">
              🔗 Vorschlag
            </button>
          </div>
          <div id="ke-link-vorschlag" style="display:none;font-size:.72rem;color:var(--slzb-primary);margin-top:2px"></div>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      ${!istNeu && eintrag ? `<button class="btn btn-outline btn-sm" onclick="kalenderZuMeldung(${JSON.stringify(eintrag).replace(/"/g,'&quot;')});this.closest('.modal-overlay').remove()" title="Meldung aus diesem Termin erstellen">⚡ Meldung erstellen</button>` : ''}
      <button class="btn btn-primary" onclick="speichereKalenderEintrag('${eintrag?._id||''}')">💾 Speichern</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

// Kalender-Eintrag → Meldung erstellen (Vorausfüllung)
function kalenderZuMeldung(eintrag) {
  if (!eintrag) return;
  // Felder vorausfüllen
  window._kalenderVorausfuellung = {
    sportartText: eintrag.sportart || '',
    wettbewerbText: eintrag.veranstaltung || '',
    datum: eintrag.datum || '',
    ort: eintrag.ort || '',
    titel: eintrag.veranstaltung || '',
  };
  // Zur Meldungsart-Auswahl navigieren
  if (typeof zeigeSportmeldungsartAuswahl === 'function') {
    zeigeSportmeldungsartAuswahl();
    toast('Felder aus Kalender-Eintrag vorausgefüllt', 'info');
  }
}

async function speichereKalenderEintrag(id) {
  const datum = document.getElementById('ke-datum')?.value;
  const datumBis = document.getElementById('ke-datum-bis')?.value || null;
  const sportart = document.getElementById('ke-sportart')?.value;
  const veranstaltung = document.getElementById('ke-veranstaltung')?.value.trim();
  const ort = document.getElementById('ke-ort')?.value.trim();
  const klasse = document.getElementById('ke-klasse')?.value.trim();
  const link = document.getElementById('ke-link')?.value.trim() || null;
  const land = document.getElementById('ke-land')?.value.trim() || null;
  const prio = parseInt(document.getElementById('ke-prio')?.value || '4');

  if (!datum || !sportart || !veranstaltung) {
    toast('Datum, Sportart und Veranstaltungsname sind Pflichtfelder', 'warning'); return;
  }

  const prioTexte = {1:'1 – Meisterschaft / Olympia / Finale',2:'2 – Wettkampf / Qualifikation / Rangliste',3:'3 – Lehrgang / Sichtung / Trainingslager',4:'4 – Regulär'};

  // Datum-Anzeige berechnen
  let datumAnzeige = new Date(datum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'});
  if (datumBis && datumBis !== datum) {
    const bis = new Date(datumBis);
    const von = new Date(datum);
    if (von.getMonth() === bis.getMonth()) {
      datumAnzeige = `${von.getDate().toString().padStart(2,'0')}.–${bis.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})}`;
    } else {
      datumAnzeige = `${von.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'})}.–${bis.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})}`;
    }
  }

  const originalName = document.getElementById('ke-original-name')?.value || '';
  const istSlzbTerminSpeichern = document.getElementById('ke-ist-slzb-termin')?.value === '1';

  const daten = {
    datum, datum_bis: datumBis, datum_anzeige: datumAnzeige,
    sportart, veranstaltung, ort, klasse, link, land,
    prioritaet: prio, prioritaet_text: prioTexte[prio] || '4 – Regulär',
    erstellt_von: Auth.id(), geaendert_am: new Date().toISOString(),
    // Bei SLZB_TERMINE-Überschreibung: Original-Name speichern zum Filtern
    ...(istSlzbTerminSpeichern && originalName ? { ueberschreibt: originalName } : {}),
  };

  let error;
  if (id) {
    ({ error } = await Backend.client.from('kalender_eintraege').update(daten).eq('id', id));
  } else {
    ({ error } = await Backend.client.from('kalender_eintraege').insert([daten]));
  }

  if (error) { toast('Fehler: ' + error.message, 'danger'); return; }

  document.querySelector('.modal-overlay')?.remove();
  toast('✅ Eintrag gespeichert', 'success');
  navigateTo('kalender');
}

async function loescheKalenderEintrag(id, name) {
  if (!confirm(`Eintrag "${name}" wirklich löschen?`)) return;
  const { error } = await Backend.client.from('kalender_eintraege').delete().eq('id', id);
  if (error) { toast('Fehler: ' + error.message, 'danger'); return; }
  toast('✅ Eintrag gelöscht', 'success');
  navigateTo('kalender');
}

async function loescheKalenderEintragSicher(id, name, istEigen) {
  if (!id || id === 'undefined') {
    // SLZB_TERMINE-Eintrag: kann nicht direkt gelöscht werden
    // Stattdessen: als "ausgeblendet" markieren (eigener Eintrag mit speziellem Flag)
    const ok = await slzbConfirm(
      `"${name}" ist ein Standard-Termin und kann nicht dauerhaft gelöscht werden.\n\nSoll er stattdessen ausgeblendet werden?`,
      { titel: 'Termin ausblenden', icon: '🙈', bestaetigenText: 'Ausblenden', typ: 'default' }
    );
    if (!ok) return;
    // Speichere als "ausgeblendet" in kalender_eintraege
    const { error } = await Backend.client.from('kalender_eintraege').insert([{
      datum: '2000-01-01', // Dummy-Datum
      sportart: 'AUSGEBLENDET',
      veranstaltung: name,
      prioritaet: 4,
      erstellt_von: Auth.id(),
      ueberschreibt: name,
      ausgeblendet: true,
    }]);
    if (error) { toast('Fehler: ' + error.message, 'danger'); return; }
    toast('✅ Termin ausgeblendet', 'success');
    navigateTo('kalender');
    return;
  }
  // Eigener Eintrag: direkt löschen
  const ok = await slzbConfirm(
    `Eintrag "${name}" wirklich löschen?`,
    { titel: 'Eintrag löschen', icon: '🗑️', bestaetigenText: 'Löschen', typ: 'danger' }
  );
  if (!ok) return;
  const { error } = await Backend.client.from('kalender_eintraege').delete().eq('id', id);
  if (error) { toast('Fehler: ' + error.message, 'danger'); return; }
  toast('✅ Eintrag gelöscht', 'success');
  navigateTo('kalender');
}


// ── Kalender: Bald & Aktuell Ansicht ─────────────────────────────
async function kalenderZeigeAktuell() {
  const eigene = await ladeKalenderEintraege();
  const alle = [...((typeof SLZB_TERMINE !== 'undefined') ? SLZB_TERMINE : []), ...eigene];

  const heute = new Date(); heute.setHours(0,0,0,0);
  // Konfigurierbare Zeitfenster (Standard: 3 Tage zurück, 7 Tage voraus)
  const tageZurueck = parseInt(localStorage.getItem('slzb_bald_zurueck') || '3');
  const tageVoraus  = parseInt(localStorage.getItem('slzb_bald_voraus')  || '7');
  const inN  = new Date(heute); inN.setDate(heute.getDate() + tageVoraus);
  const vorN = new Date(heute); vorN.setDate(heute.getDate() - tageZurueck);

  const bald = alle.filter(t => {
    if (!t.datum) return false;
    const parts = t.datum.split('-');
    const d = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
    return d >= vorN && d <= inN;
  }).sort((a,b) => a.datum.localeCompare(b.datum));

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.style.maxWidth = '700px';

  const prioFarbe = p => p===1?'#E2001A':p===2?'#E07000':p===3?'#0B63CE':'#888';
  const prioLabel = p => p===1?'🏆 Meisterschaft':p===2?'⚡ Wettkampf':p===3?'📋 Lehrgang':'📅 Regulär';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>&#128205; Bald & Aktuell</h3>
      <div style="display:flex;align-items:center;gap:8px">
        <span style="font-size:.75rem;color:var(--slzb-text-muted)">
          <input type="number" id="bald-zurueck" value="${tageZurueck}" min="0" max="30"
            style="width:40px;text-align:center;background:var(--slzb-bg-secondary);border:1px solid var(--slzb-border);border-radius:4px;padding:2px 4px;font-size:.75rem"
            onchange="localStorage.setItem('slzb_bald_zurueck',this.value);kalenderZeigeAktuell()"> Tage zurück /
          <input type="number" id="bald-voraus" value="${tageVoraus}" min="1" max="90"
            style="width:40px;text-align:center;background:var(--slzb-bg-secondary);border:1px solid var(--slzb-border);border-radius:4px;padding:2px 4px;font-size:.75rem"
            onchange="localStorage.setItem('slzb_bald_voraus',this.value);kalenderZeigeAktuell()"> Tage voraus
        </span>
        <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
    </div>
    <div class="modal-body" style="padding:0">
      ${bald.length === 0
        ? '<div class="empty-state"><div class="empty-state-icon">📅</div><h3>Keine Termine in den nächsten 14 Tagen</h3></div>'
        : bald.map(t => {
            const parts = t.datum.split('-');
            const d = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
            const istHeute = d.toDateString() === heute.toDateString();
            const istVergangen = d < heute;
            const tageDiff = Math.round((d - heute) / 86400000);
            const wann = istHeute ? '🔴 HEUTE' : istVergangen ? `vor ${-tageDiff} Tag(en)` : `in ${tageDiff} Tag(en)`;
            return `<div style="padding:14px 16px;border-bottom:1px solid var(--slzb-border);
                      ${istHeute?'background:rgba(226,0,26,.06)':''}
                      ${istVergangen?'opacity:.7':''}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
                <div style="flex:1">
                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                    <span style="font-weight:700;font-size:.88rem">${esc(t.veranstaltung)}</span>
                    <span style="font-size:.72rem;font-weight:700;color:${prioFarbe(t.prioritaet)}">${prioLabel(t.prioritaet)}</span>
                  </div>
                  <div style="font-size:.78rem;color:var(--slzb-text-muted)">
                    📅 ${esc(t.datumAnzeige||t.datum)}
                    ${t.ort?'· 📍 '+esc(t.ort):''}
                    ${t.sportart?'· '+esc(t.sportart):''}
                    ${t.klasse?'· '+esc(t.klasse):''}
                  </div>
                </div>
                <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
                  <span style="font-size:.75rem;font-weight:700;
                    color:${istHeute?'#E2001A':istVergangen?'#888':'#0B63CE'}">${wann}</span>
                  <div style="display:flex;gap:4px">
                    ${istVergangen ? `
                      <button class="btn btn-primary btn-sm" style="font-size:.72rem"
                        onclick="this.closest('.modal-overlay').remove();kalenderMeldungErstellen(${JSON.stringify(t).replace(/"/g,'&quot;')})">
                        &#128221; Meldung
                      </button>` : `
                      <button class="btn btn-outline btn-sm" style="font-size:.72rem"
                        onclick="this.closest('.modal-overlay').remove();kalenderCountdown(${JSON.stringify(t).replace(/"/g,'&quot;')})">
                        &#9203; Countdown
                      </button>
                      <button class="btn btn-outline btn-sm" style="font-size:.72rem"
                        onclick="this.closest('.modal-overlay').remove();kalenderAthletenvorschau(${JSON.stringify(t).replace(/"/g,'&quot;')})">
                        &#127939; Vorschau
                      </button>`}
                    <button class="btn btn-ghost btn-sm" style="font-size:.72rem"
                      onclick="this.closest('.modal-overlay').remove();zeigeKalenderEintragModal(${JSON.stringify(t).replace(/"/g,'&quot;')})">
                      ✏️
                    </button>
                  </div>
                </div>
              </div>
            </div>`;
          }).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

// Meldung aus Kalender-Termin erstellen

// Athletenvorschau direkt aus Kalender-Termin erstellen
function kalenderAthletenvorschau(termin) {
  // Öffne Athletenvorstellungs-Formular mit vorausgefüllten Daten
  window._avGespeicherteDaten = null;
  zeigeAthletenVorstellung();
  setTimeout(() => {
    const veranstEl = document.getElementById('av-veranstaltung');
    const ortEl = document.getElementById('av-ort');
    const sportartEl = document.getElementById('av-sportart');
    if (veranstEl) veranstEl.value = termin.veranstaltung || '';
    if (ortEl) ortEl.value = termin.ort || '';
    if (sportartEl) sportartEl.value = termin.sportart || '';
    toast('&#127939; Athletenvorschau für "' + (termin.veranstaltung||'') + '" vorbereitet – Athleten hinzufügen!', 'info');
  }, 400);
}

async function kalenderMeldungErstellen(termin) {
  // Suche passende gespeicherte Veranstaltung
  const veranstaltungen = ladeGespeicherteVeranstaltungen();
  const passend = veranstaltungen.find(v =>
    v.veranstaltung?.toLowerCase().includes(termin.veranstaltung?.toLowerCase().slice(0,10)) ||
    termin.veranstaltung?.toLowerCase().includes(v.veranstaltung?.toLowerCase().slice(0,10))
  );

  if (passend && passend.athleten?.length) {
    // Zeige Auswahl: Einzelmeldung oder Ergebnis-Update
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.maxWidth = '460px';
    modal.innerHTML = `
      <div class="modal-header">
        <h3>📝 Meldung für ${esc(termin.veranstaltung)}</h3>
        <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body">
        <div class="alert alert-info mb-3">
          <span class="alert-icon">✅</span>
          <span>Gespeicherte Veranstaltung gefunden: <strong>${esc(passend.veranstaltung)}</strong>
          mit ${passend.athleten.length} Athlet(en)</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px">
          <button class="btn btn-primary" onclick="this.closest('.modal-overlay').remove();zeigeErgebnisUpdateModal('${passend.id}')">
            🏆 Ergebnis-Update (schnell, mit Poster)
          </button>
          <button class="btn btn-outline" onclick="this.closest('.modal-overlay').remove();kalenderMeldungFormular(${JSON.stringify(termin).replace(/"/g,'&quot;')})">
            📋 Neue Meldung (Formular)
          </button>
        </div>
      </div>`;
    overlay.appendChild(modal);
    overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
    document.body.appendChild(overlay);
  } else {
    // Direkt Formular öffnen
    kalenderMeldungFormular(termin);
  }
}

function kalenderMeldungFormular(termin) {
  navigateTo('neue-meldung');
  setTimeout(async () => {
    const titelEl = document.getElementById('f-titel');
    const sportEl = document.getElementById('f-sportart-text');
    const wbEl = document.getElementById('f-wettbewerb-text');
    const datumEl = document.getElementById('f-datum');
    const ortEl = document.getElementById('f-ort');
    if (titelEl) titelEl.value = `Erfolg bei ${termin.veranstaltung}`;
    if (sportEl) sportEl.value = termin.sportart || '';
    if (wbEl) wbEl.value = termin.veranstaltung || '';
    if (datumEl) datumEl.value = termin.datum || '';
    if (ortEl) ortEl.value = termin.ort || '';

    // Athleten aus Profil vorschlagen wenn Sportart bekannt
    if (termin.sportart && typeof ladeAthletenProfile === 'function') {
      try {
        const profile = await ladeAthletenProfile('', false);
        const passende = profile.filter(p => p.sportart === termin.sportart);
        if (passende.length === 1) {
          // Genau ein Athlet dieser Sportart → automatisch eintragen
          const schuelerEl = document.getElementById('f-schueler-text');
          if (schuelerEl && !schuelerEl.value) {
            schuelerEl.value = passende[0].name;
            window._letzteProfilId = passende[0].id;
          }
        }
      } catch(e) {}
    }
    toast(`✅ Formular mit "${termin.veranstaltung}" vorausgefüllt`, 'info');
  }, 400);
}

async function renderKalender() {
  const jetzt = new Date();
  const eigeneEintraege = await ladeKalenderEintraege();
  const aktMonat = jetzt.getMonth();
  const aktJahr = jetzt.getFullYear();

  // Termine aus SLZB_TERMINE (termine.js)
  // Eigene Einträge die SLZB_TERMINE überschreiben
  const ueberschriebeneNamen = new Set(
    (eigeneEintraege || [])
      .filter(e => e.ueberschreibt)
      .map(e => e.ueberschreibt)
  );

  const alleTermine = [
    // SLZB_TERMINE ohne überschriebene Einträge
    ...((typeof SLZB_TERMINE !== 'undefined') ? SLZB_TERMINE.filter(t => !ueberschriebeneNamen.has(t.veranstaltung)) : []),
    // Eigene Einträge
    ...(eigeneEintraege || [])
  ];

  // Filter-State
  const state = window._kalenderState || {
    monat: aktMonat, jahr: aktJahr,
    sportart: '', prio: '', ansicht: 'monat'
  };
  window._kalenderState = state;

  const monatNamen = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
  const sportarten = [...new Set(alleTermine.map(t=>t.sportart).filter(Boolean))].sort();

  // Gefilterte Termine
  const gefiltertAlle = alleTermine.filter(t => {
    if (state.sportart && t.sportart !== state.sportart) return false;
    if (state.prio && String(t.prioritaet) !== state.prio) return false;
    if (state.teilnahme && t.teilnahme !== state.teilnahme) return false;
    if (state.suche) {
      const s = state.suche.toLowerCase();
      const felder = [t.veranstaltung, t.ort, t.klasse, t.sportart, t.datumAnzeige].filter(Boolean).join(' ').toLowerCase();
      if (!felder.includes(s)) return false;
    }
    // Persönliche Ansicht: nur eigene Sportart (für Trainer)
    if (state.nurEigeneSportart && Auth.rolle()==='trainer') {
      const trainerSport = Auth.name(); // Anzeigename = Sportart bei Trainern
      if (!t.sportart.toLowerCase().includes(trainerSport.toLowerCase()) &&
          !trainerSport.toLowerCase().includes(t.sportart.toLowerCase())) return false;
    }
    return true;
  });

  // Termine des aktuellen Monats
  const monatsTermine = gefiltertAlle.filter(t => {
    const d = new Date(t.datum);
    return d.getMonth() === state.monat && d.getFullYear() === state.jahr;
  });

  // Nächste 30 Tage (für Listenansicht)
  const heute = new Date(); heute.setHours(0,0,0,0);
  const in30 = new Date(heute); in30.setDate(in30.getDate()+30);
  const naechste = gefiltertAlle.filter(t => {
    const d = new Date(t.datum);
    return d >= heute && d <= in30;
  }).slice(0,20);

  const prioFarbe = (p) => p===1?'#E2001A':p===2?'#E07000':p===3?'#0B63CE':'#666';
  const prioLabel = (p) => p===1?'🏆 Meisterschaft':p===2?'⚡ Wettkampf':p===3?'📋 Lehrgang':'📅 Regulär';

  return `<div class="page">
    <div class="page-header">
      <h1>📅 Veranstaltungskalender 2026/27</h1>
      <button class=\"btn btn-outline btn-sm\" onclick=\"kalenderZeigeAktuell()\" style=\"margin-right:6px\">\xf0\x9f\x93\x8d Bald</button>
      <button class=\"btn btn-primary btn-sm\" onclick=\"zeigeKalenderEintragModal()\">➕ Neuer Eintrag</button>
      <p>${alleTermine.length} Termine · ${sportarten.length} Sportarten</p>
    </div>

    <!-- Filter -->
    <div class="card mb-3">
      <div class="card-body">
        <div class="form-row cols-4">
          <div class="form-group">
            <label>Suche</label>
            <input type="text" placeholder="Veranstaltung, Ort, Klasse..." value="${esc(state.suche||'')}"
              oninput="kalenderFilter('suche',this.value)" style="width:100%">
          </div>
          <div class="form-group">
            <label>Sportart</label>
            <select onchange="kalenderFilter('sportart',this.value)">
              <option value="">Alle Sportarten</option>
              ${sportarten.map(s=>`<option value="${esc(s)}" ${state.sportart===s?'selected':''}>${esc(s)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Priorität</label>
            <select onchange="kalenderFilter('prio',this.value)">
              <option value="">Alle</option>
              <option value="1" ${state.prio==='1'?'selected':''}>🏆 Meisterschaft/Olympia</option>
              <option value="2" ${state.prio==='2'?'selected':''}>⚡ Wettkampf/Qualifikation</option>
              <option value="3" ${state.prio==='3'?'selected':''}>📋 Lehrgang/Sichtung</option>
              <option value="4" ${state.prio==='4'?'selected':''}>📅 Regulär</option>
            </select>
          </div>
          <div class="form-group">
            <label>Teilnahme</label>
            <select onchange="kalenderFilter('teilnahme',this.value)">
              <option value="">Alle</option>
              <option value="Ja" ${state.teilnahme==='Ja'?'selected':''}>✅ Bestätigt</option>
              <option value="Vorläufig" ${state.teilnahme==='Vorläufig'?'selected':''}>⏳ Vorläufig</option>
            </select>
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px">
          <div class="form-group" style="margin:0">
            <label>Ansicht</label>
            <select onchange="kalenderFilter('ansicht',this.value)" style="margin-left:8px">
              <option value="monat" ${state.ansicht==='monat'?'selected':''}>📆 Monatsansicht</option>
              <option value="grid" ${state.ansicht==='grid'?'selected':''}>🗓️ Kalender-Grid</option>
              <option value="liste" ${state.ansicht==='liste'?'selected':''}>📋 Listenansicht</option>
              <option value="naechste" ${state.ansicht==='naechste'?'selected':''}>⏭️ Nächste 30 Tage</option>
            </select>
          </div>
          <button class="btn btn-ghost btn-sm" onclick="kalenderFilter('sportart','');kalenderFilter('prio','');kalenderFilter('suche','');kalenderFilter('teilnahme','')">↺ Reset</button>
          <span class="text-xs text-muted">${gefiltertAlle.length} Treffer</span>
          <div style="flex:1"></div>
          <button class="btn btn-outline btn-sm" onclick="exportiereKalenderIcal()">📅 iCal exportieren</button>
        </div>
      </div>
    </div>

    ${state.ansicht === 'grid' ? renderKalenderGrid(state, gefiltertAlle, monatNamen) : state.ansicht === 'naechste' ? `
    <!-- Nächste 30 Tage -->
    <div class="card">
      <div class="card-header"><h2>⏭️ Nächste 30 Tage (${naechste.length} Termine)</h2></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Datum</th><th>Sportart</th><th>Veranstaltung</th><th>Ort</th><th>Klasse</th><th>Priorität</th><th></th></tr></thead>
        <tbody>${naechste.length===0?'<tr><td colspan="6" class="text-center text-muted" style="padding:30px">Keine Termine in den nächsten 30 Tagen.</td></tr>':
          naechste.map(t=>{
            const _istHeuteN = t.datum === new Date().toISOString().slice(0,10);
            return `<tr style="${_istHeuteN?'background:rgba(226,0,26,0.12);':''}border-left:4px solid ${typeof sportartFarbe==='function'?sportartFarbe(t.sportart):'#003366'}">\
            <td class="text-sm"><strong>${esc(t.datumAnzeige)}</strong>${_istHeuteN?'<span class="badge badge-danger ml-1" style="font-size:.65rem">HEUTE</span>':''}</td>
            <td class=\"text-sm\" style=\"border-left:3px solid ${typeof sportartFarbe==='function'?sportartFarbe(t.sportart):'#003366'};padding-left:8px\">${esc(t.sportart)}</td>\

            <td><strong>${esc(t.veranstaltung)}</strong></td>
            <td class=\"text-sm text-muted\">${typeof ortZuFlagge==='function'&&(t.land||t.ort)?`<span class=\"flagge-inline\" style=\"font-size:.85rem\">${ortZuFlagge(t.land||t.ort)||''}</span>`:''}${esc(t.ort||'–')}${t.link?`<a href=\"${esc(t.link)}\" target=\"_blank\" style=\"margin-left:4px;color:var(--slzb-primary);font-size:.72rem\" title=\"Veranstaltungsseite\">🔗</a>`:''}</td>

            <td class="text-sm text-muted">${esc(t.klasse||'–')}</td>
            <td><span style="color:${prioFarbe(t.prioritaet)};font-size:.75rem;font-weight:700">${prioLabel(t.prioritaet)}</span></td>
            <td style="white-space:nowrap"><button class="btn btn-ghost btn-sm" style="font-size:.7rem;padding:2px 8px" onclick="kalenderCountdown(${JSON.stringify(t).replace(/"/g,'&quot;')})">⏳</button>
              ${(Auth.canDo('bearbeiten') || t._eigener) ? `<button class="btn btn-ghost btn-sm" style="font-size:.7rem;padding:2px 6px" title="Bearbeiten" onclick="zeigeKalenderEintragModal(${JSON.stringify(t).replace(/\"/g,'&quot;')})">✏️</button>` : ''}
              ${t._eigener ? `<button class="btn btn-ghost btn-sm" style="font-size:.7rem;padding:2px 6px;color:#E2001A" title="Löschen" onclick="loescheKalenderEintrag('${t._id}')">🗑️</button>` : ''}
            </td>
          </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>` : state.ansicht === 'liste' ? `
    <!-- Listenansicht: alle gefilterten Termine -->
    <div class="card">
      <div class="card-header"><h2>📋 Alle Termine (${gefiltertAlle.length})</h2></div>
      <div class="table-wrap" style="max-height:600px;overflow-y:auto"><table>
        <thead><tr><th>Datum</th><th>Sportart</th><th>Veranstaltung</th><th>Ort</th><th>Klasse</th><th>Priorität</th><th></th></tr></thead>
        <tbody>${gefiltertAlle.map(t=>`<tr>
          <td class="text-sm">${esc(t.datumAnzeige)}</td>
          <td class=\"text-sm\" style=\"border-left:3px solid ${typeof sportartFarbe==='function'?sportartFarbe(t.sportart):'#003366'};padding-left:8px\">${esc(t.sportart)}</td>\

          <td>${esc(t.veranstaltung)}</td>
          <td class=\"text-sm text-muted\">${typeof ortZuFlagge==='function'&&(t.land||t.ort)?`<span class=\"flagge-inline\" style=\"font-size:.85rem\">${ortZuFlagge(t.land||t.ort)||''}</span>`:''}${esc(t.ort||'–')}${t.link?`<a href=\"${esc(t.link)}\" target=\"_blank\" style=\"margin-left:4px;color:var(--slzb-primary);font-size:.72rem\" title=\"Veranstaltungsseite\">🔗</a>`:''}</td>

          <td class="text-sm text-muted">${esc(t.klasse||'–')}</td>
          <td><span style="color:${prioFarbe(t.prioritaet)};font-size:.75rem;font-weight:700">${prioLabel(t.prioritaet)}</span></td>
          <td><button class="btn btn-ghost btn-sm" style="font-size:.7rem;padding:2px 8px" onclick="kalenderCountdown(${JSON.stringify(t).replace(/"/g,'&quot;')})">⏳</button></td>
        </tr>`).join('')}
        </tbody>
      </table></div>
    </div>` : `
    <!-- Monatsansicht -->
    <div class="card">
      <div class="card-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <div style="display:flex;gap:4px;align-items:center">
          <button class="btn btn-ghost btn-sm" onclick="kalenderMonatSchnell(-12)" title="Vorheriges Jahr">«</button>
          <button class="btn btn-ghost btn-sm" onclick="kalenderMonatNav(-1)">← Vorheriger</button>
        </div>
        <div style="text-align:center">
          <h2 style="margin:0">📆 ${monatNamen[state.monat]} ${state.jahr}</h2>
          <span class="text-xs text-muted">${monatsTermine.length} Termine</span>
        </div>
        <div style="display:flex;gap:4px;align-items:center">
          <button class="btn btn-ghost btn-sm" onclick="kalenderMonatNav(1)">Nächster →</button>
          <button class="btn btn-ghost btn-sm" onclick="kalenderMonatSchnell(12)" title="Nächstes Jahr">»</button>
          <button class="btn btn-outline btn-sm" onclick="window._kalenderState={monat:new Date().getMonth(),jahr:new Date().getFullYear()};navigateTo('kalender')">Heute</button>
        </div>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Datum</th><th>Sportart</th><th>Veranstaltung</th><th>Ort</th><th>Klasse</th><th>Priorität</th><th></th></tr></thead>
        <tbody>${monatsTermine.length===0?`<tr><td colspan="6" class="text-center text-muted" style="padding:30px">Keine Termine im ${monatNamen[state.monat]} ${state.jahr}.</td></tr>`:
          monatsTermine.map(t=>{
            const _istHeute = t.datum === new Date().toISOString().slice(0,10);
            return `<tr style="border-left:3px solid ${prioFarbe(t.prioritaet)};${_istHeute?'background:rgba(226,0,26,0.12);':''}">
            <td class="text-sm"><strong>${esc(t.datumAnzeige)}</strong>${_istHeute?'<span class="badge badge-danger ml-1" style="font-size:.65rem">HEUTE</span>':''}</td>
            <td class=\"text-sm\" style=\"border-left:3px solid ${typeof sportartFarbe==='function'?sportartFarbe(t.sportart):'#003366'};padding-left:8px\">${esc(t.sportart)}</td>\

            <td><strong>${esc(t.veranstaltung)}</strong></td>
            <td class=\"text-sm text-muted\">${typeof ortZuFlagge==='function'&&(t.land||t.ort)?`<span class=\"flagge-inline\" style=\"font-size:.85rem\">${ortZuFlagge(t.land||t.ort)||''}</span>`:''}${esc(t.ort||'–')}${t.link?`<a href=\"${esc(t.link)}\" target=\"_blank\" style=\"margin-left:4px;color:var(--slzb-primary);font-size:.72rem\" title=\"Veranstaltungsseite\">🔗</a>`:''}</td>

            <td class="text-sm text-muted">${esc(t.klasse||'–')}</td>
            <td><span style="color:${prioFarbe(t.prioritaet)};font-size:.75rem;font-weight:700">${prioLabel(t.prioritaet)}</span></td>
            <td><button class="btn btn-ghost btn-sm" style="font-size:.7rem;padding:2px 8px" onclick="kalenderCountdown(${JSON.stringify(t).replace(/"/g,'&quot;')})">⏳</button></td>
          </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>`}

    <!-- Legende -->
    <div class="card mt-3">
      <div class="card-body" style="display:flex;gap:20px;flex-wrap:wrap;align-items:center">
        <span style="font-size:.8rem;color:#888">Priorität:</span>
        ${[1,2,3,4].map(p=>`<span style="color:${prioFarbe(p)};font-size:.8rem;font-weight:700">${prioLabel(p)}</span>`).join('')}
      </div>
    </div>
  </div>`;
}

function kalenderFilter(key, value) {
  if (!window._kalenderState) window._kalenderState = {};
  window._kalenderState[key] = value;
  navigateTo('kalender');
}

function kalenderMonatSchnell(delta) {
  // Schnellnavigation: +1/-1 Monat, +12/-12 Jahr
  if (!window._kalenderState) window._kalenderState = {};
  let m = (window._kalenderState.monat||new Date().getMonth()) + delta;
  let j = window._kalenderState.jahr || new Date().getFullYear();
  while (m > 11) { m -= 12; j++; }
  while (m < 0)  { m += 12; j--; }
  window._kalenderState.monat = m;
  window._kalenderState.jahr = j;
  navigateTo('kalender');
}

function kalenderMonatNav(delta) {
  if (!window._kalenderState) window._kalenderState = {};
  let m = (window._kalenderState.monat||0) + delta;
  let j = window._kalenderState.jahr || new Date().getFullYear();
  if (m > 11) { m=0; j++; }
  if (m < 0) { m=11; j--; }
  window._kalenderState.monat = m;
  window._kalenderState.jahr = j;
  navigateTo('kalender');
}


// ══════════════════════════════════════════════════════════════
// KALENDER → COUNTDOWN: Direkt aus Kalendereintrag erstellen
// ══════════════════════════════════════════════════════════════
function kalenderCountdown(termin) {
  // Countdown-Modal öffnen
  zeigeCountdownModal();

  // Felder mit Kalender-Daten vorausfüllen
  setTimeout(() => {
    const nameEl = document.getElementById('cd-name');
    const datumEl = document.getElementById('cd-datum');
    const ortEl = document.getElementById('cd-ort');

    if (nameEl) nameEl.value = termin.veranstaltung || '';
    if (ortEl) ortEl.value = termin.ort || '';
    const sportartEl = document.getElementById('cd-sportart');
    if (sportartEl) sportartEl.value = termin.sportart || '';

    // Datum: aus "07.11.2026" oder "3.-11.11.2026" → datetime-local Format
    if (datumEl && termin.datum) {
      // termin.datum ist bereits ISO: "2026-11-07"
      datumEl.value = termin.datum + 'T10:00'; // Standard: 10:00 Uhr
    }

    // Vorschau automatisch generieren
    cdVorschau();
  }, 200);
}

// ══════════════════════════════════════════════════════════════
// DUBLETTEN-ZUSAMMENFÜHRUNG (Option A)
// Hauptmeldung behalten, Duplikat archivieren
