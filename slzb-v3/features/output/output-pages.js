// ============================================================
// SLZB-Erfolge v3 - Ausgabeseiten
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Ausgaben: Meldungen-Poster ────────────────────────────────
async function renderAusgabenMeldungen() {
  const alle = await ladeErfolge();
  const freigegebene = alle.filter(e => ['Freigegeben','Veröffentlicht'].includes(e.status));
  return `<div class="page">
    <div class="page-header">
      <h1>🖼️ Poster aus Meldungen</h1>
      <p class="text-muted">Erstelle Poster, Bildschirm- und Social-Media-Ausgaben aus freigegebenen Meldungen.</p>
    </div>
    ${freigegebene.length === 0
      ? `<div class="alert alert-warning"><span class="alert-icon">⚠️</span>
          <span>Keine freigegebenen Meldungen vorhanden. Bitte zuerst Meldungen freigeben.</span></div>`
      : `<div class="card">
          <div class="card-header">
            <h2>✅ Freigegebene Meldungen (${freigegebene.length})</h2>
            <input type="text" placeholder="Suchen..." id="ausgaben-suche"
              oninput="ausgabenFilter(this.value)"
              style="max-width:200px;font-size:.85rem">
          </div>
          <div id="ausgaben-liste" class="table-wrap mobile-cards"><table>
            <thead><tr>
              <th>Titel</th><th>Sportart</th><th>Datum</th><th>Athlet</th><th>Ausgaben</th>
            </tr></thead>
            <tbody>${freigegebene.map(e => `<tr>
              <td data-label="Titel"><strong>${esc(e.titel||'–')}</strong></td>
              <td data-label="Sportart" class="text-sm">${esc(e.sportart||'–')}</td>
              <td data-label="Datum" class="text-sm">${fmt(e.datum)}</td>
              <td data-label="Athlet" class="text-sm">${esc(e.athletenName||'–')}</td>
              <td>
                <div style="display:flex;gap:4px;flex-wrap:wrap">
                  <button class="btn btn-outline btn-sm" onclick="zeigeA3Vorschau('${e.id}')" title="A3-Aushang">🖨️ A3</button>
                  <button class="btn btn-outline btn-sm" onclick="zeigeBildschirmModal('${e.id}')" title="Bildschirm">🖥️</button>
                  <button class="btn btn-outline btn-sm" onclick="zeigeSocialModal('${e.id}')" title="Social Media">📱</button>
                </div>
              </td>
            </tr>`).join('')}
            </tbody>
          </table></div>
        </div>`}
  </div>`;
}

function ausgabenFilter(suchbegriff) {
  const rows = document.querySelectorAll('#ausgaben-liste tbody tr');
  const s = suchbegriff.toLowerCase();
  rows.forEach(row => {
    row.style.display = row.textContent.toLowerCase().includes(s) ? '' : 'none';
  });
}

