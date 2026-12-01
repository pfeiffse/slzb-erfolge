// ============================================================
// SLZB-Erfolge v3 - Voting
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Abstimmungs-Verwaltung (Admin/Redaktion) ──────────────────
async function renderVotingVerwaltung() {
  const { data: kampagnen } = await Backend.client
    .from('voting_campaigns').select('*').order('erstellt_am', { ascending: false });

  // Stimmenanzahl laden
  const stimmenMap = {};
  if (kampagnen?.length) {
    const { data: stimmen } = await Backend.client.from('voting_votes').select('campaign_id');
    (stimmen||[]).forEach(s => { stimmenMap[s.campaign_id] = (stimmenMap[s.campaign_id]||0)+1; });
  }

  const statusBadge = (s) => ({
    entwurf: '<span class=\"badge badge-entwurf\">📝 Entwurf</span>',
    aktiv:   '<span class=\"badge badge-freigegeben\">🗳️ Aktiv</span>',
    beendet: '<span class=\"badge badge-archiviert\">✅ Beendet</span>',
  }[s] || s);

  const karte = (k) => {
    const st = stimmenMap[k.id] || 0;
    const abgelaufen = k.end_at && new Date(k.end_at) < new Date() && k.status === 'aktiv';
    const farbe = k.status==='aktiv'?'#00c853':k.status==='entwurf'?'#888':'#003366';
    return `<div class=\"card\" style=\"border-left:4px solid ${farbe}\">
      <div class=\"card-body\">
        <div class=\"flex items-center gap-2 mb-1\">${statusBadge(k.status)}
          ${abgelaufen?'<span class=\"badge\" style=\"background:#E2001A;color:#fff\">⏰ Abgelaufen</span>':''}
        </div>
        <div style=\"font-weight:700;margin-bottom:4px\">${esc(k.titel)}</div>
        <div class=\"text-sm text-muted mb-1\">${k.start_at?`${new Date(k.start_at).toLocaleDateString('de-DE')} – ${new Date(k.end_at).toLocaleDateString('de-DE')}`:'Kein Zeitraum'}</div>
        <div class=\"text-sm mb-3\" style=\"color:var(--slzb-primary);font-weight:600\">${st} Stimme${st!==1?'n':''}</div>
        <div class=\"flex gap-2\" style=\"flex-wrap:wrap\">
          <button class=\"btn btn-outline btn-sm\" onclick=\"zeigeVotingAbstimmung('${k.id}')\">🗳️ Öffnen</button>
          <button class=\"btn btn-ghost btn-sm\" onclick=\"zeigeVotingLink('${k.id}')\">🔗 Link</button>
          <button class=\"btn btn-ghost btn-sm\" onclick=\"zeigeVotingAushang('${k.id}')\">📢 Poster</button>
          ${(Auth.canDo('bearbeiten')||Auth.canDo('voting'))?`
            <button class=\"btn btn-ghost btn-sm\" onclick=\"bearbeiteVotingKampagne('${k.id}')\">✏️ Bearbeiten</button>
            <button class=\"btn btn-ghost btn-sm\" onclick=\"zeigeVotingErgebnis('${k.id}')\">📊 Ergebnis</button>
            <button class=\"btn btn-ghost btn-sm\" onclick=\"toggleVotingStatus('${k.id}','${k.status}')\">
              ${k.status==='aktiv'?'⏹️ Beenden':k.status==='entwurf'?'▶️ Aktivieren':'🔄 Reaktivieren'}
            </button>
            <button class=\"btn btn-ghost btn-sm\" onclick=\"loescheVotingKampagne('${k.id}','${esc(k.titel)}')\" style=\"color:#c0392b\">🗑️ Löschen</button>
          `:''}
        </div>
      </div>
    </div>`;
  };

  const aktive   = (kampagnen||[]).filter(k=>k.status==='aktiv');
  const entwuerfe= (kampagnen||[]).filter(k=>k.status==='entwurf');
  const beendete = (kampagnen||[]).filter(k=>k.status==='beendet');

  return `<div class=\"page\">
    <div class=\"page-header flex items-center gap-3\">
      <h1>🏆 Sportler/in des Monats</h1>
      ${Auth.canDo('voting')?`<button class=\"btn btn-primary btn-sm\" onclick=\"zeigeVotingErstellen()\">+ Neue Abstimmung</button>`:''}
      ${Auth.canDo('voting')?`<button class=\"btn btn-primary btn-sm\" onclick=\"zeigeJahreswahl()\">🏆 Sportler des Jahres</button>`:''}
    </div>
    ${!kampagnen?.length?`<div class=\"alert alert-info\"><span class=\"alert-icon\">ℹ️</span><span>Noch keine Abstimmungen.</span></div>`:''}
    ${aktive.length?`<h3 style=\"margin-bottom:12px;color:#00c853\">🗳️ Aktive Abstimmung</h3><div class=\"grid grid-2 mb-4\">${aktive.map(karte).join('')}</div>`:''}
    ${entwuerfe.length?`<h3 style=\"margin-bottom:12px;color:#888\">📝 Entwürfe</h3><div class=\"grid grid-2 mb-4\">${entwuerfe.map(karte).join('')}</div>`:''}
    ${beendete.length?`<details><summary style=\"cursor:pointer;font-weight:700;margin-bottom:12px;color:var(--slzb-muted)\">✅ Beendete Abstimmungen (${beendete.length})</summary><div class=\"grid grid-2 mb-4\" style=\"margin-top:12px\">${beendete.map(karte).join('')}</div></details>`:''}
  </div>`;
}


// ── Neue Abstimmung erstellen ─────────────────────────────────

// ── Sportler des Jahres ──────────────────────────────────────
async function zeigeJahreswahl() {
  const { data: kampagnen } = await Backend.client
    .from('voting_campaigns').select('id,titel,monat,status')
    .in('status', ['beendet','aktiv']).order('monat');
  if (!kampagnen?.length) { toast('Keine abgeschlossenen Monats-Abstimmungen gefunden', 'warning'); return; }
  const ids = kampagnen.map(k => k.id);
  const { data: alleKandidaten } = await Backend.client
    .from('voting_candidates').select('*').in('campaign_id', ids).order('reihenfolge');
  if (!alleKandidaten?.length) { toast('Keine Kandidaten gefunden', 'warning'); return; }
  const { data: alleStimmen } = await Backend.client
    .from('voting_votes').select('candidate_id,campaign_id').in('campaign_id', ids);
  const stimmenMap = {};
  (alleStimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0) + 1; });
  const siegerIds = new Set();
  kampagnen.forEach(k => {
    const kk = alleKandidaten.filter(c => c.campaign_id === k.id);
    if (!kk.length) return;
    const sieger = kk.reduce((b,c) => (stimmenMap[c.id]||0) > (stimmenMap[b.id]||0) ? c : b);
    siegerIds.add(sieger.id);
  });
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal'; modal.style.maxWidth = '700px';
  const jahr = new Date().getFullYear();
  const kandidatenHTML = alleKandidaten.map(k => {
    const istSieger = siegerIds.has(k.id);
    const kp = kampagnen.find(kp => kp.id === k.campaign_id);
    const ml = kp && kp.monat ? new Date(kp.monat+'-01').toLocaleDateString('de-DE',{month:'long',year:'numeric'}) : '';
    return '<div style="padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.08);display:flex;align-items:center;gap:10px">'
      + '<input type="checkbox" class="jahres-check" value="'+k.id+'"'
      + ' data-name="'+esc(k.name)+'" data-sport="'+esc(k.sportart||'')+'"'
      + ' data-erfolg="'+esc(k.erfolg||'')+'" data-bild="'+esc(k.bild_url||'')+'"'
      + (istSieger ? ' checked' : '') + ' style="accent-color:#E2001A">'
      + '<div>'
      + '<div style="font-weight:600;font-size:.85rem">'+esc(k.name)+'</div>'
      + '<div style="font-size:.75rem;color:#888">'+esc(k.sportart||'')+' · '+ml+(istSieger ? ' · 🏆 Monats-Sieger' : '')+'</div>'
      + '</div></div>';
  }).join('');
  modal.innerHTML = '<div class="modal-header">'
    + '<h3>🏆 Sportler/in des Jahres '+jahr+'</h3>'
    + '<button class="btn btn-ghost btn-sm" onclick="this.closest(\'.modal-overlay\').remove()">✕</button>'
    + '</div><div class="modal-body">'
    + '<div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>'
    + '<span>Monats-Sieger werden automatisch vorgeschlagen. Auswahl anpassbar.</span></div>'
    + '<div style="max-height:300px;overflow-y:auto;border:1px solid var(--slzb-border);border-radius:8px">'
    + kandidatenHTML + '</div>'
    + '<div class="form-row cols-2 mt-3">'
    + '<div class="form-group"><label style="font-weight:600">Titel</label>'
    + '<input type="text" id="jahres-titel" value="Sportler/in des Jahres '+jahr+'" style="width:100%"></div>'
    + '<div class="form-group"><label style="font-weight:600">Ende</label>'
    + '<input type="datetime-local" id="jahres-end" style="width:100%"></div>'
    + '</div></div>'
    + '<div class="modal-footer">'
    + '<button class="btn btn-ghost" onclick="this.closest(\'.modal-overlay\').remove()">Abbrechen</button>'
    + '<button class="btn btn-outline" onclick="erstelleJahreswahl(\'entwurf\')">💾 Entwurf</button>'
    + '<button class="btn btn-primary" onclick="erstelleJahreswahl(\'aktiv\')">▶️ Aktivieren</button>'
    + '</div>';
  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

async function erstelleJahreswahl(status) {
  const titel = document.getElementById('jahres-titel')?.value.trim();
  const end = document.getElementById('jahres-end')?.value || null;
  const gewaehlte = [...document.querySelectorAll('.jahres-check:checked')];
  if (!titel) { toast('Bitte Titel eingeben', 'warning'); return; }
  if (!gewaehlte.length) { toast('Bitte mindestens einen Kandidaten auswählen', 'warning'); return; }
  const jahr = new Date().getFullYear();
  const { data: kampagne, error: kErr } = await Backend.client
    .from('voting_campaigns')
    .insert([{ titel, monat: jahr+'-01', status, end_at: end, erstellt_von: Auth.id() }])
    .select('id').single();
  if (kErr) { toast('Fehler: ' + kErr.message, 'danger'); return; }
  const kandidaten = gewaehlte.map((cb, i) => ({
    campaign_id: kampagne.id, name: cb.dataset.name,
    sportart: cb.dataset.sport, erfolg: cb.dataset.erfolg,
    bild_url: cb.dataset.bild || null, reihenfolge: i+1, erstellt_von: Auth.id(),
  }));
  const { error: cErr } = await Backend.client.from('voting_candidates').insert(kandidaten);
  if (cErr) { toast('Fehler: ' + cErr.message, 'danger'); return; }
  document.querySelector('.modal-overlay')?.remove();
  toast('✅ Jahreswahl "'+titel+'" erstellt!', 'success');
  navigateTo('sportler-des-monats');
}


// Sportler des Jahres
async function zeigeJahreswahl() {
  const { data: kampagnen } = await Backend.client
    .from('voting_campaigns').select('id,titel,monat,status')
    .in('status', ['beendet','aktiv']).order('monat');
  const ids = (kampagnen||[]).map(k=>k.id);
  const { data: alleKandidaten } = ids.length ? await Backend.client
    .from('voting_candidates').select('*').in('campaign_id', ids).order('reihenfolge')
    : { data: [] };
  const { data: alleStimmen } = ids.length ? await Backend.client
    .from('voting_votes').select('candidate_id,campaign_id').in('campaign_id', ids)
    : { data: [] };
  const stimmenMap = {};
  (alleStimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0) + 1; });

  // Option B: Deduplizierung – pro Name nur bester Monat
  const siegerIds = new Set();
  const siegerNamen = new Map();
  (kampagnen||[]).forEach(k => {
    const kk = (alleKandidaten||[]).filter(c => c.campaign_id === k.id);
    if (!kk.length) return;
    const sieger = kk.reduce((b,c) => (stimmenMap[c.id]||0) > (stimmenMap[b.id]||0) ? c : b);
    const nameKey = sieger.name.toLowerCase().trim();
    const bisherig = siegerNamen.get(nameKey);
    if (!bisherig || (stimmenMap[sieger.id]||0) > (stimmenMap[bisherig.id]||0)) {
      if (bisherig) siegerIds.delete(bisherig.id);
      siegerIds.add(sieger.id);
      siegerNamen.set(nameKey, sieger);
    }
  });

  // Option C: Monats-Übersicht
  const monatsSummary = (kampagnen||[]).map(k => {
    const ml = k.monat ? new Date(k.monat+'-01').toLocaleDateString('de-DE',{month:'long',year:'numeric'}) : k.titel;
    const kk = (alleKandidaten||[]).filter(c => c.campaign_id === k.id);
    const sieger = kk.length ? kk.reduce((b,c) => (stimmenMap[c.id]||0) > (stimmenMap[b.id]||0) ? c : b) : null;
    return ml + ': ' + (sieger ? sieger.name : '–');
  }).join('\n');

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal'; modal.style.maxWidth = '720px';
  const jahr = new Date().getFullYear();

  // Kandidaten-Liste HTML
  const listDiv = document.createElement('div');
  listDiv.style.cssText = 'max-height:280px;overflow-y:auto;border:1px solid var(--slzb-border);border-radius:8px';
  if (!(alleKandidaten||[]).length) {
    listDiv.innerHTML = '<div style="padding:16px;text-align:center;color:#888">Keine Kandidaten aus Monats-Abstimmungen</div>';
  } else {
    (alleKandidaten||[]).forEach(k => {
      const istSieger = siegerIds.has(k.id);
      const kp = (kampagnen||[]).find(kp => kp.id === k.campaign_id);
      const ml = kp && kp.monat ? new Date(kp.monat+'-01').toLocaleDateString('de-DE',{month:'long',year:'numeric'}) : '';
      const row = document.createElement('div');
      row.style.cssText = 'padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.08);display:flex;align-items:center;gap:10px';
      const cb = document.createElement('input');
      cb.type = 'checkbox'; cb.className = 'jahres-check'; cb.value = k.id;
      cb.dataset.name = k.name; cb.dataset.sport = k.sportart||'';
      cb.dataset.erfolg = k.erfolg||''; cb.dataset.bild = k.bild_url||'';
      cb.checked = istSieger; cb.style.accentColor = '#E2001A';
      const info = document.createElement('div'); info.style.flex = '1';
      info.innerHTML = '<div style="font-weight:600;font-size:.85rem">'+esc(k.name)+'</div>'
        + '<div style="font-size:.75rem;color:#888">'+esc(k.sportart||'')+' · '+esc(ml)+(istSieger?' · 🏆 Monats-Sieger':'')+'</div>';
      const stimmen = document.createElement('span');
      stimmen.style.cssText = 'font-size:.72rem;color:#888';
      stimmen.textContent = (stimmenMap[k.id]||0)+' Stimmen';
      row.appendChild(cb); row.appendChild(info); row.appendChild(stimmen);
      listDiv.appendChild(row);
    });
  }

  // Modal aufbauen
  modal.innerHTML = '<div class="modal-header">'
    + '<h3>🏆 Sportler/in des Jahres '+jahr+'</h3>'
    + '<button class="btn btn-ghost btn-sm" id="jahres-close-btn">✕</button>'
    + '</div><div class="modal-body" id="jahres-body"></div>'
    + '<div class="modal-footer">'
    + '<button class="btn btn-ghost" id="jahres-abbrechen">Abbrechen</button>'
    + '<button class="btn btn-outline" id="jahres-entwurf">💾 Entwurf</button>'
    + '<button class="btn btn-primary" id="jahres-aktivieren">▶️ Aktivieren</button>'
    + '</div>';

  const body = modal.querySelector('#jahres-body');

  // Option C: Monats-Übersicht
  if (monatsSummary) {
    const details = document.createElement('details');
    details.style.cssText = 'margin-bottom:12px;border:1px solid var(--slzb-border);border-radius:8px;padding:0';
    details.innerHTML = '<summary style="padding:8px 12px;cursor:pointer;font-size:.8rem;font-weight:600;color:var(--slzb-primary)">📅 Monats-Übersicht</summary>'
      + '<div style="padding:8px 12px;font-size:.78rem;color:#888;white-space:pre-line">'+esc(monatsSummary)+'</div>';
    body.appendChild(details);
  }

  const hint = document.createElement('div');
  hint.className = 'alert alert-info mb-2';
  hint.style.fontSize = '.82rem';
  hint.innerHTML = '<span class="alert-icon">ℹ️</span><span>Monats-Sieger vorausgewählt (dedupliziert). Auswahl anpassbar.</span>';
  body.appendChild(hint);
  body.appendChild(listDiv);

  // Option A: Manuelle Ergänzung
  const addBtn = document.createElement('button');
  addBtn.className = 'btn btn-ghost btn-sm'; addBtn.style.marginTop = '10px';
  addBtn.textContent = '➕ Kandidat manuell hinzufügen';
  const manuellDiv = document.createElement('div'); manuellDiv.id = 'jahres-manuell';
  addBtn.onclick = () => jahreswahlKandidatHinzu();
  body.appendChild(addBtn); body.appendChild(manuellDiv);

  // Formular
  const form = document.createElement('div');
  form.className = 'form-row cols-2 mt-3';
  form.innerHTML = '<div class="form-group"><label style="font-weight:600">Titel</label>'
    + '<input type="text" id="jahres-titel" value="Sportler/in des Jahres '+jahr+'" style="width:100%"></div>'
    + '<div class="form-group"><label style="font-weight:600">Ende</label>'
    + '<input type="datetime-local" id="jahres-end" style="width:100%"></div>';
  body.appendChild(form);

  overlay.appendChild(modal);
  modal.querySelector('#jahres-close-btn').onclick = () => overlay.remove();
  modal.querySelector('#jahres-abbrechen').onclick = () => overlay.remove();
  modal.querySelector('#jahres-entwurf').onclick = () => erstelleJahreswahl('entwurf');
  modal.querySelector('#jahres-aktivieren').onclick = () => erstelleJahreswahl('aktiv');
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

let _jahresZaehler = 0;
function jahreswahlKandidatHinzu() {
  const container = document.getElementById('jahres-manuell');
  if (!container) return;
  const id = 'manuell-'+(++_jahresZaehler);
  const div = document.createElement('div');
  div.id = id; div.style.cssText = 'border:1px solid var(--slzb-border);border-radius:8px;padding:10px;margin-top:8px';
  div.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">'
    + '<div style="font-weight:600;font-size:.82rem;color:var(--slzb-primary)">Manueller Kandidat</div>'
    + '<button onclick="document.getElementById(\''+id+'\').remove()" style="background:none;border:none;color:#E2001A;cursor:pointer">✕</button>'
    + '</div><div class="form-row cols-2">'
    + '<div class="form-group"><label style="font-size:.78rem">Name *</label>'
    + '<input type="text" id="'+id+'-name" placeholder="Vorname Nachname" style="width:100%;font-size:.82rem"></div>'
    + '<div class="form-group"><label style="font-size:.78rem">Sportart</label>'
    + '<input type="text" id="'+id+'-sport" placeholder="z.B. Schwimmen" style="width:100%;font-size:.82rem"></div>'
    + '<div class="form-group" style="grid-column:1/-1"><label style="font-size:.78rem">Erfolg</label>'
    + '<input type="text" id="'+id+'-erfolg" placeholder="z.B. 3x Monats-Sieger" style="width:100%;font-size:.82rem"></div>'
    + '</div>';
  container.appendChild(div);
}

async function erstelleJahreswahl(status) {
  const titel = document.getElementById('jahres-titel')?.value.trim();
  const end = document.getElementById('jahres-end')?.value || null;
  const gewaehlte = [...document.querySelectorAll('.jahres-check:checked')];
  const manuell = [];
  document.querySelectorAll('[id^="manuell-"]').forEach(div => {
    const id = div.id;
    const name = document.getElementById(id+'-name')?.value.trim();
    if (name) manuell.push({
      name, sportart: document.getElementById(id+'-sport')?.value.trim()||'',
      erfolg: document.getElementById(id+'-erfolg')?.value.trim()||'',
    });
  });
  if (!titel) { toast('Bitte Titel eingeben', 'warning'); return; }
  if (!gewaehlte.length && !manuell.length) { toast('Bitte mindestens einen Kandidaten auswählen', 'warning'); return; }
  const jahr = new Date().getFullYear();
  const { data: kampagne, error: kErr } = await Backend.client
    .from('voting_campaigns')
    .insert([{ titel, monat: jahr+'-01', status, end_at: end, erstellt_von: Auth.id() }])
    .select('id').single();
  if (kErr) { toast('Fehler: ' + kErr.message, 'danger'); return; }
  const kandidaten = [
    ...gewaehlte.map((cb,i) => ({
      campaign_id: kampagne.id, name: cb.dataset.name,
      sportart: cb.dataset.sport, erfolg: cb.dataset.erfolg,
      bild_url: cb.dataset.bild||null, reihenfolge: i+1, erstellt_von: Auth.id(),
    })),
    ...manuell.map((m,i) => ({
      campaign_id: kampagne.id, name: m.name,
      sportart: m.sportart, erfolg: m.erfolg,
      bild_url: null, reihenfolge: gewaehlte.length+i+1, erstellt_von: Auth.id(),
    })),
  ];
  const { error: cErr } = await Backend.client.from('voting_candidates').insert(kandidaten);
  if (cErr) { toast('Fehler: ' + cErr.message, 'danger'); return; }
  document.querySelector('.modal-overlay')?.remove();
  toast('✅ Jahreswahl "'+titel+'" mit '+kandidaten.length+' Kandidaten erstellt!', 'success');
  navigateTo('sportler-des-monats');
}

function zeigeVotingErstellen() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  const heute = new Date().toISOString().slice(0,16);
  const inEinerWoche = new Date(Date.now()+7*24*60*60*1000).toISOString().slice(0,16);

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🏆 Neue Abstimmung erstellen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="form-group mb-3">
        <label>Titel <span class="required">*</span></label>
        <input type="text" id="v-titel" value="Sportler/in des Monats ${new Date().toLocaleDateString('de-DE',{month:'long',year:'numeric'})}"
          style="width:100%">
      </div>
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label>Start</label>
          <input type="datetime-local" id="v-start" value="${heute}" style="width:100%">
        </div>
        <div class="form-group">
          <label>Ende</label>
          <input type="datetime-local" id="v-end" value="${inEinerWoche}" style="width:100%">
        </div>
      </div>
      <div class="form-group mb-4">
        <label>Beschreibung (optional)</label>
        <textarea id="v-beschreibung" rows="2" style="width:100%" placeholder="z.B. Wähle deinen Favoriten für November 2026"></textarea>
      </div>

      <h3 style="margin-bottom:8px">👤 Kandidaten (max. 3)</h3>
      <div class="alert alert-info mb-3" style="display:flex;align-items:center;gap:12px">
        <span class="alert-icon">💡</span>
        <span>Kandidaten manuell eintragen oder aus freigegebenen Meldungen auswählen.</span>
        <button class="btn btn-outline btn-sm" style="white-space:nowrap;flex-shrink:0" onclick="zeigeVotingKandidatenAuswahl()">📋 Aus Meldungen wählen</button>
      </div>
      ${[1,2,3,4,5,6,7].map(i => `
        <div class="card mb-3" style="border:2px solid var(--slzb-border)">
          <div class="card-body">
            <div style="font-weight:700;margin-bottom:10px;color:var(--slzb-primary)">Kandidat ${i}</div>
            <div class="form-row cols-2">
              <div class="form-group">
                <label>Name ${i===1?'<span class="required">*</span>':''}</label>
                <input type="text" id="v-name-${i}" placeholder="z.B. Max Mustermann" style="width:100%">
              </div>
              <div class="form-group">
                <label>Sportart</label>
                <input type="text" id="v-sport-${i}" placeholder="z.B. Judo" style="width:100%">
              </div>
              <div class="form-group" style="grid-column:1/-1">
                <label>Erfolg <span class="text-muted text-xs">(kurz, max. 100 Zeichen)</span></label>
                <input type="text" id="v-erfolg-${i}" placeholder="z.B. 🥇 1. Platz Berliner Meisterschaft" style="width:100%" maxlength="100">
              </div>
              <div class="form-group">
                <label>Klasse</label>
                <input type="text" id="v-klasse-${i}" placeholder="z.B. 10a" style="width:100%">
              </div>
              <div class="form-group">
                <label>Foto <span class="text-muted text-xs">(optional)</span></label>
                <input type="file" id="v-bild-${i}" accept="image/jpeg,image/png,image/webp"
                  style="width:100%;background:#f8f9fa;border:1px solid var(--slzb-border);border-radius:6px;padding:6px">
                <div id="v-bild-preview-${i}" style="margin-top:6px;display:none">
                  <img id="v-bild-img-${i}" style="max-height:80px;border-radius:6px;object-fit:cover">
                </div>
              </div>
            </div>
          </div>
        </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-outline" onclick="speichereVoting('entwurf')">💾 Als Entwurf</button>
      <button class="btn btn-primary" onclick="speichereVoting('aktiv')">▶️ Sofort aktivieren</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Bild-Vorschau für alle 7 Kandidaten
  [1,2,3,4,5,6,7].forEach(i => {
    const input = document.getElementById(`v-bild-${i}`);
    if (!input) return;
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        const preview = document.getElementById(`v-bild-preview-${i}`);
        const img = document.getElementById(`v-bild-img-${i}`);
        if (preview && img) { img.src = e.target.result; preview.style.display = 'block'; }
      };
      reader.readAsDataURL(file);
    });
  });
}

