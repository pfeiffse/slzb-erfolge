// ============================================================
// SLZB-Erfolge v3 - Mehrtitel-Athlet
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// OPTION A: MEHRTITEL-ATHLET
// Ein Athlet, mehrere Disziplinen/Titel auf einmal
// ══════════════════════════════════════════════════════════════
function renderMehrtitelAthlетForm() {
  return `<div class="page">
    ${formularKopf('Mehrtitel-Athlet','🏅')}
    <div class="card mb-3">
      <div class="card-header"><h2>🏅 Athlet & Veranstaltung</h2></div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div class="form-group">
            <label>Athletenname <span class="required">*</span></label>
            <input type="text" id="mt-athlet" placeholder="Vorname Nachname" style="width:100%">
          </div>
          <div class="form-group">
            <label>Sportart <span class="required">*</span></label>
            <input type="text" id="mt-sportart" list="mt-sportarten-list" placeholder="z.B. Schwimmen" style="width:100%">
            <datalist id="mt-sportarten-list">${SLZB_DB.sportarten.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist>
          </div>
          <div class="form-group">
            <label>Veranstaltung <span class="required">*</span></label>
            <input type="text" id="mt-wettbewerb" placeholder="z.B. Deutsche Meisterschaften" style="width:100%">
          </div>
          <div class="form-group">
            <label>Datum <span class="required">*</span></label>
            <input type="date" id="mt-datum" style="width:100%">
          </div>
          <div class="form-group">
            <label>Ort</label>
            <input type="text" id="mt-ort" placeholder="z.B. Berlin" style="width:100%">
          </div>
          <div class="form-group">
            <label>Ebene</label>
            <select id="mt-ebene" style="width:100%"><option value="">– wählen –</option>${ebeneOptions()}</select>
          </div>
        </div>
      </div>
    </div>

    <div class="card mb-3">
      <div class="card-header" style="display:flex;align-items:center;justify-content:space-between">
        <h2>🏆 Titel & Disziplinen</h2>
        <button class="btn btn-ghost btn-sm" onclick="mtTitelHinzu()">+ Titel hinzufügen</button>
      </div>
      <div class="card-body" style="padding:0;overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:.85rem">
          <thead>
            <tr style="background:rgba(226,0,26,0.12)">
              <th style="padding:8px 6px;text-align:left;min-width:160px">Disziplin <span class="required">*</span></th>
              <th style="padding:8px 6px;text-align:left;min-width:80px">Platz</th>
              <th style="padding:8px 6px;text-align:left;min-width:100px">Wettbewerb-Typ</th>
              <th style="padding:8px 6px;text-align:left;min-width:120px">Ergebnis/Zeit</th>
              <th style="padding:8px 4px;width:36px"></th>
            </tr>
          </thead>
          <tbody id="mt-tbody"></tbody>
        </table>
      </div>
      <div class="card-footer" style="display:flex;gap:8px;align-items:center">
        <button class="btn btn-ghost btn-sm" onclick="mtTitelHinzu()">+ Zeile</button>
        <span id="mt-zaehler" class="text-xs text-muted">0 Titel</span>
        <div style="flex:1"></div>
        <button class="btn btn-primary" onclick="mtEinreichen()">📤 Alle einreichen</button>
      </div>
    </div>
  </div>`;
}

function mtTitelHinzu() {
  const tbody = document.getElementById('mt-tbody');
  if (!tbody) return;
  const idx = tbody.rows.length;
  const tr = document.createElement('tr');
  tr.style.borderBottom = '1px solid rgba(255,255,255,.08)';
  tr.innerHTML = `
    <td style="padding:4px 6px"><input type="text" placeholder="z.B. 100m Rücken" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="disziplin"></td>
    <td style="padding:4px 6px"><input type="number" min="1" max="100" placeholder="1" style="width:60px;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="platz"></td>
    <td style="padding:4px 6px"><select style="background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem;width:100%" data-field="typ">
      <option value="Meisterschaft">Meisterschaft</option>
      <option value="Jugendmeisterschaft">Jugendmeisterschaft</option>
      <option value="Staffel">Staffel</option>
      <option value="Pokal">Pokal</option>
      <option value="Sonstiges">Sonstiges</option>
    </select></td>
    <td style="padding:4px 6px"><input type="text" placeholder="z.B. 1:02,34" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:4px;padding:4px 6px;font-size:.82rem" data-field="ergebnis"></td>
    <td style="padding:4px 6px;text-align:center"><button onclick="this.closest('tr').remove();mtZaehlerAktualisieren()" style="background:none;border:none;color:#E2001A;cursor:pointer;font-size:1rem">✕</button></td>`;
  tbody.appendChild(tr);
  mtZaehlerAktualisieren();
}