// ── Ausgaben: Event-Poster ────────────────────────────────────
function renderAusgabenEvents() {
  return `<div class="page">
    <div class="page-header">
      <h1>🎯 Event-Poster</h1>
      <p class="text-muted">Athleten-Vorstellungen, Countdowns, Jubiläen und Schulnachrichten.</p>
    </div>

    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px">

      <div class="card" style="cursor:pointer" onclick="zeigeAthletenVorstellung()">
        <div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:2.5rem;margin-bottom:8px">🏃</div>
          <h3 style="margin-bottom:6px">Athleten-Vorstellung</h3>
          <p class="text-muted" style="font-size:.85rem">Weltcup-Vorschau, Karriere-Poster, Carousel</p>
          <div style="display:flex;gap:6px;justify-content:center;margin-top:12px;flex-wrap:wrap">
            <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();zeigeAthletenVorstellung()">Erstellen</button>
            <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();zeigeVeranstaltungsWorkspace()">📋 Gespeicherte</button>
            <button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();zeigeAthletenProfileVerwaltung()">👤 Profile</button>
          </div>
        </div>
      </div>

      <div class="card" style="cursor:pointer" onclick="navigateTo('countdown')">
        <div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:2.5rem;margin-bottom:8px">⏳</div>
          <h3 style="margin-bottom:6px">Countdown-Poster</h3>
          <p class="text-muted" style="font-size:.85rem">Vorfreude auf Wettkämpfe und Events</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="event.stopPropagation();navigateTo('countdown')">Erstellen</button>
        </div>
      </div>

      <div class="card" style="cursor:pointer" onclick="navigateTo('schulnachrichten')">
        <div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:2.5rem;margin-bottom:8px">📸</div>
          <h3 style="margin-bottom:6px">Foto-Karussell</h3>
          <p class="text-muted" style="font-size:.85rem">Events, Ausflüge, Schulveranstaltungen</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="event.stopPropagation();navigateTo('schulnachrichten')">Erstellen</button>
        </div>
      </div>

      <div class="card" style="cursor:pointer" onclick="navigateTo('jubilaeum')">
        <div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:2.5rem;margin-bottom:8px">🎖️</div>
          <h3 style="margin-bottom:6px">Jubiläums-Poster</h3>
          <p class="text-muted" style="font-size:.85rem">Ehrungen, Jubiläen, besondere Anlässe</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="event.stopPropagation();navigateTo('jubilaeum')">Erstellen</button>
        </div>
      </div>

      <div class="card" style="cursor:pointer" onclick="navigateTo('highlights')">
        <div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:2.5rem;margin-bottom:8px">🎠</div>
          <h3 style="margin-bottom:6px">Highlights-Karussell</h3>
          <p class="text-muted" style="font-size:.85rem">Monatsrückblick, Jahreshighlights</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="event.stopPropagation();navigateTo('highlights')">Erstellen</button>
        </div>
      </div>

      <div class="card" style="cursor:pointer" onclick="navigateTo('voting')">
        <div class="card-body" style="text-align:center;padding:24px">
          <div style="font-size:2.5rem;margin-bottom:8px">🏆</div>
          <h3 style="margin-bottom:6px">Sportler des Monats</h3>
          <p class="text-muted" style="font-size:.85rem">Abstimmung erstellen und verwalten</p>
          <button class="btn btn-primary btn-sm" style="margin-top:12px" onclick="event.stopPropagation();navigateTo('voting')">Verwalten</button>
        </div>
      </div>

    </div>
  </div>`;
}

// ── Ausgaben: Social Media ────────────────────────────────────
async function renderAusgabenSocial() {
  const alle = await ladeErfolge();
  const freigegebene = alle.filter(e => ['Freigegeben','Veröffentlicht'].includes(e.status)).slice(0, 20);
  return `<div class="page">
    <div class="page-header">
      <h1>📱 Social Media</h1>
      <p class="text-muted">Instagram Stories, Beiträge, Reels und Twitter-Banner aus freigegebenen Meldungen.</p>
    </div>
    ${freigegebene.length === 0
      ? `<div class="alert alert-warning"><span class="alert-icon">⚠️</span>
          <span>Keine freigegebenen Meldungen vorhanden.</span></div>`
      : `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px">
          ${freigegebene.map(e => `
            <div class="card" style="overflow:hidden">
              <div style="background:var(--slzb-bg-secondary);padding:12px;border-bottom:1px solid var(--slzb-border)">
                <div style="font-weight:700;font-size:.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.titel||'–')}</div>
                <div style="font-size:.75rem;color:#888;margin-top:2px">${esc(e.sportart||'–')} · ${fmt(e.datum)}</div>
              </div>
              <div style="padding:10px;display:flex;gap:6px;flex-wrap:wrap">
                <button class="btn btn-outline btn-sm" style="font-size:.75rem"
                  onclick="zeigeSocialModal('${e.id}')" title="Story/Reel/Beitrag">📱 Social</button>
                <button class="btn btn-ghost btn-sm" style="font-size:.75rem"
                  onclick="zeigeBildschirmModal('${e.id}')" title="Bildschirm-Format">🖥️ Screen</button>
              </div>
            </div>`).join('')}
        </div>`}
  </div>`;
}

