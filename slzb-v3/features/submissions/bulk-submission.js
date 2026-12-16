// ============================================================
// SLZB-Erfolge v3 - Sammelmeldungen
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function renderSammelmeldungForm() {
  return `<div class="page">
    ${formularKopf('Sammelmeldung','📊')}
    <div class="alert alert-info mb-3">
      <span class="alert-icon">ℹ️</span>
      <span>Eine Sammelmeldung ist ein gemeinsamer redaktioneller Vorgang. Sie enthält ausschließlich die ausgewählten, gespeicherten Veranstaltungsergebnisse; Namen werden nicht zur Zuordnung verwendet.</span>
    </div>
    <div id="sammel-report-errors"></div>
    <div class="card mb-3">
      <div class="card-header"><h2>1. Veranstaltung und gemeinsame Angaben</h2></div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div class="form-group">
            <label for="sammel-competition">Veranstaltung <span class="required">*</span></label>
            <select id="sammel-competition" onchange="sammelVeranstaltungWechsel(this.value)" style="width:100%">
              <option value="">Veranstaltungen werden geladen …</option>
            </select>
          </div>
          <div class="form-group">
            <label for="sammel-title">Gemeinsamer Titel <span class="required">*</span></label>
            <input id="sammel-title" type="text" maxlength="200" placeholder="z. B. Erfolgreicher Wettkampftag in …" style="width:100%" oninput="sammelVorschauAktualisieren()">
          </div>
        </div>
        <div class="form-group">
          <label for="sammel-description">Gemeinsame Beschreibung</label>
          <textarea id="sammel-description" rows="3" maxlength="4000" style="width:100%" oninput="sammelVorschauAktualisieren()"></textarea>
        </div>
      </div>
    </div>
    <div class="card mb-3">
      <div class="card-header"><h2>2. Ergebnisse auswählen und sortieren</h2></div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div class="form-group">
            <label for="sammel-search">Ergebnisse dieser Veranstaltung</label>
            <input id="sammel-search" type="search" placeholder="Disziplin, Ergebnis oder Person suchen" oninput="sammelErgebnisseAnzeigen()" style="width:100%">
          </div>
          <div class="form-group">
            <label for="sammel-grouping">Gruppierung</label>
            <select id="sammel-grouping" onchange="sammelVorschauAktualisieren()" style="width:100%">
              <option value="person">Nach Person</option>
              <option value="discipline">Nach Disziplin</option>
            </select>
          </div>
        </div>
        <div id="sammel-available-results" aria-live="polite"></div>
      </div>
    </div>
    <div class="card mb-3">
      <div class="card-header"><h2>3. Ausgewählte Ergebnisse <span id="sammel-selected-count" class="text-sm text-muted"></span></h2></div>
      <div class="card-body" id="sammel-selected-results"></div>
    </div>
    <div class="card mb-3">
      <div class="card-header"><h2>Vollständige Vorschau</h2></div>
      <div class="card-body" id="sammel-report-preview"></div>
      <div class="card-footer" style="display:flex;justify-content:flex-end;gap:8px">
        <button class="btn btn-primary" id="sammel-save" onclick="sammelmeldungSpeichern()">📤 Sammelmeldung einreichen</button>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><h2>Ergebnis-IDs importieren (CSV)</h2></div>
      <div class="card-body">
        <p class="text-sm">CSV/XLSX-Import verwendet ausschließlich eine Spalte <code>result_id</code> mit kanonischen Ergebnis-IDs. Freitextnamen werden nicht zugeordnet.</p>
        <input type="file" id="import-file" accept=".csv,.xlsx" onchange="importDateiGewaehlt(this)">
        <button class="btn btn-outline btn-sm mt-2" onclick="sammelCSVInAuswahl()">IDs zur Auswahl hinzufügen</button>
        <div id="import-preview"></div>
      </div>
    </div>
  </div>`;
}

// ── Sammelmeldung Raster-Logik ────────────────────────────────
let _sammelZeilen = [];
let _sammelNaechsteId = 1;

// Aktueller Sammelmeldungs-Modus
window._sammelModus = 'einzel';

function sammelModusWechsel(modus) {
  window._sammelModus = modus;
  // Buttons aktualisieren
  ['einzel','mehrtitel','bilanz'].forEach(m => {
    const btn = document.getElementById('modus-' + m);
    if (!btn) return;
    btn.className = m === modus ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
  });
  // Hinweis aktualisieren
  const hinweise = {
    einzel:    'Einzelne Meldungen: Jede Zeile wird als separate Meldung eingereicht.',
    mehrtitel: 'Mehrtitel-Athlet: Alle Zeilen gehören zu einem Athleten – Athlet-Spalte = Name, Disziplin-Spalte = Disziplin.',
    bilanz:    'Veranstaltungs-Bilanz: Alle Zeilen werden als eine gemeinsame Meldung eingereicht (ein Poster).'
  };
  const el = document.getElementById('modus-hinweis');
  if (el) el.textContent = hinweise[modus] || '';

  // Einreichen-Button anpassen
  const btn = document.querySelector('#sammel-raster-panel .btn-primary');
  if (btn) {
    const labels = {
      einzel:    '📤 Alle einreichen',
      mehrtitel: '🏆 Als Mehrtitel-Athlet einreichen',
      bilanz:    '🏟️ Als Veranstaltungs-Bilanz einreichen'
    };
    btn.textContent = labels[modus] || '📤 Einreichen';
  }
}

