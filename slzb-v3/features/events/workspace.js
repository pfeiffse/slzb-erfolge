let _wsCache = null;
let _wsCacheTime = 0;
// ============================================================
// SLZB-Erfolge v3 - Veranstaltungs-Workspace
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Veranstaltungs-Workspace: Supabase + localStorage Fallback ───────────────
function workspaceReadJsonArray(key, fallback = []) {
  const safeFallback = Array.isArray(fallback) ? fallback : [];
  try {
    const stored = localStorage.getItem(key);
    if (stored === null || stored === '') return safeFallback;
    const value = JSON.parse(stored);
    return Array.isArray(value) ? value : safeFallback;
  } catch (e) {
    return safeFallback;
  }
}

function workspaceWriteLocalStorage(key, value) {
  try {
    const serialized = JSON.stringify(value);
    if (typeof serialized !== 'string') return false;
    localStorage.setItem(key, serialized);
    return true;
  } catch (e) {
    return false;
  }
}

function workspaceRemoveLocalStorage(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (e) {
    return false;
  }
}

function ladeGespeicherteVeranstaltungen() {
  // Synchroner Zugriff: gibt Cache oder localStorage zurück
  // Async-Version: ladeGespeicherteVeranstaltungenAsync()
  try {
    if (_wsCache && (Date.now() - _wsCacheTime) < 30000) return _wsCache;
  } catch(e) { /* _wsCache noch nicht initialisiert */ }
  return workspaceReadJsonArray('slzb_av_veranstaltungen');
}

async function ladeGespeicherteVeranstaltungenAsync() {
  try {
    const { data, error } = await Backend.client
      .from('veranstaltungs_workspace')
      .select('*')
      .order('gespeichert_am', { ascending: false })
      .limit(20);
    if (!error && data?.length) {
      // Konvertiere Supabase-Format zu lokalem Format
      const liste = data.map(v => ({
        id: v.id,
        veranstaltung: v.veranstaltung,
        ort: v.ort || '',
        sportart: v.sportart || '',
        format: v.format || 'carousel',
        teamfotoUrl: v.teamfoto_url || null,
        athleten: v.athleten || [],
        gespeichertAm: v.gespeichert_am,
        _supabase: true,
      }));
      _wsCache = liste;
      _wsCacheTime = Date.now();
      // Auch in localStorage für Offline-Zugriff
      workspaceWriteLocalStorage('slzb_av_veranstaltungen', liste.slice(0, 10));
      return liste;
    }
  } catch(e) { console.warn('[Workspace] Supabase nicht erreichbar:', e.message); }
  // Fallback: localStorage
  return workspaceReadJsonArray('slzb_av_veranstaltungen');
}

async function speichereVeranstaltung(daten) {
  const id = 'av_' + Date.now();
  const eintrag = { id, ...daten, gespeichertAm: new Date().toISOString() };

  // 1. Immer in localStorage speichern (sofort verfügbar)
  const lokal = workspaceReadJsonArray('slzb_av_veranstaltungen');
  lokal.unshift(eintrag);
  workspaceWriteLocalStorage('slzb_av_veranstaltungen', lokal.slice(0, 10));
  _wsCache = null; // Cache invalidieren

  // 2. Auch in Supabase speichern (persistent, geräteübergreifend)
  try {
    const { error } = await Backend.client.from('veranstaltungs_workspace').insert([{
      erstellt_von: Auth.id(),
      veranstaltung: daten.veranstaltung,
      ort: daten.ort || null,
      sportart: daten.sportart || null,
      format: daten.format || 'carousel',
      teamfoto_url: daten.teamfotoUrl || null,
      athleten: daten.athleten || [],
      gespeichert_am: new Date().toISOString(),
    }]);
    if (error) console.warn('[Workspace] Supabase-Speicherung fehlgeschlagen:', error.message);
  } catch(e) { console.warn('[Workspace] Supabase nicht erreichbar:', e.message); }

  return id;
}

async function loescheGespeicherteVeranstaltung(id) {
  // localStorage
  const lokal = workspaceReadJsonArray('slzb_av_veranstaltungen')
    .filter(v => v.id !== id);
  workspaceWriteLocalStorage('slzb_av_veranstaltungen', lokal);
  _wsCache = null;

  // Supabase (wenn UUID-Format)
  if (id && !id.startsWith('av_')) {
    try {
      await Backend.client.from('veranstaltungs_workspace').delete().eq('id', id);
    } catch(e) { console.warn('[Workspace] Supabase-Löschung fehlgeschlagen:', e.message); }
  }
}


async function avSpeichereWorkspace() {
  // Daten aus Formular-Feldern lesen (falls noch kein Vorschau-Modal geöffnet war)
  let opts = window._avOptsBase;
  let athleten = window._avAthleten;

  // Fallback: direkt aus Formular lesen
  if (!opts) {
    const veranstaltung = document.getElementById('av-veranstaltung')?.value.trim();
    const ort = document.getElementById('av-ort')?.value.trim() || '';
    const sportart = document.getElementById('av-sportart')?.value.trim() || '';
    if (!veranstaltung) { toast('Bitte zuerst Veranstaltungsname eingeben', 'warning'); return; }
    opts = { veranstaltung, ort, sportart, teamfoto: null };
  }
  if (!athleten?.length) {
    // Athleten aus Formular lesen
    const divs = [...document.querySelectorAll('[id^="av-athlet-"]')];
    athleten = divs.map(div => {
      const idMatch = div.id.match(/av-athlet-(\d+)/);
      if (!idMatch) return null;
      const id = idMatch[1];
      const vorname = document.getElementById()?.value.trim() || '';
      const nachname = document.getElementById()?.value.trim() || '';
      if (!vorname && !nachname) return null;
      return { vorname, nachname, name: (vorname+" "+nachname).trim(),
               kader: document.getElementById(`av-kader-${id}`)?.value.trim() || '',
               bildUrl: window[`_avBildObj_${id}`]?.src || null };
    }).filter(Boolean);
  }
  if (!opts?.veranstaltung) { toast('Bitte Veranstaltungsname eingeben', 'warning'); return; }
  if (!athleten?.length) { toast('Bitte mindestens einen Athleten hinzufügen', 'warning'); return; }

  const daten = {
    veranstaltung: opts.veranstaltung,
    ort: opts.ort || '',
    sportart: opts.sportart || '',
    format: window._avFormat || 'carousel',
    teamfotoUrl: opts.teamfoto?.src || null,
    athleten: athleten.map((a, i) => ({
      vorname: a.vorname,
      nachname: a.nachname,
      name: a.name,
      kader: a.kader,
      ziel: a.ziel,
      erfolge: a.erfolge,
      starts: a.starts,
      erfolgeStr: a.erfolge?.join(', ') || '',
      startsStr: a.starts?.join('\n') || '',
      bildUrl: a.bild?.src || null, // DataURL
    }))
  };

  await speichereVeranstaltung(daten);
  toast('✅ Veranstaltung gespeichert – unter "📋 Gespeicherte Veranstaltungen" abrufbar', 'success');
}


