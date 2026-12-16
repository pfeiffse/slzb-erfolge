// ============================================================
// SLZB-Erfolge v3 - Meldungsverwaltung
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
async function loescheMeldung(erfolgId, titel) {
  const r = Auth.rolle();
  const istAdmin = r === 'admin';
  const istRedaktion = ['redaktion', 'oea'].includes(r);
  const istTrainer = ['trainer', 'mitarbeiter'].includes(r);

  // Grund abfragen
  const grund = prompt(
    `Meldung in den Papierkorb verschieben?\n\n"${titel}"\n\n` +
    (istAdmin
      ? 'Als Admin kannst du danach im Papierkorb endgültig löschen oder wiederherstellen.'
      : 'Die Meldung wird in den Papierkorb verschoben und kann von einem Admin wiederhergestellt werden.') +
    '\n\nGrund (optional):'
  );
  if (grund === null) return; // Abbrechen

  try {
    await DB.softDelete(erfolgId, grund);
    APP._erfolgeCache = null;
    toast('🗑️ Meldung in Papierkorb verschoben', 'success');
    const ziel = Auth.canDo('bearbeiten') ? 'redaktion' : 'meine-meldungen';
    navigateTo(ziel);
  } catch(err) {
    toast('Fehler: ' + err.message, 'danger');
  }
}

// Wiederherstellen aus Papierkorb (Admin)
async function wiederherstellenMeldung(erfolgId) {
  if (!confirm('Meldung wiederherstellen?')) return;
  try {
    await DB.wiederherstellen(erfolgId);
    APP._erfolgeCache = null;
    toast('✅ Meldung wiederhergestellt', 'success');
    navigateTo('papierkorb');
  } catch(err) {
    toast('Fehler: ' + err.message, 'danger');
  }
}

// Endgültig löschen (nur Admin)
async function endgueltigLoeschen(erfolgId, titel) {
  if (!confirm(`Meldung ENDGÜLTIG löschen?\n\n"${titel}"\n\n⚠️ Dieser Vorgang kann NICHT rückgängig gemacht werden!\nAlle Daten werden dauerhaft gelöscht.`)) return;
  try {
    await DB.hardDelete(erfolgId);
    APP._erfolgeCache = null;
    toast('🗑️ Meldung endgültig gelöscht', 'success');
    navigateTo('papierkorb');
  } catch(err) {
    toast('Fehler: ' + err.message, 'danger');
  }
}

// Papierkorb-Ansicht (nur Admin)
async function renderPapierkorb() {
  if (Auth.rolle() !== 'admin') return '<div class="page"><div class="alert alert-danger">Kein Zugriff.</div></div>';
  const alle = await DB.getErfolge({ nurGeloescht: true });
  return `<div class="page">
    <div class="page-header"><h1>🗑️ Papierkorb</h1>
      <p class="text-muted">Soft-gelöschte Meldungen – können wiederhergestellt oder endgültig gelöscht werden.</p>
    </div>
    ${!alle.length ? '<div class="alert alert-info"><span class="alert-icon">ℹ️</span><span>Papierkorb ist leer.</span></div>' :
    `<div class="card">
      <div class="card-body">
        <table style="width:100%;font-size:.85rem">
          <thead><tr>
            <th>Titel</th><th>Sportart</th><th>Gelöscht am</th><th>Von</th><th>Grund</th><th>Aktionen</th>
          </tr></thead>
          <tbody>${alle.map(e=>`<tr>
            <td><strong>${esc(e.titel)}</strong><br><span class="text-xs text-muted">${esc(e.erfolgNr||e.id)}</span></td>
            <td>${esc(e.sportartText||'–')}</td>
            <td>${fmtDT(e.deletedAt)}</td>
            <td>${esc(e.deletedByName||'–')}</td>
            <td>${esc(e.deleteReason||'–')}</td>
            <td>
              <div class="flex gap-2">
                <button class="btn btn-outline btn-sm" onclick="wiederherstellenMeldung('${e.id}')">↩️ Wiederherstellen</button>
                <button class="btn btn-danger btn-sm" onclick="endgueltigLoeschen('${e.id}','${esc(e.titel)}')" style="background:#c0392b;border-color:#c0392b;color:#fff">🗑️ Endgültig löschen</button>
              </div>
            </td>
          </tr>`).join('')}</tbody>
        </table>
      </div>
    </div>`}
  </div>`;
}