async function speichereVoting(status) {
  const titel = document.getElementById('v-titel')?.value?.trim();
  const name1 = document.getElementById('v-name-1')?.value?.trim();
  if (!titel || !name1) { toast('Titel und mindestens Kandidat 1 sind Pflicht', 'warning'); return; }

  try {
    // Kampagne anlegen
    const { data: kampagne, error: kErr } = await Backend.client
      .from('voting_campaigns')
      .insert([{
        titel,
        monat: new Date().toISOString().slice(0,7),
        beschreibung: document.getElementById('v-beschreibung')?.value?.trim() || null,
        status,
        start_at: document.getElementById('v-start')?.value || null,
        end_at:   document.getElementById('v-end')?.value   || null,
        erstellt_von: Auth.id(),
      }])
      .select('id').single();
    if (kErr) throw new Error(kErr.message);

    // Kandidaten anlegen
    for (let i = 1; i <= 7; i++) {
      const name = document.getElementById(`v-name-${i}`)?.value?.trim();
      if (!name) continue;
      // Bild hochladen in öffentlichen Bucket (für vote.html ohne Login)
      let bildUrl = null;
      const bildInput = document.getElementById(`v-bild-${i}`);

      if (bildInput?.files?.[0]) {
        // Neues Bild hochgeladen
        try {
          const file = bildInput.files[0];
          const pfad = `voting/${kampagne.id}_${i}_${Date.now()}.${file.name.split('.').pop()}`;
          const { error: upErr } = await Backend.client.storage
            .from('achievement-media')
            .upload(pfad, file, { contentType: file.type, upsert: true });
          if (!upErr) {
            const { data: urlData } = Backend.client.storage.from('achievement-media').getPublicUrl(pfad);
            bildUrl = urlData?.publicUrl || null;
          } else { console.warn('Bild-Upload:', upErr.message); }
        } catch(imgErr) { console.warn('Bild-Upload:', imgErr.message); }
      } else if (bildInput?.dataset?.storagePath) {
        // Bild aus Meldung: Signed URL (achievement-media ist privat)
        const sp = bildInput.dataset.storagePath;
        const bucket = bildInput.dataset.storageBucket || 'achievement-media';
        if (bucket === 'achievement-media') {
          // Privater Bucket → Signed URL mit langer Gültigkeit (1 Jahr)
          const { data: signedData } = await Backend.client.storage
            .from(bucket).createSignedUrl(sp, 365 * 24 * 3600);
          bildUrl = signedData?.signedUrl || null;
        } else {
          // Öffentlicher Bucket (poster-exports) → Public URL
          const { data: pubData } = Backend.client.storage.from(bucket).getPublicUrl(sp);
          bildUrl = pubData?.publicUrl || null;
        }
      } else if (bildInput?.dataset?.vorhandeneUrl) {
        bildUrl = bildInput.dataset.vorhandeneUrl;
      }
      // storage_path für spätere Signed URL Generierung
      const storagePath = bildInput?.dataset?.storagePath || null;
      const storageBucket = bildInput?.dataset?.storageBucket || 'achievement-media';
      const { error: insErr } = await Backend.client.from('voting_candidates').insert([{
        campaign_id: kampagne.id,
        name,
        sportart: document.getElementById(`v-sport-${i}`)?.value?.trim() || null,
        erfolg:   document.getElementById(`v-erfolg-${i}`)?.value?.trim() || '',
        klasse:   document.getElementById(`v-klasse-${i}`)?.value?.trim() || null,
        bild_url: bildUrl,
        storage_path: storagePath,
        storage_bucket: storageBucket,
        reihenfolge: i,
      }]);
      if (insErr) throw new Error(`Kandidat ${i}: ${insErr.message}`);
    }

    document.querySelector('.modal-overlay')?.remove();
    toast(`✅ Abstimmung ${status==='aktiv'?'gestartet':'gespeichert'}!`, 'success');
    navigateTo('voting');
  } catch(e) {
    toast('Fehler: ' + e.message, 'danger');
  }
}

