// ============================================================
// SLZB-Erfolge v3 - Jahreschronik
// ============================================================
//
// Enthält:
// - Jahreschronik
// - Zeitraum- und Monatsfilter
// - Tabellen-/Karten-/Timeline-Ausgabe
// - Chronik-Diashow
// - Druck
// - CSV-Export
//
// Bestehende globale Schnittstellen bleiben erhalten.
// ============================================================
// ── Jahreschronik ─────────────────────────────────────────────
async function renderJahreschronik() {
  const alle=await ladeErfolge();
  const schuljahre=[...new Set(alle.map(e=>SLZB_DB.getSchuljahr(e.datum)).filter(Boolean))].sort().reverse();
  const aktuellesSchuljahr=schuljahre[0]||'';
  return`<div class="page">
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div><h1>📅 Chronik</h1></div>
      <div class="flex gap-2" style="flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" onclick="exportiereChronikCSVAktuell()" style="white-space:nowrap">⬇️ CSV</button>
        <button class="btn btn-primary btn-sm" onclick="exportiereChronikPPTX()" style="white-space:nowrap">📊 PowerPoint</button>
      </div>
    </div>

    <!-- Zeitraum-Schnellauswahl -->
    <div class="card mb-3" style="background:rgba(0,51,102,0.06);border-color:rgba(0,51,102,0.2)">
      <div class="card-body" style="padding:12px">
        <div style="font-size:.78rem;color:#888;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">Zeitraum</div>
        <div class="flex gap-2" style="flex-wrap:wrap">
          <select id="chr-monat-select" onchange="setChronikMonat(this.value)"
            style="background:var(--slzb-bg-secondary);color:var(--slzb-text);border:1px solid var(--slzb-border);border-radius:6px;padding:5px 10px;font-size:.82rem;cursor:pointer">
            <option value="">📅 Monat wählen...</option>
            ${(()=>{
              const opts=[];
              const jetzt=new Date();
              for(let i=0;i<12;i++){
                const d=new Date(jetzt.getFullYear(),jetzt.getMonth()-i,1);
                const val=d.toISOString().slice(0,7);
                const lbl=d.toLocaleDateString('de-DE',{month:'long',year:'numeric'});
                opts.push(`<option value="${val}">${lbl}</option>`);
              }
              return opts.join('');
            })()}
          </select>
          <button id="chr-btn-quartal" class="btn btn-ghost btn-sm" onclick="setChronikZeitraum('quartal')">📆 Dieses Quartal</button>
          <button id="chr-btn-semester" class="btn btn-ghost btn-sm" onclick="setChronikZeitraum('semester')">🗓️ Dieses Semester</button>
          <button id="chr-btn-schuljahr" class="btn btn-primary btn-sm" onclick="setChronikZeitraum('schuljahr')">📚 Schuljahr</button>
          <button id="chr-btn-alle" class="btn btn-ghost btn-sm" onclick="setChronikZeitraum('alle')">🔍 Alle</button>
        </div>
        <div id="chr-zeitraum-label" style="font-size:.75rem;color:#888;margin-top:6px"></div>
      </div>
    </div>

    <div class="card mb-3"><div class="card-body">
      <div class="form-row cols-4">
        <div class="form-group"><label>Schuljahr</label>
          <select id="chr-schuljahr" onchange="aktualisiereChronik()">
            <option value="">Alle Schuljahre</option>
            ${schuljahre.map(j=>`<option value="${j}"${j===aktuellesSchuljahr?' selected':''}>${j}</option>`).join('')}
          </select></div>
        <div class="form-group"><label>Sportart</label>
          <select id="chr-sportart" onchange="aktualisiereChronik()">
            <option value="">Alle</option>
            ${SLZB_DB.sportarten.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}
          </select></div>
        <div class="form-group"><label>Ebene</label>
          <select id="chr-ebene" onchange="aktualisiereChronik()">
            <option value="">Alle</option>
            ${['Schulebene','Bezirk','Landesebene','Bundesebene','International'].map(e=>`<option>${e}</option>`).join('')}
          </select></div>
        <div class="form-group"><label>Ansicht</label>
          <select id="chr-ansicht" onchange="aktualisiereChronik()">
            <option value="tabelle">📋 Tabelle</option>
            <option value="karten">🖼️ Karten mit Bildern</option>
            <option value="timeline">📍 Timeline</option>
          </select></div>
      </div>
      <div class="flex gap-2 mt-2" style="flex-wrap:wrap">
        <button class="btn btn-outline btn-sm" onclick="druckeChronik()">🖨️ Drucken</button>
        <button class="btn btn-outline btn-sm" onclick="exportiereChronikCSV()">⬇️ CSV</button>
        <button class="btn btn-primary btn-sm" onclick="starteChronikDiashow()" style="background:#003366;border-color:#003366">
          ▶️ Diashow (Mensa/Konferenz)
        </button>
      </div>
    </div></div>
    <div id="chronik-inhalt">${renderChronikInhalt(alle,aktuellesSchuljahr,'','','')}</div>
  </div>`;
}

