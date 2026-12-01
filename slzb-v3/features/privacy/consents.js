// ============================================================
// SLZB-Erfolge v3 - Einwilligungen
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Negativliste → Einwilligungen überführen ─────────────────
async function zeigeNegativlisteUeberfuehren() {
  const { data: liste } = await Backend.client
    .from('datenschutz_widerspruch').select('*').order('nachname');
  if (!liste?.length) { toast('Keine Negativliste vorhanden', 'warning'); return; }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal'; modal.style.maxWidth = '700px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>📋 Negativliste → Einwilligungen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
        <span>${liste.length} Einträge in der Negativliste. Diese werden als Datenschutz-Widersprüche in der App hinterlegt.</span>
      </div>
      <div style="max-height:300px;overflow-y:auto;border:1px solid var(--slzb-border);border-radius:8px">
        ${liste.map(e => `<div style="padding:8px 12px;border-bottom:1px solid rgba(255,255,255,.08);font-size:.85rem">
          <strong>${esc(e.nachname)}, ${esc(e.vorname)}</strong>
          ${e.klasse ? ` · ${esc(e.klasse)}` : ''}
          <span style="color:#888;font-size:.75rem;margin-left:8px">
            ${[e.foto_print?'Foto-Print':'', e.foto_homepage?'Foto-Web':'', e.foto_social?'Foto-Social':'',
               e.name_print?'Name-Print':'', e.name_homepage?'Name-Web':''].filter(Boolean).join(', ')||'Keine Einschränkungen'}
          </span>
        </div>`).join('')}
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-primary" onclick="fuehreNegativlisteUeber()">✅ Überführen</button>
    </div>`;

  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
  window._dsListe = liste;
}

async function fuehreNegativlisteUeber() {
  // Nicht mehr nötig - Einwilligungsseite liest direkt aus datenschutz_widerspruch
  document.querySelector('.modal-overlay')?.remove();
  navigateTo('einwilligungen');
}

async function renderEinwilligungen() {
  // Negativliste aus Supabase laden
  const { data: negativliste } = await Backend.client
    .from('datenschutz_widerspruch')
    .select('*')
    .order('nachname');
  const dsListe = negativliste || [];

  const dsTabelle = dsListe.length ? `
    <div class="card mb-4">
      <div class="card-header">
        <h2>🚫 Datenschutz-Negativliste (${dsListe.length} Einträge)</h2>
        <span class="text-muted" style="font-size:.8rem">Importiert aus Excel – Widersprüche zur Veröffentlichung</span>
      </div>
      <div class="table-wrap">
        <table style="font-size:.82rem">
          <thead><tr>
            <th>Name</th><th>Klasse</th><th>Sportart</th>
            <th title="Name-Print">N-P</th>
            <th title="Name-Presse">N-Pr</th>
            <th title="Name-Homepage">N-H</th>
            <th title="Name-Events">N-E</th>
            <th title="Name-Social">N-S</th>
            <th title="Foto-Print">F-P</th>
            <th title="Foto-Presse">F-Pr</th>
            <th title="Foto-Homepage">F-H</th>
            <th title="Foto-Events">F-E</th>
            <th title="Foto-Social">F-S</th>
            <th>Schuljahr</th>
          </tr></thead>
          <tbody>
            ${dsListe.map(e => {
              const icon = (v) => v
                ? '<span style="color:#E2001A;font-weight:700">✗</span>'
                : '<span style="color:#4caf50">✓</span>';
              return `<tr>
                <td><strong>${esc(e.nachname)}</strong>, ${esc(e.vorname)}</td>
                <td>${esc(e.klasse||'–')}</td>
                <td>${esc(e.sportart||'–')}</td>
                <td>${icon(e.name_print)}</td>
                <td>${icon(e.name_presse)}</td>
                <td>${icon(e.name_homepage)}</td>
                <td>${icon(e.name_events)}</td>
                <td>${icon(e.name_social)}</td>
                <td>${icon(e.foto_print)}</td>
                <td>${icon(e.foto_presse)}</td>
                <td>${icon(e.foto_homepage)}</td>
                <td>${icon(e.foto_events)}</td>
                <td>${icon(e.foto_social)}</td>
                <td style="font-size:.75rem;color:#888">${esc(e.schuljahr||'–')}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>` : `
    <div class="card mb-4">
      <div class="card-body">
        <p class="text-muted">Noch keine Negativliste importiert. Bitte unter <strong>Datenschutz → Negativliste importieren</strong> die Excel-Datei hochladen.</p>
      </div>
    </div>`;

  return `<div class="page">
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div><h1>🔒 Einwilligungsverwaltung</h1></div>
      ${Auth.canDo('datenschutz') ? `<button class="btn btn-outline btn-sm" onclick="navigateTo('datenschutz_import')">📥 Negativliste importieren</button>` : ''}
    </div>

    ${dsTabelle}

    ${SLZB_DB.schueler.length ? `
    <div class="card">
      <div class="card-header"><h2>👤 Schüler-Einwilligungen (${SLZB_DB.schueler.length})</h2></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Schüler/in</th><th>Gültig bis</th><th>Foto</th><th>Print</th><th>Homepage</th><th>Dig.Sign.</th><th>Social</th><th>Einzel</th><th>Widerruf</th><th>Aktionen</th></tr></thead>
        <tbody>${SLZB_DB.schueler.map(s=>{
          const abgelaufen=s.ewGueltigBis&&new Date(s.ewGueltigBis)<new Date();
          return`<tr>
            <td>${esc(s.anzeigename)}<br><span class="text-xs text-muted">${esc(s.schuelerNr||s.id)}</span></td>
            <td class="text-sm">${fmt(s.ewGueltigBis)||'–'}${abgelaufen?'<br><span class="badge badge-danger">Abgelaufen</span>':''}</td>
            <td>${einwilligungIcon(s.ew?.foto)}</td><td>${einwilligungIcon(s.ew?.print)}</td>
            <td>${einwilligungIcon(s.ew?.homepage)}</td><td>${einwilligungIcon(s.ew?.digitalSignage)}</td>
            <td>${einwilligungIcon(s.ew?.socialMedia)}</td><td>${einwilligungIcon(s.ew?.einzeldarstellung)}</td>
            <td>${s.ewWiderruf?'<span class="badge badge-danger">Widerrufen</span>':'<span class="badge badge-success">Aktiv</span>'}</td>
            <td>${!s.ewWiderruf&&Auth.canDo('datenschutz')?`<button class="btn btn-danger btn-sm" onclick="widerrufEinwilligung('${s.id}','${esc(s.anzeigename)}')">Widerrufen</button>`:'–'}</td>
          </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>` : ''}
  </div>`;
}

function widerrufEinwilligung(schuelerId,name) {
  if(!confirm(`Einwilligung von ${name} wirklich widerrufen?`)) return;
  const s=SLZB_DB.getSchueler(schuelerId); if(!s) return;
  s.ewWiderruf=true; s.ewWiderrufDatum=new Date().toISOString();
  Object.keys(s.ew||{}).forEach(k=>s.ew[k]=false);
  SLZB_DB.erfolge.forEach(e=>{
    if(e.beteiligte?.some(b=>b.schuelerId===schuelerId)){
      if(['Veröffentlicht','Freigegeben'].includes(e.status)){
        SLZB_DB.statusWechsel(e.id,'Wegen Einwilligung gesperrt',Auth.name(),`Widerruf: ${name}`);
      }
    }
  });
  slzbSave(); toast(`Einwilligung von ${name} widerrufen.`,'warning');
  navigateTo('einwilligungen');
}

// ── Ausgaben ─────────────────────────────────────────────────