// ── Abstimmungsseite (für SuS) ────────────────────────────────
async function zeigeVotingAbstimmung(kampagneId) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.innerHTML = '<div class="modal-body" style="text-align:center;padding:40px"><div class="spinner"></div><p>Lade Abstimmung...</p></div>';
  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  try {
    const { data: k } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
    const { data: kandidaten } = await Backend.client.from('voting_candidates')
      .select('*').eq('campaign_id', kampagneId).order('reihenfolge');
    const { count: gesamtStimmen } = await Backend.client.from('voting_votes')
      .select('*', { count: 'exact', head: true }).eq('campaign_id', kampagneId);

    // Prüfe ob bereits abgestimmt
    const voterToken = getVoterToken();
    const { data: meineStimme } = await Backend.client.from('voting_votes')
      .select('candidate_id').eq('campaign_id', kampagneId).eq('voter_token', voterToken).maybeSingle();

    const istBeendet = k.status === 'beendet' || (k.end_at && new Date(k.end_at) < new Date());
    const zeigeErgebnis = istBeendet || k.ergebnis_sichtbar || meineStimme;

    // Entwurf: nur für Trainer gesperrt, Schüler/Mitarbeiter/Redaktion/Admin dürfen sehen
    const darfEntwurfSehen = ['schueler','mitarbeiter','redaktion','oea','admin'].includes(Auth.rolle());
    if (k.status === 'entwurf' && !darfEntwurfSehen) {
      modal.innerHTML = `<div class="modal-header" style="background:var(--slzb-primary);color:#fff">
        <h3 style="color:#fff;margin:0">🔒 Noch nicht aktiv</h3>
        <button class="btn btn-ghost btn-sm" style="color:#fff" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body"><div class="alert alert-warning">
        <span class="alert-icon">⚠️</span>
        <span>Diese Abstimmung ist noch ein Entwurf und noch nicht für alle sichtbar.</span>
      </div></div>`;
      return;
    }

    // Stimmen pro Kandidat laden wenn Ergebnis sichtbar
    let stimmenMap = {};
    if (zeigeErgebnis) {
      const { data: stimmen } = await Backend.client.from('voting_votes')
        .select('candidate_id').eq('campaign_id', kampagneId);
      (stimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0) + 1; });
    }

    const maxStimmen = Math.max(...Object.values(stimmenMap), 1);

    modal.innerHTML = `
      <div class="modal-header" style="background:var(--slzb-primary);color:#fff">
        <div>
          <h3 style="color:#fff;margin:0">🏆 ${esc(k.titel)}</h3>
          ${k.beschreibung ? `<p style="color:rgba(255,255,255,.8);font-size:.85rem;margin:4px 0 0">${esc(k.beschreibung)}</p>` : ''}
          ${k.end_at && !istBeendet ? `<p style="color:#E2001A;font-size:.8rem;margin:4px 0 0">⏰ Endet: ${fmtDT(k.end_at)}</p>` : ''}
          ${istBeendet ? '<p style="color:#C9A227;font-size:.8rem;margin:4px 0 0">✅ Abstimmung beendet</p>' : ''}
        </div>
        <button class="btn btn-ghost btn-sm" style="color:#fff" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body">
        ${meineStimme ? `<div class="alert alert-success mb-3"><span class="alert-icon">✅</span>
          <span>Du hast bereits abgestimmt. ${zeigeErgebnis ? 'Hier ist das aktuelle Ergebnis:' : 'Das Ergebnis wird nach Ende der Abstimmung bekannt gegeben.'}</span></div>` : ''}
        ${istBeendet ? `<div class="alert alert-info mb-3"><span class="alert-icon">🏆</span>
          <span>Die Abstimmung ist beendet. Insgesamt ${gesamtStimmen||0} Stimmen abgegeben.</span></div>` : ''}

        <div class="grid grid-3" style="gap:16px">
          ${(kandidaten||[]).map(k2 => {
            const stimmen = stimmenMap[k2.id] || 0;
            const prozent = gesamtStimmen ? Math.round(stimmen/gesamtStimmen*100) : 0;
            const istGewinner = zeigeErgebnis && stimmen === maxStimmen && stimmen > 0;
            const meineWahl = meineStimme?.candidate_id === k2.id;

            return `<div class="card" style="border:2px solid ${meineWahl?'var(--slzb-primary)':istGewinner&&zeigeErgebnis?'#C9A227':'var(--slzb-border)'};
              position:relative;overflow:hidden;transition:transform .2s"
              ${!meineStimme && !istBeendet ? `onclick="abstimmen('${kampagneId}','${k2.id}')" style="cursor:pointer"` : ''}>
              ${istGewinner && zeigeErgebnis ? '<div style="position:absolute;top:8px;right:8px;font-size:1.5rem">🏆</div>' : ''}
              ${meineWahl ? '<div style="position:absolute;top:8px;left:8px;background:var(--slzb-primary);color:#fff;font-size:.7rem;padding:2px 8px;border-radius:10px">Deine Wahl</div>' : ''}
              <div style="height:180px;background:#f0f4f8;overflow:hidden">
                ${k2.bild_url
                  ? `<img src="${esc(k2.bild_url)}" style="width:100%;height:100%;object-fit:contain;background:#f0f4f8" onerror="this.parentNode.innerHTML='<div style=\\'display:flex;align-items:center;justify-content:center;height:100%;font-size:3rem\\'>🏃</div>'">`
                  : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:3rem">🏃</div>'}
              </div>
              <div class="card-body">
                <div style="font-weight:700;font-size:1rem;margin-bottom:4px">${esc(k2.name)}</div>
                ${k2.sportart ? `<div style="font-size:.78rem;color:var(--slzb-primary);font-weight:600;margin-bottom:4px">${esc(k2.sportart)}${k2.klasse?' · '+esc(k2.klasse):''}</div>` : ''}
                <div style="font-size:.82rem;color:#444;margin-bottom:10px">${esc(k2.erfolg)}</div>
                ${zeigeErgebnis ? `
                  <div style="background:#f0f4f8;border-radius:6px;overflow:hidden;height:8px;margin-bottom:4px">
                    <div style="height:100%;background:${istGewinner?'#C9A227':'var(--slzb-primary)'};width:${prozent}%;transition:width 1s ease;border-radius:6px"></div>
                  </div>
                  <div style="font-size:.78rem;color:var(--slzb-muted)">${stimmen} Stimme${stimmen!==1?'n':''} (${prozent}%)</div>
                ` : (!meineStimme && !istBeendet ? `
                  <button class="btn btn-primary w-full btn-sm" onclick="abstimmen('${kampagneId}','${k2.id}')">
                    👍 Für ${esc(k2.name.split(' ')[0])} stimmen
                  </button>` : '')}
              </div>
            </div>`;
          }).join('')}
        </div>

        ${!meineStimme && !istBeendet ? `
          <p class="text-muted text-xs text-center mt-3">
            Du kannst einmal abstimmen. Die Abstimmung ist anonym.
          </p>` : ''}
      </div>`;

  } catch(e) {
    modal.innerHTML = `<div class="modal-body"><div class="alert alert-danger">${esc(e.message)}</div></div>`;
  }
}