// ── Freigaben (eigene Seite) ──────────────────────────────────
async function renderFreigaben() {
  const alle = await ladeErfolge();
  const zuFreigeben = alle.filter(e => e.status === 'Freigabe Öffentlichkeitsarbeit');
  const freigegebene = alle.filter(e => ['Freigegeben','Veröffentlicht'].includes(e.status));
  return `<div class="page">
    <div class="page-header"><h1>✅ Freigaben</h1></div>
    ${zuFreigeben.length > 0 ? `
    <div class="card mb-4">
      <div class="card-header"><h2>⏳ Warten auf Freigabe (${zuFreigeben.length})</h2></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Titel</th><th>Sportart</th><th>Datum</th><th>Aktionen</th></tr></thead>
        <tbody>${zuFreigeben.map(e => `<tr>
          <td><strong>${esc(e.titel||'–')}</strong></td>
          <td class="text-sm">${esc(e.sportart||'–')}</td>
          <td class="text-sm">${fmt(e.datum)}</td>
          <td>
            <button class="btn btn-success btn-sm" onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'})">Prüfen & Freigeben</button>
          </td>
        </tr>`).join('')}
        </tbody>
      </table></div>
    </div>` : `<div class="alert alert-success mb-4"><span class="alert-icon">✅</span>
      <span>Keine Meldungen warten auf Freigabe.</span></div>`}
    <div class="card">
      <div class="card-header">
        <h2>✅ Freigegebene Meldungen (${freigegebene.length})</h2>
        <button class="btn btn-primary btn-sm" onclick="navigateTo('ausgaben-meldungen')">🖼️ Poster erstellen</button>
      </div>
      <div class="table-wrap"><table>
        <thead><tr><th>Titel</th><th>Sportart</th><th>Datum</th><th>Status</th><th>Aktionen</th></tr></thead>
        <tbody>${freigegebene.slice(0,15).map(e => `<tr>
          <td><strong>${esc(e.titel||'–')}</strong></td>
          <td class="text-sm">${esc(e.sportart||'–')}</td>
          <td class="text-sm">${fmt(e.datum)}</td>
          <td>${statusBadge(e.status)}</td>
          <td>
            <div style="display:flex;gap:4px">
              <button class="btn btn-ghost btn-sm" onclick="zeigeA3Vorschau('${e.id}')">🖨️</button>
              <button class="btn btn-ghost btn-sm" onclick="zeigeSocialModal('${e.id}')">📱</button>
            </div>
          </td>
        </tr>`).join('')}
        </tbody>
      </table></div>
    </div>
  </div>`;
}