function sammelTabWechsel(tab) {
  document.getElementById('sammel-raster-panel').style.display = tab==='raster' ? '' : 'none';
  document.getElementById('sammel-csv-panel').style.display   = tab==='csv'    ? '' : 'none';
  document.querySelectorAll('#tab-raster,#tab-csv').forEach(b=>{
    b.classList.toggle('active', b.id==='tab-'+tab);
  });
}

function sammelRasterZeileHinzu(daten={}) {
  const id = _sammelNaechsteId++;
  _sammelZeilen.push({id, ...daten});
  const tbody = document.getElementById('sammel-tbody');
  if (!tbody) return;
  const tr = document.createElement('tr');
  tr.id = `sammel-zeile-${id}`;
  tr.style.cssText = 'border-bottom:1px solid rgba(255,255,255,.06)';
  const medailleOpts = ['','Gold','Silber','Bronze'].map(m=>`<option value="${m}"${daten.medaille===m?'selected':''}>${m||'–'}</option>`).join('');
  const ebeneOpts = ['','Schulebene','Bezirk','Landesebene','Bundesebene','International'].map(e=>`<option value="${e}"${daten.ebene===e?'selected':''}>${e||'–'}</option>`).join('');
  tr.innerHTML = `
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="titel" value="${esc(daten.titel||'')}" placeholder="Titel" style="width:100%;min-width:170px"></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="sportart" value="${esc(daten.sportart||'')}" list="sammel-sportarten" placeholder="Sportart" style="width:100%;min-width:120px"></td>
    <td style="padding:4px 6px"><input type="date" class="sammel-input" data-id="${id}" data-field="datum" value="${esc(daten.datum||'')}" style="width:100%;min-width:110px"></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="wettbewerb" value="${esc(daten.wettbewerb||'')}" placeholder="Wettbewerb" style="width:100%;min-width:110px"></td>
    <td style="padding:4px 6px"><input type="number" class="sammel-input" data-id="${id}" data-field="platz" value="${daten.platz||''}" min="1" placeholder="1" style="width:60px"></td>
    <td style="padding:4px 6px"><select class="sammel-input" data-id="${id}" data-field="medaille" style="width:80px">${medailleOpts}</select></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="athlet" value="${esc(daten.athlet||'')}" placeholder="Name/Team" style="width:100%;min-width:110px"></td>
    <td style="padding:4px 6px"><select class="sammel-input" data-id="${id}" data-field="ebene" style="width:100px">${ebeneOpts}</select></td>
    <td style="padding:4px 6px"><input type="text" class="sammel-input" data-id="${id}" data-field="kurzinfo" value="${esc(daten.kurzinfo||'')}" placeholder="Kurzinfo" style="width:100%;min-width:110px"></td>
    <td style="padding:4px;text-align:center"><button class="btn btn-ghost btn-sm" onclick="sammelZeileLoeschen(${id})" title="Zeile löschen" style="padding:2px 6px;color:#E2001A">✕</button></td>`;
  // Tab-Navigation zwischen Zeilen
  tr.querySelectorAll('input,select').forEach((el,i,arr)=>{
    el.addEventListener('keydown', ev=>{
      if (ev.key==='Tab' && !ev.shiftKey && i===arr.length-1) {
        ev.preventDefault(); sammelRasterZeileHinzu(); 
        setTimeout(()=>document.querySelector(`#sammel-zeile-${_sammelNaechsteId-1} input`)?.focus(),50);
      }
      if (ev.key==='Enter') { ev.preventDefault(); sammelRasterZeileHinzu(); setTimeout(()=>document.querySelector(`#sammel-zeile-${_sammelNaechsteId-1} input`)?.focus(),50); }
    });
    el.addEventListener('change', ()=>sammelZeileAktualisieren(id));
    el.addEventListener('input', ()=>sammelZeileAktualisieren(id));
  });
  tbody.appendChild(tr);
  sammelZaehlerAktualisieren();
  // Erste Zeile: Fokus auf Titel
  if (_sammelZeilen.length===1) tr.querySelector('input')?.focus();
}

function sammelZeileAktualisieren(id) {
  const tr = document.getElementById(`sammel-zeile-${id}`);
  if (!tr) return;
  const zeile = _sammelZeilen.find(z=>z.id===id);
  if (!zeile) return;
  tr.querySelectorAll('.sammel-input').forEach(el=>{
    zeile[el.dataset.field] = el.value;
  });
}

function sammelZeileLoeschen(id) {
  _sammelZeilen = _sammelZeilen.filter(z=>z.id!==id);
  document.getElementById(`sammel-zeile-${id}`)?.remove();
  sammelZaehlerAktualisieren();
}

function sammelRasterLeeren() {
  if (!confirm('Alle Zeilen löschen?')) return;
  _sammelZeilen = [];
  const tbody = document.getElementById('sammel-tbody');
  if (tbody) tbody.innerHTML = '';
  sammelZaehlerAktualisieren();
}

function sammelZaehlerAktualisieren() {
  const el = document.getElementById('sammel-zaehler');
  if (el) el.textContent = `${_sammelZeilen.length} Zeile(n)`;
}

function sammelRasterDatenLesen() {
  // Aktuelle Werte aus DOM lesen
  _sammelZeilen.forEach(z=>{
    const tr = document.getElementById(`sammel-zeile-${z.id}`);
    if (!tr) return;
    tr.querySelectorAll('.sammel-input').forEach(el=>{ z[el.dataset.field]=el.value; });
  });
  return _sammelZeilen;
}