// ── Abstimmen ─────────────────────────────────────────────────
async function abstimmen(kampagneId, kandidatId) {
  const voterToken = getVoterToken();
  try {
    const { error } = await Backend.client.from('voting_votes').insert([{
      campaign_id:  kampagneId,
      candidate_id: kandidatId,
      voter_token:  voterToken,
    }]);
    if (error) {
      if (error.code === '23505') { toast('Du hast bereits abgestimmt!', 'warning'); }
      else throw new Error(error.message);
      return;
    }
    toast('✅ Stimme abgegeben! Danke für deine Teilnahme.', 'success');
    // Modal neu laden mit Ergebnis
    document.querySelector('.modal-overlay')?.remove();
    setTimeout(() => zeigeVotingAbstimmung(kampagneId), 300);
  } catch(e) {
    toast('Fehler: ' + e.message, 'danger');
  }
}

// ── Ergebnis anzeigen (Admin) ─────────────────────────────────
async function zeigeVotingErgebnis(kampagneId) {
  const { data: k } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
  const { data: kandidaten } = await Backend.client.from('voting_candidates')
    .select('*').eq('campaign_id', kampagneId).order('reihenfolge');
  const { data: stimmen } = await Backend.client.from('voting_votes')
    .select('candidate_id, abgestimmt_am').eq('campaign_id', kampagneId);

  const stimmenMap = {};
  (stimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0) + 1; });
  const gesamt = stimmen?.length || 0;
  const sorted = [...(kandidaten||[])].sort((a,b) => (stimmenMap[b.id]||0) - (stimmenMap[a.id]||0));

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.style.maxWidth = '680px';

  const farben = ['#C9A227','#BFC8D2','#C2783A','#0B63CE','#00a040'];

  modal.innerHTML = `
    <div class="modal-header" style="background:var(--slzb-primary);color:#fff">
      <div>
        <h3 style="color:#fff;margin:0">📊 Ergebnis: ${esc(k.titel)}</h3>
        <p style="color:rgba(255,255,255,.7);font-size:.82rem;margin:4px 0 0">${gesamt} Stimmen abgegeben</p>
      </div>
      <button class="btn btn-ghost btn-sm" style="color:#fff" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">

      <!-- Balkendiagramm -->
      <div style="margin-bottom:24px">
        <canvas id="voting-chart" height="200"></canvas>
      </div>

      <!-- Detaillierte Ergebnisse -->
      <div style="margin-bottom:20px">
        ${sorted.map((k2, idx) => {
          const s = stimmenMap[k2.id] || 0;
          const pct = gesamt ? Math.round(s/gesamt*100) : 0;
          const medal = idx===0?'🥇':idx===1?'🥈':'🥉';
          return `<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;
            padding:12px;border-radius:10px;background:${idx===0?'rgba(201,162,39,0.1)':'var(--slzb-bg)'}">
            ${k2.bild_url?`<img src="${esc(k2.bild_url)}" style="width:48px;height:48px;border-radius:8px;object-fit:cover;flex-shrink:0">`
              :'<div style="width:48px;height:48px;border-radius:8px;background:#f0f4f8;display:flex;align-items:center;justify-content:center;font-size:1.5rem;flex-shrink:0">🏃</div>'}
            <div style="flex:1;min-width:0">
              <div style="font-weight:700">${medal} ${esc(k2.name)}</div>
              ${k2.sportart?`<div style="font-size:.78rem;color:var(--slzb-primary)">${esc(k2.sportart)}</div>`:''}
              <div style="background:#f0f4f8;border-radius:4px;height:8px;margin-top:6px;overflow:hidden">
                <div style="height:100%;border-radius:4px;width:${pct}%;background:${farben[idx]||'#888'};transition:width 1s ease"></div>
              </div>
              <div style="font-size:.75rem;color:var(--slzb-muted);margin-top:3px">${s} Stimme${s!==1?'n':''} · ${pct}%</div>
            </div>
          </div>`;
        }).join('')}
      </div>

      <!-- Aktionen -->
      <div class="flex gap-2" style="flex-wrap:wrap;border-top:1px solid var(--slzb-border);padding-top:16px">
        <button class="btn btn-outline btn-sm" onclick="toggleErgebnisSichtbar('${kampagneId}',${!k.ergebnis_sichtbar})">
          ${k.ergebnis_sichtbar ? '🔒 Ergebnis verbergen' : '👁️ Ergebnis veröffentlichen'}
        </button>
        <button class="btn btn-outline btn-sm" onclick="exportiereVotingCSV('${kampagneId}')">
          📥 CSV Export
        </button>
        <button class="btn btn-outline btn-sm" onclick="exportiereVotingPDF('${kampagneId}')">
          🖨️ PDF Export
        </button>
        ${sorted[0] ? `
          <button class="btn btn-primary btn-sm" onclick="zeigeVotingSiegerAusgaben('${sorted[0].id}','${kampagneId}')">
            🏆 Sieger-Ausgaben erstellen
          </button>` : ''}
      </div>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Chart.js Balkendiagramm
  setTimeout(() => {
    const canvas = document.getElementById('voting-chart');
    if (!canvas || !window.Chart) {
      // Chart.js laden
      const script = document.createElement('script');
      script.src = 'https://cdn.jsdelivr.net/npm/chart.js@3/dist/chart.min.js';
      script.onload = () => zeichneVotingChart(canvas, sorted, stimmenMap, gesamt, farben);
      document.head.appendChild(script);
    } else {
      zeichneVotingChart(canvas, sorted, stimmenMap, gesamt, farben);
    }
  }, 100);
}

function zeichneVotingChart(canvas, sorted, stimmenMap, gesamt, farben) {
  if (!canvas) return;
  new Chart(canvas, {
    type: 'bar',
    data: {
      labels: sorted.map(k => k.name),
      datasets: [{
        label: 'Stimmen',
        data: sorted.map(k => stimmenMap[k.id] || 0),
        backgroundColor: sorted.map((_, i) => farben[i] || '#888'),
        borderRadius: 6,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => {
              const pct = gesamt ? Math.round(ctx.raw/gesamt*100) : 0;
              return `${ctx.raw} Stimmen (${pct}%)`;
            }
          }
        }
      },
      scales: {
        y: { beginAtZero: true, ticks: { stepSize: 1 } }
      }
    }
  });
}

// CSV Export
async function exportiereVotingCSV(kampagneId) {
  const { data: k } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
  const { data: kandidaten } = await Backend.client.from('voting_candidates').select('*').eq('campaign_id', kampagneId);
  const { data: stimmen } = await Backend.client.from('voting_votes').select('candidate_id, abgestimmt_am').eq('campaign_id', kampagneId);

  const stimmenMap = {};
  (stimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0)+1; });
  const gesamt = stimmen?.length || 0;
  const sorted = [...(kandidaten||[])].sort((a,b) => (stimmenMap[b.id]||0)-(stimmenMap[a.id]||0));
  let csv = 'Abstimmung;' + k.titel + '\n';
  csv += 'Datum;' + new Date().toLocaleDateString('de-DE') + '\n';
  csv += 'Gesamt Stimmen;' + gesamt + '\n\n';
  csv += 'Platz;Name;Sportart;Stimmen;Prozent\n';
  sorted.forEach((k2, idx) => {
    const s = stimmenMap[k2.id] || 0;
    const pct = gesamt ? Math.round(s/gesamt*100) : 0;
    csv += `${idx+1};${k2.name};${k2.sportart||''};${s};${pct}%
