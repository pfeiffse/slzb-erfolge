// ============================================================
// SLZB-Erfolge v3 - Meldungsuebersicht und Redaktion
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
async function renderMeineMeldungen() {
  const r = Auth.rolle();
  const filter = r==='admin' ? {} : { melderId: Auth.id() };
  const meldungen = await ladeErfolge();
  const eigeneMeldungen = r==='admin' ? meldungen : meldungen.filter(e=>e.melderId===Auth.id());
  const gefiltert = APP.competitionId
    ? meldungen.filter(e => String(e.wettbewerbId || '') === String(APP.competitionId))
    : eigeneMeldungen;
  const competition = (window._competitionsVerwaltung || [])
    .find(item => String(item.id) === String(APP.competitionId));
  const istTrainer = ['trainer','mitarbeiter','schueler'].includes(r);
  const linkHinweis = gefiltert.find(e => e.ergebnisVerknuepfungenStatus !== 'verfuegbar')?.ergebnisVerknuepfungenHinweis;
  return `<div class="page">
    <div class="page-header">
      <h1>📋 ${APP.competitionId ? 'Meldungen der Veranstaltung' : 'Meine Meldungen'}</h1>
      <p>${competition ? `Veranstaltung: ${esc(competition.name)} · ` : ''}${gefiltert.length} Meldung(en)
        ${istTrainer ? ' · <span style="font-size:.8rem;color:var(--slzb-text-muted)">Klicke auf eine Meldung für Details</span>' : ''}
      </p>
      <div style="display:flex;gap:8px;align-items:center">
        ${APP.returnToCompetitionWorkspace ? '<button class="btn btn-ghost btn-sm" onclick="competitionWorkspaceReturn()">← Zurück zur Veranstaltung</button>' : ''}
        ${Auth.canDo('erfassen') ? '<button class="btn btn-primary btn-sm" onclick="competitionMessageAusUebersicht()">Meldung erstellen</button>' : ''}
      </div>
    </div>
    ${linkHinweis ? `<div class="alert alert-warning mb-3"><span class="alert-icon">⚠️</span><span>${esc(linkHinweis)} Die Meldungen selbst wurden geladen.</span></div>` : ''}
    ${istTrainer && gefiltert.filter(e=>e.status==='Rückfrage an Melder').length > 0 ? `
      <div class="alert alert-warning mb-3">
        <span class="alert-icon">💬</span>
        <span><strong>${gefiltert.filter(e=>e.status==='Rückfrage an Melder').length} Rückfrage(n)</strong> warten auf deine Antwort</span>
      </div>` : ''}
    <div class="card"><div class="table-wrap mobile-cards"><table>
      <thead><tr><th>Nr.</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Status</th><th></th></tr></thead>
      <tbody>${gefiltert.length===0?'<tr><td colspan="8" class="text-center text-muted" style="padding:30px">Keine Meldungen.</td></tr>':
        gefiltert.map(e=>`<tr class="clickable" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})"
          data-sportart="${esc(e.sportartText||'')}"
          style="border-left:4px solid ${sportartFarbe(e.sportartText)}">
          <td class="text-xs text-muted">${esc(e.erfolgNr||'–')}</td>
          <td><strong>${esc(e.titel)}</strong></td>
          <td class="text-sm">${esc(e.meldungsart)}</td>
          <td class="text-sm">${esc(e.sportartText||'–')}</td>
          <td class="text-sm">${fmt(e.datum)}</td>
          <td>${istTrainer ? statusBadgeTrainer(e.status) : statusBadge(e.status)}</td>
          <td class="text-sm text-muted">${fmtDT(e.eingangsdatum)}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">→</button></td>
        </tr>`).join('')}
      </tbody>
    </table></div></div>
  </div>`;
}