function sammelRasterValidieren(zeilen) {
  const fehler = [];
  zeilen.forEach((z,i)=>{
    const nr = i+1;
    if (!z.titel?.trim()) fehler.push(`Zeile ${nr}: Titel fehlt`);
    if (!z.sportart?.trim()) fehler.push(`Zeile ${nr}: Sportart fehlt`);
    if (!z.datum) fehler.push(`Zeile ${nr}: Datum fehlt`);
    else {
      const d = new Date(z.datum);
      if (isNaN(d)) fehler.push(`Zeile ${nr}: Datum ungültig`);
      else if (d > new Date(Date.now()+365*24*60*60*1000)) fehler.push(`Zeile ${nr}: Datum > 1 Jahr in Zukunft`);
    }
    if (z.platz && (isNaN(z.platz)||Number(z.platz)<1)) fehler.push(`Zeile ${nr}: Platzierung muss ≥ 1 sein`);
  });
  return fehler;
}

function sammelRasterVorschau() {
  const zeilen = sammelRasterDatenLesen();
  const fehler = sammelRasterValidieren(zeilen);
  const vorschauEl = document.getElementById('sammel-vorschau');
  const fehlerEl = document.getElementById('sammel-fehler');
  if (!vorschauEl) return;

  if (fehler.length) {
    if (fehlerEl) fehlerEl.innerHTML = fehler.map(f=>`⚠️ ${esc(f)}`).join('<br>');
    vorschauEl.innerHTML = '';
    return;
  }
  if (fehlerEl) fehlerEl.innerHTML = '';

  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  if (!gueltig.length) { vorschauEl.innerHTML = '<div class="alert alert-warning mt-2"><span class="alert-icon">⚠️</span><span>Keine gültigen Zeilen.</span></div>'; return; }

  vorschauEl.innerHTML = `<div class="card mt-3">
    <div class="card-header"><h2>👁️ Vorschau (${gueltig.length} Meldungen)</h2></div>
    <div class="table-wrap"><table>
      <thead><tr><th>#</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Wettbewerb</th><th>Platz</th><th>Athlet/Team</th><th>Status</th></tr></thead>
      <tbody>${gueltig.map((z,i)=>`<tr>
        <td class="text-xs text-muted">${i+1}</td>
        <td><strong>${esc(z.titel)}</strong></td>
        <td class="text-sm">${esc(z.sportart)}</td>
        <td class="text-sm">${z.datum?new Date(z.datum).toLocaleDateString('de-DE'):''}</td>
        <td class="text-sm">${esc(z.wettbewerb||'–')}</td>
        <td class="text-sm">${z.platz?`${z.platz}. Platz`+(z.medaille?` (${z.medaille})`:''):'–'}</td>
        <td class="text-sm">${esc(z.athlet||'–')}</td>
        <td><span class="badge badge-eingereicht">Eingereicht</span></td>
      </tr>`).join('')}
      </tbody>
    </table></div>
    <div class="card-footer">
      <button class="btn btn-primary" onclick="sammelRasterEinreichen()">📤 ${gueltig.length} Meldungen einreichen</button>
    </div>
  </div>`;
}

async function sammelRasterEinreichen() {
  const modus = window._sammelModus || 'einzel';

  // Modus-spezifische Einreich-Logik
  if (modus === 'mehrtitel') { await sammelEinreichenMehrtitel(); return; }
  if (modus === 'bilanz')    { await sammelEinreichenBilanz();    return; }

  // Standard: Einzelne Meldungen
  const zeilen = sammelRasterDatenLesen();
  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  const fehler = sammelRasterValidieren(gueltig);
  const fehlerEl = document.getElementById('sammel-fehler');

  if (!gueltig.length) { toast('Keine gültigen Zeilen zum Einreichen','warning'); return; }
  if (fehler.length) {
    if (fehlerEl) fehlerEl.innerHTML = fehler.map(f=>`⚠️ ${esc(f)}`).join('<br>');
    return;
  }
  if (fehlerEl) fehlerEl.innerHTML = '';

  const btn = document.querySelector('#sammel-raster-panel .btn-primary');
  if (btn) { btn.disabled=true; btn.textContent='Wird gespeichert...'; }

  let ok=0, fehlgeschlagen=[], _sammelEingereichtIds=[];
  for (const z of gueltig) {
    try {
      const sp = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===z.sportart.toLowerCase());
      const wb = SLZB_DB.wettbewerbe.find(w=>w.name.toLowerCase()===(z.wettbewerb||'').toLowerCase());
      const daten = {
        titel: z.titel.trim(),
        sportartId: sp?.id||null, sportartText: z.sportart.trim(),
        wettbewerbId: wb?.id||null, wettbewerbText: z.wettbewerb?.trim()||'',
        datum: z.datum,
        platzierung: z.platz ? Number(z.platz) : null,
        medaille: z.medaille||'keine',
        ebene: z.ebene||'',
        kurzinfo: z.kurzinfo?.trim()||'',
        meldungsart: 'Sammelmeldung',
        status: 'Eingereicht',
      };
      const beteiligte = z.athlet?.trim() ? [{
        schuelerId:null, anzeigename:z.athlet.trim(),
        rolle:'Athlet', einwilligungsstatus:'Nicht geprüft'
      }] : [];
      const result = await DB.erstelleErfolg(daten, beteiligte);
      if (result.ok) { ok++; _sammelEingereichtIds.push(result.id); }
      else fehlgeschlagen.push(`${z.titel}: ${result.fehler}`);
    } catch(e) {
      fehlgeschlagen.push(`${z.titel}: ${e.message}`);
    }
  }

  if (btn) { btn.disabled=false; btn.textContent='📤 Alle einreichen'; }

  if (ok>0) {
    toast(`${ok} Meldung(en) erfolgreich eingereicht!`,'success');
    // Eingereichte Zeilen aus Raster entfernen
    const eingereichtIds = gueltig.slice(0,ok).map(z=>z.id);
    eingereichtIds.forEach(id=>{ _sammelZeilen=_sammelZeilen.filter(z=>z.id!==id); document.getElementById(`sammel-zeile-${id}`)?.remove(); });
    sammelZaehlerAktualisieren();
    APP._erfolgeCache=null;
    // Bilder aus bilderBlock hochladen – für alle eingereichten Meldungen
    const bilderRows = document.querySelectorAll('[id^="bild-row-"]');
    if (bilderRows.length > 0 && _sammelEingereichtIds.length > 0) {
      toast('Bilder werden hochgeladen...','info');
      for (const erfolgId of _sammelEingereichtIds) {
        await uploadBilderAusFormular(erfolgId);
      }
    }
  }
  if (fehlgeschlagen.length) {
    const fehlerEl2 = document.getElementById('sammel-fehler');
    if (fehlerEl2) fehlerEl2.innerHTML = fehlgeschlagen.map(f=>`❌ ${esc(f)}`).join('<br>');
    toast(`${fehlgeschlagen.length} Meldung(en) fehlgeschlagen`,'danger');
  }
}