`;
  });

  const blob = new Blob(['﻿'+csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `SLZB_Abstimmung_${k.monat}_Ergebnis.csv`;
  a.click();
  toast('📥 CSV heruntergeladen', 'success');
}

// PDF Export (via Canvas → PNG → jsPDF)
async function exportiereVotingPDF(kampagneId) {
  const { data: k } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
  const { data: kandidaten } = await Backend.client.from('voting_candidates').select('*').eq('campaign_id', kampagneId);
  const { data: stimmen } = await Backend.client.from('voting_votes').select('candidate_id').eq('campaign_id', kampagneId);

  const stimmenMap = {};
  (stimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0)+1; });
  const gesamt = stimmen?.length || 0;
  const sorted = [...(kandidaten||[])].sort((a,b) => (stimmenMap[b.id]||0)-(stimmenMap[a.id]||0));

  // Canvas-Ergebnis-Poster erstellen
  const canvas = document.createElement('canvas');
  canvas.width = 1587; canvas.height = 1123;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  // Hintergrund
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,1587,1123);
  ctx.fillStyle = '#003366'; ctx.fillRect(0,0,1587,120);

  // Logo
  if (_slzbLogo) {
    const r = _slzbLogo.width/_slzbLogo.height;
    ctx.drawImage(_slzbLogo, 60, 15, 90*r, 90);
  }

  // Titel
  ctx.fillStyle = '#fff'; ctx.font = 'bold 28px Montserrat, Arial';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', 200, 50);
  ctx.fillStyle = '#E2001A'; ctx.font = 'bold 20px Montserrat, Arial';
  ctx.fillText(`🏆 ${k.titel} · Ergebnis`, 200, 85);
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '14px Montserrat, Arial';
  ctx.textAlign = 'right';
  ctx.fillText(`${gesamt} Stimmen · ${new Date().toLocaleDateString('de-DE')}`, 1527, 60);

  // Balken
  const farben = ['#C9A227','#BFC8D2','#C2783A','#0B63CE'];
  const maxS = Math.max(...sorted.map(k2 => stimmenMap[k2.id]||0), 1);
  const barW = 1467; const barH = 120; const startY = 180;

  sorted.forEach((k2, idx) => {
    const s = stimmenMap[k2.id] || 0;
    const pct = gesamt ? Math.round(s/gesamt*100) : 0;
    const y = startY + idx * (barH + 20);
    const medal = idx===0?'🥇':idx===1?'🥈':'🥉';

    // Hintergrund
    ctx.fillStyle = idx===0?'rgba(201,162,39,0.1)':'#f8f9fa';
    ctx.fillRect(60, y, barW, barH);

    // Balken
    const fillW = Math.round(barW * s / maxS);
    ctx.fillStyle = farben[idx]||'#888';
    ctx.fillRect(60, y+barH-20, fillW, 20);

    // Text
    ctx.fillStyle = '#1B1C1F'; ctx.font = 'bold 22px Montserrat, Arial';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillText(`${medal} ${k2.name}`, 80, y+12);
    ctx.fillStyle = '#003366'; ctx.font = '16px Montserrat, Arial';
    ctx.fillText(k2.sportart||'', 80, y+42);
    ctx.fillStyle = '#333'; ctx.font = 'bold 32px Montserrat, Arial';
    ctx.textAlign = 'right';
    ctx.fillText(`${s} Stimmen (${pct}%)`, 1520, y+12);
  });

  // Footer
  ctx.fillStyle = '#f0f0f0'; ctx.fillRect(0, 1063, 1587, 60);
  ctx.fillStyle = '#003366'; ctx.fillRect(0, 1063, 1587, 3);
  ctx.fillStyle = '#333'; ctx.font = '14px Montserrat, Arial';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin · #SLZBerlin', 793, 1093);

  // Download
  const a = document.createElement('a');
  a.download = `SLZB_Abstimmung_${k.monat}_Ergebnis.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
  toast('🖨️ Ergebnis-Grafik heruntergeladen', 'success');
}