// ── Rückfragen ───────────────────────────────────────────────
async function renderRueckfragen() {
  const uid = Auth.id(); const r = Auth.rolle();
  const alle = await ladeErfolge();
  const rueck = alle.filter(e=>
    e.status==='Rückfrage an Melder'&&(e.melderId===uid||r==='admin'));
  return `<div class="page">
    <div class="page-header"><h1>💬 Rückfragen</h1><p>${rueck.length} offene Rückfrage(n).</p></div>
    ${rueck.length===0?'<div class="alert alert-success"><span class="alert-icon">✅</span><span>Keine offenen Rückfragen.</span></div>':
      rueck.map(e=>{
        const letzterKommentar=[...e.protokoll].reverse().find(p=>p.kommentar);
        return`<div class="card mb-3">
          <div class="card-header">
            <div><strong>${esc(e.titel)}</strong><br><span class="text-xs text-muted">${esc(e.erfolgNr||e.id)}</span></div>
            ${statusBadge(e.status)}
          </div>
          <div class="card-body">
            ${letzterKommentar?`<div class="alert alert-warning"><span class="alert-icon">💬</span>
              <span><strong>Rückfrage:</strong> ${esc(letzterKommentar.kommentar)}</span></div>`:''}
            <div class="form-group"><label>Ihre Antwort</label>
              <textarea id="antwort-${e.id}" rows="3" placeholder="Bitte ergänzen Sie..."></textarea></div>
          </div>
          <div class="card-footer">
            <button class="btn btn-ghost btn-sm" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">Detail</button>
            <button class="btn btn-primary btn-sm" onclick="antworteSenden('${e.id}')">Antwort senden</button>
          </div>
        </div>`;}).join('')}
  </div>`;
}

// ── Redaktionsübersicht ──────────────────────────────────────

// ── Batch-Freigabe ────────────────────────────────────────────────
function batchSelectAll(checkbox, gruppeId) {
  document.querySelectorAll(`.batch-${gruppeId}`).forEach(cb => {
    cb.checked = checkbox.checked;
  });
}

async function batchFreigeben(event) {
  event.stopPropagation();
  const checked = [...document.querySelectorAll('.batch-eingereicht:checked')];
  if (!checked.length) { toast('Bitte Meldungen auswählen', 'warning'); return; }

  const ok = await slzbConfirm(
    `${checked.length} Meldung(en) freigeben?`,
    { titel: 'Batch-Freigabe', icon: '✅', bestaetigenText: 'Alle freigeben', typ: 'default' }
  );
  if (!ok) return;

  let erfolg = 0;
  for (const cb of checked) {
    try {
      const result = await DB.statusWechsel(cb.value, 'Freigegeben', 'Batch-Freigabe');
      if (result?.ok) {
        erfolg++;
      } else if (result?.fehler) {
        console.warn('Batch-Freigabe gesperrt:', result.fehler);
      }
    } catch(e) { console.warn('Batch-Fehler:', e.message); }
  }

  toast(`✅ ${erfolg} von ${checked.length} Meldungen freigegeben`, 'success');
  APP._erfolgeCache = null;
  navigateTo('redaktion');
}


function redaktionFilter(sportart) {
  // Alle Kanban-Karten und Tabellenzeilen filtern
  document.querySelectorAll('.kanban-karte, tbody tr').forEach(el => {
    if (!sportart) {
      el.style.display = '';
    } else {
      const text = el.textContent.toLowerCase();
      el.style.display = text.includes(sportart.toLowerCase()) ? '' : 'none';
    }
  });
  // Aktiven Filter-Button markieren
  document.querySelectorAll('[onclick^="redaktionFilter"]').forEach(btn => {
    btn.style.background = '';
    btn.style.borderColor = '';
  });
  const aktiv = document.querySelector(`[onclick="redaktionFilter('${sportart}')"]`) ||
                document.getElementById('rf-alle');
  if (aktiv) { aktiv.style.background = 'rgba(0,51,102,.15)'; aktiv.style.borderColor = '#003366'; }
}