// CSV-Daten ins Raster übernehmen

// ── Sammelmeldung: Mehrtitel-Athlet-Modus ────────────────────
async function sammelEinreichenMehrtitel() {
  const zeilen = sammelRasterDatenLesen();
  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  if (!gueltig.length) { toast('Keine gültigen Zeilen', 'warning'); return; }

  // Athleten gruppieren (nach Athlet-Spalte)
  const gruppen = {};
  for (const z of gueltig) {
    const key = (z.athlet||z.titel||'Unbekannt').trim();
    if (!gruppen[key]) gruppen[key] = [];
    gruppen[key].push(z);
  }

  let ok = 0, fehler = 0;
  for (const [athlet, zeilen] of Object.entries(gruppen)) {
    const erste = zeilen[0];
    const sp = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===erste.sportart.toLowerCase());
    const medaille = zeilen.some(z=>z.platz==1)?'Gold':zeilen.some(z=>z.platz==2)?'Silber':zeilen.some(z=>z.platz==3)?'Bronze':'keine';
    const bestePlatz = Math.min(...zeilen.map(z=>z.platz||99).filter(p=>p<99));

    // Jede Disziplin als eigene Meldung
    for (const z of zeilen) {
      const m = z.medaille || (z.platz==1?'Gold':z.platz==2?'Silber':z.platz==3?'Bronze':'keine');
      const res = await DB.erstelleErfolg({
        meldungsart: 'Einzelerfolg',
        titel: z.titel.trim(),
        sportartId: sp?.id||null, sportartText: erste.sportart.trim(),
        wettbewerbText: z.wettbewerb?.trim()||'',
        datum: z.datum, ebene: z.ebene||'',
        platzierung: z.platz ? Number(z.platz) : null,
        medaille: m, kurzinfo: z.kurzinfo?.trim()||'',
        status: 'Eingereicht',
      }, [{schuelerId:null, anzeigename:athlet, rolle:'Athlet', einwilligungsstatus:'Nicht geprüft'}]);
      if (res?.ok) ok++; else fehler++;
    }
  }
  toast(`✅ ${ok} Titel eingereicht${fehler?' ('+fehler+' Fehler)':''}`, ok?'success':'warning');
  if (ok) navigateTo('meine-meldungen');
}

// ── Sammelmeldung: Veranstaltungs-Bilanz-Modus ───────────────
async function sammelEinreichenBilanz() {
  const zeilen = sammelRasterDatenLesen();
  const gueltig = zeilen.filter(z=>z.titel?.trim()&&z.sportart?.trim()&&z.datum);
  if (!gueltig.length) { toast('Keine gültigen Zeilen', 'warning'); return; }

  const erste = gueltig[0];
  const sp = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===erste.sportart.toLowerCase());

  // Gesamttitel aus Wettbewerb oder erstem Titel
  const wettbewerb = erste.wettbewerb?.trim() || erste.titel.trim();
  const gesamtTitel = `${sp?.name||erste.sportart} bei: ${wettbewerb}`;

  // Alle Erfolge als Text
  const erfolgListe = gueltig.map(z =>
    `${z.athlet||'–'}: ${z.platz?z.platz+'. Platz – ':''}${z.titel}${z.kurzinfo?' ('+z.kurzinfo+')':''}`
  ).join('\n');

  // Beteiligte (eindeutige Athleten)
  const athleten = [...new Set(gueltig.map(z=>z.athlet?.trim()).filter(Boolean))];
  const beteiligte = athleten.map(n=>({schuelerId:null, anzeigename:n, rolle:'Athlet', einwilligungsstatus:'Nicht geprüft'}));

  const bestePlatz = Math.min(...gueltig.map(z=>z.platz||99).filter(p=>p<99));
  const medaille = bestePlatz===1?'Gold':bestePlatz===2?'Silber':bestePlatz===3?'Bronze':'keine';

  const res = await DB.erstelleErfolg({
    meldungsart: 'Teamerfolg',
    titel: gesamtTitel,
    sportartId: sp?.id||null, sportartText: erste.sportart.trim(),
    wettbewerbText: wettbewerb,
    datum: erste.datum, ebene: erste.ebene||'',
    platzierung: bestePlatz < 99 ? bestePlatz : null,
    medaille, ergebnisText: erfolgListe,
    status: 'Eingereicht',
  }, beteiligte);

  if (res?.ok) {
    toast('✅ Veranstaltungs-Bilanz eingereicht!', 'success');
    navigateTo('meine-meldungen');
  } else {
    toast('❌ Fehler: ' + (res?.fehler||'Unbekannt'), 'danger');
  }
}