// Sieger-Ausgaben (A3, Bildschirm, Social)
async function zeigeVotingSiegerAusgaben(kandidatId, kampagneId) {
  const { data: k2 } = await Backend.client.from('voting_candidates').select('*').eq('id', kandidatId).single();
  const { data: kamp } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
  const { data: stimmen } = await Backend.client.from('voting_votes').select('candidate_id').eq('campaign_id', kampagneId);
  const stimmenMap = {};
  (stimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0)+1; });
  const gesamt = stimmen?.length || 0;
  const siegerStimmen = stimmenMap[kandidatId] || 0;
  const pct = gesamt ? Math.round(siegerStimmen/gesamt*100) : 0;

  // Fake-Erfolg-Objekt für Poster-Funktionen
  const fakeErfolg = {
    id: kandidatId,
    titel: `${kamp.titel} – Sieger/in`,
    sportartText: k2.sportart || '',
    wettbewerbText: kamp.titel,
    beteiligte: [{ anzeigename: k2.name }],
    bilder: k2.bild_url ? [{ signedUrl: k2.bild_url }] : [],
    datum: new Date().toISOString().slice(0,10),
    kurzinfo: `${siegerStimmen} Stimmen · ${pct}% · ${gesamt} Stimmen gesamt`,
    platzierung: 1,
    medaille: 'Gold',
    ebene: 'Schulebene',
  };

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `
    <div class="modal-header"><h3>🏆 Sieger-Ausgaben: ${esc(k2.name)}</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <p class="text-muted mb-3">Erstelle Ausgaben für den Sieger der Abstimmung.</p>
      <!-- Sieger-Info -->
      <div style="background:linear-gradient(135deg,rgba(201,162,39,.15),rgba(201,162,39,.05));border:1px solid rgba(201,162,39,.3);border-radius:10px;padding:14px;margin-bottom:16px;display:flex;align-items:center;gap:14px">
        ${k2.bild_url ? `<img src="${esc(k2.bild_url)}" style="width:60px;height:60px;border-radius:50%;object-fit:cover;border:2px solid #C9A227">` : '<div style="width:60px;height:60px;border-radius:50%;background:#C9A227;display:flex;align-items:center;justify-content:center;font-size:1.8rem">🏆</div>'}
        <div>
          <div style="font-weight:800;font-size:1.1rem">${esc(k2.name)}</div>
          <div style="font-size:.82rem;color:var(--slzb-text-muted)">${esc(k2.sportart||'')}${k2.klasse?' · '+esc(k2.klasse):''}</div>
          <div style="font-size:.78rem;color:#C9A227;font-weight:700;margin-top:3px">🥇 ${siegerStimmen} Stimmen (${pct}%) von ${gesamt} gesamt</div>
        </div>
      </div>

      <!-- Ausgaben-Optionen -->
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:12px">
        <button class="btn btn-outline" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();zeigeVotingSiegerPoster('a3')">
          <span style="font-size:1.3rem">📄</span><span style="font-size:.8rem">A3-Aushang</span>
        </button>
        <button class="btn btn-outline" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();zeigeVotingSiegerPoster('social')">
          <span style="font-size:1.3rem">📱</span><span style="font-size:.8rem">Social Media</span>
        </button>
        <button class="btn btn-outline" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();zeigeVotingSiegerPoster('bildschirm')">
          <span style="font-size:1.3rem">🖥️</span><span style="font-size:.8rem">Bildschirm</span>
        </button>
        <button class="btn btn-primary" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();erstelleVotingSiegerMeldung('${kandidatId}','${kampagneId}')">
          <span style="font-size:1.3rem">📋</span><span style="font-size:.8rem">Als Meldung speichern</span>
        </button>
      </div>
      <div style="font-size:.75rem;color:var(--slzb-text-muted);text-align:center">
        „Als Meldung speichern" erstellt einen Eintrag in der Redaktionsübersicht
      </div>
    </div>`;

  // Sieger-Daten für Poster-Funktionen vorbereiten
  window._votingSieger = fakeErfolg;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

// Voting-Sieger als echte Meldung in der Datenbank speichern
async function erstelleVotingSiegerMeldung(kandidatId, kampagneId) {
  try {
    const { data: k } = await Backend.client.from('voting_candidates').select('*').eq('id', kandidatId).single();
    const { data: kamp } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
    const { data: stimmen } = await Backend.client.from('voting_votes').select('candidate_id').eq('campaign_id', kampagneId);
    const stimmenMap = {};
    (stimmen||[]).forEach(s => { stimmenMap[s.candidate_id] = (stimmenMap[s.candidate_id]||0)+1; });
    const gesamt = stimmen?.length || 0;
    const siegerStimmen = stimmenMap[kandidatId] || 0;
    const pct = gesamt ? Math.round(siegerStimmen/gesamt*100) : 0;

    const monatNamen = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
    const jetzt = new Date();
    const monatLabel = kamp.monat
      ? `${monatNamen[parseInt(kamp.monat.split('-')[1])-1]} ${kamp.monat.split('-')[0]}`
      : `${monatNamen[jetzt.getMonth()]} ${jetzt.getFullYear()}`;

    const titel = `${esc(k.name)} – Sportler/in des Monats ${monatLabel}`;
        const kurzinfo = k.name + ' wurde mit ' + siegerStimmen + ' Stimmen (' + pct + '% von ' + gesamt + ' Stimmen) zur/zum Sportler/in des Monats ' + monatLabel + ' gewählt.' + (k.erfolg ? '\n\nErfolg: ' + k.erfolg : '');

    const beteiligte = [{ schuelerId: null, anzeigename: k.name, rolle: 'Athlet', einwilligungsstatus: 'Nicht geprüft' }];

    const result = await DB.erstelleErfolg({
      titel,
      sportartText: k.sportart || '',
      sportartId: null,
      wettbewerbText: kamp.titel,
      wettbewerbId: null,
      datum: jetzt.toISOString().slice(0,10),
      ort: '',
      ebene: 'Schulebene',
      platzierung: 1,
      medaille: 'Gold',
      ergebnisText: `${siegerStimmen} Stimmen · ${pct}%`,
      kurzinfo,
      quelleUrl: '',
      videoUrl: null,
      meldungsart: 'Einzelerfolg',
    }, beteiligte);

    if (!result.ok) throw new Error(result.fehler || 'Unbekannter Fehler');

    // Bild aus Voting übernehmen wenn vorhanden
    if (k.bild_url) {
      await Backend.client.from('achievement_media').insert([{
        achievement_id: result.id,
        storage_path: k.storage_path || k.bild_url,
        original_name: 'voting_bild.jpg',
        mime_type: 'image/jpeg',
        creator: 'SLZB-Abstimmung',
        source: 'Sportler-des-Monats-Wahl',
        uploaded_by: Auth.id(),
        created_at: new Date().toISOString(),
      }]).catch(() => {}); // Fehler ignorieren wenn kein storage_path
    }

    toast(`✅ Meldung "${titel}" erstellt (${result.nr})`, 'success');
    APP._erfolgeCache = null; // Cache leeren
    navigateTo('erfolg-detail', { currentErfolgId: result.id });
  } catch(e) {
    toast('Fehler: ' + e.message, 'danger');
  }
}


// ── Hilfsfunktionen ───────────────────────────────────────────
function getVoterToken() {
  let token = localStorage.getItem('slzb_voter_token');
  if (!token) {
    token = 'v_' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    localStorage.setItem('slzb_voter_token', token);
  }
  return token;
}

async function toggleVotingStatus(kampagneId, aktuellerStatus) {
  const neuerStatus = aktuellerStatus === 'aktiv' ? 'beendet' : 'aktiv';
  if (!confirm(`Abstimmung ${neuerStatus === 'aktiv' ? 'aktivieren' : 'beenden'}?`)) return;

  // Beim Aktivieren: andere aktive Abstimmungen automatisch beenden
  if (neuerStatus === 'aktiv') {
    const { data: aktive } = await Backend.client
      .from('voting_campaigns')
      .select('id,titel')
      .eq('status', 'aktiv')
      .neq('id', kampagneId);
    if (aktive?.length) {
      const namen = aktive.map(k => `"${k.titel}"`).join(', ');
      if (!confirm(`⚠️ Folgende Abstimmungen werden automatisch beendet:\n${namen}\n\nTrotzdem aktivieren?`)) return;
      await Backend.client.from('voting_campaigns')
        .update({ status: 'beendet' })
        .eq('status', 'aktiv')
        .neq('id', kampagneId);
    }
  }

  await Backend.client.from('voting_campaigns').update({ status: neuerStatus }).eq('id', kampagneId);
  toast(`Abstimmung ${neuerStatus === 'aktiv' ? 'gestartet' : 'beendet'}`, 'success');
  navigateTo('voting');
}

async function toggleErgebnisSichtbar(kampagneId, sichtbar) {
  await Backend.client.from('voting_campaigns').update({ ergebnis_sichtbar: sichtbar }).eq('id', kampagneId);
  toast(sichtbar ? '👁️ Ergebnis ist jetzt öffentlich sichtbar' : '🔒 Ergebnis verborgen', 'success');
  document.querySelector('.modal-overlay')?.remove();
}

