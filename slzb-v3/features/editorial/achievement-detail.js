const EDITIERBARE_TRAINER_STATUS = new Set([
  'Entwurf',
  'Unvollständig',
  'Eingereicht',
  'Rückfrage an Melder'
]);
// ============================================================
// SLZB-Erfolge v3 - Erfolg-Detail
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function kannErfolgBearbeiten(erfolg) {
  if (!erfolg) return false;
  if (Auth.canDo('bearbeiten')) return true;
  return erfolg.melderId === Auth.id() && EDITIERBARE_TRAINER_STATUS.has(erfolg.status);
}

function teilnehmerRollenOptionen(aktuell='Athlet') {
  return ['Athlet','Kapitän','Ersatz','Trainer','Betreuer','Sonstiges']
    .map(r=>`<option value="${esc(r)}" ${r===aktuell?'selected':''}>${esc(r)}</option>`).join('');
}

// ── Erfolg-Detail ────────────────────────────────────────────

// ── Status-Fortschrittsbalken ─────────────────────────────────

// ── Inline-Hilfe ──────────────────────────────────────────────

async function naechsteMeldungOeffnen(aktuelleId) {
  const alle = await ladeErfolge();
  const offen = alle.filter(e => ['Eingereicht','Redaktion','Datenprüfung'].includes(e.status));
  const idx = offen.findIndex(e => e.id === aktuelleId);
  const naechste = offen[idx + 1] || offen[0];
  if (naechste && naechste.id !== aktuelleId) {
    navigateTo('erfolg-detail', { currentErfolgId: naechste.id });
  } else {
    toast('✅ Alle Meldungen bearbeitet!', 'success');
    navigateTo('redaktion');
  }
}