function mtZaehlerAktualisieren() {
  const n = document.getElementById('mt-tbody')?.rows.length || 0;
  const el = document.getElementById('mt-zaehler');
  if (el) el.textContent = n + ' Titel';
}

async function mtEinreichen() {
  const athlet  = document.getElementById('mt-athlet')?.value.trim();
  const sportart = document.getElementById('mt-sportart')?.value.trim();
  const wettbewerb = document.getElementById('mt-wettbewerb')?.value.trim();
  const datum   = document.getElementById('mt-datum')?.value;
  const ort     = document.getElementById('mt-ort')?.value.trim();
  const ebene   = document.getElementById('mt-ebene')?.value;
  const tbody   = document.getElementById('mt-tbody');

  if (!athlet || !sportart || !wettbewerb || !datum) {
    toast('Bitte Athlet, Sportart, Veranstaltung und Datum ausfüllen.', 'warning'); return;
  }
  const zeilen = Array.from(tbody?.rows || []);
  if (!zeilen.length) { toast('Bitte mindestens einen Titel eintragen.', 'warning'); return; }

  const sportartObj = SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportart.toLowerCase());
  let ok = 0, fehler = 0;

  for (const tr of zeilen) {
    const disziplin = tr.querySelector('[data-field="disziplin"]')?.value.trim();
    const platz     = parseInt(tr.querySelector('[data-field="platz"]')?.value) || null;
    const typ       = tr.querySelector('[data-field="typ"]')?.value || 'Meisterschaft';
    const ergebnis  = tr.querySelector('[data-field="ergebnis"]')?.value.trim();
    if (!disziplin) continue;

    const medaille = platz===1?'Gold':platz===2?'Silber':platz===3?'Bronze':'keine';
    const titel = `${athlet} – ${platz?platz+'. Platz ':''} ${disziplin} (${typ})`.trim();
    const wbVoll = `${wettbewerb}${typ==='Jugendmeisterschaft'?' (Jugend)':''}`;

    const res = await DB.erstelleErfolg({
      meldungsart: 'Einzelerfolg',
      titel, sportartId: sportartObj?.id || null, sportartText: sportart,
      disziplin, wettbewerbText: wbVoll, datum, ort, ebene,
      platzierung: platz, medaille, ergebnisText: ergebnis||'',
      beteiligte: [{anzeigename: athlet, rolle: 'Athlet/in', einwilligungsstatus: 'Nicht geprüft'}],
      status: 'Eingereicht'
    });
    if (res?.ok) ok++; else fehler++;
  }
  // Zusammenfassende Meldung erstellen
  if (ok > 0) {
    const alleTitel = Array.from(tbody?.rows || []).map(tr => {
      const disziplin = tr.querySelector('[data-field="disziplin"]')?.value.trim();
      const platz = parseInt(tr.querySelector('[data-field="platz"]')?.value) || null;
      const mi = {1:'🥇',2:'🥈',3:'🥉'};
      return `${mi[platz]||''} ${platz?platz+'. Platz – ':''}${disziplin}`.trim();
    }).filter(Boolean);

    const zusammenfassungsTitel = `${athlet} – ${ok} Titel bei ${wettbewerb}`;
    const ergebnisText = alleTitel.join(' | ');

    const resSummary = await DB.erstelleErfolg({
      meldungsart: 'Mehrtitel-Athlet',
      titel: zusammenfassungsTitel,
      sportartId: sportartObj?.id || null,
      sportartText: sportart,
      wettbewerbText: wettbewerb,
      datum, ort, ebene,
      platzierung: 1,
      medaille: 'Gold',
      ergebnisText,
      kurzinfo: `${ok} Titel: ${alleTitel.slice(0,3).join(', ')}${ok>3?'...':''}`,
      status: 'Eingereicht',
    }, [{anzeigename: athlet, rolle: 'Athlet/in', einwilligungsstatus: 'Nicht geprüft'}]);

    if (resSummary?.ok) {
      toast(`✅ ${ok} Einzelmeldungen + 1 Zusammenfassung eingereicht`, 'success');
    } else {
      toast(`✅ ${ok} Titel eingereicht${fehler?', '+fehler+' Fehler':''}`, 'success');
    }
    APP.selectedMeldungsart = null;
    navigateTo('meine-meldungen');
  } else {
    toast(`❌ ${fehler} Fehler beim Einreichen`, 'danger');
  }
}