// Sieger-Poster aus Voting-Kandidat erstellen
async function zeigeNachwuchsSiegerPosterFuerVoting(kandidatId) {
  const { data: k } = await Backend.client.from('voting_candidates').select('*').eq('id', kandidatId).single();
  if (!k) return;
  // Nachwuchssportler-Sieger-Poster mit Kandidaten-Daten
  const fakeErfolg = {
    id: kandidatId,
    titel: k.name,
    sportartText: k.sportart || '',
    beteiligte: [{ anzeigename: k.name }],
    bilder: k.bild_url ? [{ signedUrl: k.bild_url }] : [],
    datum: new Date().toISOString().slice(0,10),
    kurzinfo: k.erfolg,
  };
  // Öffne Nachwuchswahl-Sieger-Modal
  window._nwSiegerKandidat = fakeErfolg;
  zeigeNachwuchswahlModal();
}

// ══════════════════════════════════════════════════════════════
// VOTING: Kandidaten aus Meldungen auswählen
// ══════════════════════════════════════════════════════════════
async function zeigeVotingKandidatenAuswahl() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.style.zIndex = '10000'; // Über dem Erstellen-Modal
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.innerHTML = '<div class="modal-body" style="text-align:center;padding:40px"><div class="spinner"></div><p>Lade Meldungen...</p></div>';
  overlay.appendChild(modal);
  // Kein Schließen bei Klick auf Overlay (verhindert versehentliches Schließen)
  document.body.appendChild(overlay);

  try {
    // Freigegebene Meldungen der letzten 90 Tage laden
    const seit = new Date(Date.now() - 90*24*60*60*1000).toISOString();
    const { data: meldungen } = await Backend.client
      .from('achievements')
      .select('id, title, sport_id, placement, medal, event_date, reporter_name, deleted_at')
      .in('status', ['Freigegeben', 'Veröffentlicht'])
      .gte('event_date', seit.slice(0,10))
      .is('deleted_at', null)
      .order('event_date', { ascending: false })
      .limit(50);

    // Beteiligte laden
    const ids = (meldungen||[]).map(m => m.id);
    const { data: beteiligte } = ids.length ? await Backend.client
      .from('achievement_participants')
      .select('achievement_id, participant_role')
      .in('achievement_id', ids) : { data: [] };

    const betMap = {};
    (beteiligte||[]).forEach(b => {
      if (!betMap[b.achievement_id]) betMap[b.achievement_id] = [];
      if (b.participant_role && b.participant_role !== 'Athlet') betMap[b.achievement_id].push(b.participant_role);
    });

    // Bilder laden
    const { data: medien } = ids.length ? await Backend.client
      .from('achievement_media')
      .select('achievement_id, storage_path')
      .in('achievement_id', ids)
      .limit(ids.length) : { data: [] };

    const medienMap = {};
    const storagePathMap = {};
    for (const m of (medien||[])) {
      if (!medienMap[m.achievement_id] && m.storage_path) {
        // achievement-media ist privat → Signed URL (1 Jahr gültig)
        const { data: signedData } = await Backend.client.storage
          .from('achievement-media').createSignedUrl(m.storage_path, 365 * 24 * 3600);
        medienMap[m.achievement_id] = signedData?.signedUrl || null;
        storagePathMap[m.achievement_id] = m.storage_path;
      }
    }

    // Ausgewählte Kandidaten tracken
    window._votingAuswahl = [];

    const medailleText = (m) => ({Gold:'🥇',Silber:'🥈',Bronze:'🥉'}[m]||'');
    const platzText = (p) => p ? `${p}. Platz` : '';

    modal.innerHTML = `
      <div class="modal-header">
        <div>
          <h3>📋 Kandidaten aus Meldungen wählen</h3>
          <p style="font-size:.82rem;color:var(--slzb-muted);margin:4px 0 0">Wähle bis zu 3 Kandidaten aus freigegebenen Meldungen der letzten 90 Tage.</p>
        </div>
        <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body">
        <div id="voting-auswahl-zaehler" style="background:var(--slzb-primary);color:#fff;padding:8px 16px;border-radius:8px;margin-bottom:12px;font-weight:700">
          0 von 3 ausgewählt
        </div>
        ${!meldungen?.length ? '<div class="alert alert-warning">Keine freigegebenen Meldungen der letzten 90 Tage gefunden.</div>' :
        `<div style="display:flex;flex-direction:column;gap:8px">
          ${meldungen.map(m => {
            const athleten = betMap[m.id]?.join(', ') || '–';
            const sport = SLZB_DB.getSportart(m.sport_id)?.name || '';
            const erfolg = [medailleText(m.medal), platzText(m.placement)].filter(Boolean).join(' ') || 'Teilnahme';
            const bildUrl = medienMap[m.id] || null;
            const datum = m.event_date ? new Date(m.event_date).toLocaleDateString('de-DE',{day:'2-digit',month:'short',year:'numeric'}) : '';

            return `<div class="card voting-kandidat-card" id="vk-${m.id}"
              style="cursor:pointer;border:2px solid var(--slzb-border);transition:all .15s"
              onclick="toggleVotingKandidat('${m.id}','${esc(athleten)}','${esc(sport)}','${esc(m.title||'')}','${esc(erfolg)}','${esc(bildUrl||'')}')">
              <div class="card-body" style="display:flex;align-items:center;gap:12px;padding:12px">
                <div style="width:48px;height:48px;border-radius:8px;overflow:hidden;flex-shrink:0;background:#f0f4f8">
                  ${bildUrl
                    ? `<img src="${esc(bildUrl)}" style="width:100%;height:100%;object-fit:cover">`
                    : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:1.5rem">🏃</div>'}
                </div>
                <div style="flex:1;min-width:0">
                  <div style="font-weight:700;font-size:.9rem">${esc(athleten)}</div>
                  <div style="font-size:.78rem;color:var(--slzb-primary)">${esc(sport)}${datum?' · '+datum:''}</div>
                  <div style="font-size:.78rem;color:#444">${esc(m.title||'')} – ${erfolg}</div>
                </div>
                <div id="vk-check-${m.id}" style="width:24px;height:24px;border-radius:50%;border:2px solid var(--slzb-border);flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:.8rem"></div>
              </div>
            </div>`;
          }).join('')}
        </div>`}
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
        <button class="btn btn-primary" onclick="uebernehmeVotingKandidaten()">✅ Auswahl übernehmen</button>
      </div>`;

  } catch(e) {
    modal.innerHTML = `<div class="modal-body"><div class="alert alert-danger">${esc(e.message)}</div></div>`;
  }
}

function toggleVotingKandidat(id, name, sport, titel, erfolg, bildUrl, storagePath, storageBucket) {
  const auswahl = window._votingAuswahl || [];
  const idx = auswahl.findIndex(k => k.id === id);
  const card = document.getElementById(`vk-${id}`);
  const check = document.getElementById(`vk-check-${id}`);

  if (idx >= 0) {
    // Abwählen
    auswahl.splice(idx, 1);
    if (card) card.style.borderColor = 'var(--slzb-border)';
    if (check) { check.textContent = ''; check.style.background = ''; check.style.borderColor = 'var(--slzb-border)'; }
  } else {
    if (auswahl.length >= 7) { toast('Maximal 7 Kandidaten auswählbar', 'warning'); return; }
    auswahl.push({ id, name, sport, titel, erfolg, bildUrl, storagePath, storageBucket });
    if (card) card.style.borderColor = 'var(--slzb-primary)';
    if (check) { check.textContent = '✓'; check.style.background = 'var(--slzb-primary)'; check.style.color = '#fff'; check.style.borderColor = 'var(--slzb-primary)'; }
  }

  window._votingAuswahl = auswahl;
  const zaehler = document.getElementById('voting-auswahl-zaehler');
  if (zaehler) zaehler.textContent = `${auswahl.length} von 7 ausgewählt`;
}

function uebernehmeVotingKandidaten() {
  const auswahl = window._votingAuswahl || [];
  if (!auswahl.length) { toast('Bitte mindestens einen Kandidaten auswählen', 'warning'); return; }

  // Debug: Prüfe ob Felder vorhanden sind
  const testEl = document.getElementById('v-name-1');
  console.log('[Voting] v-name-1 vorhanden:', !!testEl, 'Auswahl:', auswahl.length);
  if (!testEl) {
    toast('❌ Erstellen-Modal nicht gefunden – bitte neu öffnen', 'danger');
    return;
  }

  auswahl.forEach((k, i) => {
    const nr = i + 1;
    const nameEl   = document.getElementById(`v-name-${nr}`);
    const sportEl  = document.getElementById(`v-sport-${nr}`);
    const erfolgEl = document.getElementById(`v-erfolg-${nr}`);
    // Bild-URL in ein verstecktes Feld schreiben (wird beim Speichern genutzt)
    const bildEl   = document.getElementById(`v-bild-${nr}`);

    if (nameEl)   nameEl.value   = k.name !== '–' ? k.name : '';
    if (sportEl)  sportEl.value  = k.sport || '';
    if (erfolgEl) erfolgEl.value = k.titel ? `${k.titel} – ${k.erfolg}` : k.erfolg;

    // Bild-URL als data-Attribut speichern (da input[type=file] keine URL akzeptiert)
    if (bildEl && k.bildUrl) {
      bildEl.dataset.vorhandeneUrl = k.bildUrl;
      // storage_path für direkte Signed URL Generierung
      if (k.storagePath) {
        bildEl.dataset.storagePath = k.storagePath;
        bildEl.dataset.storageBucket = k.storageBucket || 'achievement-media';
      }
      // Vorschau anzeigen
      const preview = document.getElementById(`v-bild-preview-${nr}`);
      const img = document.getElementById(`v-bild-img-${nr}`);
      if (preview && img) { img.src = k.bildUrl; preview.style.display = 'block'; }
    }
  });

  // Nur das Auswahl-Modal entfernen (nicht das Erstellen-Modal)
  const alleOverlays = document.querySelectorAll('.modal-overlay');
  alleOverlays.forEach(o => { if (o.style.zIndex === '10000') o.remove(); });
  toast(`✅ ${auswahl.length} Kandidaten übernommen`, 'success');
}