async function sammelCSVInRaster() {
  const input = document.getElementById('import-file');
  if (!input?.files?.length) { toast('Bitte zuerst CSV-Datei auswählen','warning'); return; }
  try {
    const zeilen = await PDF.leseCSVFlexibel(input.files[0]);
    if (!zeilen.length) { toast('Keine Daten gefunden','warning'); return; }
    sammelTabWechsel('raster');
    zeilen.forEach(z=>{
      // Datum: DD.MM.YYYY → YYYY-MM-DD für input[type=date]
      const rawDatum = z.datum||z.Datum||z['Datum']||z.date||'';
      let datumISO = rawDatum;
      if (rawDatum && rawDatum.includes('.')) {
        const [d,m,y] = rawDatum.split('.');
        if (d&&m&&y) datumISO = `${y.trim()}-${m.trim().padStart(2,'0')}-${d.trim().padStart(2,'0')}`;
      }
      // Athlet: verschiedene Spaltennamen abfangen
      const athlet = z['Athlet/Team']||z['athlet/team']||z.athlet||z.Athlet||z['Athlet']||z.name||z.Name||'';
      sammelRasterZeileHinzu({
        titel:     z.titel||z.Titel||z['Titel']||z.title||'',
        sportart:  z.sportart||z.Sportart||z['Sportart']||z.sport||'',
        datum:     datumISO,
        wettbewerb:z.wettbewerb||z.Wettbewerb||z['Wettbewerb']||z.competition||'',
        platz:     z.platz||z.Platz||z['Platz']||z.placement||'',
        medaille:  z.medaille||z.Medaille||z['Medaille']||z.medal||'',
        athlet,
        ebene:     z.ebene||z.Ebene||z['Ebene']||z.level||'',
        kurzinfo:  z.kurzinfo||z.Kurzinfo||z['Kurzinfo']||z.info||'',
      });
    });
    toast(`${zeilen.length} Zeilen ins Raster übernommen`,'success');
  } catch(e) { toast('Fehler: '+e.message,'danger'); }
}

// ============================================================
// Aus app.js übernommene Funktion: importDateiGewaehlt
// ============================================================

async function importDateiGewaehlt(input) {
  const preview=document.getElementById('import-preview'); if(!preview) return;
  if(!input.files?.length){preview.innerHTML='';return;}
  const datei=input.files[0];
  try {
    const zeilen=await PDF.leseCSVFlexibel(datei);
    if(!zeilen.length){preview.innerHTML='<div class="alert alert-warning mt-3"><span class="alert-icon">⚠️</span><span>Keine Daten gefunden.</span></div>';return;}
    // Vorschau-Tabelle
    const felder = Object.keys(zeilen[0]);
    preview.innerHTML=`<div class="alert alert-success mt-3"><span class="alert-icon">✅</span>
      <span>${zeilen.length} Zeilen eingelesen. <button class="btn btn-outline btn-sm ml-2" onclick="sammelCSVInRaster()">📋 In Raster übernehmen</button></span></div>
      <div class="table-wrap mt-2"><table style="font-size:.8rem">
        <thead><tr>${felder.map(f=>`<th>${esc(f)}</th>`).join('')}</tr></thead>
        <tbody>${zeilen.slice(0,5).map(z=>`<tr>${felder.map(f=>`<td>${esc(z[f]||'')}</td>`).join('')}</tr>`).join('')}
        ${zeilen.length>5?`<tr><td colspan="${felder.length}" class="text-center text-muted">... und ${zeilen.length-5} weitere</td></tr>`:''}
        </tbody>
      </table></div>`;
  } catch(e) {
    preview.innerHTML=`<div class="alert alert-danger mt-3"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div>`;
  }
}
// Video-URL Inline-Validierung im Formular

window._sammelAuswahl = [];
window._sammelVerfuegbareErgebnisse = [];
window._sammelReportVersion = null;

function sammelergebnisPersonen(result) {
  return (result?.participants || [])
    .map(participant => ({
      id: participant.athlete_profile_id || participant.profile?.id || '',
      name: participant.profile?.name || '',
      rolle: participant.participant_role || ''
    }))
    .filter(participant => participant.id);
}

function sammelergebnisHatPersonen(result) {
  return sammelergebnisPersonen(result).length > 0;
}

function sammelergebnisLabel(result) {
  const personen = sammelergebnisPersonen(result)
    .map(person => person.name || `Profil ${person.id.slice(0, 8)}`)
    .join(', ');
  return [
    result.discipline || result.title || 'Disziplin fehlt',
    result.placement ? `${result.placement}. Platz` : '',
    result.result_text || result.short_info || '',
    personen
  ].filter(Boolean).join(' · ');
}