async function renderAusgaben() {
  const alle=await ladeErfolge();
  const freigegebene=alle.filter(e=>['Freigegeben','Veröffentlicht'].includes(e.status));
  return`<div class="page">
    <div class="page-header" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">
      <div><h1>📤 Ausgaben & Freigaben</h1></div>
    </div>
    <div class="alert alert-warning mb-3"><span class="alert-icon">⚠️</span>
      <span>Ausgaben nur für Status <strong>Freigegeben</strong> oder <strong>Veröffentlicht</strong>.</span></div>

    <!-- Athleten-Vorstellung -->
    <div class="card mb-3">
      <div class="card-header"><h2>🏅 Athleten-Vorstellung</h2></div>
      <div class="card-body">
        <div class="alert alert-info mb-2"><span class="alert-icon">ℹ️</span>
          <span>Erstellt pro Athlet 2 Poster im SLZB-Stil: Porträt + Erfolge. Ideal für Weltcup-Vorschauen.</span></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary" onclick="zeigeAthletenVorstellung()">
            🖼️ Athleten-Vorstellung erstellen
          </button>
          <button class="btn btn-outline" onclick="zeigeAthletenProfileVerwaltung()">
            👤 Athleten-Profile
          </button>
          <button class="btn btn-outline" onclick="zeigeVeranstaltungsWorkspace()">
            📋 Gespeicherte Veranstaltungen
          </button>
        </div>
      </div>
    </div>

    <!-- Veranstaltungs-Gesamtposter -->
    <div class="card mb-3">
      <div class="card-header"><h2>🏆 Veranstaltungs-Gesamtposter</h2></div>
      <div class="card-body">
        <div class="alert alert-info mb-2"><span class="alert-icon">ℹ️</span>
          <span>Übersichts-Poster mit allen freigegebenen Erfolgen einer Veranstaltung.</span></div>
        <div style="display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">
          <div class="form-group" style="flex:1;min-width:200px;margin:0">
            <label>Veranstaltung auswählen</label>
            <select id="veranstaltungs-poster-select" style="width:100%">
              <option value="">– Veranstaltung wählen –</option>
              <optgroup label="📋 Aus Meldungen (freigegebene Erfolge)">
              ${[...new Map(freigegebene.filter(e=>e.wettbewerbText).map(e=>[e.wettbewerbText,e])).values()]
                .sort((a,b)=>a.wettbewerbText.localeCompare(b.wettbewerbText))
                .map(e=>`<option value="${esc(e.wettbewerbText)}">${esc(e.wettbewerbText)}${e.datum?' ('+new Date(e.datum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})+')':''}</option>`)
                .join('')}
              </optgroup>
              ${(typeof SLZB_TERMINE!=='undefined'&&SLZB_TERMINE.length)?`
              <optgroup label="📅 Aus Kalender (bevorstehende Veranstaltungen)">
              ${[...new Map(SLZB_TERMINE
                .filter(t=>t.datum>=new Date().toISOString().slice(0,10)&&t.prioritaet<=2)
                .map(t=>[t.veranstaltung,t])).values()]
                .sort((a,b)=>a.datum.localeCompare(b.datum))
                .slice(0,30)
                .map(t=>`<option value="${esc(t.veranstaltung)}" data-datum="${t.datum}" data-ort="${esc(t.ort||'')}" data-sportart="${esc(t.sportart||'')}">
                  ${esc(t.veranstaltung)} (${new Date(t.datum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'})})
                </option>`)
                .join('')}
              </optgroup>`:''}
            </select>
          </div>
          <button class="btn btn-primary" onclick="zeigeVeranstaltungsPosterModal()" style="white-space:nowrap">
            🏆 Gesamtposter erstellen
          </button>
        </div>
      </div>
    </div>

    <!-- Spezial-Ausgaben -->
    <div class="card mb-3">
      <div class="card-header"><h2>✨ Spezial-Ausgaben</h2></div>
      <div class="card-body">
        <div class="form-row cols-3">
          <div style="text-align:center;padding:16px;background:rgba(226,0,26,.08);border-radius:12px">
            <div style="font-size:2rem;margin-bottom:8px">🎠</div>
            <strong style="display:block;margin-bottom:6px">Highlights-Karussell</strong>
            <p class="text-xs text-muted mb-3">Monatliche Top-Erfolge als Social-Media-Serie</p>
            <button class="btn btn-primary btn-sm" onclick="zeigeHighlightsKarussell()">Karussell erstellen</button>
          </div>
          <div style="text-align:center;padding:16px;background:rgba(11,99,206,.08);border-radius:12px">
            <div style="font-size:2rem;margin-bottom:8px">🏆</div>
            <strong style="display:block;margin-bottom:6px">Nachwuchssportler-Wahl</strong>
            <p class="text-xs text-muted mb-3">Abstimmungsaufruf für Social Media</p>
            <button class="btn btn-primary btn-sm" onclick="zeigeNachwuchswahlModal()">Poster erstellen</button>
          </div>
          <div style="text-align:center;padding:16px;background:rgba(227,178,60,.08);border-radius:12px">
            <div style="font-size:2rem;margin-bottom:8px">⏳</div>
            <strong style="display:block;margin-bottom:6px">Countdown-Poster</strong>
            <p class="text-xs text-muted mb-3">Countdown bis zu einem Event</p>
            <button class="btn btn-primary btn-sm" onclick="zeigeCountdownModal()">Countdown erstellen</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Freigegebene Meldungen -->
    <div class="card">
      <div class="card-header"><h2>Freigegebene Meldungen</h2><span class="badge badge-success">${freigegebene.length}</span></div>
      <div class="table-wrap"><table>
        <thead><tr><th>Nr.</th><th>Titel</th><th>Sportart</th><th>Datum</th><th>Status</th><th>Ausgaben</th></tr></thead>
        <tbody>${freigegebene.length===0?'<tr><td colspan="6" class="text-center text-muted" style="padding:30px">Keine freigegebenen Meldungen.</td></tr>':
          freigegebene.map(e=>{const sp=SLZB_DB.getSportart(e.sportartId);
            return`<tr>
              <td class="text-xs text-muted">${esc(e.erfolgNr||'–')}</td>
              <td><strong>${esc(e.titel)}</strong></td>
              <td class="text-sm">${esc(sp?.name||'–')}</td>
              <td class="text-sm">${fmt(e.datum)}</td>
              <td>${statusBadge(e.status)}</td>
              <td><div class="flex gap-2">
                <button class="btn btn-outline btn-sm" onclick="zeigeA3Vorschau('${e.id}')">📄 A3</button>
                <button class="btn btn-outline btn-sm" onclick="zeigeBildschirmModal('${e.id}')">🖥️ Bildschirm</button>
                <button class="btn btn-warning btn-sm" onclick="zeigeSocialModal('${e.id}')">📱 Social</button>
              </div></td>
            </tr>`;}).join('')}
        </tbody>
      </table></div>
    </div>
  </div>`;
}