async function renderRedaktion() {
  const alle = await ladeErfolge();
  const gruppen = [
    {id:'eingereicht',  label:'Neu eingegangen',  status:['Eingereicht'],                          icon:'📥', farbe:'#0B63CE'},
    {id:'unvollstaendig',label:'Unvollständig',   status:['Unvollständig'],                        icon:'⚠️', farbe:'#E07000'},
    {id:'dublette',     label:'Dublettenverdacht', status:['Dublettenverdacht'],                    icon:'🔄', farbe:'#E07000'},
    {id:'einwilligung', label:'Einwilligung',      status:['Einwilligungsprüfung'],                 icon:'🔒', farbe:'#8A9BB0'},
    {id:'redaktion',    label:'In Redaktion',      status:['Redaktion','Datenprüfung'],             icon:'✏️', farbe:'#003366'},
    {id:'freigabe',     label:'Freigabe ÖA',       status:['Freigabe Öffentlichkeitsarbeit'],       icon:'📢', farbe:'#C9A227'},
  ];
  const gesamt = gruppen.reduce((s,g) => s + alle.filter(e=>g.status.includes(e.status)).length, 0);

  return `<div class="page">
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div>
        <h1>✏️ Redaktionsübersicht</h1>
        <p class="text-muted">${gesamt} Meldung(en) in Bearbeitung · <span style="font-size:.8rem;color:#888">Drag & Drop zum Verschieben</span></p>
      <!-- Schnellfilter -->
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">
        <button class="btn btn-ghost btn-sm" onclick="redaktionFilter('')" id="rf-alle" style="font-size:.75rem;background:rgba(0,51,102,.1);border-color:#003366">Alle</button>
        ${[...new Set(alle.map(e=>e.sportart).filter(Boolean))].slice(0,6).map(s =>
          `<button class="btn btn-ghost btn-sm" onclick="redaktionFilter('${esc(s)}')" style="font-size:.75rem">${esc(s)}</button>`
        ).join('')}
      </div>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-success btn-sm" onclick="batchFreigeben(event)" title="Ausgewählte Meldungen freigeben">
          ✅ Auswahl freigeben
        </button>
        <button class="btn btn-ghost btn-sm" onclick="ladeErfolge(true).then(()=>navigateTo('redaktion'))">↻ Aktualisieren</button>
      </div>
    </div>

    <!-- Drag & Drop Kanban -->
    <div id="kanban-board" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px;margin-bottom:24px">
      ${gruppen.map(g => {
        const items = alle.filter(e => g.status.includes(e.status));
        return `<div
          class="kanban-spalte"
          data-gruppe="${g.id}"
          data-ziel-status="${g.status[0]}"
          style="border:1px solid var(--slzb-border);border-radius:10px;overflow:hidden;
            border-top:3px solid ${g.farbe};min-height:120px;transition:background .2s,box-shadow .2s"
          ondragover="kanbanDragOver(event,this)"
          ondragleave="kanbanDragLeave(this)"
          ondrop="kanbanDrop(event,this,'${g.status[0]}')">

          <!-- Spalten-Header -->
          <div style="padding:10px 14px;background:var(--slzb-bg-secondary);
            display:flex;justify-content:space-between;align-items:center;
            border-bottom:1px solid var(--slzb-border)">
            <span style="font-weight:700;font-size:.85rem">${g.icon} ${esc(g.label)}</span>
            <span style="background:${g.farbe};color:#fff;border-radius:12px;
              padding:2px 9px;font-size:.72rem;font-weight:700">${items.length}</span>
          </div>

          <!-- Karten -->
          <div class="kanban-karten" style="padding:8px;min-height:60px">
            ${items.length === 0
              ? `<div class="kanban-leer" style="padding:12px;color:#888;font-size:.78rem;
                  text-align:center;font-style:italic;border:2px dashed var(--slzb-border);
                  border-radius:8px;margin:4px">Hierher ziehen</div>`
              : items.map(e => `
                <div
                  class="kanban-karte"
                  draggable="true"
                  data-id="${e.id}"
                  data-status="${esc(e.status)}"
                  data-titel="${esc(e.titel||'')}"
                  style="background:var(--slzb-bg);border:1px solid var(--slzb-border);
                    border-radius:8px;padding:10px 12px;margin-bottom:8px;cursor:grab;
                    transition:transform .15s,box-shadow .15s,opacity .15s;user-select:none"
                  ondragstart="kanbanDragStart(event,this)"
                  ondragend="kanbanDragEnd(this)"
                  onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
                  <div style="font-weight:600;font-size:.83rem;white-space:nowrap;
                    overflow:hidden;text-overflow:ellipsis;margin-bottom:3px">
                    ${esc(e.titel||'–')}
                  </div>
                  <div style="font-size:.72rem;color:#888">
                    ${esc(e.sportart||'–')} · ${fmt(e.datum)}
                  </div>
                  ${e.athletenName ? `<div style="font-size:.72rem;color:#888">${esc(e.athletenName)}</div>` : ''}
                  <div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap">
                    ${e.bilder?.length ? `<span style="font-size:.65rem;background:rgba(11,99,206,.15);color:#0B63CE;padding:1px 6px;border-radius:8px">📷 ${e.bilder.length}</span>` : ''}
                    <span style="font-size:.65rem;background:var(--slzb-bg-secondary);color:#888;padding:1px 6px;border-radius:8px">${esc(e.erfolgNr||'–')}</span>
                  </div>
                </div>`).join('')}
          </div>
        </div>`;
      }).join('')}
    </div>

    <!-- Detailliste -->
    ${gruppen.map(g=>{
      const items=alle.filter(e=>g.status.includes(e.status));
      if(!items.length) return '';
      return`<div class="card mb-3">
        <div class="card-header">
          <h2>${g.icon} ${esc(g.label)}</h2>
          <span class="badge badge-info">${items.length}</span>
        </div>
        <div class="table-wrap mobile-cards"><table>
          <thead><tr><th>Nr.</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Athlet</th><th>Aktionen</th></tr></thead>
          <tbody>${items.map(e=>`<tr style="cursor:pointer" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
            <td data-label="Nr." class="text-sm text-muted">${esc(e.erfolgNr||'–')}</td>
            <td data-label="Titel"><strong>${esc(e.titel||'–')}</strong></td>
            <td data-label="Sportart" class="text-sm">${esc(e.sportart||'–')}</td>
            <td data-label="Datum" class="text-sm">${fmt(e.datum)}</td>
            <td data-label="Athlet" class="text-sm">${esc(e.athletenName||'–')}</td>
            <td onclick="event.stopPropagation()" style="white-space:nowrap">
              <input type="checkbox" class="batch-cb batch-redaktion" value="${e.id}"
                style="width:16px;height:16px;accent-color:#003366;margin-right:6px;vertical-align:middle"
                onclick="event.stopPropagation()">
              <button class="btn btn-primary btn-sm" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">Prüfen →</button>
            </td>
          </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`;
    }).join('')}
  </div>`;
}
async function renderArchiv() {
  const alle = await ladeErfolge();
  return `<div class="page">
    <div class="page-header"><h1>🗄️ Archiv</h1><p>${alle.length} Meldungen gesamt.</p></div>
    <div class="card mb-3"><div class="card-body">
      <div class="form-row cols-4">
        <div class="form-group"><label>Suche</label>
          <input type="text" id="archiv-suche" placeholder="Titel..." oninput="filterArchiv()"></div>
        <div class="form-group"><label>Sportart</label>
          <select id="archiv-sportart" onchange="filterArchiv()"><option value="">Alle</option>
            ${SLZB_DB.sportarten.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select></div>
        <div class="form-group"><label>Status</label>
          <select id="archiv-status" onchange="filterArchiv()"><option value="">Alle</option>
            ${['Entwurf','Unvollständig','Eingereicht','Redaktion','Freigegeben','Veröffentlicht','Archiviert'].map(s=>`<option>${s}</option>`).join('')}</select></div>
        <div class="form-group"><label>Ebene</label>
          <select id="archiv-ebene" onchange="filterArchiv()"><option value="">Alle</option>
            ${['Schulebene','Bezirk','Landesebene','Bundesebene','International'].map(e=>`<option>${e}</option>`).join('')}</select></div>
      </div>
    </div></div>
    <div class="card" id="archiv-tabelle">${renderArchivTabelle(SLZB_DB.erfolge)}</div>
  </div>`;
}
function renderArchivTabelle(items) {
  return `<div class="table-wrap"><table>
    <thead><tr><th>Nr.</th><th>Titel</th><th>Art</th><th>Sportart</th><th>Datum</th><th>Ebene</th><th>Platz</th><th>Status</th><th></th></tr></thead>
    <tbody>${items.length===0?'<tr><td colspan="9" class="text-center text-muted" style="padding:30px">Keine Ergebnisse.</td></tr>':
      items.map(e=>{const sp=SLZB_DB.getSportart(e.sportartId);
        return`<tr class="clickable" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
          <td class="text-xs text-muted">${esc(e.erfolgNr||'–')}</td>
          <td><strong>${esc(e.titel)}</strong></td>
          <td class="text-sm">${esc(e.meldungsart)}</td>
          <td class="text-sm">${esc(sp?.name||'–')}</td>
          <td class="text-sm">${fmt(e.datum)}</td>
          <td>${ebeneBadge(e.ebene)}</td>
          <td class="text-sm">${e.platzierung||'–'}${e.medaille&&e.medaille!=='keine'?' '+medailleBadge(e.medaille):''}</td>
          <td>${statusBadge(e.status)}</td>
          <td><button class="btn btn-ghost btn-sm">→</button></td>
        </tr>`;}).join('')}
    </tbody>
  </table></div>`;
}

// ============================================================
// Aus app.js übernommene Funktion: antworteSenden
// ============================================================

function antworteSenden(erfolgId) {
  const antwort=document.getElementById(`antwort-${erfolgId}`)?.value?.trim()||'';
  if(!antwort){toast('Bitte Antwort eingeben','warning');return;}
  SLZB_DB.statusWechsel(erfolgId,'Eingereicht',Auth.name(),`Antwort auf Rückfrage: ${antwort}`);
  toast('Antwort gesendet – Meldung erneut eingereicht','success');
  navigateTo('rueckfragen');
}

// ============================================================
// Aus app.js übernommene Funktion: filterArchiv
// ============================================================

async function filterArchiv() {
  const suche=(document.getElementById('archiv-suche')?.value||'').toLowerCase();
  const sportart=document.getElementById('archiv-sportart')?.value||'';
  const status=document.getElementById('archiv-status')?.value||'';
  const ebene=document.getElementById('archiv-ebene')?.value||'';
  const alle=await ladeErfolge();
  const spName=SLZB_DB.getSportart(sportart)?.name?.toLowerCase()||'';
  const gefiltert=alle.filter(e=>{
    if(suche) {
      // Volltextsuche: Titel, Nr, Sportart, Wettbewerb, Athlet, Ort, Disziplin
      const suchFelder = [
        e.titel, e.erfolgNr, e.sportartText, e.wettbewerbText,
        e.ort, e.disziplin, e.melderName, e.kurzinfo,
        ...(e.beteiligte||[]).map(b=>b.anzeigename||''),
      ].filter(Boolean).map(v=>v.toLowerCase()).join(' ');
      if(!suchFelder.includes(suche)) return false;
    }
    if(sportart&&e.sportartId!==sportart&&(e.sportartText||'').toLowerCase()!==spName) return false;
    if(status&&e.status!==status) return false;
    if(ebene&&e.ebene!==ebene) return false;
    return true;
  });
  const tabelle=document.getElementById('archiv-tabelle');
  if(tabelle) tabelle.innerHTML=renderArchivTabelle(gefiltert);
}