async function sammelmeldungFormularInitialisieren() {
  const select = document.getElementById('sammel-competition');
  if (!select) return;

  try {
    window._sammelErgebnisLinksNichtVerfuegbar = false;
    if (!window._competitionsVerwaltung?.length) {
      await ladeCompetitionVerwaltung();
    }
    if (!select.isConnected) return;

    window._sammelReportVersion = null;
    const competitions = window._competitionsVerwaltung || [];
    select.innerHTML = '<option value="">Veranstaltung auswählen …</option>' +
      competitions.map(competition =>
        `<option value="${esc(competition.id)}">${esc(competition.name)}${competition.starts_on ? ` · ${esc(competition.starts_on)}` : ''}</option>`
      ).join('');

    const editId = window._sammelReportId || null;
    let existingReport = null;
    if (editId) {
      existingReport = await DB.getErfolgById(editId);
      if (!existingReport || existingReport.meldungsart !== 'Sammelmeldung') {
        throw new Error('Die Sammelmeldung kann nicht geladen werden.');
      }
      if (existingReport.ergebnisVerknuepfungenStatus !== 'verfuegbar') {
        window._sammelErgebnisLinksNichtVerfuegbar = true;
        const errors = document.getElementById('sammel-report-errors');
        if (errors) errors.innerHTML = `<div class="alert alert-warning">${esc(existingReport.ergebnisVerknuepfungenHinweis)} Die gespeicherte Auswahl bleibt unverändert; Bearbeiten ist bis zur Wiederherstellung der Erweiterung gesperrt.</div>`;
        const saveButton = document.getElementById('sammel-save');
        if (saveButton) saveButton.disabled = true;
        return;
      }
      window._sammelReportVersion = existingReport.version ?? null;
    }

    const competitionId = existingReport?.wettbewerbId || APP.competitionId || '';
    if (competitionId) select.value = String(competitionId);
    if (existingReport) {
      document.getElementById('sammel-title').value = existingReport.titel || '';
      document.getElementById('sammel-description').value = existingReport.beschreibungGemeinsam || existingReport.kurzinfo || '';
      const grouping = existingReport.achievementResults?.[0]?.grouping_mode;
      if (grouping) document.getElementById('sammel-grouping').value = grouping;
      window._sammelAuswahl = (existingReport.achievementResults || []).map(result => result.id);
    } else {
      window._sammelAuswahl = [...new Set(window._sammelVorbelegteErgebnisIds || [])];
    }
    window._sammelVorbelegteErgebnisIds = [];
    sammelVeranstaltungWechsel(select.value);
  } catch (error) {
    const errors = document.getElementById('sammel-report-errors');
    if (errors) errors.innerHTML = `<div class="alert alert-danger">Sammelmeldung konnte nicht vorbereitet werden: ${esc(error.message)}</div>`;
  }
}

function sammelVeranstaltungWechsel(competitionId) {
  const competition = (window._competitionsVerwaltung || [])
    .find(item => String(item.id) === String(competitionId));
  window._sammelVerfuegbareErgebnisse = competition?.results || [];

  const missingIds = window._sammelAuswahl.filter(id =>
    !window._sammelVerfuegbareErgebnisse.some(result => String(result.id) === String(id))
  );
  if (missingIds.length) {
    const errors = document.getElementById('sammel-report-errors');
    if (errors) errors.innerHTML = `<div class="alert alert-warning">Ein oder mehrere ausgewählte Ergebnisse sind für diese Veranstaltung nicht verfügbar. Entfernen Sie diese ausdrücklich aus der Auswahl oder wählen Sie die passende Veranstaltung.</div>`;
  }
  sammelErgebnisseAnzeigen();
  sammelVorschauAktualisieren();
}

function sammelErgebnisseAnzeigen() {
  const container = document.getElementById('sammel-available-results');
  if (!container) return;
  const search = (document.getElementById('sammel-search')?.value || '').trim().toLocaleLowerCase();
  const selectedIds = new Set(window._sammelAuswahl.map(String));
  const results = window._sammelVerfuegbareErgebnisse.filter(result =>
    !selectedIds.has(String(result.id)) &&
    sammelergebnisLabel(result).toLocaleLowerCase().includes(search)
  );

  if (!window._sammelVerfuegbareErgebnisse.length) {
    container.innerHTML = '<p class="text-muted">Für diese Veranstaltung sind keine Ergebnisse verfügbar.</p>';
    return;
  }
  if (!results.length) {
    container.innerHTML = '<p class="text-muted">Keine weiteren passenden Ergebnisse.</p>';
    return;
  }

  container.innerHTML = `<div style="display:grid;gap:8px">
    ${results.map(result => {
      const hasPeople = sammelergebnisHatPersonen(result);
      return `<div class="card" style="padding:10px;display:flex;align-items:center;gap:10px">
        <div style="flex:1"><strong>${esc(result.discipline || result.title || 'Disziplin fehlt')}</strong>
          <div class="text-sm text-muted">${esc(sammelergebnisLabel(result))}</div>
          ${hasPeople ? '' : '<div class="text-xs" style="color:#c0392b">Keine explizit verknüpften Personen – nicht auswählbar</div>'}
        </div>
        <button class="btn btn-outline btn-sm" ${hasPeople ? '' : 'disabled'} onclick="sammelErgebnisHinzu('${esc(result.id)}')">Hinzufügen</button>
      </div>`;
    }).join('')}
  </div>`;
}

function sammelErgebnisHinzu(resultId) {
  const result = window._sammelVerfuegbareErgebnisse.find(item => String(item.id) === String(resultId));
  if (!result || !sammelergebnisHatPersonen(result)) {
    toast('Ergebnis fehlt, gehört nicht zur Veranstaltung oder hat keine zugeordneten Personen.', 'danger');
    return;
  }
  if (window._sammelAuswahl.some(id => String(id) === String(resultId))) {
    toast('Dieses Ergebnis ist bereits ausgewählt.', 'warning');
    return;
  }
  window._sammelAuswahl.push(result.id);
  sammelErgebnisseAnzeigen();
  sammelVorschauAktualisieren();
}

function sammelErgebnisEntfernen(resultId) {
  window._sammelAuswahl = window._sammelAuswahl.filter(id => String(id) !== String(resultId));
  sammelErgebnisseAnzeigen();
  sammelVorschauAktualisieren();
}