// ── Veranstaltungs-Vorlagen (wiederkehrende Events) ──────────────────────────
async function zeigeVeranstaltungsVorlagen() {
  // Lade aus Supabase (geräteübergreifend)
  const liste = await ladeGespeicherteVeranstaltungenAsync();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '600px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>📋 Veranstaltungs-Vorlagen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="alert alert-info mb-3">
        <span class="alert-icon">ℹ️</span>
        <span>Gespeicherte Veranstaltungen als Vorlage für neue Athletenvorstellungen verwenden.</span>
      </div>
      ${!liste.length ? '<p class="text-muted">Noch keine Vorlagen gespeichert.</p>' :
        liste.map(v => `
          <div style="border:1px solid var(--slzb-border);border-radius:8px;padding:12px;margin-bottom:10px;display:flex;align-items:center;gap:12px">
            <div style="flex:1">
              <div style="font-weight:700">${esc(v.veranstaltung)}</div>
              <div style="font-size:.78rem;color:var(--slzb-text-muted)">
                ${v.sportart ? esc(v.sportart) + ' · ' : ''}
                ${v.ort ? '📍 ' + esc(v.ort) + ' · ' : ''}
                ${(v.athleten||[]).length} Athlet(en) ·
                ${new Date(v.gespeichertAm).toLocaleDateString('de-DE')}
              </div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn btn-primary btn-sm" onclick="ladeVeranstaltungWorkspace('${v.id}');this.closest('.modal-overlay').remove()">
                ▶ Laden
              </button>
              <button class="btn btn-outline btn-sm" onclick="zeigeErgebnisUpdateModal('${v.id}')">
                🏆 Update
              </button>
              <button class="btn btn-ghost btn-sm" style="color:#E2001A"
                onclick="loescheGespeicherteVeranstaltung('${v.id}');this.closest('.modal-overlay').remove();zeigeVeranstaltungsVorlagen()">
                🗑️
              </button>
            </div>
          </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
      <button class="btn btn-primary" onclick="this.closest('.modal-overlay').remove();zeigeAthletenVorstellung()">
        + Neue Veranstaltung
      </button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}


// ── Veranstaltungs-Zusammenfassung ───────────────────────────────────────────
// Fasst alle Erfolge einer Veranstaltung pro Athlet zusammen

// ── Veranstaltungs-Zusammenfassung: Ausgaben-Modal ───────────────────────────
// Zeigt Ausgaben-Optionen für einen Athleten einer Veranstaltung
// Ähnlich wie bei Erfolgsmeldungen (A3, Social, Bildschirm)

// Ausgaben-Hilfsfunktionen für Zusammenfassung (arbeiten mit window._zsErfolg)
async function zeigeZusammenfassungA3() {
  const e = window._zsErfolg;
  if (!e) return;
  // Nutze den bestehenden A3-Vorschau-Mechanismus
  // Setze das fakeErfolg als aktiven Erfolg und öffne das Modal
  window._a3Erfolg = e;
  toast('⏳ A3-Ausgabe wird vorbereitet...', 'info');
  try {
    // Erstelle Canvas und zeichne direkt
    const W = 1587, H = 1123;
    const canvas = document.createElement('canvas');
    canvas.id = '__zs_a3_canvas';
    canvas.width = W; canvas.height = H;
    canvas.style.cssText = 'display:none';
    document.body.appendChild(canvas);

    let bild = null;
    if (e.bilder?.[0]?.signedUrl) {
      bild = await new Promise(res => {
        const img = new Image(); img.crossOrigin = 'anonymous';
        img.onload = () => res(img); img.onerror = () => res(null);
        img.src = e.bilder[0].signedUrl;
      });
    }

    if (bild) await zeichneA3Portrait(canvas, e, bild, null);
    else await zeichneA3KeinBild(canvas, e);

    canvas.remove();

    // Download
    const a = document.createElement('a');
    const athletStr = (e.athletenName||e.titel||'').replace(/\s+/g,'_').slice(0,30);
    a.download = `SLZB_A3_${athletStr}_${new Date().toISOString().slice(0,10)}.png`;
    canvas.toBlob(blob => { a.href = URL.createObjectURL(blob); a.click(); }, 'image/png');
    toast('✅ A3-Poster heruntergeladen!', 'success');
  } catch(err) {
    console.error('[ZS A3]', err);
    toast('Fehler: ' + err.message, 'danger');
  }
}

async function zeigeZusammenfassungSocial() {
  const e = window._zsErfolg;
  if (!e) return;
  // Öffne das normale Social-Modal mit dem fakeErfolg
  // Setze fakeErfolg als aktiven Erfolg
  window._smErfolg = e;
  toast('⏳ Social-Media-Ausgabe wird vorbereitet...', 'info');
  try {
    const W = 1080, H = 1080;
    const canvas = document.createElement('canvas');
    canvas.id = '__zs_social_canvas';
    canvas.width = W; canvas.height = H;
    canvas.style.cssText = 'display:none';
    document.body.appendChild(canvas);

    let bild = null;
    if (e.bilder?.[0]?.signedUrl) {
      bild = await new Promise(res => {
        const img = new Image(); img.crossOrigin = 'anonymous';
        img.onload = () => res(img); img.onerror = () => res(null);
        img.src = e.bilder[0].signedUrl;
      });
    }

    // Zeichne direkt
    const ctx = canvas.getContext('2d');
    if (bild) await zeichnePosterPortrait(ctx, e, bild, null);
    else await zeichnePosterKeinBild(ctx, e);

    canvas.remove();

    const a = document.createElement('a');
    const athletStr = (e.athletenName||e.titel||'').replace(/\s+/g,'_').slice(0,30);
    a.download = `SLZB_Social_${athletStr}_${new Date().toISOString().slice(0,10)}.png`;
    canvas.toBlob(blob => { a.href = URL.createObjectURL(blob); a.click(); }, 'image/png');
    toast('✅ Social-Media-Poster heruntergeladen!', 'success');
  } catch(err) {
    console.error('[ZS Social]', err);
    // Fallback: echte Meldung öffnen
    if (window._zsEchteIds?.length) {
      zeigeSocialModal(window._zsEchteIds[0]);
    } else {
      toast('Fehler: ' + err.message, 'danger');
    }
  }
}

async function zeigeZusammenfassungBildschirm() {
  const e = window._zsErfolg;
  if (!e) return;
  // Nutze echte Meldungs-ID wenn vorhanden
  if (window._zsEchteIds?.length) {
    zeigeBildschirmModal(window._zsEchteIds[0]);
  } else {
    toast('Keine echten Meldungen gefunden', 'warning');
  }
}

async function zeigeZusammenfassungsAusgaben(athletName, veranstaltungsId) {
  const _wsListe = workspaceReadJsonArray('slzb_av_veranstaltungen');
  const v = _wsListe.find(x => x.id === veranstaltungsId);
  if (!v) return;

  // Meldungen werden ausschließlich über die stabile Veranstaltungs-ID geladen.
  const { data: alleMeldungen } = await Backend.client
    .from('achievements')
    .select('id,competition_id,title,placement,medal,result_text,sport_id,event_date,achievement_participants(participant_role)')
    .eq('competition_id', veranstaltungsId)
    .is('deleted_at', null)
    .order('event_date', { ascending: false })
    .limit(30);

  const alleMeldungenKombiniert = alleMeldungen || [];

  // Filtere nach dem spezifischen Athleten
  // Eine Meldung gehört zum Athleten wenn:
  // 1. Sein Name in achievement_participants.participant_role vorkommt, ODER
  // 2. Es eine Teamerfolg-Meldung ist wo er dabei ist
  const athletVorname = athletName.split(' ')[0].toLowerCase();
  const athletNachname = athletName.split(' ').slice(-1)[0].toLowerCase();

  const meldungen = alleMeldungenKombiniert.filter(m => {
    const beteiligte = (m.achievement_participants||[]).map(b => (b.participant_role||'').toLowerCase());
    // Prüfe ob Athlet in Beteiligten vorkommt
    return beteiligte.some(b => 
      b.includes(athletVorname) || b.includes(athletNachname) ||
      athletName.toLowerCase().split(' ').some(teil => b.includes(teil))
    );
  });

  // Kein Namens-Fallback: ohne passende Zuordnung werden keine Meldungen übernommen.
  const meldungenFinal = meldungen;

  // Erfolge strukturiert aufbauen
  const erfolge = (meldungenFinal||[]).map(m => {
    const mi = {Gold:'🥇',Silber:'🥈',Bronze:'🥉'};
    const platz = m.placement ? m.placement + '. Platz' : '';
    const medaille = m.medal && m.medal !== 'keine' ? mi[m.medal] || '' : '';
    return `${medaille} ${platz} – ${m.title||''}`.trim().replace(/^–\s*/, '');
  }).filter(Boolean).slice(0, 8);

  // Beste Platzierung ermitteln
  const bestePlatz = Math.min(...(meldungenFinal||[]).map(m => m.placement||99).filter(p => p < 99));
  const besteMedaille = bestePlatz===1?'Gold':bestePlatz===2?'Silber':bestePlatz===3?'Bronze':'keine';

  // Bilder aus echten Meldungen laden (Signed URLs)
  let alleBilder = [];
  for (const m of (meldungenFinal||[]).slice(0, 3)) {
    try {
      const { data: mediaDaten } = await Backend.client
        .from('achievement_media')
        .select('storage_path')
        .eq('achievement_id', m.id)
        .limit(1);
      if (mediaDaten?.[0]?.storage_path) {
        const { data: urlData } = Backend.client.storage
          .from('achievement-media')
          .getPublicUrl(mediaDaten[0].storage_path);
        if (urlData?.publicUrl) {
          alleBilder.push({ signedUrl: urlData.publicUrl });
        }
      }
    } catch(e) {}
  }

  // Profil für Bild laden (Fallback)
  const profile = await ladeAthletenProfile(athletName);
  const profil = profile[0] || null;
  if (alleBilder.length === 0 && profil?.bild_url) {
    alleBilder = [{ signedUrl: profil.bild_url }];
  }

  // Alle Beteiligten aus allen Meldungen sammeln
  const alleBeteiligte = new Map();
  for (const m of (meldungenFinal||[])) {
    for (const b of (m.achievement_participants||[])) {
      const name = b.participant_role;
      if (name && !alleBeteiligte.has(name)) {
        alleBeteiligte.set(name, { anzeigename: name, rolle: 'Athlet', einwilligungsstatus: 'Nicht geprüft' });
      }
    }
  }
  // Sicherstellen dass der aktuelle Athlet dabei ist
  if (!alleBeteiligte.has(athletName)) {
    alleBeteiligte.set(athletName, { anzeigename: athletName, rolle: 'Athlet', einwilligungsstatus: 'Nicht geprüft' });
  }

  // Datum aus erster Meldung
  const ersteMeldung = meldungenFinal?.[0];
  const datum = ersteMeldung?.event_date || new Date().toISOString().slice(0, 10);

  // Erstelle ein vollständiges Erfolg-Objekt für die Ausgaben-Funktionen
  const fakeErfolg = {
    id: 'zusammenfassung_' + Date.now(),
    titel: `${athletName} – ${v.veranstaltung}`,
    sportartText: v.sportart || ersteMeldung?.sport_id || '',
    wettbewerbText: v.veranstaltung,
    beteiligte: [...alleBeteiligte.values()],
    bilder: alleBilder,
    datum,
    ort: v.ort || '',
    platzierung: bestePlatz < 99 ? bestePlatz : 1,
    medaille: besteMedaille,
    ergebnisText: erfolge.join(' | '),
    athletenName: athletName,
    // Für Poster-Rendering
    result_text: erfolge.slice(0, 3).join(' | '),
    short_info: `${meldungenFinal?.length || 0} Erfolge bei ${v.veranstaltung}`,
  };

  // Zeige Ausgaben-Modal
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '520px';

  // Bild-Vorschau für Modal
  const vorschauBild = alleBilder[0]?.signedUrl || profil?.bild_url || '';
  const beteiligteListe = [...alleBeteiligte.values()].map(b => b.anzeigename).join(', ');

  modal.innerHTML = `
    <div class="modal-header" style="background:linear-gradient(135deg,#003366,#001F4D);color:#fff">
      <div style="display:flex;align-items:center;gap:12px">
        ${vorschauBild ? `<img src="${esc(vorschauBild)}" style="width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.3)" onerror="this.style.display='none'">` : ''}
        <div>
          <h3 style="color:#fff;margin-bottom:2px">🖼️ Ausgaben: ${esc(athletName)}</h3>
          <div style="font-size:.72rem;color:rgba(255,255,255,.6)">${esc(v.veranstaltung)}${v.ort?' · '+esc(v.ort):''}</div>
        </div>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()" style="color:#fff">✕</button>
    </div>
    <div class="modal-body">
      <!-- Alle Beteiligten -->
      ${alleBeteiligte.size > 1 ? `
      <div style="background:rgba(0,51,102,.08);border-radius:8px;padding:10px 12px;margin-bottom:12px;font-size:.82rem">
        <span style="font-weight:700;color:var(--slzb-primary)">👤 Athleten:</span> ${esc(beteiligteListe)}
      </div>` : ''}

      <!-- Bilder-Vorschau -->
      ${alleBilder.length > 0 ? `
      <div style="display:flex;gap:6px;margin-bottom:12px;overflow-x:auto">
        ${alleBilder.slice(0,4).map(b => `<img src="${esc(b.signedUrl)}" style="height:60px;width:60px;object-fit:cover;border-radius:6px;flex-shrink:0" onerror="this.style.display='none'">`).join('')}
        ${alleBilder.length > 4 ? `<div style="height:60px;width:60px;background:var(--slzb-bg-secondary);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:.75rem;color:var(--slzb-text-muted)">+${alleBilder.length-4}</div>` : ''}
      </div>` : ''}

      <!-- Erfolge-Übersicht -->
      ${erfolge.length ? `
      <div style="background:var(--slzb-bg-secondary);border-radius:8px;padding:12px;margin-bottom:16px">
        <div style="font-size:.75rem;font-weight:700;color:var(--slzb-text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">
          ${meldungenFinal?.length || 0} Erfolge bei dieser Veranstaltung
        </div>
        ${erfolge.map(e => `<div style="font-size:.82rem;padding:4px 0;border-bottom:1px solid var(--slzb-border)">${esc(e)}</div>`).join('')}
      </div>` : '<p class="text-muted mb-3">Keine Meldungen gefunden – Ausgabe mit Profildaten</p>'}

      <!-- Ausgabe-Optionen: direkt mit fakeErfolg arbeiten -->
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px">
        <button class="btn btn-outline" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();zeigeZusammenfassungA3()">
          <span style="font-size:1.3rem">📄</span><span style="font-size:.8rem">A3-Aushang</span>
        </button>
        <button class="btn btn-outline" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();zeigeZusammenfassungSocial()">
          <span style="font-size:1.3rem">📱</span><span style="font-size:.8rem">Social Media</span>
        </button>
        <button class="btn btn-outline" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();zeigeZusammenfassungBildschirm()">
          <span style="font-size:1.3rem">🖥️</span><span style="font-size:.8rem">Bildschirm</span>
        </button>
        <button class="btn btn-primary" style="height:64px;flex-direction:column;gap:4px"
          onclick="this.closest('.modal-overlay').remove();erstelleAthletenZusammenfassungPoster('${esc(athletName)}','${veranstaltungsId}')">
          <span style="font-size:1.3rem">🎬</span><span style="font-size:.8rem">Athleten-Vorstellung</span>
        </button>
      </div>
    </div>`;

  // Speichere fakeErfolg + echte IDs für Ausgaben-Funktionen
  window._zsErfolg = fakeErfolg;
  window._zsEchteIds = meldungenFinal.map(m => m.id);

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

async function zeigeVeranstaltungsZusammenfassung(veranstaltungsId) {
  // Direkt aus localStorage laden (vermeidet _wsCache TDZ-Problem)
  const _wsListe = workspaceReadJsonArray('slzb_av_veranstaltungen');
  const v = _wsListe.find(x => x.id === veranstaltungsId);
  if (!v) { toast('Veranstaltung nicht gefunden', 'warning'); return; }

  toast('⏳ Lade Meldungen...', 'info');

  // Lade alle Meldungen dieser Veranstaltung aus Supabase
  const { data: meldungen } = await Backend.client
    .from('achievements')
    .select('id,competition_id,title,placement,medal,result_text,event_date,sport_id,achievement_participants(participant_role)')
    .eq('competition_id', veranstaltungsId)
    .is('deleted_at', null)
    .order('event_date', { ascending: false });
  const uniqueMeldungen = meldungen || [];

  // Gruppiere nach Athlet
  const athletenMap = {};
  for (const m of uniqueMeldungen) {
    const beteiligte = (m.achievement_participants||[]).map(b => b.participant_role).filter(Boolean);
    const athleten = beteiligte.length ? beteiligte : ['Unbekannt'];
    for (const athlet of athleten) {
      if (!athletenMap[athlet]) athletenMap[athlet] = [];
      athletenMap[athlet].push(m);
    }
  }

  // Auch Athleten aus dem Workspace die keine Meldung haben
  for (const a of (v.athleten||[])) {
    const name = a.name || (a.vorname+' '+a.nachname).trim();
    if (!athletenMap[name]) athletenMap[name] = [];
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.style.maxWidth = '700px';

  const mi = {Gold:'🥇',Silber:'🥈',Bronze:'🥉'};

  modal.innerHTML = `
    <div class="modal-header" style="background:linear-gradient(135deg,#003366,#001F4D);color:#fff">
      <div>
        <h3 style="color:#fff">📊 Veranstaltungs-Zusammenfassung</h3>
        <div style="font-size:.78rem;color:rgba(255,255,255,.6)">${esc(v.veranstaltung)}${v.ort?' · '+esc(v.ort):''}</div>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()" style="color:#fff">✕</button>
    </div>
    <div class="modal-body">
      ${Object.keys(athletenMap).length === 0 ? '<p class="text-muted">Keine Meldungen für diese Veranstaltung gefunden.</p>' :
        Object.entries(athletenMap).map(([athlet, meldungenList]) => `
          <div style="border:1px solid var(--slzb-border);border-radius:10px;padding:14px;margin-bottom:12px">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
              <div style="font-weight:700;font-size:.95rem">👤 ${esc(athlet)}</div>
              <div style="display:flex;gap:6px">
                <button class=\"btn btn-outline btn-sm\" data-athlet=\"${esc(athlet)}\" data-vid=\"${veranstaltungsId}\" onclick=\"zeigeZusammenfassungsAusgaben(this.dataset.athlet,this.dataset.vid)\">
                  🖼️ Poster
                </button>
              </div>
            </div>
            ${meldungenList.length === 0 ?
              '<div style="font-size:.8rem;color:var(--slzb-text-muted);font-style:italic">Keine Meldungen – nur im Workspace erfasst</div>' :
              meldungenList.map(m => `
                <div style="padding:6px 8px;background:var(--slzb-bg-secondary);border-radius:6px;margin-bottom:4px;display:flex;align-items:center;gap:8px;cursor:pointer"
                  onclick="navigateTo('erfolg-detail',{currentErfolgId:'${m.id}'})">
                  <span>${mi[m.medal]||'🏅'}</span>
                  <div style="flex:1;font-size:.82rem">
                    <div style="font-weight:600">${esc(m.title||'–')}</div>
                    ${m.placement ? `<div style="font-size:.72rem;color:var(--slzb-text-muted)">${m.placement}. Platz</div>` : ''}
                  </div>
                  <span style="font-size:.7rem;color:var(--slzb-primary)">→</span>
                </div>`).join('')}
          </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

// Erstellt ein Zusammenfassungs-Poster für einen Athleten einer Veranstaltung
async function erstelleAthletenZusammenfassungPoster(athletName, veranstaltungsId) {
  const _wsListe2 = workspaceReadJsonArray('slzb_av_veranstaltungen');
  const v = _wsListe2.find(x => x.id === veranstaltungsId);
  if (!v) return;

  // Lade Athleten-Profil für Bild
  const profile = await ladeAthletenProfile(athletName);
  const profil = profile[0] || null;

  // Lade Meldungen des Athleten
  const { data: meldungen } = await Backend.client
    .from('achievements')
    .select('id,competition_id,title,placement,medal,result_text,sport_id')
    .eq('competition_id', veranstaltungsId)
    .is('deleted_at', null);

  const erfolge = (meldungen||[])
    .filter(m => m.title?.includes(athletName) || true)
    .map(m => {
      const mi = {Gold:'🥇',Silber:'🥈',Bronze:'🥉'};
      return `${mi[m.medal]||''} ${m.placement ? m.placement+'. Platz' : ''} ${m.title||''}`.trim();
    })
    .filter(Boolean)
    .slice(0, 6);

  // Öffne Athletenvorstellung mit vorausgefüllten Daten
  window._avGespeicherteDaten = {
    veranstaltung: v.veranstaltung,
    ort: v.ort || '',
    sportart: v.sportart || '',
    format: 'carousel',
    athleten: [{
      vorname: athletName.split(' ').slice(0,-1).join(' ') || athletName,
      nachname: athletName.split(' ').slice(-1)[0] || '',
      name: athletName,
      kader: '',
      erfolgeStr: erfolge.join(', '),
      bildUrl: profil?.bild_url || null,
    }]
  };
  document.querySelector('.modal-overlay')?.remove();
  zeigeAthletenVorstellungMitDaten();
}

async function zeigeVeranstaltungsWorkspace() {
  // Lade aus Supabase (mit localStorage-Fallback)
  const liste = await ladeGespeicherteVeranstaltungenAsync();
  console.log('[Workspace] Gespeicherte Veranstaltungen:', liste.length, liste.map(v=>v.veranstaltung));
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '650px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>📋 Gespeicherte Veranstaltungen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      ${!liste.length ? '<p class="text-muted">Noch keine Veranstaltungen gespeichert. Erstelle eine Athletenvorstellung und speichere sie für spätere Updates.</p>' :
        liste.map(v => `
          <div style="border:1px solid var(--slzb-border);border-radius:8px;padding:12px;margin-bottom:10px">
            <div style="display:flex;justify-content:space-between;align-items:flex-start">
              <div>
                <div style="font-weight:700;font-size:.95rem">${esc(v.veranstaltung)}</div>
                <div style="font-size:.8rem;color:#888;margin-top:2px">
                  ${v.sportart ? esc(v.sportart) + ' · ' : ''}
                  ${v.ort ? '📍 ' + esc(v.ort) + ' · ' : ''}
                  ${v.athleten?.length || 0} Athlet(en) · 
                  ${new Date(v.gespeichertAm).toLocaleDateString('de-DE')}
                </div>
                <div style="font-size:.78rem;color:#666;margin-top:4px">
                  ${(v.athleten||[]).map(a => esc(a.name||a.vorname+' '+a.nachname)).join(', ')}
                </div>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;margin-left:12px">
                <button class="btn btn-primary btn-sm" onclick="ladeVeranstaltungWorkspace('${v.id}')">
                  ▶ Laden
                </button>
                <button class="btn btn-outline btn-sm" onclick="zeigeErgebnisUpdateModal('${v.id}')"
                  title="Ergebnis eintragen und Poster erstellen">
                  🏆 Update
                </button>
                <button class="btn btn-outline btn-sm" onclick="zeigeVeranstaltungsZusammenfassung('${v.id}')"
                  title="Alle Erfolge dieser Veranstaltung zusammenfassen">
                  📊 Zusammenfassung
                </button>
                <button class="btn btn-ghost btn-sm" style="color:#E2001A"
                  onclick="loescheGespeicherteVeranstaltung('${v.id}');this.closest('.modal-overlay').remove();zeigeVeranstaltungsWorkspace()">
                  🗑️
                </button>
              </div>
            </div>
          </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
    </div>`;

  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function ladeVeranstaltungWorkspace(id) {
  const liste = ladeGespeicherteVeranstaltungen();
  const v = liste.find(x => x.id === id);
  if (!v) return;
  document.querySelector('.modal-overlay')?.remove();

  // Daten in _avGespeicherteDaten laden und Modal öffnen
  window._avGespeicherteDaten = {
    veranstaltung: v.veranstaltung,
    ort: v.ort || '',
    sportart: v.sportart || '',
    format: v.format || 'carousel',
    teamfotoUrl: v.teamfotoUrl || null,
    athleten: (v.athleten || []).map(a => ({
      ...a,
      erfolgeStr: a.erfolge?.join(', ') || '',
      startsStr: a.starts?.join('\n') || '',
      bildUrl: a.bildUrl || null,
      bildObj: null,
    }))
  };
  zeigeAthletenVorstellungMitDaten();
  toast('✅ Veranstaltung geladen – Bilder bitte neu hochladen', 'info');
}

function zeigeAthletenVorstellungMitDaten() {
  // Öffne das Modal und stelle die Daten wieder her
  zeigeAthletenVorstellung();
  // Nach kurzem Delay (DOM muss aufgebaut sein) Daten einfüllen
  setTimeout(() => {
    const gespeichert = window._avGespeicherteDaten;
    if (!gespeichert) return;

    // Veranstaltung + Sportart wiederherstellen
    const veranstEl = document.getElementById('av-veranstaltung');
    const sportartEl = document.getElementById('av-sportart');
    const formatEl = document.getElementById('av-format');
    if (veranstEl && gespeichert.veranstaltung) veranstEl.value = gespeichert.veranstaltung;
    if (sportartEl && gespeichert.sportart) sportartEl.value = gespeichert.sportart;
    if (formatEl && gespeichert.format) formatEl.value = gespeichert.format;

    // Athleten wiederherstellen
    // Teamfoto-Vorschau wiederherstellen
    if (gespeichert.teamfotoUrl) {
      const tfPreview = document.getElementById('av-teamfoto-preview');
      if (tfPreview) {
        tfPreview.src = gespeichert.teamfotoUrl;
        tfPreview.style.display = 'block';
      }
      window._avTeamfotoDataUrl = gespeichert.teamfotoUrl;
    }

    if (gespeichert.athleten?.length) {
      // Bestehende Athleten-Divs entfernen
      const liste = document.getElementById('av-athleten-liste');
      if (liste) liste.innerHTML = '';
      _avCounter = 0;

      for (const athlet of gespeichert.athleten) {
        avAthletHinzu();
        const id = _avCounter;
        const setVal = (elId, val) => {
          const el = document.getElementById(elId);
          if (el && val) el.value = val;
        };
        setVal('av-ort', gespeichert.ort);
        setVal(`av-vorname-${id}`, athlet.vorname);
        setVal(`av-nachname-${id}`, athlet.nachname);
        setVal(`av-kader-${id}`, athlet.kader);
        setVal(`av-ziel-${id}`, athlet.ziel);
        setVal(`av-erfolge-${id}`, athlet.erfolgeStr);
        setVal(`av-starts-${id}`, athlet.startsStr);

        // Bild aus DataURL wiederherstellen (DataURL ist dauerhaft gültig)
        if (athlet.bildUrl) {
          const preview = document.getElementById(`av-bild-preview-${id}`);
          if (preview) {
            preview.src = athlet.bildUrl;
            preview.style.display = 'block';
          }
          // Bild-Objekt aus DataURL neu laden (sicher und dauerhaft)
          const imgEl = new Image();
          imgEl.onload = () => { window[`_avBildObj_${id}`] = imgEl; };
          imgEl.src = athlet.bildUrl;
        }
      }
    }
  }, 150);
}


// Athletenvorstellung-Daten speichern (ohne Download)
function speichereAthletenVorstellungDaten() {
  const veranstaltung = document.getElementById('av-veranstaltung')?.value?.trim();
  const ort = document.getElementById('av-ort')?.value?.trim();
  const sportart = document.getElementById('av-sportart')?.value?.trim();
  const format = document.getElementById('av-format')?.value;

  if (!veranstaltung) {
    toast('Bitte Veranstaltungsname eingeben', 'warning');
    document.getElementById('av-veranstaltung')?.focus();
    return;
  }

  // Athleten-Daten sammeln
  const athleten = [];
  let i = 1;
  while (document.getElementById(`av-vorname-${i}`)) {
    const vorname = document.getElementById(`av-vorname-${i}`)?.value?.trim();
    const nachname = document.getElementById(`av-nachname-${i}`)?.value?.trim();
    const kader = document.getElementById(`av-kader-${i}`)?.value?.trim();
    const erfolge = document.getElementById(`av-erfolge-${i}`)?.value?.trim();
    const starts = document.getElementById(`av-starts-${i}`)?.value?.trim();
    const bildDataUrl = window[`_avBildDataUrl_${i}`] || null;
    const bildObj = window[`_avBildObj_${i}`] ? true : false;

    if (vorname || nachname) {
      athleten.push({ vorname, nachname, kader, erfolge, starts, hatBild: bildObj });
    }
    i++;
  }

  // In localStorage speichern
  const daten = {
    veranstaltung, ort, sportart, format,
    athleten,
    gespeichertAm: new Date().toISOString(),
  };
  workspaceWriteLocalStorage('slzb_av_entwurf', daten);
  window._avGespeicherteDaten = daten;

  toast(`✅ Entwurf gespeichert: ${veranstaltung} (${athleten.length} Athlet${athleten.length!==1?'en':''})`, 'success');
}

async function erstelleAthletenVorstellung() {
  const veranstaltung = document.getElementById('av-veranstaltung')?.value.trim();
  const ort = document.getElementById('av-ort')?.value.trim() || '';
  const sportart = document.getElementById('av-sportart')?.value.trim();
  const format = document.getElementById('av-format')?.value || 'carousel';
  if (!veranstaltung) { toast('Bitte Veranstaltungsname eingeben', 'warning'); return; }

  const athletenDivs = [...document.querySelectorAll('[id^="av-athlet-"]')];
  if (!athletenDivs.length) { toast('Bitte mindestens einen Athleten hinzufügen', 'warning'); return; }

  // Athleten-Daten sammeln
  const athleten = [];
  for (const div of athletenDivs) {
    const idMatch = div.id.match(/av-athlet-(\d+)/);
    if (!idMatch) continue;
    const id = idMatch[1];
    const vorname  = document.getElementById(`av-vorname-${id}`)?.value.trim() || '';
    const nachname = document.getElementById(`av-nachname-${id}`)?.value.trim() || '';
    if (!vorname && !nachname) continue;
    const kader    = document.getElementById(`av-kader-${id}`)?.value.trim() || '';
    const ziel     = document.getElementById(`av-ziel-${id}`)?.value.trim() || '';
    const erfolgeStr = document.getElementById(`av-erfolge-${id}`)?.value.trim() || '';
    const erfolge  = erfolgeStr ? erfolgeStr.split(',').map(s=>s.trim()).filter(Boolean) : [];
    const startsStr = document.getElementById(`av-starts-${id}`)?.value.trim() || '';
    const starts   = startsStr ? startsStr.split('\n').map(s=>s.trim()).filter(Boolean) : [];
    const bildInput = document.getElementById(`av-bild-${id}`);
    let bild = null;
    // Prüfe zuerst ob ein gespeichertes Bild-Objekt vorhanden ist (nach Zurück-Navigation)
    if (window[`_avBildObj_${id}`]) {
      bild = window[`_avBildObj_${id}`];
    } else if (bildInput?.files?.[0]) {
      // Neues Bild laden - als DataURL speichern (bleibt dauerhaft gültig)
      const file = bildInput.files[0];
      bild = await new Promise(res => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => res(img);
          img.onerror = () => res(null);
          img.src = ev.target.result; // DataURL - dauerhaft gültig
        };
        reader.onerror = () => res(null);
        reader.readAsDataURL(file);
      });
      // Bild-Objekt für spätere Verwendung (Zurück-Navigation) speichern
      if (bild) window[`_avBildObj_${id}`] = bild;
    }
    athleten.push({ vorname, nachname, name: `${vorname} ${nachname}`.trim(), kader, ziel, erfolge, starts, bild });
  }

  if (!athleten.length) { toast('Keine gültigen Athleten', 'warning'); return; }

  document.querySelector('.modal-overlay')?.remove();

  // Teamfoto laden (ZUERST, bevor _avGespeicherteDaten gesetzt wird)
  let teamfoto = null;
  const teamfotoInput = document.getElementById('av-teamfoto');
  if (teamfotoInput?.files?.[0]) {
    // Als DataURL laden (dauerhaft gültig, kein Revoke-Problem)
    teamfoto = await new Promise(res => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = ev.target.result;
      };
      reader.onerror = () => res(null);
      reader.readAsDataURL(teamfotoInput.files[0]);
    });
  } else if (window._avTeamfotoDataUrl || window._avGespeicherteDaten?.teamfotoUrl) {
    // Teamfoto aus gecachter DataURL laden (nach Zurück-Navigation)
    const dataUrl = window._avTeamfotoDataUrl || window._avGespeicherteDaten.teamfotoUrl;
    teamfoto = await new Promise(res => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => res(null);
      img.src = dataUrl;
    });
  }

  // Daten für Zurück-Funktion speichern (NACH dem Teamfoto-Laden)
  window._avGespeicherteDaten = {
    veranstaltung,
    ort,
    sportart,
    format,
    teamfotoUrl: teamfoto?.src || null,  // DataURL des Teamfotos
    athleten: athleten.map((a, i) => ({
      ...a,
      erfolgeStr: a.erfolge?.join(', ') || '',
      startsStr: a.starts?.join('\n') || '',
      bildUrl: a.bild?.src || null,  // DataURL - dauerhaft gültig
      bildObj: a.bild || null,
    }))
  };

  const opts_base = { veranstaltung, ort, sportart, akzent: 'blau', teamfoto };
  await zeigeAthletenVorschau(athleten, opts_base, format);
}

async function zeigeAthletenVorschau(athleten, opts_base, format) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.style.maxWidth = '900px';

  // Aktuell bearbeiteter Athlet
  let aktuellerIdx = 0;
  // Pro Athlet: eigener Offset + Zoom
  const bildSettings = athleten.map(() => ({ x: 0.5, y: 0.5, zoom: 1.0 }));

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🖼️ Vorschau & Bearbeitung</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">
      <!-- Athleten-Tabs -->
      <div id="av-tabs" class="tabs mb-3" style="flex-wrap:wrap;gap:4px;display:flex">
        ${athleten.map((a,i) => `<button class="tab-btn ${i===0?'active':''}" onclick="avWechsleAthlet(${i})">${a.vorname||a.name}</button>`).join('')}
      </div>
      <!-- Vorschau-Canvas -->
      <div style="text-align:center;margin-bottom:12px">
        <canvas id="av-preview-canvas" width="540" height="675"
          style="max-width:100%;max-height:55vh;display:block;margin:0 auto;border-radius:8px;background:#000"></canvas>
      </div>
      <!-- Bildausschnitt-Editor -->
      <div id="av-editor" style="background:rgba(255,255,255,.06);border-radius:8px;padding:12px">
        <div style="font-size:.78rem;color:#888;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">Bildausschnitt</div>
        <div style="margin-bottom:10px">
          <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:4px;font-size:.82rem">
            <span>🔍 Zoom</span><span id="av-zoom-lbl" style="color:#E2001A">100%</span>
          </label>
          <input type="range" id="av-zoom" min="30" max="300" step="5" value="100"
            style="width:100%;accent-color:#E2001A" oninput="avAktualisiere()">
        </div>
        <div style="margin-bottom:10px">
          <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:4px;font-size:.82rem">
            <span>↔ Horizontal</span><span id="av-ox-lbl" style="color:#888">50%</span>
          </label>
          <input type="range" id="av-ox" min="0" max="100" value="50"
            style="width:100%;accent-color:#003366" oninput="avAktualisiere()">
        </div>
        <div style="margin-bottom:10px">
          <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:4px;font-size:.82rem">
            <span>↕ Vertikal</span><span id="av-oy-lbl" style="color:#888">50%</span>
          </label>
          <input type="range" id="av-oy" min="0" max="100" value="50"
            style="width:100%;accent-color:#003366" oninput="avAktualisiere()">
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="avPreset(50,20,100)">↑ Gesicht oben</button>
          <button class="btn btn-ghost btn-sm" onclick="avPreset(50,50,100)">⊙ Zentrieren</button>
          <button class="btn btn-ghost btn-sm" onclick="avPreset(50,30,150)">🔍 Zoom Gesicht</button>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove();zeigeAthletenVorstellungMitDaten()">← Zurück</button>
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-outline btn-sm" onclick="avSpeichereWorkspace()" title="Veranstaltung für spätere Updates speichern">💾 Speichern</button>
      <button class="btn btn-primary" onclick="avStarteDownload()">📥 Alle herunterladen</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Globale Variablen für den Editor
  window._avAthleten = athleten;
  window._avOptsBase = opts_base;
  window._avFormat = format;
  window._avBildSettings = bildSettings;
  window._avAktuellerIdx = 0;

  // Erste Vorschau rendern
  await avRenderVorschau(0);

  window.avWechsleAthlet = async (idx) => {
    // Aktuelle Einstellungen speichern
    window._avBildSettings[window._avAktuellerIdx] = {
      x: parseInt(document.getElementById('av-ox')?.value||50)/100,
      y: parseInt(document.getElementById('av-oy')?.value||50)/100,
      zoom: parseInt(document.getElementById('av-zoom')?.value||100)/100,
    };
    window._avAktuellerIdx = idx;
    // Tabs aktualisieren
    document.querySelectorAll('#av-tabs .tab-btn').forEach((b,i) => b.classList.toggle('active', i===idx));
    // Regler auf gespeicherte Werte setzen
    const s = window._avBildSettings[idx];
    document.getElementById('av-ox').value = Math.round(s.x*100);
    document.getElementById('av-oy').value = Math.round(s.y*100);
    document.getElementById('av-zoom').value = Math.round(s.zoom*100);
    document.getElementById('av-zoom-lbl').textContent = Math.round(s.zoom*100)+'%';
    document.getElementById('av-ox-lbl').textContent = Math.round(s.x*100)+'%';
    document.getElementById('av-oy-lbl').textContent = Math.round(s.y*100)+'%';
    await avRenderVorschau(idx);
  };

  window.avAktualisiere = async () => {
    const x = parseInt(document.getElementById('av-ox')?.value||50)/100;
    const y = parseInt(document.getElementById('av-oy')?.value||50)/100;
    const zoom = parseInt(document.getElementById('av-zoom')?.value||100)/100;
    document.getElementById('av-zoom-lbl').textContent = Math.round(zoom*100)+'%';
    document.getElementById('av-ox-lbl').textContent = Math.round(x*100)+'%';
    document.getElementById('av-oy-lbl').textContent = Math.round(y*100)+'%';
    window._avBildSettings[window._avAktuellerIdx] = { x, y, zoom };
    await avRenderVorschau(window._avAktuellerIdx);
  };

  window.avPreset = async (ox, oy, zoom) => {
    document.getElementById('av-ox').value = ox;
    document.getElementById('av-oy').value = oy;
    document.getElementById('av-zoom').value = zoom;
    await window.avAktualisiere();
  };

  window.avStarteDownload = async () => {
    // Letzte Einstellungen speichern
    window._avBildSettings[window._avAktuellerIdx] = {
      x: parseInt(document.getElementById('av-ox')?.value||50)/100,
      y: parseInt(document.getElementById('av-oy')?.value||50)/100,
      zoom: parseInt(document.getElementById('av-zoom')?.value||100)/100,
    };
    document.querySelector('.modal-overlay')?.remove();
    toast(`⏳ Erstelle Poster...`, 'info');
    await avDownloadAlle(window._avAthleten, window._avOptsBase, window._avFormat, window._avBildSettings);
  };
}

async function avRenderVorschau(idx) {
  const canvas = document.getElementById('av-preview-canvas');
  if (!canvas) return;
  const athlet = window._avAthleten?.[idx];
  if (!athlet) return;
  const s = window._avBildSettings?.[idx] || { x:0.5, y:0.5, zoom:1.0 };

  // Globale Offset/Zoom für drawCover setzen
  window._bildOffset = { x: s.x, y: s.y };
  window._bildZoom = s.zoom;

  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0,0,W,H);
  await zeichneAthletQuadrat(ctx, W, H, { ...window._avOptsBase, ...athlet });
}

async function avDownloadAlle(athleten, opts_base, format, bildSettings) {
  async function downloadCanvas(canvas, dateiname) {
    return new Promise(resolve => {
      canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = dateiname;
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); resolve(); }, 300);
      }, 'image/png');
    });
  }

  let W = 1080, H = 1350;
  if (format === 'quadrat') H = 1080;
  else if (format === 'story') H = 1920;
  else if (format === 'twitter') { W = 1500; H = 500; }

  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  let posterCount = 0;

  if (format === 'carousel') {
    const gesamt = athleten.length + 2;
    // Deckblatt
    const ctx = canvas.getContext('2d');
    window._bildOffset = { x:0.5, y:0.5 }; window._bildZoom = 1.0;
    await zeichneCarouselDeckblatt(ctx, W, H, { ...opts_base, gesamt, bild: opts_base.teamfoto || null });
    await downloadCanvas(canvas, `01_Deckblatt.png`);
    posterCount++;

    for (let i = 0; i < athleten.length; i++) {
      const s = bildSettings[i] || { x:0.5, y:0.5, zoom:1.0 };
      window._bildOffset = { x: s.x, y: s.y };
      window._bildZoom = s.zoom;
      ctx.clearRect(0,0,W,H);
      await zeichneAthletQuadrat(ctx, W, H, { ...opts_base, ...athleten[i], nr: i+2, gesamt });
      const nr = String(i+2).padStart(2,'0');
      await downloadCanvas(canvas, `${nr}_${athleten[i].name.replace(/\s/g,'_')}.png`);
      posterCount++;
      await new Promise(r => setTimeout(r, 200));
    }

    ctx.clearRect(0,0,W,H);
    window._bildOffset = { x:0.5, y:0.5 }; window._bildZoom = 1.0;
    await zeichneCarouselAbschluss(ctx, W, H, { ...opts_base, gesamt, bild: opts_base.teamfoto || null });
    await downloadCanvas(canvas, `${String(gesamt).padStart(2,'0')}_Abschluss.png`);
    posterCount++;

  } else {
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < athleten.length; i++) {
      const s = bildSettings[i] || { x:0.5, y:0.5, zoom:1.0 };
      window._bildOffset = { x: s.x, y: s.y };
      window._bildZoom = s.zoom;
      ctx.clearRect(0,0,W,H);
      if (format === 'twitter') {
        await zeichneTwitterBanner(ctx, W, H, { ...opts_base, ...athleten[i], athleten: athleten.map(a=>a.name) });
      } else {
        await zeichneAthletQuadrat(ctx, W, H, { ...opts_base, ...athleten[i] });
      }
      const nr = String(i+1).padStart(2,'0');
      await downloadCanvas(canvas, `${nr}_${athleten[i].name.replace(/\s/g,'_')}.png`);
      posterCount++;
      await new Promise(r => setTimeout(r, 200));
    }
  }

  // Offset zurücksetzen
  window._bildOffset = { x:0.5, y:0.5 }; window._bildZoom = 1.0;
  toast(`✅ ${posterCount} Poster heruntergeladen!`, 'success');
}

async function _avDownloadPlaceholder() {
  toast(`⏳ Erstelle Poster...`, 'info');

  const opts_base = { veranstaltung, sportart, akzent: 'blau' };

  // Hilfsfunktion: Canvas → Download
  async function downloadCanvas(canvas, dateiname) {
    return new Promise(resolve => {
      canvas.toBlob(blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = dateiname;
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(url); a.remove(); resolve(); }, 200);
      }, 'image/png');
    });
  }

  let posterCount = 0;

  if (format === 'carousel') {
    // ── Carousel: Deckblatt + Athleten + Abschluss ──
    const gesamt = athleten.length + 2;
    const W = 1080, H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;

    // 1. Deckblatt
    const ctx0 = canvas.getContext('2d');
    await zeichneCarouselDeckblatt(ctx0, W, H, { ...opts_base, gesamt });
    await downloadCanvas(canvas, `01_Deckblatt_${veranstaltung.replace(/[^a-zA-Z0-9]/g,'-')}.png`);
    posterCount++;

    // 2. Athleten
    for (let i = 0; i < athleten.length; i++) {
      const a = athleten[i];
      ctx0.clearRect(0,0,W,H);
      await zeichneAthletQuadrat(ctx0, W, H, { ...opts_base, ...a, nr: i+2, gesamt });
      const nr = String(i+2).padStart(2,'0');
      await downloadCanvas(canvas, `${nr}_${a.name.replace(/\s/g,'_')}.png`);
      posterCount++;
      await new Promise(r => setTimeout(r, 150));
    }

    // 3. Abschluss
    ctx0.clearRect(0,0,W,H);
    await zeichneCarouselAbschluss(ctx0, W, H, { ...opts_base, gesamt });
    const nr = String(gesamt).padStart(2,'0');
    await downloadCanvas(canvas, `${nr}_Abschluss.png`);
    posterCount++;

  } else if (format === 'quadrat') {
    // ── Quadrat 1080×1080 ──
    const W = 1080, H = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < athleten.length; i++) {
      ctx.clearRect(0,0,W,H);
      await zeichneAthletQuadrat(ctx, W, H, { ...opts_base, ...athleten[i] });
      const nr = String(i+1).padStart(2,'0');
      await downloadCanvas(canvas, `${nr}_${athleten[i].name.replace(/\s/g,'_')}_Quadrat.png`);
      posterCount++;
      await new Promise(r => setTimeout(r, 150));
    }

  } else if (format === 'story') {
    // ── Story 1080×1920 ──
    const W = 1080, H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < athleten.length; i++) {
      ctx.clearRect(0,0,W,H);
      await zeichneAthletPortrait(ctx, W, H, { ...opts_base, ...athleten[i] });
      const nr = String(i+1).padStart(2,'0');
      await downloadCanvas(canvas, `${nr}_${athleten[i].name.replace(/\s/g,'_')}_Story.png`);
      posterCount++;
      await new Promise(r => setTimeout(r, 150));
    }

  } else if (format === 'twitter') {
    // ── Twitter/X-Banner 1500×500 ──
    const W = 1500, H = 500;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    await zeichneTwitterBanner(ctx, W, H, {
      ...opts_base,
      athleten: athleten.map(a => a.name),
      bild: athleten[0]?.bild || null,
    });
    await downloadCanvas(canvas, `Twitter_Banner_${veranstaltung.replace(/[^a-zA-Z0-9]/g,'-')}.png`);
    posterCount++;
  }

  toast(`✅ ${posterCount} Poster heruntergeladen!`, 'success');
}


/*
 * ============================================================
 * SPORTARTNEUTRALES VERANSTALTUNGS-QUALITAETSMODELL
 * ============================================================
 */


function competitionWorkspaceValue(
  value
) {
  if (
    value === null ||
    value === undefined
  ) {
    return '';
  }

  return String(value)
    .trim();
}


function competitionWorkspaceHasTime(
  entry
) {
  return Boolean(
    competitionWorkspaceValue(
      entry?.starts_at
    )
  );
}


function competitionWorkspaceHasDate(
  entry
) {
  if (
    competitionWorkspaceValue(
      entry?.start_date
    )
  ) {
    return true;
  }

  return Boolean(
    competitionWorkspaceValue(
      entry?.starts_at
    )
  );
}


function competitionWorkspaceParticipantProfileId(
  item
) {
  return (
    item?.athlete_profile_id ||
    item?.profile_id ||
    item?.profile?.id ||
    null
  );
}


function competitionWorkspaceQuality(
  {
    competition = null,
    participants = [],
    entries = [],
    results = [],
    achievements = []
  } = {}
) {

  const cleanParticipants =
    Array.isArray(participants)
      ? participants
      : [];

  const cleanEntries =
    Array.isArray(entries)
      ? entries
      : [];

  const cleanResults =
    Array.isArray(results)
      ? results
      : [];

  const cleanAchievements =
    Array.isArray(achievements)
      ? achievements
      : [];


  /*
   * ----------------------------------------------------------
   * TEILNEHMENDE
   * ----------------------------------------------------------
   */

  const participantProfileIds =
    new Set(
      cleanParticipants
        .map(
          competitionWorkspaceParticipantProfileId
        )
        .filter(Boolean)
        .map(String)
    );


  const participantTotal =
    cleanParticipants.length;


  const participantMatched =
    participantProfileIds.size;


  const participantMissing =
    Math.max(
      0,
      participantTotal -
      participantMatched
    );


  const participantStatus =
    participantTotal === 0
      ? 'empty'
      : participantMissing > 0
        ? 'attention'
        : 'ready';


  /*
   * ----------------------------------------------------------
   * STARTS
   * ----------------------------------------------------------
   */

  const startTotal =
    cleanEntries.length;


  const startWithDate =
    cleanEntries.filter(
      competitionWorkspaceHasDate
    ).length;


  const startWithTime =
    cleanEntries.filter(
      competitionWorkspaceHasTime
    ).length;


  const startWithDiscipline =
    cleanEntries.filter(entry =>
      Boolean(
        competitionWorkspaceValue(
          entry?.discipline
        )
      )
    ).length;


  const startWithSequence =
    cleanEntries.filter(entry =>
      entry?.sequence_number !== null &&
      entry?.sequence_number !== undefined &&
      entry?.sequence_number !== ''
    ).length;


  const startWithoutDate =
    startTotal -
    startWithDate;


  const startWithoutTime =
    startTotal -
    startWithTime;


  const startWithoutDiscipline =
    startTotal -
    startWithDiscipline;


  /*
   * Keine Uhrzeit allein ist noch kein Fehler.
   * Für einige Ausgaben genügt der Wettkampftag.
   */
  let startStatus = 'empty';

  if (startTotal > 0) {

    if (
      startWithoutDate > 0 ||
      startWithoutDiscipline > 0
    ) {
      startStatus =
        'attention';

    } else if (
      startWithoutTime > 0
    ) {
      startStatus =
        'partial';

    } else {
      startStatus =
        'ready';
    }
  }


  /*
   * ----------------------------------------------------------
   * ERGEBNISSE
   * ----------------------------------------------------------
   */

  const resultTotal =
    cleanResults.length;


  const resultStatus =
    resultTotal === 0
      ? 'empty'
      : 'ready';


  /*
   * ----------------------------------------------------------
   * MELDUNGEN
   * ----------------------------------------------------------
   */

  const achievementTotal =
    cleanAchievements.length;


  const achievementStatus =
    achievementTotal === 0
      ? 'empty'
      : 'ready';


  /*
   * ----------------------------------------------------------
   * AUSGABE-BEREITSCHAFT
   * ----------------------------------------------------------
   */

  const outputs = {

    team: {
      status:
        participantMatched > 0
          ? 'ready'
          : 'blocked',

      reason:
        participantMatched > 0
          ? participantMatched +
            ' Profile verfügbar'
          : 'Keine Profile zugeordnet'
    },


    starts: {
      status:
        (
          startTotal > 0 &&
          startWithDiscipline > 0
        )
          ? 'ready'
          : 'blocked',

      reason:
        startTotal > 0
          ? startTotal +
            ' Starts verfügbar'
          : 'Keine Starts vorhanden'
    },


    schedule: {
      status:
        startTotal === 0
          ? 'blocked'
          : startWithTime ===
              startTotal
            ? 'ready'
            : 'partial',

      reason:
        startTotal === 0
          ? 'Keine Starts vorhanden'
          : startWithoutTime > 0
            ? startWithoutTime +
              ' Starts ohne genaue Uhrzeit'
            : 'Alle Startzeiten vorhanden'
    },


    results: {
      status:
        resultTotal > 0
          ? 'ready'
          : 'blocked',

      reason:
        resultTotal > 0
          ? resultTotal +
            ' Ergebnisse verfügbar'
          : 'Noch keine Ergebnisse vorhanden'
    },


    review: {
      status:
        (
          resultTotal > 0 ||
          achievementTotal > 0
        )
          ? 'ready'
          : 'blocked',

      reason:
        (
          resultTotal > 0 ||
          achievementTotal > 0
        )
          ? 'Daten für Rückblick vorhanden'
          : 'Noch keine Ergebnisdaten vorhanden'
    }
  };


  /*
   * ----------------------------------------------------------
   * NAECHSTE SINNVOLLE AKTIONEN
   * ----------------------------------------------------------
   */

  const actions = [];


  if (participantTotal === 0) {
    actions.push({
      priority: 10,
      area: 'participants',
      level: 'warning',
      title: 'Teilnehmende fehlen',
      text:
        'Der Veranstaltung sind noch keine Teilnehmenden zugeordnet.'
    });

  } else if (participantMissing > 0) {
    actions.push({
      priority: 20,
      area: 'participants',
      level: 'warning',
      title: 'Profile zuordnen',
      text:
        participantMissing +
        ' Teilnehmende haben noch keine eindeutige Profilzuordnung.'
    });
  }


  if (startTotal === 0) {
    actions.push({
      priority: 30,
      area: 'starts',
      level: 'info',
      title: 'Starts erfassen',
      text:
        'Für diese Veranstaltung sind noch keine Starts hinterlegt.'
    });

  } else {

    if (startWithoutDiscipline > 0) {
      actions.push({
        priority: 15,
        area: 'starts',
        level: 'warning',
        title: 'Disziplinen ergänzen',
        text:
          startWithoutDiscipline +
          ' Starts besitzen noch keine Disziplin.'
      });
    }


    if (startWithoutDate > 0) {
      actions.push({
        priority: 15,
        area: 'starts',
        level: 'warning',
        title: 'Wettkampftage ergänzen',
        text:
          startWithoutDate +
          ' Starts besitzen noch keinen Wettkampftag.'
      });
    }


    if (startWithoutTime > 0) {
      actions.push({
        priority: 60,
        area: 'starts',
        level: 'info',
        title: 'Startzeiten offen',
        text:
          startWithoutTime +
          ' Starts haben noch keine genaue Uhrzeit.'
      });
    }
  }


  if (
    startTotal > 0 &&
    resultTotal === 0
  ) {
    actions.push({
      priority: 50,
      area: 'results',
      level: 'info',
      title: 'Ergebnisse ausstehend',
      text:
        'Für die vorhandenen Starts liegen noch keine Ergebnisse vor.'
    });
  }


  if (
    outputs.starts.status ===
    'ready'
  ) {
    actions.push({
      priority: 90,
      area: 'outputs',
      level: 'success',
      title: 'Starts & Strecken verfügbar',
      text:
        'Die Startdaten können bereits für eine Ausgabe verwendet werden.'
    });
  }


  actions.sort(
    (a,b) =>
      a.priority -
      b.priority
  );


  /*
   * ----------------------------------------------------------
   * GESAMTSTATUS
   * ----------------------------------------------------------
   */

  const critical =
    (
      participantStatus ===
        'attention' ||
      startStatus ===
        'attention'
    );


  const overallStatus =
    critical
      ? 'attention'
      : (
          participantTotal > 0 &&
          startTotal > 0
        )
        ? 'ready'
        : 'partial';


  return {

    competition: {
      id:
        competition?.id || null,

      name:
        competition?.name ||
        competition?.veranstaltung ||
        '',

      status:
        competition?.status ||
        'unknown'
    },


    participants: {
      total:
        participantTotal,

      matched:
        participantMatched,

      missing:
        participantMissing,

      status:
        participantStatus
    },


    starts: {
      total:
        startTotal,

      withDate:
        startWithDate,

      withoutDate:
        startWithoutDate,

      withTime:
        startWithTime,

      withoutTime:
        startWithoutTime,

      withDiscipline:
        startWithDiscipline,

      withoutDiscipline:
        startWithoutDiscipline,

      withSequence:
        startWithSequence,

      status:
        startStatus
    },


    results: {
      total:
        resultTotal,

      status:
        resultStatus
    },


    achievements: {
      total:
        achievementTotal,

      status:
        achievementStatus
    },


    outputs:
      outputs,


    actions:
      actions,


    overallStatus:
      overallStatus
  };
}


/*
 * ============================================================
 * VERANSTALTUNGS-QUALITAETSDATEN LADEN
 * ============================================================
 */


async function competitionWorkspaceQualityLoad(
  competitionId
) {

  if (!competitionId) {
    throw new Error(
      'Keine Veranstaltung ausgewählt.'
    );
  }


  const client =
    Backend?.client;

  if (!client) {
    throw new Error(
      'Backend ist nicht verfügbar.'
    );
  }


  /*
   * Alle voneinander unabhängigen Daten parallel laden.
   */
  const [
    competitionResult,
    participantsResult,
    entriesResult,
    resultsResult,
    achievementsResult
  ] =
    await Promise.all([

      client
        .from('competitions')
        .select('*')
        .eq(
          'id',
          competitionId
        )
        .maybeSingle(),


      client
        .from(
          'competition_participants'
        )
        .select(
          'id,competition_id,' +
          'athlete_profile_id,status,' +
          'created_at'
        )
        .eq(
          'competition_id',
          competitionId
        ),


      client
        .from(
          'competition_entries'
        )
        .select(
          'id,competition_id,' +
          'athlete_profile_id,' +
          'discipline,round,' +
          'start_date,starts_at,' +
          'start_number,' +
          'section_label,' +
          'heat_label,lane_label,' +
          'group_label,' +
          'sequence_number,status,' +
          'source_type,source_key'
        )
        .eq(
          'competition_id',
          competitionId
        ),


      client
        .from(
          'competition_results'
        )
        .select(
          'id,competition_id,' +
          'athlete_profile_id'
        )
        .eq(
          'competition_id',
          competitionId
        ),


      client
        .from('achievements')
        .select(
          'id,competition_id,status'
        )
        .eq(
          'competition_id',
          competitionId
        )
        .is(
          'deleted_at',
          null
        )
    ]);


  /*
   * Veranstaltung selbst ist zwingend.
   */
  if (competitionResult.error) {
    throw competitionResult.error;
  }

  if (!competitionResult.data) {
    throw new Error(
      'Veranstaltung wurde nicht gefunden.'
    );
  }


  /*
   * Weitere Abfragen dürfen nicht still scheitern.
   * Sonst würde die Übersicht z.B. "0 Ergebnisse"
   * anzeigen, obwohl lediglich die Abfrage fehlschlug.
   */
  const checks = [
    {
      name: 'Teilnehmende',
      result: participantsResult
    },
    {
      name: 'Starts',
      result: entriesResult
    },
    {
      name: 'Ergebnisse',
      result: resultsResult
    },
    {
      name: 'Meldungen',
      result: achievementsResult
    }
  ];


  for (const check of checks) {

    if (check.result.error) {

      console.error(
        '[Workspace Quality] ' +
        check.name +
        ' konnten nicht geladen werden:',
        check.result.error
      );

      throw new Error(
        check.name +
        ' konnten nicht geladen werden.'
      );
    }
  }


  const data = {

    competition:
      competitionResult.data,

    participants:
      participantsResult.data || [],

    entries:
      entriesResult.data || [],

    results:
      resultsResult.data || [],

    achievements:
      achievementsResult.data || []
  };


  const quality =
    competitionWorkspaceQuality(
      data
    );


  console.info(
    '[Workspace Quality]',
    {
      competitionId:
        competitionId,

      participants:
        quality.participants.total,

      starts:
        quality.starts.total,

      results:
        quality.results.total,

      achievements:
        quality.achievements.total,

      status:
        quality.overallStatus
    }
  );


  return {
    ...data,

    quality:
      quality
  };
}


function competitionWorkspaceStatusMeta(
  status
) {
  const map = {
    ready: {
      icon: '●',
      color: '#15803d',
      label: 'Bereit'
    },

    partial: {
      icon: '●',
      color: '#b45309',
      label: 'Teilweise'
    },

    attention: {
      icon: '●',
      color: '#b91c1c',
      label: 'Handlungsbedarf'
    },

    blocked: {
      icon: '○',
      color: '#64748b',
      label: 'Noch nicht verfügbar'
    },

    empty: {
      icon: '○',
      color: '#64748b',
      label: 'Noch keine Daten'
    }
  };

  return (
    map[status] ||
    map.empty
  );
}


function competitionWorkspaceMetricHtml(
  title,
  value,
  subtitle,
  status
) {
  const meta =
    competitionWorkspaceStatusMeta(
      status
    );

  return `
    <div style="
      border:1px solid var(--slzb-border);
      border-radius:12px;
      padding:16px;
      background:var(--slzb-bg-secondary);
      min-width:0">

      <div style="
        font-size:.72rem;
        font-weight:800;
        text-transform:uppercase;
        color:var(--slzb-text-muted)">
        ${esc(title)}
      </div>

      <div style="
        font-size:2rem;
        font-weight:900;
        margin-top:5px">
        ${esc(value)}
      </div>

      <div style="
        font-size:.8rem;
        margin-top:4px;
        color:${meta.color}">
        ${meta.icon}
        ${esc(subtitle)}
      </div>

    </div>
  `;
}


function competitionWorkspaceOutputHtml(
  title,
  output
) {
  const meta =
    competitionWorkspaceStatusMeta(
      output.status
    );

  return `
    <div style="
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:14px;
      padding:12px 0;
      border-bottom:1px solid var(--slzb-border)">

      <div style="min-width:0">

        <div style="font-weight:800">
          ${esc(title)}
        </div>

        <div style="
          font-size:.78rem;
          color:var(--slzb-text-muted)">
          ${esc(output.reason)}
        </div>

      </div>

      <div style="
        white-space:nowrap;
        color:${meta.color};
        font-size:.78rem;
        font-weight:800">
        ${meta.icon}
        ${meta.label}
      </div>

    </div>
  `;
}


function competitionWorkspaceActionHtml(
  action
) {
  const colors = {
    warning: '#b91c1c',
    info: '#b45309',
    success: '#15803d'
  };

  return `
    <div style="
      border-left:4px solid
        ${colors[action.level] || '#64748b'};
      padding:10px 12px;
      background:var(--slzb-bg-secondary);
      border-radius:0 8px 8px 0;
      margin-bottom:8px">

      <div style="font-weight:800">
        ${esc(action.title)}
      </div>

      <div style="
        font-size:.8rem;
        color:var(--slzb-text-muted);
        margin-top:2px">
        ${esc(action.text)}
      </div>

    </div>
  `;
}


function competitionWorkspaceDashboardHtml(
  data
) {
  const q =
    data.quality;

  const competition =
    data.competition || {};

  const name =
    competition.name ||
    competition.veranstaltung ||
    'Veranstaltung';

  const actions =
    q.actions.filter(
      action =>
        action.level !== 'success'
    );

  return `
    <div style="
      display:flex;
      flex-direction:column;
      gap:18px">

      <section>
        <div style="
          font-size:.75rem;
          color:var(--slzb-text-muted);
          font-weight:800;
          text-transform:uppercase">
          Veranstaltungs-Workspace
        </div>

        <h2 style="margin:4px 0 0">
          ${esc(name)}
        </h2>
      </section>


      <section>
        <div style="
          display:grid;
          grid-template-columns:
            repeat(auto-fit,minmax(160px,1fr));
          gap:10px">

          ${competitionWorkspaceMetricHtml(
            'Teilnehmende',
            q.participants.total,
            q.participants.missing
              ? q.participants.missing +
                ' Zuordnungen offen'
              : q.participants.matched +
                ' Profile zugeordnet',
            q.participants.status
          )}

          ${competitionWorkspaceMetricHtml(
            'Starts',
            q.starts.total,
            q.starts.withoutTime
              ? q.starts.withoutTime +
                ' ohne genaue Uhrzeit'
              : 'Startdaten vollständig',
            q.starts.status
          )}

          ${competitionWorkspaceMetricHtml(
            'Ergebnisse',
            q.results.total,
            q.results.total
              ? 'Ergebnisse vorhanden'
              : 'Noch ausstehend',
            q.results.status
          )}

          ${competitionWorkspaceMetricHtml(
            'Meldungen',
            q.achievements.total,
            q.achievements.total
              ? 'Meldungen verknüpft'
              : 'Noch keine Meldungen',
            q.achievements.status
          )}

        </div>
      </section>


      <section>
        <div style="
          display:flex;
          align-items:center;
          gap:8px;
          margin-bottom:10px">
          <span style="
            width:8px;
            height:8px;
            border-radius:50%;
            background:#7c3aed">
          </span>
          <h3 style="margin:0">Kommunikation</h3>
        </div>

        <div style="
          display:grid;
          grid-template-columns:
            repeat(auto-fit,minmax(220px,1fr));
          gap:10px">

          ${competitionWorkspaceMetricActionHtml(
            competitionId,
            'message-new',
            'Medien & Meldungen',
            q.achievements.total,
            q.achievements.total
              ? 'Meldungen verknüpft'
              : 'Noch keine Meldung erstellt',
            'ready',
            'Meldung erstellen'
          )}

          ${competitionWorkspaceMetricActionHtml(
            competitionId,
            'outputs',
            'Ausgaben',
            Object.values(q.outputs).filter(
              output => output.status === 'ready'
            ).length,
            'Verfügbare Ausgabeformate',
            'ready',
            'Ausgaben öffnen'
          )}
        </div>
      </section>


      <section style="
        display:grid;
        grid-template-columns:
          repeat(auto-fit,minmax(280px,1fr));
        gap:16px">

        <div class="card">
          <div class="card-header">
            <strong>Nächste Schritte</strong>
          </div>

          <div class="card-body">
            ${
              actions.length
                ? actions
                    .slice(0,5)
                    .map(
                      competitionWorkspaceActionHtml
                    )
                    .join('')
                : `
                  <div class="text-muted">
                    Aktuell besteht kein unmittelbarer
                    Handlungsbedarf.
                  </div>
                `
            }
          </div>
        </div>


        <div class="card">
          <div class="card-header">
            <strong>Ausgaben</strong>
          </div>

          <div class="card-body">

            ${competitionWorkspaceOutputHtml(
              'Team vorstellen',
              q.outputs.team
            )}

            ${competitionWorkspaceOutputHtml(
              'Starts & Strecken',
              q.outputs.starts
            )}

            ${competitionWorkspaceOutputHtml(
              'Tagesprogramm',
              q.outputs.schedule
            )}

            ${competitionWorkspaceOutputHtml(
              'Ergebnisse',
              q.outputs.results
            )}

            ${competitionWorkspaceOutputHtml(
              'Rückblick',
              q.outputs.review
            )}

          </div>
        </div>

      </section>

    </div>
  `;
}


async function competitionWorkspaceDashboardTest(
  competitionId
) {
  const data =
    await competitionWorkspaceQualityLoad(
      competitionId
    );

  const overlay =
    document.createElement('div');

  overlay.className =
    'modal-overlay';

  overlay.innerHTML = `
    <div class="modal"
      style="
        max-width:980px;
        width:min(980px,96vw)">

      <div class="modal-header">

        <h3>
          Veranstaltungsübersicht
        </h3>

        <button
          type="button"
          class="btn btn-ghost"
          id="competition-quality-close">
          Schließen
        </button>

      </div>

      <div class="modal-body">
        ${competitionWorkspaceDashboardHtml(
          data
        )}
      </div>

    </div>
  `;

  document.body.appendChild(
    overlay
  );

  overlay
    .querySelector(
      '#competition-quality-close'
    )
    ?.addEventListener(
      'click',
      () => overlay.remove()
    );
}


function competitionWorkspaceDateValue(
  competition,
  keys
) {
  for (const key of keys) {
    const value =
      competition?.[key];

    if (value) {
      return String(value);
    }
  }

  return '';
}


function competitionWorkspacePhase(
  data
) {
  const competition =
    data?.competition || {};

  const quality =
    data?.quality || {};

  const today =
    new Date()
      .toISOString()
      .slice(0,10);

  const startDate =
    competitionWorkspaceDateValue(
      competition,
      [
        'start_date',
        'date_from',
        'event_date',
        'datum_von'
      ]
    ).slice(0,10);

  const endDate =
    competitionWorkspaceDateValue(
      competition,
      [
        'end_date',
        'date_to',
        'event_end_date',
        'datum_bis'
      ]
    ).slice(0,10);


  if (
    quality.results?.total > 0
  ) {
    return 'results';
  }


  if (
    endDate &&
    today > endDate
  ) {
    return 'results';
  }


  if (
    startDate &&
    endDate &&
    today >= startDate &&
    today <= endDate
  ) {
    return 'live';
  }


  if (
    startDate &&
    today >= startDate
  ) {
    return 'live';
  }


  return 'preparation';
}


function competitionWorkspacePhaseHtml(
  phase
) {
  const phases = [
    {
      key: 'preparation',
      label: 'Vorbereitung'
    },
    {
      key: 'live',
      label: 'Wettkampf'
    },
    {
      key: 'results',
      label: 'Ergebnisse'
    },
    {
      key: 'publication',
      label: 'Veröffentlichung'
    }
  ];

  const activeIndex =
    Math.max(
      0,
      phases.findIndex(
        item =>
          item.key === phase
      )
    );

  return `
    <div style="
      display:grid;
      grid-template-columns:
        repeat(4,minmax(0,1fr));
      gap:6px">

      ${phases.map(
        (item,index) => {

          const done =
            index < activeIndex;

          const active =
            index === activeIndex;

          const color =
            done
              ? '#15803d'
              : active
                ? '#003366'
                : '#94a3b8';

          return `
            <div style="
              min-width:0">

              <div style="
                height:5px;
                border-radius:999px;
                background:${color}">
              </div>

              <div style="
                margin-top:5px;
                font-size:.72rem;
                font-weight:
                  ${active ? '900' : '700'};
                color:${color}">
                ${done ? '✓ ' : ''}
                ${esc(item.label)}
              </div>

            </div>
          `;
        }
      ).join('')}

    </div>
  `;
}


function competitionWorkspaceVisibleActions(
  data
) {
  const q =
    data.quality;

  const phase =
    competitionWorkspacePhase(
      data
    );

  const actions =
    [...q.actions];


  /*
   * VOR DEM WETTKAMPF
   *
   * Teilnehmer und Startdaten sind relevant.
   * Fehlende Ergebnisse sind noch kein Problem.
   */
  if (
    phase === 'preparation'
  ) {
    return actions
      .filter(action =>
        !(
          action.area === 'results' &&
          q.results.total === 0
        )
      )
      .sort((a,b) => {

        const weight = {
          participants: 10,
          starts: 20,
          results: 50,
          outputs: 90
        };

        return (
          (weight[a.area] || 70) -
          (weight[b.area] || 70)
        );
      });
  }


  /*
   * WÄHREND DES WETTKAMPFS
   *
   * Ergebnisse rücken nach vorne.
   * Startprobleme bleiben relevant.
   */
  if (
    phase === 'live'
  ) {
    return actions
      .sort((a,b) => {

        const weight = {
          participants: 10,
          results: 20,
          starts: 30,
          outputs: 80
        };

        return (
          (weight[a.area] || 70) -
          (weight[b.area] || 70)
        );
      });
  }


  /*
   * NACH DEM WETTKAMPF
   *
   * Ergebnisse und Ausgaben haben Vorrang.
   */
  return actions
    .sort((a,b) => {

      const weight = {
        results: 10,
        outputs: 20,
        participants: 70,
        starts: 80
      };

      return (
        (weight[a.area] || 60) -
        (weight[b.area] || 60)
      );
    });
}


function competitionWorkspaceDashboardHtmlV2(
  data
) {
  const q =
    data.quality;

  const competition =
    data.competition || {};

  const name =
    competition.name ||
    competition.veranstaltung ||
    'Veranstaltung';

  const phase =
    competitionWorkspacePhase(
      data
    );

  const actions =
    competitionWorkspaceVisibleActions(
      data
    )
      .filter(action =>
        action.level !== 'success'
      )
      .slice(0,5);


  const metric = (
    title,
    value,
    subtitle,
    status
  ) =>
    competitionWorkspaceMetricHtml(
      title,
      value,
      subtitle,
      status
    );


  return `
    <div style="
      display:flex;
      flex-direction:column;
      gap:20px">

      <section>

        <div style="
          font-size:.72rem;
          text-transform:uppercase;
          font-weight:800;
          color:var(--slzb-text-muted)">
          Veranstaltungs-Workspace
        </div>

        <h2 style="
          margin:4px 0 14px">
          ${esc(name)}
        </h2>

        ${competitionWorkspacePhaseHtml(
          phase
        )}

      </section>


      <section style="
        display:grid;
        grid-template-columns:
          repeat(auto-fit,minmax(150px,1fr));
        gap:10px">

        ${metric(
          'Teilnehmende',
          q.participants.total,
          q.participants.missing
            ? q.participants.missing +
              ' Zuordnungen offen'
            : q.participants.matched +
              ' Profile zugeordnet',
          q.participants.status
        )}

        ${metric(
          'Starts',
          q.starts.total,
          q.starts.withoutTime
            ? q.starts.withoutTime +
              ' ohne genaue Uhrzeit'
            : 'Startdaten vollständig',
          q.starts.status
        )}

        ${metric(
          'Ergebnisse',
          q.results.total,
          q.results.total
            ? 'Ergebnisse vorhanden'
            : phase === 'preparation'
              ? 'Nach dem Wettkampf'
              : 'Noch ausstehend',
          q.results.status
        )}

        ${metric(
          'Meldungen',
          q.achievements.total,
          q.achievements.total
            ? 'Meldungen verknüpft'
            : phase === 'preparation'
              ? 'Noch keine erstellt'
              : 'Veröffentlichung offen',
          q.achievements.status
        )}

      </section>


      <section style="
        display:grid;
        grid-template-columns:
          repeat(auto-fit,minmax(280px,1fr));
        gap:16px">


        <div class="card">

          <div class="card-header">
            <strong>
              Nächste Schritte
            </strong>
          </div>

          <div class="card-body">

            ${
              actions.length
                ? actions
                    .map(
                      competitionWorkspaceActionHtml
                    )
                    .join('')
                : `
                  <div class="text-muted">
                    Für die aktuelle Phase besteht
                    kein unmittelbarer Handlungsbedarf.
                  </div>
                `
            }

          </div>
        </div>


        <div class="card">

          <div class="card-header">
            <strong>
              Ausgaben
            </strong>
          </div>

          <div class="card-body">

            ${competitionWorkspaceOutputHtml(
              'Team vorstellen',
              q.outputs.team
            )}

            ${competitionWorkspaceOutputHtml(
              'Starts & Strecken',
              q.outputs.starts
            )}

            ${competitionWorkspaceOutputHtml(
              'Tagesprogramm',
              q.outputs.schedule
            )}

            ${competitionWorkspaceOutputHtml(
              'Ergebnisse',
              q.outputs.results
            )}

            ${competitionWorkspaceOutputHtml(
              'Rückblick',
              q.outputs.review
            )}

          </div>
        </div>

      </section>

    </div>
  `;
}


async function competitionWorkspaceDashboardTestV2(
  competitionId
) {
  const data =
    await competitionWorkspaceQualityLoad(
      competitionId
    );

  const overlay =
    document.createElement('div');

  overlay.className =
    'modal-overlay';

  overlay.innerHTML = `
    <div class="modal"
      style="
        max-width:980px;
        width:min(980px,96vw)">

      <div class="modal-header">

        <h3>
          Veranstaltungsübersicht
        </h3>

        <button
          type="button"
          class="btn btn-ghost"
          data-close-dashboard>
          Schließen
        </button>

      </div>

      <div class="modal-body">
        ${competitionWorkspaceDashboardHtmlV2(
          data
        )}
      </div>

    </div>
  `;

  document.body.appendChild(
    overlay
  );

  overlay
    .querySelector(
      '[data-close-dashboard]'
    )
    ?.addEventListener(
      'click',
      () => overlay.remove()
    );
}


/*
 * ============================================================
 * VERANSTALTUNGS-WORKSPACE: AKTIONSROUTER
 * ============================================================
 */

function competitionWorkspaceCloseOverlay() {
  document
    .querySelectorAll(
      '.modal-overlay'
    )
    .forEach(overlay => {

      if (
        overlay.querySelector(
          '[data-close-dashboard]'
        )
      ) {
        overlay.remove();
      }
    });
}


function competitionWorkspaceSelectBroadcastCompetition(
  competitionId
) {
  const select =
    document.getElementById(
      'broadcast-competition'
    );

  if (!select) {
    return false;
  }

  select.value =
    String(competitionId);

  select.dispatchEvent(
    new Event(
      'change',
      {
        bubbles: true
      }
    )
  );

  return true;
}


async function competitionWorkspaceOpen(
  area,
  competitionId
) {
  if (!competitionId) {
    toast(
      'Keine Veranstaltung ausgewählt.',
      'warning'
    );

    return;
  }


  const id =
    String(competitionId);


  switch (area) {

    /*
     * Veranstaltungsdetail ist aktuell der zentrale
     * Einstieg in Teilnehmer- und Veranstaltungsdaten.
     */
    case 'participants':

      competitionWorkspaceCloseOverlay();

      if (
        typeof zeigeCompetitionDetail ===
        'function'
      ) {
        await zeigeCompetitionDetail(
          id
        );

        return;
      }

      break;


    /*
     * Strukturierte Startverwaltung.
     */
    case 'starts':

      competitionWorkspaceCloseOverlay();

      if (
        typeof startsVerwaltungOeffnen ===
        'function'
      ) {
        await startsVerwaltungOeffnen(
          id
        );

        return;
      }

      break;


    /*
     * Neues Ergebnis mit Veranstaltungskontext.
     */
    case 'result-new':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'ergebnis-erfassen',
        {
          competitionId:
            id
        }
      );

      return;


    /*
     * Ergebnisprotokoll importieren.
     */
    case 'result-import':

      competitionWorkspaceCloseOverlay();

      if (
        typeof zeigeErgebnisImport ===
        'function'
      ) {
        zeigeErgebnisImport(
          id
        );

        return;
      }

      break;


    /*
     * Neue Meldung.
     *
     * competitionId wird bereits als Kontext
     * an navigateTo übergeben. Die Meldungsseite
     * kann diesen Kontext später noch stärker nutzen.
     */
    case 'message-new':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'neue-meldung',
        {
          competitionId:
            id
        }
      );

      return;


    /*
     * Broadcast-Studio öffnen.
     */
    case 'outputs':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast'
      );

      setTimeout(
        () => {
          competitionWorkspaceSelectBroadcastCompetition(
            id
          );
        },
        50
      );

      return;


    /*
     * Teamvorstellung.
     */
    case 'output-team':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast'
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          if (
            typeof broadcastTeamVorstellenOeffnen ===
            'function'
          ) {
            broadcastTeamVorstellenOeffnen();
          }

        },
        80
      );

      return;


    /*
     * Starts & Strecken.
     */
    case 'output-starts':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast'
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          if (
            typeof broadcastProgrammOeffnen ===
            'function'
          ) {
            broadcastProgrammOeffnen(
              'starts'
            );
          }

        },
        80
      );

      return;


    /*
     * Tagesprogramm.
     */
    case 'output-schedule':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast'
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          if (
            typeof broadcastProgrammOeffnen ===
            'function'
          ) {
            broadcastProgrammOeffnen(
              'day'
            );
          }

        },
        80
      );

      return;


    /*
     * Ergebnis-Broadcast.
     */
    case 'output-results':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast'
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          if (
            typeof broadcastAktuelleErgebnisseOeffnen ===
            'function'
          ) {
            broadcastAktuelleErgebnisseOeffnen();
          }

        },
        80
      );

      return;
  }


  console.warn(
    '[Competition Workspace] Aktion nicht verfügbar:',
    {
      area:
        area,

      competitionId:
        id
    }
  );

  toast(
    'Diese Aktion ist noch nicht verfügbar.',
    'warning'
  );
}


function competitionWorkspaceMetricActionHtml(
  competitionId,
  area,
  title,
  value,
  subtitle,
  status,
  actionLabel
) {
  const meta =
    competitionWorkspaceStatusMeta(
      status
    );

  return `
    <button
      type="button"
      onclick="
        competitionWorkspaceOpen(
          '${esc(area)}',
          '${esc(competitionId)}'
        )
      "
      style="
        width:100%;
        text-align:left;
        border:1px solid var(--slzb-border);
        border-radius:12px;
        padding:16px;
        background:var(--slzb-bg-secondary);
        color:inherit;
        cursor:pointer;
        min-width:0">

      <div style="
        font-size:.72rem;
        font-weight:800;
        text-transform:uppercase;
        color:var(--slzb-text-muted)">
        ${esc(title)}
      </div>

      <div style="
        font-size:2rem;
        font-weight:900;
        margin-top:5px">
        ${esc(value)}
      </div>

      <div style="
        font-size:.8rem;
        margin-top:4px;
        color:${meta.color}">
        ${meta.icon}
        ${esc(subtitle)}
      </div>

      <div style="
        margin-top:11px;
        font-size:.76rem;
        font-weight:800;
        color:var(--slzb-primary)">
        ${esc(actionLabel)} →
      </div>

    </button>
  `;
}


function competitionWorkspaceOutputActionHtml(
  competitionId,
  title,
  output,
  area,
  actionLabel = 'Erstellen'
) {
  const meta =
    competitionWorkspaceStatusMeta(
      output.status
    );

  const blocked =
    output.status ===
    'blocked';

  return `
    <div style="
      display:flex;
      align-items:center;
      justify-content:space-between;
      gap:14px;
      padding:12px 0;
      border-bottom:1px solid var(--slzb-border)">

      <div style="min-width:0">

        <div style="
          font-weight:800">
          ${esc(title)}
        </div>

        <div style="
          font-size:.78rem;
          color:var(--slzb-text-muted);
          margin-top:2px">
          ${esc(output.reason)}
        </div>

      </div>

      ${
        blocked
          ? `
            <div style="
              white-space:nowrap;
              color:${meta.color};
              font-size:.76rem;
              font-weight:800">
              ${meta.icon}
              ${meta.label}
            </div>
          `
          : `
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              onclick="
                competitionWorkspaceOpen(
                  '${esc(area)}',
                  '${esc(competitionId)}'
                )
              ">
              ${esc(actionLabel)} →
            </button>
          `
      }

    </div>
  `;
}


function competitionWorkspaceActionButtonHtml(
  competitionId,
  action
) {
  let area =
    null;

  let label =
    null;


  if (
    action.area ===
    'participants'
  ) {
    area =
      'participants';

    label =
      'Teilnehmende öffnen';
  }


  if (
    action.area ===
    'starts'
  ) {
    area =
      'starts';

    label =
      'Starts verwalten';
  }


  if (
    action.area ===
    'results'
  ) {
    area =
      'result-new';

    label =
      'Ergebnis erfassen';
  }


  const content =
    competitionWorkspaceActionHtml(
      action
    );


  if (
    !area ||
    !label
  ) {
    return content;
  }


  return `
    <div style="
      margin-bottom:12px">

      ${content}

      <button
        type="button"
        class="btn btn-ghost btn-sm"
        style="margin-top:4px"
        onclick="
          competitionWorkspaceOpen(
            '${esc(area)}',
            '${esc(competitionId)}'
          )
        ">
        ${esc(label)} →
      </button>

    </div>
  `;
}


function competitionWorkspaceDashboardHtmlV3(
  data
) {
  const q =
    data.quality;

  const competition =
    data.competition || {};

  const competitionId =
    String(
      competition.id || ''
    );

  const name =
    competition.name ||
    competition.veranstaltung ||
    'Veranstaltung';

  const phase =
    competitionWorkspacePhase(
      data
    );

  const actions =
    competitionWorkspaceVisibleActions(
      data
    )
      .filter(action =>
        action.level !== 'success'
      )
      .slice(0,5);


  return `
    <div style="
      display:flex;
      flex-direction:column;
      gap:20px">

      <section>

        <div style="
          font-size:.72rem;
          text-transform:uppercase;
          font-weight:800;
          color:var(--slzb-text-muted)">
          Veranstaltungs-Workspace
        </div>

        <h2 style="
          margin:4px 0 14px">
          ${esc(name)}
        </h2>

        ${competitionWorkspacePhaseHtml(
          phase
        )}

      </section>


      <section>
        <div style="
          display:flex;
          align-items:center;
          gap:8px;
          margin-bottom:10px">
          <span style="
            width:8px;
            height:8px;
            border-radius:50%;
            background:var(--slzb-primary)">
          </span>
          <h3 style="margin:0">Wettkampf</h3>
        </div>

        <div style="
          display:grid;
          grid-template-columns:
            repeat(auto-fit,minmax(160px,1fr));
          gap:10px">

          ${competitionWorkspaceMetricActionHtml(
            competitionId,
            'participants',
            'Teilnehmende',
            q.participants.total,
            q.participants.missing
              ? q.participants.missing +
                ' Zuordnungen offen'
              : q.participants.matched +
                ' Profile zugeordnet',
            q.participants.status,
            'Teilnehmende öffnen'
          )}


          ${competitionWorkspaceMetricActionHtml(
            competitionId,
            'starts',
            'Starts',
            q.starts.total,
            q.starts.withoutTime
              ? q.starts.withoutTime +
                ' ohne genaue Uhrzeit'
              : 'Startdaten vollständig',
            q.starts.status,
            'Starts verwalten'
          )}


          ${competitionWorkspaceMetricActionHtml(
            competitionId,
            'result-new',
            'Ergebnisse',
            q.results.total,
            q.results.total
              ? 'Ergebnisse vorhanden'
              : phase === 'preparation'
                ? 'Nach dem Wettkampf'
                : 'Noch ausstehend',
            q.results.status,
            'Ergebnis erfassen'
          )}
        </div>
      </section>


      <section class="card">

        <div class="card-header">
          <strong>
            Nächste Schritte
          </strong>
        </div>

        <div class="card-body">

          ${
            actions.length
              ? actions
                  .map(action =>
                    competitionWorkspaceActionButtonHtml(
                      competitionId,
                      action
                    )
                  )
                  .join('')
              : `
                <div class="text-muted">
                  Für die aktuelle Phase besteht
                  kein unmittelbarer Handlungsbedarf.
                </div>
              `
          }

        </div>

      </section>


      <section>
        <div style="
          display:flex;
          align-items:center;
          gap:8px;
          margin-bottom:10px">
          <span style="
            width:8px;
            height:8px;
            border-radius:50%;
            background:#7c3aed">
          </span>
          <h3 style="margin:0">Kommunikation</h3>
        </div>

        <div style="
          display:grid;
          grid-template-columns:
            repeat(auto-fit,minmax(280px,1fr));
          gap:16px">

          ${competitionWorkspaceMetricActionHtml(
            competitionId,
            'message-new',
            'Medien & Meldungen',
            q.achievements.total,
            q.achievements.total
              ? 'Meldungen verknüpft'
              : 'Noch keine Meldungen verknüpft',
            q.achievements.status,
            'Meldungen öffnen'
          )}

          <div class="card">

            <div class="card-header"
              style="
                display:flex;
                justify-content:space-between;
                align-items:center">

              <strong>
                Ausgaben
              </strong>

              <button
                type="button"
                class="btn btn-ghost btn-sm"
                onclick="
                  competitionWorkspaceOpen(
                    'outputs',
                    '${esc(competitionId)}'
                  )
                ">
                Alle →
              </button>

            </div>

            <div class="card-body">

              ${competitionWorkspaceOutputActionHtml(
                competitionId,
                'Team vorstellen',
                q.outputs.team,
                'output-team'
              )}

              ${competitionWorkspaceOutputActionHtml(
                competitionId,
                'Starts & Strecken',
                q.outputs.starts,
                'output-starts'
              )}

              ${competitionWorkspaceOutputActionHtml(
                competitionId,
                'Tagesprogramm',
                q.outputs.schedule,
                'output-schedule',
                q.outputs.schedule.status ===
                  'partial'
                  ? 'Öffnen'
                  : 'Erstellen'
              )}

              ${competitionWorkspaceOutputActionHtml(
                competitionId,
                'Ergebnisse',
                q.outputs.results,
                'output-results'
              )}

              ${competitionWorkspaceOutputActionHtml(
                competitionId,
                'Rückblick',
                q.outputs.review,
                'outputs'
              )}

            </div>

          </div>
        </div>
      </section>


      <section style="
        display:flex;
        flex-wrap:wrap;
        gap:8px;
        padding-top:2px">

        <button
          type="button"
          class="btn btn-outline btn-sm"
          onclick="
            competitionWorkspaceOpen(
              'participants',
              '${esc(competitionId)}'
            )
          ">
          Teilnehmende
        </button>

        <button
          type="button"
          class="btn btn-outline btn-sm"
          onclick="
            competitionWorkspaceOpen(
              'starts',
              '${esc(competitionId)}'
            )
          ">
          Starts
        </button>

        <button
          type="button"
          class="btn btn-outline btn-sm"
          onclick="
            competitionWorkspaceOpen(
              'result-new',
              '${esc(competitionId)}'
            )
          ">
          Ergebnisse
        </button>

      </section>

    </div>
  `;
}


async function competitionWorkspaceDashboardTestV3(
  competitionId
) {
  const data =
    await competitionWorkspaceQualityLoad(
      competitionId
    );

  const overlay =
    document.createElement('div');

  overlay.className =
    'modal-overlay';

  overlay.innerHTML = `
    <div class="modal"
      style="
        max-width:1040px;
        width:min(1040px,96vw)">

      <div class="modal-header">

        <h3>
          Veranstaltungsübersicht
        </h3>

        <button
          type="button"
          class="btn btn-ghost"
          data-close-dashboard>
          Schließen
        </button>

      </div>

      <div class="modal-body">

        ${competitionWorkspaceDashboardHtmlV3(
          data
        )}

      </div>

    </div>
  `;

  document.body.appendChild(
    overlay
  );

  overlay
    .querySelector(
      '[data-close-dashboard]'
    )
    ?.addEventListener(
      'click',
      () => overlay.remove()
    );
}


async function competitionWorkspaceEnsureCompetition(
  competitionId
) {
  const id =
    String(
      competitionId || ''
    );

  if (!id) {
    return null;
  }


  /*
   * Zuerst vorhandenen Verwaltungszustand nutzen.
   */
  let competition =
    (
      window._competitionsVerwaltung ||
      []
    ).find(
      item =>
        String(item.id) === id
    );


  if (competition) {
    return competition;
  }


  /*
   * Falls Veranstaltungen noch nicht über die
   * Veranstaltungsverwaltung geladen wurden,
   * laden wir deren vollständigen Zustand nach.
   */
  if (
    typeof ladeCompetitionVerwaltung ===
    'function'
  ) {
    await ladeCompetitionVerwaltung();

    competition =
      (
        window._competitionsVerwaltung ||
        []
      ).find(
        item =>
          String(item.id) === id
      );
  }


  if (competition) {
    return competition;
  }


  console.warn(
    '[Competition Workspace] ' +
    'Veranstaltung nach Nachladen nicht gefunden:',
    id
  );

  return null;
}


async function competitionWorkspaceOpenV2(
  area,
  competitionId
) {
  if (!competitionId) {
    toast(
      'Keine Veranstaltung ausgewählt.',
      'warning'
    );

    return;
  }


  const id =
    String(competitionId);


  /*
   * Für alle veranstaltungsbezogenen Arbeitsbereiche
   * zunächst den vollständigen Verwaltungszustand laden.
   */
  const competition =
    await competitionWorkspaceEnsureCompetition(
      id
    );


  if (!competition) {
    toast(
      'Veranstaltung konnte nicht geladen werden.',
      'warning'
    );

    return;
  }


  switch (area) {

    case 'participants':

      competitionWorkspaceCloseOverlay();

      if (
        typeof zeigeCompetitionDetail ===
        'function'
      ) {
        zeigeCompetitionDetail(
          id
        );

        return;
      }

      break;


    case 'starts':

      competitionWorkspaceCloseOverlay();

      if (
        typeof startsVerwaltungOeffnen ===
        'function'
      ) {
        await startsVerwaltungOeffnen(
          id
        );

        return;
      }

      break;


    case 'result-new':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'ergebnis-erfassen',
        {
          competitionId:
            id
        }
      );

      return;


    case 'result-import':

      competitionWorkspaceCloseOverlay();

      if (
        typeof zeigeErgebnisImport ===
        'function'
      ) {
        zeigeErgebnisImport(
          id
        );

        return;
      }

      break;


    case 'message-new':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'neue-meldung',
        {
          competitionId:
            id
        }
      );

      return;


    case 'outputs':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast',
        {
          competitionId: id,
          returnToCompetitionWorkspace: true
        }
      );

      setTimeout(
        () => {
          competitionWorkspaceSelectBroadcastCompetition(
            id
          );
        },
        120
      );

      return;


    case 'output-team':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast',
        {
          competitionId: id,
          returnToCompetitionWorkspace: true
        }
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          broadcastTeamVorstellenOeffnen?.();

        },
        150
      );

      return;


    case 'output-starts':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast',
        {
          competitionId: id,
          returnToCompetitionWorkspace: true
        }
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          broadcastProgrammOeffnen?.(
            'starts'
          );

        },
        150
      );

      return;


    case 'output-schedule':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast',
        {
          competitionId: id,
          returnToCompetitionWorkspace: true
        }
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          broadcastProgrammOeffnen?.(
            'day'
          );

        },
        150
      );

      return;


    case 'output-results':

      competitionWorkspaceCloseOverlay();

      navigateTo(
        'broadcast',
        {
          competitionId: id,
          returnToCompetitionWorkspace: true
        }
      );

      setTimeout(
        () => {

          competitionWorkspaceSelectBroadcastCompetition(
            id
          );

          broadcastAktuelleErgebnisseOeffnen?.();

        },
        150
      );

      return;
  }


  toast(
    'Diese Aktion ist noch nicht verfügbar.',
    'warning'
  );
}


/*
 * Bestehende Dashboard-Buttons auf Router V2 umleiten.
 */
competitionWorkspaceOpen =
  competitionWorkspaceOpenV2;


/*
 * ============================================================
 * WORKSPACE NAVIGATION CONTEXT
 * ============================================================
 */

window._competitionWorkspaceContext =
  window._competitionWorkspaceContext ||
  {
    competitionId: null,
    active: false
  };


function competitionWorkspaceContextSet(
  competitionId
) {
  window._competitionWorkspaceContext = {
    competitionId:
      String(
        competitionId || ''
      ),

    active:
      Boolean(
        competitionId
      )
  };
}


function competitionWorkspaceContextClear() {
  window._competitionWorkspaceContext = {
    competitionId: null,
    active: false
  };
}


async function competitionWorkspaceReturn() {

  const context =
    window._competitionWorkspaceContext;

  if (
    !context?.active ||
    !context.competitionId
  ) {
    return false;
  }

  /*
   * Eventuell noch offenen Arbeitsdialog schließen.
   */
  document
    .querySelectorAll(
      '.modal-overlay'
    )
    .forEach(
      overlay =>
        overlay.remove()
    );

  await competitionWorkspaceDashboardTestV3(
    context.competitionId
  );

  return true;
}


async function competitionWorkspaceOpenV3(
  area,
  competitionId
) {

  competitionWorkspaceContextSet(
    competitionId
  );

  return await competitionWorkspaceOpenV2(
    area,
    competitionId
  );
}


/*
 * Dashboard benutzt ab jetzt Router V3.
 */
competitionWorkspaceOpen =
  competitionWorkspaceOpenV3;


async function competitionWorkspaceOpenV4(
  area,
  competitionId
) {
  competitionWorkspaceContextSet(
    competitionId
  );

  const id =
    String(
      competitionId || ''
    );

  if (!id) {
    toast(
      'Keine Veranstaltung ausgewählt.',
      'warning'
    );
    return;
  }


  const competition =
    await competitionWorkspaceEnsureCompetition(
      id
    );

  if (!competition) {
    toast(
      'Veranstaltung konnte nicht geladen werden.',
      'warning'
    );
    return;
  }


  /*
   * MODALE ARBEITSBEREICHE
   *
   * Workspace NICHT schließen.
   * Der Arbeitsdialog wird darüber geöffnet.
   */


  if (
    area === 'participants'
  ) {
    if (
      typeof zeigeCompetitionDetail ===
      'function'
    ) {
      zeigeCompetitionDetail(
        id
      );
      return;
    }
  }


  if (
    area === 'starts'
  ) {
    if (
      typeof startsVerwaltungOeffnen ===
      'function'
    ) {
      await startsVerwaltungOeffnen(
        id
      );
      return;
    }
  }


  if (
    area === 'result-import'
  ) {
    if (
      typeof zeigeErgebnisImport ===
      'function'
    ) {
      zeigeErgebnisImport(
        id
      );
      return;
    }
  }


  /*
   * SEITENWECHSEL
   *
   * Diese Bereiche verlassen das Modal-System.
   * Hier wird der Workspace geschlossen,
   * der Veranstaltungskontext bleibt aber erhalten.
   */


  if (
    area === 'result-new'
  ) {
    competitionWorkspaceCloseOverlay();

    navigateTo(
      'ergebnis-erfassen',
      {
        competitionId:
          id,

        returnToCompetitionWorkspace:
          true
      }
    );

    return;
  }


  if (
    area === 'message-new'
  ) {
    competitionWorkspaceCloseOverlay();

    navigateTo(
      'neue-meldung',
      {
        competitionId:
          id,

        returnToCompetitionWorkspace:
          true
      }
    );

    return;
  }


  /*
   * BROADCAST
   *
   * Bewusst weiterhin Seitenwechsel.
   */
  if (
    area === 'outputs' ||
    area === 'output-team' ||
    area === 'output-starts' ||
    area === 'output-schedule' ||
    area === 'output-results'
  ) {
    return await competitionWorkspaceOpenV2(
      area,
      id
    );
  }


  toast(
    'Diese Aktion ist noch nicht verfügbar.',
    'warning'
  );
}


/*
 * V4 wird ab jetzt vom Dashboard verwendet.
 */
competitionWorkspaceOpen =
  competitionWorkspaceOpenV4;