function renderChronikInhalt(alle,schuljahr,sportartId,ebene,typ,ansicht='tabelle') {
  let gefiltert=alle.filter(e=>['Freigegeben','Veröffentlicht','Archiviert'].includes(e.status));
  if(schuljahr) gefiltert=gefiltert.filter(e=>SLZB_DB.getSchuljahr(e.datum)===schuljahr);
  if(sportartId) gefiltert=gefiltert.filter(e=>e.sportartId===sportartId);
  if(ebene) gefiltert=gefiltert.filter(e=>e.ebene===ebene);
  if(typ) gefiltert=gefiltert.filter(e=>e.meldungsart===typ);
  // Zeitraum-Filter
  const zr = window._chrZeitraum || {};
  if(zr.von) gefiltert=gefiltert.filter(e=>e.datum && new Date(e.datum) >= zr.von);
  if(zr.bis) gefiltert=gefiltert.filter(e=>e.datum && new Date(e.datum) <= zr.bis);
  gefiltert.sort((a,b)=>new Date(b.datum)-new Date(a.datum));
  if(!gefiltert.length) return`<div class="alert alert-info"><span class="alert-icon">ℹ️</span><span>Keine freigegebenen Erfolge für die gewählten Filter.</span></div>`;
  const goldCount=gefiltert.filter(e=>e.medaille==='Gold').length;
  const silberCount=gefiltert.filter(e=>e.medaille==='Silber').length;
  const bronzeCount=gefiltert.filter(e=>e.medaille==='Bronze').length;
  const gruppen={};
  gefiltert.forEach(e=>{const key=SLZB_DB.getSportart(e.sportartId)?.name||'Sonstige';if(!gruppen[key])gruppen[key]=[];gruppen[key].push(e);});
  const mi={Gold:'🥇',Silber:'🥈',Bronze:'🥉'};

  // Karten-Ansicht mit Bildern
  const renderKarten = () => `
    ${Object.entries(gruppen).map(([sportart,erfolge])=>`
      <div class="card mb-3">
        <div class="card-header" style="background:var(--slzb-light)">
          <h2>🏅 ${esc(sportart)}</h2>
          <span class="badge badge-info">${erfolge.length}</span>
        </div>
        <div class="card-body">
          <div class="grid grid-3" style="gap:12px">
            ${erfolge.map(e=>{
              const bild = e.bilder?.[0]?.signedUrl || null;
              const athlet = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', ');
              return `<div class="card" style="cursor:pointer;overflow:hidden;border:1.5px solid var(--slzb-border)" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
                ${bild ? `<div style="height:120px;overflow:hidden;background:#111">
                  <img src="${esc(bild)}" style="width:100%;height:100%;object-fit:cover" loading="lazy"
                    onerror="this.parentNode.innerHTML='<div style=\'display:flex;align-items:center;justify-content:center;height:100%;font-size:2rem;color:#666\'>🏅</div>'">
                </div>` : `<div style="height:80px;background:linear-gradient(135deg,#003366,#E2001A);display:flex;align-items:center;justify-content:center;font-size:2rem">🏅</div>`}
                <div class="card-body" style="padding:10px">
                  <div class="text-xs text-muted mb-1">${fmt(e.datum)}</div>
                  <div class="text-sm font-bold" style="line-height:1.3;margin-bottom:4px">${esc(e.titel)}</div>
                  ${athlet ? `<div class="text-xs text-muted">👤 ${esc(athlet)}</div>` : ''}
                  ${e.platzierung ? `<div class="text-xs mt-1">${mi[e.medaille]||''} ${e.platzierung}. Platz</div>` : ''}
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>`).join('')}`;

  // Timeline-Ansicht
  const renderTimeline = () => `
    <div style="position:relative;padding-left:32px">
      <div style="position:absolute;left:12px;top:0;bottom:0;width:2px;background:var(--slzb-border)"></div>
      ${gefiltert.map(e=>{
        const athlet = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', ');
        const farbe = e.medaille==='Gold'?'#C9A227':e.medaille==='Silber'?'#8A9BB0':e.medaille==='Bronze'?'#C2783A':'#003366';
        return `<div style="position:relative;margin-bottom:16px;cursor:pointer" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
          <div style="position:absolute;left:-26px;top:8px;width:12px;height:12px;border-radius:50%;background:${farbe};border:2px solid #fff;box-shadow:0 0 0 2px ${farbe}"></div>
          <div class="card" style="border-left:3px solid ${farbe}">
            <div class="card-body" style="padding:10px 14px">
              <div class="text-xs text-muted mb-1">${fmt(e.datum)} · ${esc(e.sportartText||'–')}</div>
              <div class="font-bold">${esc(e.titel)}</div>
              ${athlet ? `<div class="text-xs text-muted mt-1">👤 ${esc(athlet)}</div>` : ''}
              ${e.platzierung ? `<span class="badge" style="background:${farbe};color:#fff;margin-top:4px">${mi[e.medaille]||''} ${e.platzierung}. Platz</span>` : ''}
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>`;

  // Tabellen-Ansicht (Standard)
  const renderTabelle = () => `
    <div id="chronik-druck">
      <div style="display:none" class="chronik-druckkopf">
        <h2 style="color:#003366">SLZB Berlin – Chronik ${schuljahr||'Alle Jahre'}</h2>
        <p style="color:#6B7A99;font-size:.85rem">Erstellt am ${new Date().toLocaleDateString('de-DE')}</p>
        <hr style="margin:12px 0">
      </div>
      ${Object.entries(gruppen).map(([sportart,erfolge])=>`
        <div class="card mb-3">
          <div class="card-header" style="background:var(--slzb-light)">
            <h2>🏅 ${esc(sportart)}</h2>
            <span class="badge badge-info">${erfolge.length}</span>
          </div>
          <div class="table-wrap"><table>
            <thead><tr><th>Datum</th><th>Titel</th><th>Athlet</th><th>Ebene</th><th>Platz</th><th>Medaille</th></tr></thead>
            <tbody>${erfolge.map(e=>{
              const athlet=(e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', ');
              return `<tr style="cursor:pointer" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">
                <td class="text-sm">${fmt(e.datum)}</td>
                <td><strong>${esc(e.titel)}</strong></td>
                <td class="text-sm">${esc(athlet||'–')}</td>
                <td>${ebeneBadge(e.ebene)}</td>
                <td class="text-sm font-bold">${e.platzierung?e.platzierung+'.':'–'}</td>
                <td>${e.medaille&&e.medaille!=='keine'?mi[e.medaille]+' '+e.medaille:'–'}</td>
              </tr>`;
            }).join('')}</tbody>
          </table></div>
        </div>`).join('')}
    </div>`;

  return`
    <div class="grid grid-4 mb-4">
      <div class="stat-card"><div class="stat-icon blue">🏆</div><div><div class="stat-value">${gefiltert.length}</div><div class="stat-label">Erfolge gesamt</div></div></div>
      <div class="stat-card"><div class="stat-icon gold">🥇</div><div><div class="stat-value">${goldCount}</div><div class="stat-label">Gold</div></div></div>
      <div class="stat-card"><div class="stat-icon" style="background:#F1F5F9;color:#475569">🥈</div><div><div class="stat-value">${silberCount}</div><div class="stat-label">Silber</div></div></div>
      <div class="stat-card"><div class="stat-icon orange">🥉</div><div><div class="stat-value">${bronzeCount}</div><div class="stat-label">Bronze</div></div></div>
    </div>
    ${ansicht==='karten' ? renderKarten() : ansicht==='timeline' ? renderTimeline() : renderTabelle()}`;
}

// ── Chronik Zeitraum-Schnellauswahl ──────────────────────────
window._chrZeitraum = { von: null, bis: null, modus: 'schuljahr' };

function setChronikMonat(val) {
  if (!val) return;
  const [j, m] = val.split('-').map(Number);
  const von = new Date(j, m-1, 1);
  const bis = new Date(j, m, 0);
  window._chrZeitraum = { von, bis, modus: 'monat' };
  // Alle Schnellauswahl-Buttons deaktivieren
  ['monat','quartal','semester','schuljahr','alle'].forEach(m2 => {
    const btn = document.getElementById(`chr-btn-${m2}`);
    if (btn) btn.className = 'btn btn-ghost btn-sm';
  });
  const lbl = document.getElementById('chr-zeitraum-label');
  if (lbl) lbl.textContent = von.toLocaleDateString('de-DE',{month:'long',year:'numeric'});
  aktualisiereChronik();
}

function setChronikZeitraum(modus) {
  const jetzt = new Date();
  const m = jetzt.getMonth(); // 0-11
  const j = jetzt.getFullYear();
  let von = null, bis = null, label = '';

  if (modus === 'monat') {
    von = new Date(j, m, 1);
    bis = new Date(j, m + 1, 0);
    label = jetzt.toLocaleDateString('de-DE', {month:'long', year:'numeric'});
  } else if (modus === 'quartal') {
    const q = Math.floor(m / 3);
    von = new Date(j, q * 3, 1);
    bis = new Date(j, q * 3 + 3, 0);
    label = `Q${q+1} ${j} (${von.toLocaleDateString('de-DE',{month:'short'})}–${bis.toLocaleDateString('de-DE',{month:'short',year:'numeric'})})`;
  } else if (modus === 'semester') {
    // Schuljahr: Semester 1 = Aug–Jan, Semester 2 = Feb–Jul
    if (m >= 7) { // Aug–Dez → 1. Semester
      von = new Date(j, 7, 1); bis = new Date(j+1, 0, 31);
      label = `1. Semester ${j}/${j+1} (Aug–Jan)`;
    } else { // Jan–Jul → 2. Semester
      von = new Date(j, 1, 1); bis = new Date(j, 6, 31);
      label = `2. Semester ${j-1}/${j} (Feb–Jul)`;
    }
  } else if (modus === 'schuljahr') {
    von = null; bis = null;
    label = 'Aktuelles Schuljahr';
    // Schuljahr-Select auf aktuelles setzen
    const sj = document.getElementById('chr-schuljahr');
    if (sj && sj.options.length > 1) sj.selectedIndex = 1;
  } else {
    von = null; bis = null; label = 'Alle Zeiträume';
    const sj = document.getElementById('chr-schuljahr');
    if (sj) sj.value = '';
  }

  window._chrZeitraum = { von, bis, modus };

  // Buttons aktualisieren
  ['monat','quartal','semester','schuljahr','alle'].forEach(m2 => {
    const btn = document.getElementById(`chr-btn-${m2}`);
    if (btn) btn.className = m2 === modus ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm';
  });

  const lbl = document.getElementById('chr-zeitraum-label');
  if (lbl) lbl.textContent = label;

  aktualisiereChronik();
}

async function aktualisiereChronik() {
  const schuljahr=document.getElementById('chr-schuljahr')?.value||'';
  const sportartId=document.getElementById('chr-sportart')?.value||'';
  const ebene=document.getElementById('chr-ebene')?.value||'';
  const ansicht=document.getElementById('chr-ansicht')?.value||'tabelle';
  const alle=await ladeErfolge();
  const inhalt=document.getElementById('chronik-inhalt');
  if(inhalt) inhalt.innerHTML=renderChronikInhalt(alle,schuljahr,sportartId,ebene,'',ansicht);
}

// ── Chronik-Diashow (Mensa / Gesamtkonferenz) ────────────────
async function starteChronikDiashow() {
  // Filter-Modal zuerst zeigen
  const overlay2 = document.createElement('div');
  overlay2.className = 'modal-overlay';
  const modal2 = document.createElement('div');
  modal2.className = 'modal';
  modal2.style.maxWidth = '480px';

  const jetzt = new Date();
  const monatOptionen = [];
  for (let i = 0; i < 24; i++) {
    const d = new Date(jetzt.getFullYear(), jetzt.getMonth() - i, 1);
    monatOptionen.push(`<option value="${d.toISOString().slice(0,7)}">${d.toLocaleDateString('de-DE',{month:'long',year:'numeric'})}</option>`);
  }

  modal2.innerHTML = `
    <div class="modal-header">
      <h3>▶️ Diashow starten</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="form-group mb-3">
        <label style="font-weight:600">Sportart</label>
        <select id="ds-sportart" style="width:100%">
          <option value="">Alle Sportarten</option>
          ${SLZB_DB.sportarten.map(s=>`<option value="${s.id}">${esc(s.name)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group mb-3">
        <label style="font-weight:600">Zeitraum</label>
        <select id="ds-zeitraum" style="width:100%" onchange="document.getElementById('ds-custom').style.display=this.value==='custom'?'grid':'none'">
          <option value="alle">Alle Zeiten</option>
          <option value="schuljahr" selected>Aktuelles Schuljahr</option>
          <option value="semester">Aktuelles Semester</option>
          <option value="quartal">Aktuelles Quartal</option>
          <option value="monat">Dieser Monat</option>
          <option value="custom">Eigener Zeitraum...</option>
        </select>
      </div>
      <div id="ds-custom" style="display:none;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px">
        <div class="form-group">
          <label style="font-size:.8rem">Von</label>
          <input type="date" id="ds-von" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-size:.8rem">Bis</label>
          <input type="date" id="ds-bis" style="width:100%">
        </div>
      </div>
      <div class="form-group mb-3">
        <label style="font-weight:600">Geschwindigkeit</label>
        <select id="ds-speed" style="width:100%">
          <option value="3000">3 Sekunden pro Folie</option>
          <option value="5000" selected>5 Sekunden pro Folie</option>
          <option value="8000">8 Sekunden pro Folie</option>
          <option value="12000">12 Sekunden pro Folie</option>
        </select>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-primary" onclick="diaShowMitFilter()">▶️ Diashow starten</button>
    </div>`;

  overlay2.appendChild(modal2);
  overlay2.addEventListener('click', ev => { if(ev.target===overlay2) overlay2.remove(); });
  document.body.appendChild(overlay2);
}

async function diaShowMitFilter() {
  const sportartId = document.getElementById('ds-sportart')?.value || '';
  const zeitraumModus = document.getElementById('ds-zeitraum')?.value || 'alle';
  const speed = parseInt(document.getElementById('ds-speed')?.value || '5000');
  const dsVon = document.getElementById('ds-von')?.value;
  const dsBis = document.getElementById('ds-bis')?.value;

  // Zeitraum berechnen
  const jetzt = new Date();
  const m = jetzt.getMonth();
  const j = jetzt.getFullYear();
  let von = null, bis = null;

  if (zeitraumModus === 'monat') { von = new Date(j,m,1); bis = new Date(j,m+1,0); }
  else if (zeitraumModus === 'quartal') { const q=Math.floor(m/3); von=new Date(j,q*3,1); bis=new Date(j,q*3+3,0); }
  else if (zeitraumModus === 'semester') {
    if (m>=7) { von=new Date(j,7,1); bis=new Date(j+1,0,31); }
    else { von=new Date(j,1,1); bis=new Date(j,6,31); }
  } else if (zeitraumModus === 'schuljahr') {
    const sj = m>=7 ? `${j}/${j+1}` : `${j-1}/${j}`;
    // Schuljahr Aug–Jul
    von = m>=7 ? new Date(j,7,1) : new Date(j-1,7,1);
    bis = m>=7 ? new Date(j+1,6,31) : new Date(j,6,31);
  } else if (zeitraumModus === 'custom' && dsVon) {
    von = new Date(dsVon); bis = dsBis ? new Date(dsBis) : null;
  }

  // Daten laden
  const alle = await ladeErfolge();
  let gefiltert = alle.filter(e => ['Freigegeben','Veröffentlicht','Archiviert'].includes(e.status));
  if (sportartId) gefiltert = gefiltert.filter(e => e.sportartId === sportartId);
  if (von) gefiltert = gefiltert.filter(e => e.datum && new Date(e.datum) >= von);
  if (bis) gefiltert = gefiltert.filter(e => e.datum && new Date(e.datum) <= bis);
  gefiltert.sort((a,b) => new Date(a.datum) - new Date(b.datum)); // alt → neu

  // Filter-Modal schließen
  document.querySelector('.modal-overlay')?.remove();

  if (!gefiltert.length) { toast('Keine Erfolge für diese Filter', 'warning'); return; }

  // Beteiligte + Bilder für alle Erfolge nachladen
  toast(`⏳ Lade ${gefiltert.length} Erfolge...`, 'info');
  const bildCache = {};

  // Beteiligte laden (batch)
  try {
    const ids = gefiltert.map(e => e.id);
    const { data: betData } = await Backend.client
      .from('achievement_participants')
      .select('achievement_id, participant_role')
      .in('achievement_id', ids);
    const betMap = {};
    (betData||[]).forEach(b => {
      if (!betMap[b.achievement_id]) betMap[b.achievement_id] = [];
      if (b.participant_role) betMap[b.achievement_id].push({ anzeigename: b.participant_role });
    });
    gefiltert.forEach(e => { if (betMap[e.id]) e.beteiligte = betMap[e.id]; });
  } catch(_) {}

  // Bilder laden (batch)
  try {
    const ids = gefiltert.map(e => e.id);
    const { data: medData } = await Backend.client
      .from('achievement_media')
      .select('achievement_id, storage_path')
      .in('achievement_id', ids)
      .limit(ids.length);
    const medMap = {};
    for (const m of (medData||[])) {
      if (!medMap[m.achievement_id] && m.storage_path) {
        const { data: sd } = await Backend.client.storage
          .from('achievement-media').createSignedUrl(m.storage_path, 3600);
        if (sd?.signedUrl) medMap[m.achievement_id] = sd.signedUrl;
      }
    }
    gefiltert.forEach(e => {
      if (medMap[e.id]) e.bilder = [{ signedUrl: medMap[e.id] }];
    });
  } catch(_) {}

  // Erste 10 Bilder vorladen
  await Promise.all(gefiltert.slice(0,10).map(async e => {
    const url = e.bilder?.[0]?.signedUrl;
    if (url) {
      try {
        const img = await ladeBild(url);
        if (img) bildCache[e.id] = img;
      } catch(_) {}
    }
  }));

  // Diashow-Overlay
  const overlay = document.createElement('div');
  overlay.id = 'diashow-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:#000;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Montserrat,sans-serif;';

  let aktuell = 0;
  let intervall = speed;
  const mi = {Gold:'🥇',Silber:'🥈',Bronze:'🥉'};

  function renderFolie(idx) {
    const e = gefiltert[idx];
    const athlet = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', ');
    const bildImg = bildCache[e.id];
    const bildUrl = e.bilder?.[0]?.signedUrl;
    const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
    const medailleStr = e.medaille && e.medaille !== 'keine' ? `${mi[e.medaille]||''} ${e.medaille}` : '';
    const platzStr = e.platzierung ? `${e.platzierung}. Platz` : '';

    overlay.innerHTML = `
      <div style="position:absolute;inset:0;background:linear-gradient(135deg,#0a0c1a 0%,#1B1C1F 100%)"></div>
      ${bildUrl ? `<div style="position:absolute;inset:0;background:url('${esc(bildUrl)}') center/cover no-repeat;opacity:0.2"></div>` : ''}
      <div style="position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,0.2) 0%,rgba(0,51,102,0.75) 100%)"></div>

      <div style="position:relative;z-index:1;text-align:center;padding:40px;max-width:1100px;width:100%">
        <div style="color:#E2001A;font-size:1.1rem;font-weight:800;letter-spacing:4px;text-transform:uppercase;margin-bottom:20px">${esc(sportart)}</div>

        ${bildUrl ? `<div style="width:260px;height:260px;border-radius:50%;overflow:hidden;margin:0 auto 28px;border:4px solid #E2001A;box-shadow:0 0 50px rgba(226,0,26,0.5)">
          <img src="${esc(bildUrl)}" style="width:100%;height:100%;object-fit:cover"
            onerror="this.parentNode.innerHTML='<div style=\'display:flex;align-items:center;justify-content:center;height:100%;font-size:4rem\'>🏅</div>'">
        </div>` : `<div style="width:180px;height:180px;border-radius:50%;background:rgba(226,0,26,0.15);border:4px solid #E2001A;margin:0 auto 28px;display:flex;align-items:center;justify-content:center;font-size:4rem">🏅</div>`}

        <div style="color:#fff;font-size:clamp(1.4rem,3.5vw,2.8rem);font-weight:800;font-style:italic;line-height:1.15;margin-bottom:16px;text-shadow:0 2px 12px rgba(0,0,0,0.6)">${esc(e.titel)}</div>

        ${athlet ? `<div style="color:rgba(255,255,255,0.85);font-size:1.3rem;font-weight:600;margin-bottom:14px;text-shadow:0 1px 4px rgba(0,0,0,0.5)">👤 ${esc(athlet)}</div>` : ''}

        ${(platzStr || medailleStr) ? `<div style="display:inline-flex;align-items:center;gap:12px;background:rgba(226,0,26,0.25);border:2px solid #E2001A;border-radius:40px;padding:10px 28px;margin-bottom:14px">
          <span style="color:#fff;font-size:1.5rem;font-weight:800">${platzStr}</span>
          ${medailleStr ? `<span style="font-size:1.3rem">${medailleStr}</span>` : ''}
        </div>` : ''}

        <div style="color:rgba(255,255,255,0.55);font-size:.95rem;margin-top:6px">
          ${fmt(e.datum)}${e.wettbewerbText ? ' · ' + esc(e.wettbewerbText) : ''}${e.ebene ? ' · ' + esc(e.ebene) : ''}
        </div>
      </div>

      <div style="position:absolute;bottom:20px;left:0;right:0;display:flex;align-items:center;justify-content:center;gap:12px;z-index:2">
        <button onclick="window._dsVorige()" style="background:rgba(255,255,255,0.12);border:none;color:#fff;width:40px;height:40px;border-radius:50%;font-size:1.1rem;cursor:pointer">◀</button>
        <span style="color:rgba(255,255,255,0.4);font-size:.8rem">${idx+1} / ${gefiltert.length}</span>
        <button onclick="window._dsNaechste()" style="background:rgba(255,255,255,0.12);border:none;color:#fff;width:40px;height:40px;border-radius:50%;font-size:1.1rem;cursor:pointer">▶</button>
        <button onclick="window._dsPause()" id="ds-pause-btn" style="background:rgba(255,255,255,0.12);border:none;color:#fff;width:40px;height:40px;border-radius:50%;font-size:1.1rem;cursor:pointer">⏸</button>
        <button onclick="document.getElementById('diashow-overlay').remove();clearInterval(window._dsTimer)" style="background:rgba(226,0,26,0.35);border:1px solid #E2001A;color:#fff;border-radius:20px;padding:7px 16px;font-size:.82rem;cursor:pointer">✕ Beenden</button>
      </div>

      <div style="position:absolute;bottom:0;left:0;height:3px;background:#E2001A;z-index:3" id="ds-progress"></div>
      <div style="position:absolute;top:16px;right:20px;color:rgba(255,255,255,0.3);font-size:.7rem;font-weight:700;letter-spacing:2px">#SLZBerlin</div>
    `;

    // Fortschrittsbalken
    const prog = document.getElementById('ds-progress');
    if (prog) {
      prog.style.width = '0%'; prog.style.transition = 'none';
      setTimeout(() => { prog.style.transition = `width ${intervall}ms linear`; prog.style.width = '100%'; }, 50);
    }

    // Nächste Bilder vorladen
    const nextIdx = (idx + 1) % gefiltert.length;
    const nextE = gefiltert[nextIdx];
    if (nextE && !bildCache[nextE.id] && nextE.bilder?.[0]?.signedUrl) {
      ladeBild(nextE.bilder[0].signedUrl).then(img => { if(img) bildCache[nextE.id] = img; }).catch(()=>{});
    }
  }

  window._dsNaechste = () => { aktuell=(aktuell+1)%gefiltert.length; renderFolie(aktuell); clearInterval(window._dsTimer); window._dsTimer=setInterval(window._dsNaechste,intervall); };
  window._dsVorige  = () => { aktuell=(aktuell-1+gefiltert.length)%gefiltert.length; renderFolie(aktuell); clearInterval(window._dsTimer); window._dsTimer=setInterval(window._dsNaechste,intervall); };
  window._dsPause   = () => { const btn=document.getElementById('ds-pause-btn'); if(window._dsTimer){clearInterval(window._dsTimer);window._dsTimer=null;if(btn)btn.textContent='▶';}else{window._dsTimer=setInterval(window._dsNaechste,intervall);if(btn)btn.textContent='⏸';} };

  overlay.addEventListener('keydown', ev => {
    if(ev.key==='ArrowRight'||ev.key===' ') window._dsNaechste();
    if(ev.key==='ArrowLeft') window._dsVorige();
    if(ev.key==='Escape'){overlay.remove();clearInterval(window._dsTimer);}
  });
  overlay.setAttribute('tabindex','0');
  document.body.appendChild(overlay);
  overlay.focus();
  renderFolie(0);
  window._dsTimer = setInterval(window._dsNaechste, intervall);
  try { overlay.requestFullscreen?.(); } catch(_) {}
}

function druckeChronik() {
  document.querySelectorAll('.chronik-druckkopf').forEach(el=>el.style.display='block');
  window.print();
  setTimeout(()=>document.querySelectorAll('.chronik-druckkopf').forEach(el=>el.style.display='none'),1000);
}

async function exportiereChronikCSV() {
  const schuljahr=document.getElementById('chr-schuljahr')?.value||'';
  const sportartId=document.getElementById('chr-sportart')?.value||'';
  const ebene=document.getElementById('chr-ebene')?.value||'';
  const typ=document.getElementById('chr-typ')?.value||'';
  const alle=await ladeErfolge();
  let gefiltert=alle.filter(e=>['Freigegeben','Veröffentlicht','Archiviert'].includes(e.status));
  if(schuljahr) gefiltert=gefiltert.filter(e=>SLZB_DB.getSchuljahr(e.datum)===schuljahr);
  if(sportartId) gefiltert=gefiltert.filter(e=>e.sportartId===sportartId||e.sportartText===SLZB_DB.getSportart(sportartId)?.name);
  if(ebene) gefiltert=gefiltert.filter(e=>e.ebene===ebene);
  if(typ) gefiltert=gefiltert.filter(e=>e.meldungsart===typ);
  gefiltert.sort((a,b)=>new Date(b.datum)-new Date(a.datum));
  PDF.exportiereChronikCSV(gefiltert,schuljahr);
  toast('CSV-Export heruntergeladen','success');
}