function sammelErgebnisVerschieben(resultId, offset) {
  const index = window._sammelAuswahl.findIndex(id => String(id) === String(resultId));
  const target = index + offset;
  if (index < 0 || target < 0 || target >= window._sammelAuswahl.length) return;
  [window._sammelAuswahl[index], window._sammelAuswahl[target]] =
    [window._sammelAuswahl[target], window._sammelAuswahl[index]];
  sammelVorschauAktualisieren();
}

function sammelergebnisGruppen(results, groupingMode) {
  const groups = new Map();
  for (const result of results) {
    if (groupingMode === 'discipline') {
      const key = result.discipline || 'Disziplin nicht angegeben';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(result);
      continue;
    }
    const people = sammelergebnisPersonen(result);
    for (const person of people) {
      const key = person.id;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ ...result, _groupPerson: person.name || `Profil ${key.slice(0, 8)}` });
    }
  }
  return groups;
}

function validiereSammelmeldungAuswahl({ competitionId, title, grouping, resultIds, results }) {
  const errors = [];
  if (!competitionId) errors.push('Bitte eine Veranstaltung auswählen.');
  if (!title?.trim()) errors.push('Bitte einen gemeinsamen Titel eingeben.');
  if (!resultIds?.length || resultIds.some(id => !id)) errors.push('Bitte mindestens ein verfügbares Ergebnis auswählen.');
  if (resultIds?.some(id => id === null || id === undefined)) errors.push('Ergebnis-IDs dürfen nicht leer sein.');
  if (new Set((resultIds || []).map(String)).size !== (resultIds || []).length) {
    errors.push('Doppelte Ergebnis-IDs sind nicht erlaubt.');
  }
  if (!['person', 'discipline'].includes(grouping)) {
    errors.push('Bitte eine gültige Gruppierung auswählen.');
  }
  if (results.length !== (resultIds || []).length) errors.push('Bitte mindestens ein verfügbares Ergebnis auswählen.');
  if (results.some(result => !sammelergebnisHatPersonen(result))) {
    errors.push('Jedes Ergebnis benötigt mindestens eine explizit verknüpfte Person.');
  }
  if (results.some(result => String(result.competition_id) !== String(competitionId))) {
    errors.push('Alle Ergebnisse müssen zur ausgewählten Veranstaltung gehören.');
  }
  return errors;
}

function sammelVorschauAktualisieren() {
  const selectedContainer = document.getElementById('sammel-selected-results');
  const preview = document.getElementById('sammel-report-preview');
  const count = document.getElementById('sammel-selected-count');
  if (!selectedContainer || !preview) return;
  const resultsById = new Map(window._sammelVerfuegbareErgebnisse.map(result => [String(result.id), result]));
  const selected = window._sammelAuswahl.map(id => resultsById.get(String(id))).filter(Boolean);
  const grouping = document.getElementById('sammel-grouping')?.value || 'person';
  const title = document.getElementById('sammel-title')?.value?.trim() || 'Titel fehlt';
  const description = document.getElementById('sammel-description')?.value?.trim() || '';
  if (count) count.textContent = `(${selected.length})`;

  selectedContainer.innerHTML = window._sammelAuswahl.length
    ? `<ol style="padding-left:22px">${window._sammelAuswahl.map((resultId, index) => {
        const result = resultsById.get(String(resultId));
        return `<li style="margin:8px 0">
        <strong>${result ? esc(sammelergebnisLabel(result)) : `Nicht verfügbar: ${esc(resultId)}`}</strong>
        <span style="display:inline-flex;gap:4px;margin-left:8px">
          <button class="btn btn-ghost btn-sm" aria-label="Nach oben" ${index === 0 ? 'disabled' : ''} onclick="sammelErgebnisVerschieben('${esc(resultId)}',-1)">↑</button>
          <button class="btn btn-ghost btn-sm" aria-label="Nach unten" ${index === window._sammelAuswahl.length - 1 ? 'disabled' : ''} onclick="sammelErgebnisVerschieben('${esc(resultId)}',1)">↓</button>
          <button class="btn btn-ghost btn-sm" onclick="sammelErgebnisEntfernen('${esc(resultId)}')">Entfernen</button>
        </span>
      </li>`;
      }).join('')}</ol>`
    : '<p class="text-muted">Noch keine Ergebnisse ausgewählt.</p>';

  const groups = sammelergebnisGruppen(selected, grouping);
  const previewGroups = [...groups.entries()].map(([key, groupResults]) => {
    const groupTitle = grouping === 'discipline' ? key : groupResults[0]?._groupPerson;
    return `<section class="mb-3"><h3>${esc(groupTitle || 'Person nicht verfügbar')}</h3>
      <ol>${groupResults.map(result => `<li>${esc(sammelergebnisLabel(result))}</li>`).join('')}</ol></section>`;
  }).join('');
  preview.innerHTML = `<h3>${esc(title)}</h3>
    ${description ? `<p style="white-space:pre-wrap">${esc(description)}</p>` : ''}
    <p class="text-sm text-muted">${selected.length} ausgewählte Ergebnisse · gruppiert ${grouping === 'person' ? 'nach Person' : 'nach Disziplin'}</p>
    ${previewGroups || '<p class="text-muted">Die Vorschau enthält aktuell keine Ergebnisse.</p>'}`;
}