// ══════════════════════════════════════════════════════════════
// MELDUNG DUPLIZIEREN
// ══════════════════════════════════════════════════════════════

// ══════════════════════════════════════════════════════════════
// MELDUNGEN ZUSAMMENFASSEN
// ══════════════════════════════════════════════════════════════
async function zeigeMeldungZusammenfassen(erfolgId) {
  // Alle eigenen/sichtbaren Meldungen laden
  const alle = await ladeErfolge();
  const aktuelle = alle.find(e=>e.id===erfolgId);
  if (!aktuelle) { toast('Meldung nicht gefunden', 'danger'); return; }

  // Andere Meldungen: zuerst gleiche Veranstaltung, dann gleiche Sportart
  const gleicheVeranstaltung = alle.filter(e =>
    e.id !== erfolgId &&
    !e.deleted_at &&
    aktuelle.wettbewerbText &&
    e.wettbewerbText === aktuelle.wettbewerbText
  );
  const gleicheSportart = alle.filter(e =>
    e.id !== erfolgId &&
    !e.deleted_at &&
    !gleicheVeranstaltung.find(v => v.id === e.id) &&
    (e.sportartText === aktuelle.sportartText || !aktuelle.sportartText)
  );
  const kandidaten = [...gleicheVeranstaltung, ...gleicheSportart].slice(0, 50);
  const hatGleicheVeranstaltung = gleicheVeranstaltung.length > 0;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '600px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🔗 Meldungen zusammenfassen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
        <span>Wähle Meldungen aus, die mit <strong>${esc(aktuelle.titel)}</strong> zusammengefasst werden sollen.</span></div>

      <div style="margin-bottom:12px">
        <label style="font-weight:600;display:block;margin-bottom:6px">Zusammenfassungs-Typ:</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
            <input type="radio" name="zf-typ" value="mehrtitel" checked> 🏆 Mehrtitel-Athlet
          </label>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
            <input type="radio" name="zf-typ" value="bilanz"> 🏟️ Veranstaltungs-Bilanz
          </label>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <div style="font-weight:600;font-size:.85rem">Meldungen auswählen:</div>
        ${hatGleicheVeranstaltung ? `<button class="btn btn-ghost btn-sm" onclick="zfAlleVeranstaltungWaehlen()" style="font-size:.72rem">✓ Alle von dieser Veranstaltung (${gleicheVeranstaltung.length})</button>` : ''}
      </div>
      <div style="max-height:300px;overflow-y:auto;border:1px solid rgba(255,255,255,.1);border-radius:8px">
        <!-- Aktuelle Meldung (immer dabei) -->
        <div style="padding:10px 12px;background:rgba(226,0,26,0.1);border-bottom:1px solid rgba(255,255,255,.08);display:flex;align-items:center;gap:10px">
          <input type="checkbox" checked disabled style="accent-color:#E2001A">
          <div>
            <div style="font-weight:600;font-size:.85rem">${esc(aktuelle.titel)}</div>
            <div style="font-size:.75rem;color:#888">${esc(aktuelle.sportartText||'–')} · ${aktuelle.datum?new Date(aktuelle.datum).toLocaleDateString('de-DE'):''} · ${esc(aktuelle.beteiligte?.[0]?.anzeigename||'–')}</div>
          </div>
          <span style="margin-left:auto;font-size:.7rem;color:#E2001A">Aktuelle Meldung</span>
        </div>
        ${hatGleicheVeranstaltung ? `<div style="padding:6px 12px;background:rgba(0,51,102,0.15);font-size:.72rem;font-weight:700;color:#7eb3ff;text-transform:uppercase;letter-spacing:.05em">📅 Gleiche Veranstaltung: ${esc(aktuelle.wettbewerbText)}</div>` : ''}
        ${kandidaten.length ? kandidaten.map((e,i)=>`
        ${i === gleicheVeranstaltung.length && gleicheVeranstaltung.length > 0 && i < kandidaten.length ? '<div style="padding:6px 12px;background:rgba(255,255,255,0.05);font-size:.72rem;font-weight:700;color:#888;text-transform:uppercase;letter-spacing:.05em">Andere Meldungen</div>' : ''}
        <div style="padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.08);display:flex;align-items:center;gap:10px">
          <input type="checkbox" class="zf-check" value="${e.id}" ${i < gleicheVeranstaltung.length ? 'checked' : ''} style="accent-color:#0B63CE">
          <div>
            <div style="font-weight:600;font-size:.85rem">${esc(e.titel)}</div>
            <div style="font-size:.75rem;color:#888">${esc(e.sportartText||'–')} · ${e.datum?new Date(e.datum).toLocaleDateString('de-DE'):''} · ${esc(e.beteiligte?.[0]?.anzeigename||'–')}</div>
          </div>
        </div>`).join('') : '<div style="padding:16px;text-align:center;color:#888;font-size:.85rem">Keine weiteren Meldungen gefunden.</div>'}
      </div>

      <div style="margin-top:12px">
        <label style="font-weight:600;display:block;margin-bottom:4px;font-size:.85rem">Titel der zusammengefassten Meldung:</label>
        <input type="text" id="zf-titel" value="${esc(aktuelle.wettbewerbText||aktuelle.titel)}"
          style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px 10px;font-size:.85rem">
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-primary" onclick="fuehreMeldungenZusammen('${erfolgId}')">🔗 Zusammenfassen</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

function zfAlleVeranstaltungWaehlen() {
  // Alle Checkboxen der gleichen Veranstaltung auswählen
  document.querySelectorAll('.zf-check').forEach(cb => {
    // Prüfe ob diese Meldung zur gleichen Veranstaltung gehört
    // (die ersten N Checkboxen sind von der gleichen Veranstaltung)
    cb.checked = true;
  });
  toast('Alle Meldungen dieser Veranstaltung ausgewählt', 'info');
}

async function fuehreMeldungenZusammen(hauptId) {
  const typ = document.querySelector('input[name="zf-typ"]:checked')?.value || 'mehrtitel';
  const titel = document.getElementById('zf-titel')?.value.trim();
  const gewaehlteIds = [...document.querySelectorAll('.zf-check:checked')].map(cb=>cb.value);

  if (!gewaehlteIds.length) { toast('Bitte mindestens eine weitere Meldung auswählen.', 'warning'); return; }
  if (!titel) { toast('Bitte einen Titel eingeben.', 'warning'); return; }

  const alle = await ladeErfolge();
  const hauptMeldung = alle.find(e=>e.id===hauptId);
  const weitereIds = gewaehlteIds;
  const weitereIds_set = new Set(weitereIds);
  const weitere = alle.filter(e=>weitereIds_set.has(e.id));
  const alleMeldungen = [hauptMeldung, ...weitere].filter(Boolean);

  // Alle Beteiligten sammeln
  const alleBeteiligte = [];
  const seenNames = new Set();
  for (const m of alleMeldungen) {
    for (const b of (m.beteiligte||[])) {
      if (b.anzeigename && !seenNames.has(b.anzeigename)) {
        seenNames.add(b.anzeigename);
        alleBeteiligte.push(b);
      }
    }
  }

  // Ergebnis-Text aus allen Meldungen
  const erfolgListe = alleMeldungen.map(m => {
    const _bArr = m.beteiligte || [];
    const athlet = _bArr.map(b => b.anzeigename || b.name || '').filter(Boolean).join(', ') || '–';
    const platz = m.platzierung ? m.platzierung + '. Platz – ' : '';
    return `${athlet}: ${platz}${m.titel}`;
  }).join(' | ');
  const bestePlatz = Math.min(...alleMeldungen.map(m=>m.platzierung||99).filter(p=>p<99));
  const medaille = bestePlatz===1?'Gold':bestePlatz===2?'Silber':bestePlatz===3?'Bronze':'keine';
  const erste = alleMeldungen[0];

  // Neue zusammengefasste Meldung erstellen
  const res = await DB.erstelleErfolg({
    meldungsart: typ === 'bilanz' ? 'Teamerfolg' : 'Einzelerfolg',
    titel,
    sportartId: erste.sportartId||null,
    sportartText: erste.sportartText||'',
    wettbewerbText: erste.wettbewerbText||'',
    datum: erste.datum,
    ort: erste.ort||'',
    ebene: erste.ebene||'',
    platzierung: bestePlatz < 99 ? bestePlatz : null,
    medaille,
    ergebnisText: erfolgListe,
    status: 'Eingereicht',
  }, alleBeteiligte);

  if (!res?.ok) { toast('Fehler: ' + (res?.fehler||'Unbekannt'), 'danger'); return; }

  // Originalmeldungen in Papierkorb (optional)
  const loeschen = confirm(`Zusammengefasste Meldung erstellt!\n\nSollen die ${alleMeldungen.length} Original-Meldungen in den Papierkorb verschoben werden?`);
  if (loeschen) {
    for (const m of alleMeldungen) {
      try { await DB.softDelete(m.id, 'Zusammengefasst in: ' + titel); } catch(_) {}
    }
  }

  document.querySelector('.modal-overlay')?.remove();
  APP._erfolgeCache = null;
  toast('✅ Meldungen zusammengefasst!', 'success');
  navigateTo('meine-meldungen');
}

async function dupliziereMeldung(erfolgId) {
  if (!confirm('Meldung duplizieren?\n\nEs wird eine Kopie als Entwurf erstellt.')) return;

  try {
    // Original laden
    const original = await DB.getErfolgById(erfolgId);
    if (!original) throw new Error('Meldung nicht gefunden');

    // Neue Meldung anlegen (ohne ID, ohne Erfolgsnummer – wird automatisch generiert)
    const { data: neu, error } = await Backend.client
      .from('achievements')
      .insert([{
        report_type:    original.meldungsart,
        title:          'Kopie: ' + original.titel,
        sport_id:       original.sportartId || null,
        discipline:     original.disziplin || null,
        competition_id: original.wettbewerbId || null,
        event_date:     original.datum || null,
        location:       original.ort || null,
        level:          original.ebene || null,
        placement:      original.platzierung || null,
        medal:          original.medaille || 'keine',
        result_value:   original.ergebnisWert || null,
        result_unit:    original.ergebnisEinheit || null,
        short_info:     original.kurzinfo || null,
        source_url:     original.quelleUrl || null,
        article_text:   original.textArtikel || null,
        status:         'Entwurf',
        reporter_id:    Auth.id(),
        reporter_name:  Auth.name(),
        submitted_at:   new Date().toISOString(),
        consent_checked: false,
      }])
      .select('id, achievement_no')
      .single();

    if (error) throw new Error(error.message);
    if (!neu?.achievement_no) {
      throw new Error('Meldung wurde dupliziert, aber die Datenbank hat keine Meldungsnummer zurückgegeben.');
    }

    // Beteiligte kopieren
    if (original.beteiligte?.length) {
      for (const b of original.beteiligte) {
        await Backend.client.from('achievement_participants').insert({
          achievement_id:   neu.id,
          student_id:       b.schuelerId || null,
          participant_role: b.anzeigename || b.rolle || 'Athlet',
          consent_status:   'Nicht geprüft',
        });
      }
    }

    // Protokoll
    await DB.protokolliere(neu.id, 'Entwurf', 'Entwurf', `Dupliziert von Meldung ${erfolgId}`);

    APP._erfolgeCache = null;
    toast(`✅ Meldung ${neu.achievement_no} dupliziert – Entwurf geöffnet`, 'success');
    navigateTo('erfolg-detail', { currentErfolgId: neu.id });
  } catch(err) {
    toast('Fehler beim Duplizieren: ' + err.message, 'danger');
  }
}

// ══════════════════════════════════════════════════════════════
// UX-VERBESSERUNGEN
// ══════════════════════════════════════════════════════════════

// ── 1. KEYBOARD SHORTCUTS ─────────────────────────────────────
(function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Escape: Modal schließen
    if (e.key === 'Escape') {
      const overlay = document.querySelector('.modal-overlay');
      if (overlay) { overlay.remove(); return; }
    }
    // Strg+S: Formular speichern
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      const saveBtn = document.querySelector('#tab-bearbeiten .btn-primary');
      if (saveBtn && !saveBtn.disabled) { saveBtn.click(); return; }
      // Fallback: Einreichen-Button
      const submitBtn = document.querySelector('.btn-primary[onclick*="speichereErfolg"]') ||
                        document.querySelector('.btn-primary[onclick*="speichereTeam"]');
      if (submitBtn) submitBtn.click();
    }
    // Strg+Enter: Meldung einreichen
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      const einreichenBtn = document.querySelector('[onclick*="Eingereicht"]');
      if (einreichenBtn) einreichenBtn.click();
    }
  });
})();