// ── Voting: Link & QR-Code anzeigen ──────────────────────────
function zeigeVotingLink(kampagneId) {
  const BASE = 'https://pfeiffse.github.io/slzb-erfolge/slzb-v3/vote.html';
  const link = `${BASE}?id=${kampagneId}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(link)}&bgcolor=003366&color=ffffff&margin=10`;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '420px';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>🔗 Abstimmungslink teilen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body" style="text-align:center">
      <p class="text-muted text-sm mb-3">Teile diesen Link mit den Schülern – kein Login nötig!</p>

      <!-- QR-Code -->
      <div style="background:#003366;padding:16px;border-radius:12px;display:inline-block;margin-bottom:16px">
        <img src="${qrUrl}" alt="QR-Code" style="width:200px;height:200px;display:block;border-radius:8px">
      </div>

      <!-- Link -->
      <div style="background:#f8f9fa;border:1px solid #dee2e6;border-radius:8px;padding:10px 14px;margin-bottom:16px;word-break:break-all;font-size:.8rem;text-align:left;font-family:monospace">
        ${link}
      </div>

      <div class="flex gap-2" style="justify-content:center;flex-wrap:wrap">
        <button class="btn btn-primary btn-sm" onclick="navigator.clipboard.writeText('${link}').then(()=>toast('✅ Link kopiert!','success'))">
          📋 Link kopieren
        </button>
        <a href="${link}" target="_blank" class="btn btn-outline btn-sm">
          🔗 Link öffnen
        </a>
        <button class="btn btn-ghost btn-sm" onclick="
          const a=document.createElement('a');
          a.href='${qrUrl.replace('200x200','400x400')}';
          a.download='SLZB-Abstimmung-QR.png';
          a.click()">
          ⬇️ QR herunterladen
        </button>
      </div>

      <p class="text-muted text-xs mt-3">
        💡 QR-Code ausdrucken und aushängen – Schüler scannen und stimmen direkt ab.
      </p>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

// ── Voting-Kampagne löschen ───────────────────────────────────

// ── Abstimmung bearbeiten ─────────────────────────────────────
async function bearbeiteVotingKampagne(kampagneId) {
  // Cache-Buster: Supabase-Client neu initialisieren um gecachte Daten zu vermeiden
  const { data: k } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
  const { data: kandidatenRaw } = await Backend.client.from('voting_candidates')
    .select('*').eq('campaign_id', kampagneId).order('reihenfolge');

  // Bilder: Signed URL für poster-exports, Public URL für achievement-media
  const kandidaten = await Promise.all((kandidatenRaw||[]).map(async k2 => {
    const bucket = k2.storage_bucket || 'achievement-media';
    const sp = k2.storage_path;
    if (sp) {
      if (bucket === 'poster-exports') {
        // poster-exports ist privat → Signed URL
        const { data: sd } = await Backend.client.storage.from(bucket).createSignedUrl(sp, 3600);
        if (sd?.signedUrl) return { ...k2, bild_url: sd.signedUrl };
      } else {
        // achievement-media ist öffentlich → Public URL
        const { data: pubData } = Backend.client.storage.from(bucket).getPublicUrl(sp);
        if (pubData?.publicUrl) return { ...k2, bild_url: pubData.publicUrl };
      }
    }
    if (!sp && k2.bild_url) {
      const parts = k2.bild_url.split('/object/');
      if (parts.length > 1) {
        const rest = parts[1].replace(/^(sign|public)\//, '');
        const bucketEnd = rest.indexOf('/');
        if (bucketEnd > 0) {
          const exBucket = rest.slice(0, bucketEnd);
          const exPath = rest.slice(bucketEnd+1).split('?')[0];
          if (exBucket === 'poster-exports') {
            const { data: sd } = await Backend.client.storage.from(exBucket).createSignedUrl(exPath, 3600);
            if (sd?.signedUrl) return { ...k2, bild_url: sd.signedUrl, storage_path: exPath, storage_bucket: exBucket };
          } else {
            const { data: pubData } = Backend.client.storage.from(exBucket).getPublicUrl(exPath);
            if (pubData?.publicUrl) return { ...k2, bild_url: pubData.publicUrl, storage_path: exPath, storage_bucket: exBucket };
          }
        }
      }
    }
    return k2;
  }));

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '700px';

  const startVal = k.start_at ? k.start_at.slice(0,16) : '';
  const endVal   = k.end_at   ? k.end_at.slice(0,16)   : '';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>✏️ Abstimmung bearbeiten</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="form-group mb-3">
        <label style="font-weight:600">Titel <span class="required">*</span></label>
        <input type="text" id="ve-titel" value="${esc(k.titel||'')}" style="width:100%">
      </div>
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="font-weight:600">Start</label>
          <input type="datetime-local" id="ve-start" value="${startVal}" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Ende</label>
          <input type="datetime-local" id="ve-end" value="${endVal}" style="width:100%">
        </div>
      </div>
      <div style="font-weight:600;margin-bottom:8px">Kandidaten:</div>
      ${kandidaten.map((k2,i) => `
        <div class="card mb-2" style="border:1px solid var(--slzb-border)">
          <div class="card-body" style="padding:10px">
            <div style="font-weight:700;color:var(--slzb-primary);margin-bottom:8px">Kandidat ${i+1}</div>
            <div class="form-row cols-2">
              <div class="form-group">
                <label style="font-size:.8rem">Name</label>
                <input type="text" id="ve-name-${k2.id}" value="${esc(k2.name||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group">
                <label style="font-size:.8rem">Sportart</label>
                <input type="text" id="ve-sport-${k2.id}" value="${esc(k2.sportart||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group" style="grid-column:1/-1">
                <label style="font-size:.8rem">Erfolg</label>
                <input type="text" id="ve-erfolg-${k2.id}" value="${esc(k2.erfolg||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group">
                <label style="font-size:.8rem">Klasse</label>
                <input type="text" id="ve-klasse-${k2.id}" value="${esc(k2.klasse||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group">
                <label style="font-size:.8rem">Bild</label>
                ${k2.bild_url ? `<div style="margin-bottom:6px"><img src="${esc(k2.bild_url)}" style="max-height:60px;border-radius:6px;object-fit:cover"></div>` : ''}
                <input type="file" id="ve-bild-${k2.id}" accept="image/jpeg,image/png,image/webp"
                  style="width:100%;font-size:.8rem">
                <div style="font-size:.7rem;color:#888;margin-top:2px">Neues Bild hochladen um bestehendes zu ersetzen</div>
              </div>
            </div>
          </div>
        </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class=\"btn btn-primary\" onclick=\"speichereVotingBearbeitung('${kampagneId}')\">💾 Speichern</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
  // IDs für speichereVotingBearbeitung merken
  window._veKandidatenIds = kandidaten.map(k2 => k2.id);
}

async function speichereVotingBearbeitung(kampagneId) {
  const ids = Array.isArray(window._veKandidatenIds) ? window._veKandidatenIds : [];
  const titelEl = document.getElementById('ve-titel');
  const titel = titelEl?.value?.trim();
  if (!titel) { toast('Titel darf nicht leer sein', 'warning'); return; }

  // Kampagne aktualisieren
  const { error: kErr } = await Backend.client.from('voting_campaigns').update({
    titel,
    start_at: document.getElementById('ve-start')?.value || null,
    end_at:   document.getElementById('ve-end')?.value   || null,
  }).eq('id', kampagneId);
  if (kErr) { toast('Fehler beim Speichern: ' + kErr.message, 'danger'); return; }

  // Kandidaten aktualisieren
  for (const kid of ids) {
    const name   = document.getElementById('ve-name-'+kid)?.value?.trim() || '';
    const sport  = document.getElementById('ve-sport-'+kid)?.value?.trim() || '';
    const erfolg = document.getElementById('ve-erfolg-'+kid)?.value?.trim() || '';
    const klasse = document.getElementById('ve-klasse-'+kid)?.value?.trim() || '';
    const bildInput = document.getElementById('ve-bild-'+kid);
    if (!name) continue;

    const updateData = { name, sportart: sport, erfolg, klasse };

    // Neues Bild hochladen wenn vorhanden
    if (bildInput?.files?.[0]) {
      const file = bildInput.files[0];
      const pfad = 'voting/'+kampagneId+'_'+kid+'_'+Date.now()+'.'+file.name.split('.').pop();
      const { error: upErr } = await Backend.client.storage
        .from('achievement-media').upload(pfad, file, { contentType: file.type, upsert: true });
      if (!upErr) {
        const { data: urlData } = Backend.client.storage.from('achievement-media').getPublicUrl(pfad);
        if (urlData?.publicUrl) {
          updateData.bild_url = urlData.publicUrl;
          updateData.storage_path = pfad;
          updateData.storage_bucket = 'achievement-media';
        }
      } else {
        toast('Bild-Upload Fehler: ' + upErr.message, 'warning');
      }
    }

      const { error: updErr } = await Backend.client
      .from('voting_candidates').update(updateData).eq('id', kid);
    if (updErr) {
          toast('Fehler bei Kandidat ' + name + ': ' + updErr.message, 'danger');
      return;
    }
    }

  document.querySelector('.modal-overlay')?.remove();
  toast('✅ Abstimmung gespeichert', 'success');
  navigateTo('sportler-des-monats');
}

// ══════════════════════════════════════════════════════════════
// ATHLETEN-VORSTELLUNG (Weltcup / Turnier)
// ══════════════════════════════════════════════════════════════


let _avCounter = 0;