async function sammelCSVInAuswahl() {
  const file = document.getElementById('import-file')?.files?.[0];
  if (!file) {
    toast('Bitte zuerst eine CSV- oder XLSX-Datei auswählen.', 'warning');
    return;
  }
  try {
    const rows = await PDF.leseCSVFlexibel(file);
    const ids = rows.map(row => row.result_id || row.Result_ID || row['Ergebnis-ID'] || row['Ergebnis ID'])
      .map(value => String(value || '').trim()).filter(Boolean);
    if (!ids.length) throw new Error('Die Datei enthält keine Spalte result_id mit Ergebnis-IDs.');
    if (new Set(ids).size !== ids.length) {
      throw new Error('Die Datei enthält doppelte Ergebnis-IDs.');
    }
    const resultsById = new Map(window._sammelVerfuegbareErgebnisse.map(result => [String(result.id), result]));
    const selectedIds = new Set(window._sammelAuswahl.map(String));
    const invalid = ids.filter(id =>
      !resultsById.has(id) ||
      selectedIds.has(id) ||
      !sammelergebnisHatPersonen(resultsById.get(id))
    );
    if (invalid.length) {
      throw new Error(`${invalid.length} Ergebnis-ID(s) sind doppelt, nicht verfügbar, ohne Personen oder gehören nicht zur Veranstaltung.`);
    }
    window._sammelAuswahl.push(...ids.map(id => resultsById.get(id).id));
    sammelErgebnisseAnzeigen();
    sammelVorschauAktualisieren();
    toast(`${ids.length} Ergebnis-ID(s) geprüft.`, 'success');
  } catch (error) {
    toast('CSV-Import fehlgeschlagen: ' + error.message, 'danger');
  }
}

async function sammelmeldungSpeichern() {
  const errorContainer = document.getElementById('sammel-report-errors');
  const saveButton = document.getElementById('sammel-save');
  if (window._sammelErgebnisLinksNichtVerfuegbar) {
    if (errorContainer) errorContainer.innerHTML = '<div class="alert alert-warning">Die gespeicherte Ergebnis-Auswahl ist nicht verfügbar und kann daher nicht sicher bearbeitet werden.</div>';
    return;
  }
  const competitionId = document.getElementById('sammel-competition')?.value || '';
  const competition = (window._competitionsVerwaltung || [])
    .find(item => String(item.id) === String(competitionId));
  const resultsById = new Map(window._sammelVerfuegbareErgebnisse.map(result => [String(result.id), result]));
  const selected = window._sammelAuswahl.map(id => resultsById.get(String(id)));
  const title = document.getElementById('sammel-title')?.value?.trim() || '';
  const errors = competition
    ? validiereSammelmeldungAuswahl({
        competitionId,
        title,
        grouping: document.getElementById('sammel-grouping')?.value,
        resultIds: window._sammelAuswahl,
        results: selected.filter(Boolean)
      })
    : ['Bitte eine Veranstaltung auswählen.'];
  const eventDate = competition?.starts_on ||
    selected.map(result => result?.event_date).filter(Boolean).sort()[0];
  if (!eventDate) errors.push('Für die Veranstaltung und die ausgewählten Ergebnisse ist kein Datum verfügbar.');
  if (errors.length) {
    if (errorContainer) errorContainer.innerHTML = `<div class="alert alert-danger"><ul>${errors.map(error => `<li>${esc(error)}</li>`).join('')}</ul></div>`;
    return;
  }
  if (errorContainer) errorContainer.innerHTML = '';
  if (saveButton) {
    saveButton.disabled = true;
    saveButton.textContent = 'Wird atomar gespeichert …';
  }

  try {
    const reportId = window._sammelReportId || crypto.randomUUID();
    window._sammelReportId = reportId;
    const saved = await DB.speichereSammelmeldung({
      meldungId: reportId,
      erwarteteVersion: window._sammelReportVersion,
      titel: title,
      beschreibung: document.getElementById('sammel-description')?.value?.trim() || '',
      wettbewerbId: competition.id,
      sportartId: competition.sport_id || selected[0]?.sport_id || null,
      datum: eventDate,
      gruppierung: document.getElementById('sammel-grouping')?.value,
      ergebnisIds: window._sammelAuswahl
    });
    window._sammelReportId = null;
    window._sammelReportVersion = null;
    window._sammelAuswahl = [];
    APP._erfolgeCache = null;
    APP.selectedMeldungsart = null;
    toast('Sammelmeldung mit allen ausgewählten Ergebnissen gespeichert.', 'success');
    if (
      APP.returnToCompetitionWorkspace ||
      APP.messageReturnContext?.kind === 'overview'
    ) {
      competitionMessageNachSpeichern();
      return;
    }
    navigateTo('erfolg-detail', {
      currentErfolgId: saved.id,
      competitionId: competition.id,
      returnToCompetitionWorkspace: Boolean(APP.returnToCompetitionWorkspace)
    });
  } catch (error) {
    const versionConflict = /version|versionskonflikt/i.test(error.message || '');
    if (errorContainer) {
      errorContainer.innerHTML = `<div class="alert alert-danger">Sammelmeldung wurde nicht gespeichert: ${esc(error.message)}${versionConflict && window._sammelReportId ? ' <button class="btn btn-outline btn-sm" onclick="sammelmeldungNeuLaden()">Aktuelle Version erneut laden</button>' : ''}</div>`;
    }
    if (saveButton) {
      saveButton.disabled = false;
      saveButton.textContent = '📤 Sammelmeldung einreichen';
    }
  }
}

function sammelmeldungNeuLaden() {
  if (!window._sammelReportId) return;
  sammelmeldungBearbeiten(window._sammelReportId);
}

function sammelmeldungBearbeiten(reportId) {
  window._sammelReportId = reportId;
  window._sammelReportVersion = null;
  const competitionId = APP.competitionId || null;
  APP.selectedMeldungsart = 'Sammelmeldung';
  navigateTo('neue-meldung', {
    currentErfolgId: null,
    competitionId,
    returnToCompetitionWorkspace: Boolean(APP.returnToCompetitionWorkspace)
  });
}