async function renderErfolgDetail() {
  const e=await DB.getErfolgById(APP.currentErfolgId);
  if (!e) return `<div class="page"><div class="alert alert-danger"><span class="alert-icon">❌</span><span>Meldung nicht gefunden.</span></div></div>`;
  const sp=SLZB_DB.getSportart(e.sportartId);
  const wb=SLZB_DB.getWettbewerb(e.wettbewerbId);
  const r=Auth.rolle();
  const aktionen=getStatusAktionen(e.status,r);

  return `<div class="page">
    <!-- Status-Fortschrittsbalken -->
    <div class="card mb-3" style="padding:12px 16px">
      ${renderStatusFortschritt(e.status)}
    </div>
    <div class="page-header flex items-center gap-3">
      <button class="btn btn-ghost btn-sm" onclick="${APP.returnToCompetitionWorkspace ? 'competitionWorkspaceReturn()' : `navigateTo('${Auth.canDo('bearbeiten')?'redaktion':'meine-meldungen'}')`}">← Zurück</button>
      <div style="flex:1">
        <h1>${esc(e.titel)}</h1>
        <p class="text-muted text-sm">${esc(e.erfolgNr||e.id)} · ${esc(e.meldungsart)} · ${fmtDT(e.eingangsdatum)}</p>
      </div>
      ${statusBadge(e.status)}
      ${Auth.canDo('bearbeiten') ? `
        <div style="display:flex;gap:8px;flex-shrink:0">
          <button class="btn btn-outline btn-sm" onclick="dupliziereMeldung('${e.id}')" title="Meldung duplizieren">📋 Duplizieren</button>
          <button class="btn btn-outline btn-sm" onclick="zeigeMeldungZusammenfassen('${e.id}')" title="Meldung duplizieren">🔗 Zusammenfassen</button>
          <button class="btn btn-danger btn-sm" onclick="loescheMeldung('${e.id}','${esc(e.titel)}')" style="background:#c0392b;border-color:#c0392b;color:#fff">🗑️ Löschen</button>
        </div>` : ''}
      ${e.meldungsart === 'Sammelmeldung' && kannErfolgBearbeiten(e)
        ? `<button class="btn btn-outline btn-sm" onclick="sammelmeldungBearbeiten('${e.id}')">✏️ Ergebnisauswahl bearbeiten</button>`
        : ''}
      ${Auth.canDo('ausgaben')
        ? `<button class="btn btn-primary btn-sm" onclick="achievementBroadcastOeffnen('${e.id}')">Ausgabe erstellen</button>`
        : ''}
    </div>
    ${e.dublettenhinweis?`<div class=\"datenschutz-warning\"><h4>🔄 Dublettenverdacht</h4><p>${esc(e.dublettenhinweisText)}</p><button class=\"btn btn-primary btn-sm mt-2\" onclick=\"zeigeDublettenModal('${e.id}')\">Dubletten verwalten</button></div>`:''}
    ${e.status==='Dublettenverdacht'&&!e.dublettenhinweis?`<div class=\"alert alert-warning mt-2\" style=\"display:flex;align-items:center;gap:12px;flex-wrap:wrap\"><span>🔄 Dublettenverdacht</span><button class=\"btn btn-primary btn-sm ml-2\" onclick=\"zeigeDublettenModal('${e.id}')\">Verwalten</button></div>`:''}
    ${e.ergebnisVerknuepfungenStatus !== 'verfuegbar' ? `<div class="alert alert-warning mb-3">${esc(e.ergebnisVerknuepfungenHinweis)} Die Meldung selbst bleibt verfügbar.</div>` : ''}

    <div class="tabs">
      <button class="tab-btn active" onclick="switchTab('kerndaten')">Kerndaten</button>
      <button class="tab-btn" onclick="switchTab('beteiligte')">Beteiligte (${e.beteiligte?.length||0})</button>
      <button class="tab-btn" onclick="switchTab('medien')">📷 Medien (${e.bilder?.length||0})</button>
      <button class="tab-btn" onclick="switchTab('video')">🎬 Video${e.videoUrl?` ✓`:''}</button>
      <button class="tab-btn" onclick="switchTab('texte')">Texte</button>
      <button class="tab-btn" onclick="switchTab('datenschutz')">Datenschutz</button>
      <button class="tab-btn" onclick="switchTab('ausgaben')">Ausgaben</button>
      <button class="tab-btn" onclick="switchTab('protokoll')">Protokoll (${e.protokoll?.length||0})</button>
      ${kannErfolgBearbeiten(e)?`<button class="tab-btn" onclick="switchTab('bearbeiten')" style="color:#E2001A;font-weight:700">✏️ Bearbeiten</button>`:''}
    </div>

    <div id="tab-kerndaten" class="tab-panel active">
      ${e.meldungsart === 'Sammelmeldung' || e.achievementResults?.length || e.ergebnisVerknuepfungenStatus !== 'verfuegbar' ? `
        <div class="card mb-3">
          <div class="card-header"><h2>📊 Verknüpfte Ergebnisse${e.ergebnisVerknuepfungenStatus === 'verfuegbar' ? ` (${e.achievementResults?.length || 0})` : ''}</h2></div>
          <div class="card-body">
            ${e.ergebnisVerknuepfungenStatus !== 'verfuegbar'
              ? `<div class="alert alert-warning">${esc(e.ergebnisVerknuepfungenHinweis)}</div>`
              : (e.achievementResults || []).length ? `
              <p class="text-sm text-muted">${e.meldungsart === 'Sammelmeldung'
                ? 'Diese Auswahl ist über kanonische Ergebnis-IDs gespeichert; Reihenfolge und Gruppierung bleiben Teil der Sammelmeldung.'
                : 'Sportliche Fakten bleiben an den kanonischen Ergebnissen; die Meldung enthält die redaktionelle Aufbereitung.'}</p>
              <div class="table-wrap"><table>
                <thead><tr><th>Reihenfolge</th><th>Disziplin</th><th>Ergebnis</th><th>Personen</th><th>Gruppe</th></tr></thead>
                <tbody>${e.achievementResults.map((result, index) => `<tr>
                  <td>${index + 1}</td>
                  <td>${esc(result.discipline || '–')}</td>
                  <td>${esc([result.placement ? `${result.placement}. Platz` : '', result.result_text || result.title || result.short_info || ''].filter(Boolean).join(' · ') || '–')}</td>
                  <td>${esc(result.participants.map(item => item.profile?.name).filter(Boolean).join(', ') || 'Person nicht verfügbar')}</td>
                  <td>${result.grouping_mode === 'person' ? 'Person' : 'Disziplin'}</td>
                </tr>`).join('')}</tbody>
              </table></div>` : '<div class="alert alert-warning">Für diese Sammelmeldung sind keine Ergebnis-IDs verknüpft.</div>'}
          </div>
        </div>` : ''}
      <div class="grid grid-2">
        <div class="card">
          <div class="card-header"><h2>📋 Kerndaten</h2></div>
          <div class="card-body">
            <table style="width:100%;font-size:.85rem">
              ${[
                ['Meldungsart',`<strong>${esc(e.meldungsart)}</strong>`],
                ['Sportart',esc(sp?.name||'–')],
                ['Disziplin',esc(e.disziplin||'–')],
                ['Wettbewerb',esc(e.wettbewerbText||wb?.name||'–')],
                ['Datum',fmt(e.datum)],
                ['Ort',esc(e.ort||'–')],
                ['Ebene',ebeneBadge(e.ebene)||'–'],
                ['Platzierung',e.platzierung?`<strong style="font-size:1.2rem">${e.platzierung}.</strong>`:'–'],
                ['Medaille',medailleBadge(e.medaille)||'–'],
                ['Ergebnis',e.ergebnisWert?`${e.ergebnisWert} ${esc(e.ergebnisEinheit||'')}`:esc(e.ergebnisText||'–')],
                ['Athlet/Team', (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', ') || '–'],
                ['Melder',esc(e.melderName)],
              ].map(([k,v])=>`<tr><td class="text-muted" style="width:40%;padding:6px 0">${k}</td><td>${v}</td></tr>`).join('')}
            </table>
          </div>
        </div>
        <div>
          <div class="card mb-3">
            <div class="card-header"><h2>🔄 Status & Aktionen</h2></div>
            <div class="card-body">
              <p class="mb-3">Aktuell: ${statusBadge(e.status)}</p>
              ${aktionen.length>0?`
                <div class="form-group"><label>Kommentar</label>
                  <textarea id="status-kommentar" rows="2" placeholder="Begründung, Hinweis..."></textarea></div>
                <div class="flex gap-2" style="flex-wrap:wrap">
                  ${aktionen.map(a=>`<button class="btn btn-${a.cls} btn-sm" onclick="statusWechselUI('${e.id}','${a.status}')">${a.label}</button>`).join('')}
                </div>`:'<p class="text-muted text-sm">Keine Aktionen für Ihre Rolle.</p>'}
            </div>
          </div>
          <div class="card">
            <div class="card-header"><h2>📊 Kurzinfo</h2></div>
            <div class="card-body"><p class="text-sm" style="white-space:pre-wrap">${esc(e.beschreibungGemeinsam||e.kurzinfo||'–')}</p></div>
          </div>
        </div>
      </div>
    </div>

    <div id="tab-beteiligte" class="tab-panel">
      <div class="card">
        <div class="card-header"><h2>👥 Beteiligte</h2></div>
        <div class="card-body">${renderBeteiligteTabelle(e,{bearbeitbar:kannErfolgBearbeiten(e)})}</div>
      </div>
    </div>

    <div id="tab-medien" class="tab-panel">
      <div class="card">
        <div class="card-header"><h2>📷 Medien</h2>
          ${Auth.canDo('erfassen')?`<button class="btn btn-outline btn-sm" onclick="zeigeBildUploadModal('${e.id}')">+ Bild hochladen</button>`:''}
        </div>
        ${!['Freigegeben','Veröffentlicht','Redaktion','Freigabe Öffentlichkeitsarbeit','Teilweise freigegeben'].includes(e.status)?
          `<div class="alert alert-warning" style="margin:12px 12px 0"><span class="alert-icon">ℹ️</span>
            <span>Bilder können jetzt hochgeladen werden. Sie werden erst nach Freigabe in Ausgaben verwendet.</span></div>`:
          ''}
        <div class="card-body">
          ${!e.bilder?.length ? '<p class="text-muted">Keine Bilder vorhanden. Über „+ Bild hochladen" hinzufügen.</p>' :
            `<div class="grid grid-3">${(e.bilder||[]).map(b=>`
              <div class="card" style="border:1.5px solid var(--slzb-border);overflow:hidden">
                ${b.signedUrl
                  ? `<div style="height:160px;overflow:hidden;background:#111">
                       <img src="${esc(b.signedUrl)}" alt="${esc(b.altText||b.caption||'Bild')}"
                         style="width:100%;height:100%;object-fit:cover"
                         onerror="this.parentNode.innerHTML='<div style=\\'display:flex;align-items:center;justify-content:center;height:100%;font-size:2rem;color:#666\\'>🖼️</div>'">
                     </div>`
                  : `<div style="height:160px;background:#222;display:flex;align-items:center;justify-content:center;font-size:2rem">🖼️</div>`}
                <div class="card-body" style="padding:10px">
                  ${b.caption?`<div class="text-sm font-bold">${esc(b.caption)}</div>`:''}
                  <div class="text-xs text-muted mt-1">📸 ${esc(b.creator||'–')}</div>
                  <div class="text-xs text-muted">📂 ${esc(b.source||'–')}</div>
                  <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
                    ${b.signedUrl?`<button class=\"btn btn-ghost btn-sm\" style=\"font-size:.75rem\" onclick=\"zeigeLightbox('${b.signedUrl}','','')\" >&#128269; Vollbild</button>`:''}
                    ${Auth.canDo('erfassen')?`<button class=\"btn btn-sm\" style=\"font-size:.75rem;background:#c0392b;color:#fff;border:none;border-radius:4px;padding:4px 8px;cursor:pointer\" onclick=\"loescheBild('${b.id}','${b.storagePath||''}','${e.id}')\">🗑️ Löschen</button>`:''}
                  </div>
                </div>
              </div>`).join('')}</div>`}
        </div>
      </div>
    </div>

    <div id="tab-video" class="tab-panel">
      <div class="card">
        <div class="card-header">
          <h2>🎬 Video</h2>
          ${Auth.canDo('erfassen')?`<button class="btn btn-outline btn-sm" onclick="zeigeVideoModal('${e.id}','${esc(e.videoUrl||'')}')">
            ${e.videoUrl?'✏️ Video ändern':'+ Video hinzufügen'}
          </button>`:''}
        </div>
        <div class="card-body">
          ${e.videoUrl ? renderVideoPlayer(e.videoUrl) :
            '<p class="text-muted">Kein Video verknüpft. YouTube- oder Vimeo-Link hinzufügen.</p>'}
          ${e.videoUrl ? `
            <div class="mt-3" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <span class="text-xs text-muted">🔗 ${esc(e.videoUrl)}</span>
              ${Auth.canDo('erfassen')?`<button class="btn btn-ghost btn-sm" style="color:#E2001A"
                onclick="loescheVideoUrl('${e.id}')">✕ Entfernen</button>`:''}
            </div>
            <div class="alert alert-warning mt-3">
              <span class="alert-icon">⚠️</span>
              <span>Das Video liegt auf einer externen Plattform (YouTube/Vimeo). Einwilligung der abgebildeten Personen prüfen.</span>
            </div>` : ''}
        </div>
      </div>
    </div>

    <div id="tab-texte" class="tab-panel">
      <div class="card">
        <div class="card-header"><h2>📝 Texte</h2></div>
        <div class="card-body">
          <div class="form-group"><label>Kurzinfo</label><p class="text-sm" style="white-space:pre-wrap">${esc(e.beschreibungGemeinsam||e.kurzinfo||'–')}</p></div>
          <hr class="divider">
          <div class="form-group"><label>Artikeltext (Redaktion)</label>
            ${Auth.canDo('bearbeiten')?`<textarea id="edit-artikel" rows="6">${esc(e.textArtikel||'')}</textarea>
              <button class="btn btn-primary btn-sm mt-2" onclick="speichereArtikeltext('${e.id}')">Speichern</button>`:
              `<p class="text-sm">${esc(e.textArtikel||'–')}</p>`}
          </div>
          <hr class="divider">
          <div class="form-group">
            <label>KI-Entwurf <span class="badge badge-warning">Entwurf – nicht veröffentlichen</span></label>
            <p class="text-sm text-muted" style="white-space:pre-wrap">${esc(e.textKIEntwurf||'Noch kein KI-Entwurf vorhanden.')}</p>
            ${Auth.canDo('bearbeiten')?`<button class="btn btn-outline btn-sm mt-2" onclick="generiereKIText('${e.id}')">🤖 KI-Entwurf generieren</button>`:''}
          </div>
        </div>
      </div>
    </div>

    ${kannErfolgBearbeiten(e)?`<div id="tab-bearbeiten" class="tab-panel">
      <div class="card mb-3">
        <div class="card-header"><h2>✏️ Kerndaten bearbeiten</h2></div>
        <div class="card-body">
          <div class="alert alert-warning mb-3"><span class="alert-icon">⚠️</span>
            <span>Änderungen werden sofort gespeichert und protokolliert.</span></div>
          <div class="form-row cols-2">
            <div class="form-group"><label>Titel <span class="required">*</span></label>
              <input type="text" id="edit-titel" value="${esc(e.titel||'')}" style="width:100%"></div>
            <div class="form-group"><label>Sportart</label>
              <input type="text" id="edit-sportart" value="${esc(e.sportartText||'')}" style="width:100%"></div>
            <div class="form-group"><label>Wettbewerb</label>
              <input type="text" id="edit-wettbewerb" value="${esc(e.wettbewerbText||'')}" style="width:100%"></div>
            <div class="form-group"><label>Disziplin</label>
              <input type="text" id="edit-disziplin" value="${esc(e.disziplin||'')}" style="width:100%"></div>
            <div class="form-group"><label>Datum</label>
              <input type="date" id="edit-datum" value="${e.datum||''}" style="width:100%"></div>
            <div class="form-group"><label>Ort</label>
              <input type="text" id="edit-ort" value="${esc(e.ort||'')}" style="width:100%"></div>
            <div class="form-group"><label>Ebene ${hilfeTooltip('Auf welcher Ebene fand der Wettkampf statt? Z.B. Bundesebene = Deutsche Meisterschaft, International = EM/WM')}</label>
              <select id="edit-ebene" style="width:100%">
                ${['','Schulebene','Bezirk','Landesebene','Bundesebene','International','Weltmeisterschaft','Olympia','Sonstiges']
                  .map(eb=>`<option value="${eb}" ${e.ebene===eb?'selected':''}>${eb||'– keine –'}</option>`).join('')}
              </select></div>
            <div class="form-group"><label>Platzierung</label>
              <input type="number" id="edit-platzierung" value="${e.platzierung||''}" min="1" style="width:100%"></div>
            <div class="form-group"><label>Medaille</label>
              <select id="edit-medaille" style="width:100%">
                ${['keine','Gold','Silber','Bronze'].map(m=>`<option value="${m}" ${(e.medaille||'keine')===m?'selected':''}>${m}</option>`).join('')}
              </select></div>
            <div class="form-group"><label>Ergebnis (Wert)</label>
              <input type="number" id="edit-ergebnis-wert" value="${e.ergebnisWert||''}" step="any" style="width:100%"></div>
            <div class="form-group"><label>Einheit</label>
              <input type="text" id="edit-ergebnis-einheit" value="${esc(e.ergebnisEinheit||'')}" placeholder="z.B. m, s, kg" style="width:100%"></div>
            <div class="form-group"><label>Quelle / URL</label>
              <input type="url" id="edit-quelle" value="${esc(e.quelleUrl||'')}" style="width:100%"></div>
          </div>
          <div class="form-group mt-2"><label>Athlet / Team <span class="text-muted text-xs">(Name des/der Athleten)</span></label>
            <input type="text" id="edit-athlet" value="${esc((e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', '))}" placeholder="z.B. Max Mustermann" style="width:100%"></div>
          <div class="form-group mt-2"><label>Kurzinfo</label>
            <textarea id="edit-kurzinfo" rows="3" style="width:100%">${esc(e.beschreibungGemeinsam||e.kurzinfo||'')}</textarea></div>
          <div class="form-group"><label>Artikeltext (Redaktion)</label>
            <textarea id="edit-artikel-text" rows="6" style="width:100%">${esc(e.textArtikel||'')}</textarea></div>\n          <div id=\"autosave-hint\" style=\"font-size:.75rem;color:#888;text-align:right;margin-bottom:6px;opacity:0;transition:opacity .5s\"></div>\n          <div class=\"card-footer mt-3\" style=\"display:flex;align-items:center;gap:8px\">\n            <button class=\"btn btn-ghost\" onclick=\"switchTab('kerndaten')\">Abbrechen</button>\n            <span class=\"text-xs text-muted\" style=\"flex:1\">Tipp: Strg+S</span>\n            <button class=\"btn btn-primary\" onclick=\"speichereKerndaten('${e.id}')\">💾 Änderungen speichern</button>\n          </div>
          
        </div>
      </div>
    </div>`:''}

    <div id="tab-datenschutz" class="tab-panel">${renderDatenschutzTab(e)}</div>
    <div id="tab-ausgaben" class="tab-panel">${renderAusgabenTab(e)}</div>

    <div id="tab-protokoll" class="tab-panel">
      <div class="card">
        <div class="card-header"><h2>📜 Statusprotokoll</h2></div>
        <div class="card-body">
          <div class="protokoll-list">
            ${[...e.protokoll].reverse().map(p=>`
              <div class="protokoll-item">
                <div class="protokoll-dot"></div>
                <div class="protokoll-content">
                  <div class="protokoll-status">${p.statusAlt?`${esc(p.statusAlt)} → `:''}${esc(p.statusNeu)}</div>
                  <div class="protokoll-meta">${fmtDT(p.zeitpunkt)} · ${esc(p.person)}</div>
                  ${p.kommentar?`<div class="protokoll-kommentar">"${esc(p.kommentar)}"</div>`:''}
                </div>
              </div>`).join('')}
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function achievementBroadcastOeffnen(achievementId) {
  if (!Auth.canDo('ausgaben')) {
    toast('Du bist nicht berechtigt, Ausgaben zu erstellen.', 'warning');
    return;
  }
  navigateTo('broadcast', {
    achievementId: String(achievementId),
    currentErfolgId: String(achievementId)
  });
}

function renderBeteiligteTabelle(input, optionen={}) {
  const e=Array.isArray(input)?{beteiligte:input}:input;
  const beteiligte=e?.beteiligte||[];
  const bearbeitbar=optionen.bearbeitbar===true;

  const zeilen=beteiligte.map(b=>{
    const s=b.schuelerId?SLZB_DB.getSchueler(b.schuelerId):null;
    const name=b.anzeigename||s?.anzeigename||b.schuelerId||'–';
    const abgelaufen=s?.ewGueltigBis&&new Date(s.ewGueltigBis)<new Date();
    const ok=(f)=>s&&s.ew?.[f]&&!s.ewWiderruf&&!abgelaufen;

    if(bearbeitbar){
      return `<tr data-beteiligter-id="${esc(b.id||'')}">
        <td><input class="bet-name" type="text" value="${esc(name==='–'?'':name)}" style="min-width:180px"></td>
        <td><select class="bet-rolle">${teilnehmerRollenOptionen(b.rolle||'Athlet')}</select></td>
        <td colspan="6" class="text-sm text-muted">${s?'Stammdatensatz verknüpft':'Freitext-Beteiligter'}</td>
        <td>
          <select class="bet-status">
            ${['Nicht geprüft','Geprüft','Freigegeben','Gesperrt'].map(x=>`<option ${x===(b.einwilligungsstatus||'Nicht geprüft')?'selected':''}>${x}</option>`).join('')}
          </select>
        </td>
        <td style="white-space:nowrap">
          <button class="btn btn-outline btn-sm" onclick="speichereBeteiligtenAenderung('${b.id||''}')">💾</button>
          <button class="btn btn-danger btn-sm" onclick="entferneBeteiligten('${b.id||''}','${esc(name).replace(/'/g,"\\'")}')">✕</button>
        </td>
      </tr>`;
    }

    return `<tr>
      <td>${esc(name)}${b.schuelerId?`<br><span class="text-xs text-muted">${esc(b.schuelerId)}</span>`:''}</td>
      <td class="text-sm">${esc(b.rolle||'Athlet')}</td>
      <td>${s?einwilligungIcon(ok('foto')):'<span class="ew-warn">?</span>'}</td>
      <td>${s?einwilligungIcon(ok('print')):'<span class="ew-warn">?</span>'}</td>
      <td>${s?einwilligungIcon(ok('homepage')):'<span class="ew-warn">?</span>'}</td>
      <td>${s?einwilligungIcon(ok('digitalSignage')):'<span class="ew-warn">?</span>'}</td>
      <td>${s?einwilligungIcon(ok('socialMedia')):'<span class="ew-warn">?</span>'}</td>
      <td>${s?einwilligungIcon(ok('einzeldarstellung')):'<span class="ew-warn">?</span>'}</td>
      <td>${statusBadge(b.einwilligungsstatus||'Nicht geprüft')}${abgelaufen?'<br><span class="badge badge-danger text-xs">Abgelaufen</span>':''}${s?.ewWiderruf?'<br><span class="badge badge-danger text-xs">Widerrufen</span>':''}</td>
    </tr>`;
  }).join('');

  const tabelle=beteiligte.length?`<div style="overflow-x:auto"><table class="einwilligung-matrix">
    <thead><tr><th>Schüler/in</th><th>Rolle</th><th>Foto</th><th>Print</th><th>Homepage</th><th>Dig.Sign.</th><th>Social</th><th>Einzel</th><th>Status</th>${bearbeitbar?'<th>Aktionen</th>':''}</tr></thead>
    <tbody>${zeilen}</tbody></table></div>`:'<p class="text-muted">Keine Beteiligten erfasst.</p>';

  if(!bearbeitbar) return tabelle;
  return `${tabelle}
    <div class="card mt-3" style="border:1px solid var(--slzb-border)">
      <div class="card-header"><h3>➕ Beteiligten hinzufügen</h3></div>
      <div class="card-body">
        <div class="form-row cols-3">
          <div class="form-group"><label>Name</label><input id="bet-neu-name" type="text" placeholder="z. B. Max Mustermann"></div>
          <div class="form-group"><label>Rolle</label><select id="bet-neu-rolle">${teilnehmerRollenOptionen()}</select></div>
          <div class="form-group"><label>Einwilligung</label><select id="bet-neu-status"><option>Nicht geprüft</option><option>Geprüft</option><option>Freigegeben</option><option>Gesperrt</option></select></div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="fuegeBeteiligtenHinzu('${e?.id||APP.currentErfolgId}')">Hinzufügen</button>
      </div>
    </div>`;
}

async function fuegeBeteiligtenHinzu(erfolgId) {
  const name=document.getElementById('bet-neu-name')?.value?.trim()||'';
  const rolle=document.getElementById('bet-neu-rolle')?.value||'Athlet';
  const status=document.getElementById('bet-neu-status')?.value||'Nicht geprüft';
  if(!name){toast('Bitte einen Namen eingeben.','warning');return;}
  const result=await DB.fuegeBeteiligtenHinzu(erfolgId,{anzeigename:name,rolle,einwilligungsstatus:status,schuelerId:null});
  if(!result.ok){toast('Fehler: '+result.fehler,'danger');return;}
  APP._erfolgeCache=null;
  toast('Beteiligter hinzugefügt','success');
  navigateTo('erfolg-detail',{currentErfolgId:erfolgId});
  setTimeout(()=>switchTab('beteiligte'),150);
}

async function speichereBeteiligtenAenderung(id) {
  if(!id){toast('Teilnehmer-ID fehlt.','danger');return;}
  const row=document.querySelector(`[data-beteiligter-id="${CSS.escape(id)}"]`);
  if(!row){toast('Beteiligter wurde nicht gefunden.','danger');return;}
  const result=await DB.aktualisiereBeteiligten(id,{
    anzeigename:row.querySelector('.bet-name')?.value?.trim()||'',
    rolle:row.querySelector('.bet-rolle')?.value||'Athlet',
    einwilligungsstatus:row.querySelector('.bet-status')?.value||'Nicht geprüft',
  });
  if(!result.ok){toast('Fehler: '+result.fehler,'danger');return;}
  APP._erfolgeCache=null;
  toast('Beteiligter aktualisiert','success');
  navigateTo('erfolg-detail',{currentErfolgId:APP.currentErfolgId});
  setTimeout(()=>switchTab('beteiligte'),150);
}

async function entferneBeteiligten(id,name) {
  if(!id){toast('Teilnehmer-ID fehlt.','danger');return;}
  if(!confirm(`${name||'Diese Person'} wirklich entfernen?`)) return;
  const result=await DB.entferneBeteiligten(id);
  if(!result.ok){toast('Fehler: '+result.fehler,'danger');return;}
  APP._erfolgeCache=null;
  toast('Beteiligter entfernt','success');
  navigateTo('erfolg-detail',{currentErfolgId:APP.currentErfolgId});
  setTimeout(()=>switchTab('beteiligte'),150);
}


function renderDatenschutzTab(e) {
  const pruefung=(e.beteiligte||[]).map(b=>{
    const s=SLZB_DB.getSchueler(b.schuelerId);
    if(!s) return{name:b.schuelerId,ok:false,grund:'Schüler nicht gefunden'};
    if(s.ewWiderruf) return{name:s.anzeigename,ok:false,grund:'Widerrufen'};
    if(s.ewGueltigBis&&new Date(s.ewGueltigBis)<new Date()) return{name:s.anzeigename,ok:false,grund:'Abgelaufen'};
    return{name:s.anzeigename,ok:true,grund:'Gültig'};
  });
  const alleOk=pruefung.every(p=>p.ok);
  return`<div class="card">
    <div class="card-header"><h2>🔒 Datenschutzprüfung</h2></div>
    <div class="card-body">
      ${!alleOk?`<div class="datenschutz-warning"><h4>⚠️ Datenschutzprobleme</h4>
        <ul>${pruefung.filter(p=>!p.ok).map(p=>`<li>${esc(p.name)}: ${esc(p.grund)}</li>`).join('')}</ul></div>`:
        `<div class="alert alert-success"><span class="alert-icon">✅</span><span>Alle Einwilligungen gültig.</span></div>`}
      <div class="section-title mt-3">Einwilligungsstatus je Person</div>
      ${renderBeteiligteTabelle(e,{bearbeitbar:false})}
      <hr class="divider">
      <div class="alert alert-info"><span class="alert-icon">📷</span>
        <span><strong>Teamfoto-Regel:</strong> Fehlt für eine identifizierbare Person die Einwilligung, darf das Teamfoto nicht verwendet werden.</span></div>
      <div class="alert alert-warning mt-2"><span class="alert-icon">⚠️</span>
        <span><strong>Social Media:</strong> Standardmäßig gesperrt. Darf niemals aus anderen Freigaben abgeleitet werden.</span></div>
      ${Auth.canDo('datenschutz')?`<hr class="divider"><div class="flex gap-2">
        <button class="btn btn-warning btn-sm" onclick="statusWechselUI('${e.id}','Wegen Einwilligung gesperrt')">🔒 Sperren</button>
        <button class="btn btn-danger btn-sm" onclick="statusWechselUI('${e.id}','Zur Löschung vorgemerkt')">🗑️ Löschung vormerken</button>
      </div>`:''}
      ${(Auth.canDo('datenschutz') || Auth.canDo('bearbeiten') || Auth.canDo('freigeben')) ? `
        <hr class="divider">
        <button type="button" class="btn btn-outline"
          data-source-type="achievement"
          data-source-id="${esc(e.id)}"
          data-athlete-names="${esc(JSON.stringify((e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean)))}"
          data-channel="social"
          onclick="zeigeDatenschutzRedaktionsklaerungAusButton(this)">
          Unsichere Namenszuordnung prüfen
        </button>
      ` : ''}
    </div>
  </div>`;
}

function renderAusgabenTab(e) {
  const kannAusgeben=['Freigegeben','Veröffentlicht'].includes(e.status);
  const html=`<div class="card">
    <div class="card-header"><h2>📤 Ausgaben</h2></div>
    <div class="card-body">
      ${!kannAusgeben?`<div class="alert alert-warning"><span class="alert-icon">⚠️</span>
        <span>Ausgaben erst nach Status <strong>Freigegeben</strong> möglich.</span></div>`:''}
      <p class="text-sm text-muted mt-3">Wähle die vorhandenen Ausgabeformate im Broadcast-Studio. Das Erstellen einer Grafik veröffentlicht die Meldung nicht.</p>
      <button class="btn btn-primary" onclick="achievementBroadcastOeffnen('${e.id}')"
        ${!kannAusgeben || !Auth.canDo('ausgaben') ? 'disabled' : ''}>
        Ausgabe im Broadcast-Studio erstellen
      </button>
      <div class=\"card mt-3\">
        <div class=\"card-header\"><h2>\ud83d\udcc2 Gespeicherte Poster-Entw\u00fcrfe</h2></div>
        <div class=\"card-body\" id=\"poster-entwuerfe-liste\"><p class=\"text-muted text-sm\">Wird geladen...</p></div>
      </div>
    </div>
  </div>`;
  setTimeout(()=>renderPosterEntwuerfeInTab(e.id),300);
  return html;
}

// ── Statusaktionen ───────────────────────────────────────────
function getStatusAktionen(status,rolle) {
  const map={
    
    redaktion:{
      'Eingereicht':[
        {status:'Freigegeben',label:'✅ Freigeben',cls:'success'},
        {status:'Rückfrage an Melder',label:'💬 Rückfrage',cls:'warning'},
        {status:'Unvollständig',label:'⚠️ Unvollständig',cls:'warning'},
        {status:'Dublettenverdacht',label:'🔁 Dublette',cls:'danger'},
      ],
      'Dublettenverdacht':[
        {status:'Freigegeben',label:'✅ Kein Duplikat – Freigeben',cls:'success'},
        {status:'Gelöscht/Anonymisiert',label:'🗑️ Als Duplikat löschen',cls:'danger'},
      ],
      'Unvollständig':[
        {status:'Rückfrage an Melder',label:'💬 Rückfrage senden',cls:'warning'},
        {status:'Freigegeben',label:'✅ Vollständig – Freigeben',cls:'success'},
      ],
    },
    oea:{
      'Freigabe Öffentlichkeitsarbeit':[
        {status:'Freigegeben',label:'✅ Freigeben',cls:'success'},
        {status:'Teilweise freigegeben',label:'⚡ Teilweise freigeben',cls:'warning'},
        {status:'Redaktion',label:'↩️ Zurück zur Redaktion',cls:'ghost'},
      ],
      'Freigegeben':[
        {status:'Veröffentlicht',label:'🌐 Als veröffentlicht markieren',cls:'success'},
        {status:'Archiviert',label:'🗄️ Archivieren',cls:'ghost'},
      ],
    },
    datenschutz:{
      'Einwilligungsprüfung':[
        {status:'Redaktion',label:'✅ Einwilligung OK',cls:'success'},
        {status:'Wegen Einwilligung gesperrt',label:'🔒 Sperren',cls:'danger'},
      ],
      'Wegen Einwilligung gesperrt':[
        {status:'Einwilligungsprüfung',label:'🔄 Erneut prüfen',cls:'outline'},
        {status:'Zur Löschung vorgemerkt',label:'🗑️ Löschung vormerken',cls:'danger'},
      ],
    },
    admin:{
      'Entwurf':[{status:'Eingereicht',label:'📤 Einreichen',cls:'primary'}],
      'Eingereicht':[
        {status:'Freigegeben',label:'✅ Freigeben',cls:'success'},
        {status:'Rückfrage an Melder',label:'💬 Rückfrage',cls:'warning'},
        {status:'Dublettenverdacht',label:'🔁 Dublette',cls:'danger'},
      ],
      'Freigegeben':[
        {status:'Veröffentlicht',label:'🌐 Veröffentlicht',cls:'success'},
        {status:'Archiviert',label:'🗄️ Archivieren',cls:'ghost'},
      ],
      'Veröffentlicht':[
        {status:'Archiviert',label:'🗄️ Archivieren',cls:'ghost'},
        {status:'Widerrufen',label:'↩️ Widerrufen',cls:'danger'},
      ],
      'Wegen Einwilligung gesperrt':[{status:'Zur Löschung vorgemerkt',label:'🗑️ Löschung vormerken',cls:'danger'}],
    },
  };
  return (map[rolle]||{})[status]||[];
}

async function statusWechselUI(erfolgId,statusNeu) {
  const kommentar=document.getElementById('status-kommentar')?.value||'';
  if (['Freigegeben','Veröffentlicht','Teilweise freigegeben'].includes(statusNeu)) {
    if (typeof pruefeDatenschutzKanal !== 'function') {
      toast('Datenschutzprüfung nicht verfügbar. Freigabe wurde zurückgestellt.', 'danger');
      return;
    }
    try {
      const erfolg = await DB.getErfolgById(erfolgId);
      const names = (erfolg?.beteiligte || [])
        .map(item => item.anzeigename || '')
        .filter(Boolean);
      const privacy = await pruefeDatenschutzKanal(names, 'social', {
        requiresPhoto: true,
        forceListReload: true,
        sourceType: 'achievement',
        sourceId: erfolgId
      });
      if (!privacy.allowed) {
        if (typeof zeigeDatenschutzRedaktionsklaerung === 'function' &&
            privacy.reviewRequired) {
          await zeigeDatenschutzRedaktionsklaerung('achievement', erfolgId, names, 'social');
          toast('Freigabe bleibt bis zur Datenschutzklärung zurückgestellt.', 'warning');
        } else {
          toast(
            privacy.technicalBlock
              ? 'Technische Sperre: Negativliste konnte nicht geprüft werden.'
              : 'Bestätigte oder verbindliche Datenschutzsperre. Freigabe wurde verhindert.',
            'danger'
          );
        }
        return;
      }
    } catch (error) {
      toast('Datenschutzprüfung fehlgeschlagen. Freigabe wurde zurückgestellt: ' + error.message, 'danger');
      return;
    }
  }
  const result=await DB.statusWechsel(erfolgId,statusNeu,kommentar);
  if(!result.ok){
    toast('Fehler beim Statuswechsel: '+(result.fehler||'Unbekannter Fehler'),'danger');
    return;
  }
  APP._erfolgeCache=null;
  toast(`Status → ${statusNeu}`,'success');

  // notify-status-change ist in diesem Supabase-Projekt nicht vorhanden.
  // Statuswechsel bleiben vollständig funktionsfähig, ohne eine nicht
  // bereitgestellte Edge Function aufzurufen.
  navigateTo('erfolg-detail',{currentErfolgId:erfolgId});
}

async function speichereArtikeltext(erfolgId) {
  const text=document.getElementById('edit-artikel')?.value||'';
  await DB.speichereArtikeltext(erfolgId, text);
  APP._erfolgeCache=null;
  toast('Artikeltext gespeichert','success');
}

async function generiereKIText(erfolgId) {
  const e=await DB.getErfolgById(erfolgId); if(!e) return;
  toast('KI-Entwurf wird generiert...','info');
  setTimeout(async()=>{
    const entwurf=`[KI-ENTWURF – NICHT VERÖFFENTLICHEN]\n\nÜberschrift: ${e.titel}\n\nKurzmeldung: Das SLZB Berlin freut sich über einen hervorragenden Erfolg bei ${e.wettbewerbText||'dem Wettbewerb'}. ${e.platzierung?`Platzierung: ${e.platzierung}. Platz.`:''} ${e.ergebnisWert?`Ergebnis: ${e.ergebnisWert} ${e.ergebnisEinheit||''}.`:''}\n\nHinweis: Keine erfundenen Fakten. Keine erfundenen Zitate. Menschliche Freigabe verpflichtend.`;
    await DB.speichereKIEntwurf(erfolgId, entwurf);
    APP._erfolgeCache=null;
    toast('KI-Entwurf generiert – bitte prüfen','success');
    navigateTo('erfolg-detail',{currentErfolgId:erfolgId});
  },1500);
}

// ── Ausgabe-Modals ───────────────────────────────────────────
// ── Ausgaben im JTFO-Stil ────────────────────────────────────
