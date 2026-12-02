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

// ══════════════════════════════════════════════════════════════
// ATHLETEN-VORSTELLUNG (Weltcup / Turnier)
// ══════════════════════════════════════════════════════════════


let _avCounter = 0;
