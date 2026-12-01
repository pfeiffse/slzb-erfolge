// ============================================================
// SLZB-Erfolge v3 - Ergebnis-Update
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function zeigeErgebnisUpdateModal(veranstaltungsId) {
  const liste = ladeGespeicherteVeranstaltungen();
  const v = liste.find(x => x.id === veranstaltungsId);
  if (!v) return;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '560px';

  // Schnell-Platz-Buttons
  const platzButtons = [1,2,3,4,5,6,7,8].map(p => {
    const farben = {1:'#C9A227',2:'#8A9BB0',3:'#C2783A'};
    const emojis = {1:'🥇',2:'🥈',3:'🥉'};
    return `<button onclick="euSetPlatz(${p})" id="eu-platz-btn-${p}"
      style="flex:1;min-width:48px;padding:12px 4px;border-radius:8px;border:2px solid var(--slzb-border);
             background:var(--slzb-bg-secondary);color:var(--slzb-text);font-size:1rem;font-weight:800;
             cursor:pointer;transition:all .15s;font-family:inherit"
      onmouseover="this.style.borderColor='${farben[p]||'#003366'}'"
      onmouseout="if(window._euPlatz!==${p})this.style.borderColor='var(--slzb-border)'">
      ${emojis[p]||p+'.'}</button>`;
  }).join('');

  modal.innerHTML = `
    <div class="modal-header" style="background:linear-gradient(135deg,#003366,#001F4D);color:#fff;border-radius:14px 14px 0 0">
      <div>
        <h3 style="color:#fff;margin-bottom:2px">🏆 Ergebnis-Update</h3>
        <div style="font-size:.78rem;color:rgba(255,255,255,.6)">${esc(v.veranstaltung)}${v.ort?' · '+esc(v.ort):''}</div>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()" style="color:#fff">✕</button>
    </div>
    <div class="modal-body" style="padding:16px">

      <!-- Athlet wählen -->
      <div class="form-group mb-3">
        <label style="font-weight:700;font-size:.82rem;text-transform:uppercase;letter-spacing:.05em;color:var(--slzb-text-muted)">Athlet</label>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">
          ${(v.athleten||[]).map(a => {
            const name = a.name || (a.vorname+' '+a.nachname).trim();
            return `<button onclick="euWaehleAthlet('${esc(name)}',this)"
              style="padding:8px 14px;border-radius:20px;border:2px solid var(--slzb-border);
                     background:var(--slzb-bg-secondary);cursor:pointer;font-size:.85rem;
                     font-weight:600;font-family:inherit;transition:all .15s"
              onmouseover="this.style.borderColor='#003366'"
              onmouseout="if(window._euAthlet!=='${esc(name)}')this.style.borderColor='var(--slzb-border)'">
              ${esc(name)}</button>`;
          }).join('')}
          <button onclick="euWaehleAthlet('__alle__',this)"
            style="padding:8px 14px;border-radius:20px;border:2px solid var(--slzb-border);
                   background:var(--slzb-bg-secondary);cursor:pointer;font-size:.85rem;
                   font-weight:600;font-family:inherit">
            👥 Alle</button>
        </div>
      </div>

      <!-- Platz wählen (große Buttons) -->
      <div class="form-group mb-3">
        <label style="font-weight:700;font-size:.82rem;text-transform:uppercase;letter-spacing:.05em;color:var(--slzb-text-muted)">Platzierung</label>
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
          ${platzButtons}
        </div>
      </div>

      <!-- Disziplin + Ergebnis (kompakt) -->
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
        <div class="form-group">
          <label style="font-size:.78rem;font-weight:700;color:var(--slzb-text-muted)">Disziplin</label>
          <input type="text" id="eu-disziplin" placeholder="z.B. 500m Sprint"
            style="width:100%;margin-top:4px" oninput="euAktualisierePoster()">
        </div>
        <div class="form-group">
          <label style="font-size:.78rem;font-weight:700;color:var(--slzb-text-muted)">Zeit / Ergebnis</label>
          <input type="text" id="eu-ergebnis" placeholder="z.B. 38,42 Sek."
            style="width:100%;margin-top:4px" oninput="euAktualisierePoster()">
        </div>
      </div>

      <!-- Zusatzinfo -->
      <div class="form-group mb-3">
        <input type="text" id="eu-zusatz" placeholder="💬 Zusatzinfo (optional): z.B. Neuer Schulrekord"
          style="width:100%" oninput="euAktualisierePoster()">
      </div>

      <!-- Foto mit Zoom-Editor -->
      <div class="form-group mb-3">
        <label style="font-size:.78rem;font-weight:700;color:var(--slzb-text-muted)">📸 Foto (optional)</label>
        <input type="file" id="eu-bild" accept="image/jpeg,image/png,image/webp"
          onchange="euBildVorschau(this)" style="width:100%;margin-top:4px">
        <div id="eu-bild-editor" style="display:none;margin-top:8px;background:var(--slzb-bg-secondary);border-radius:8px;padding:10px">
          <img id="eu-bild-preview" src="" style="max-height:80px;border-radius:6px;display:block;margin:0 auto 8px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <label style="font-size:.72rem;color:var(--slzb-text-muted);white-space:nowrap">Zoom:</label>
            <input type="range" id="eu-bild-zoom" min="50" max="200" value="100" step="5"
              style="flex:1;min-width:80px" oninput="euBildZoomAktualisieren()">
            <span id="eu-bild-zoom-val" style="font-size:.72rem;color:var(--slzb-text-muted);min-width:35px">100%</span>
            <label style="font-size:.72rem;color:var(--slzb-text-muted);white-space:nowrap">Pos Y:</label>
            <input type="range" id="eu-bild-pos-y" min="0" max="100" value="20" step="5"
              style="flex:1;min-width:80px" oninput="euBildZoomAktualisieren()">
            <button class="btn btn-ghost btn-sm" onclick="euBildEntfernen()" style="font-size:.72rem">✕ Entfernen</button>
          </div>
        </div>
      </div>

      <!-- Live-Vorschau als Canvas-Poster -->\
      <div id=\"eu-vorschau-wrap\" style=\"margin-top:8px\">\
        <div style=\"font-size:.72rem;font-weight:700;color:var(--slzb-text-muted);text-transform:uppercase;letter-spacing:.05em;margin-bottom:4px\">🖼️ Poster-Vorschau</div>\
        <canvas id=\"eu-preview-canvas\" width=\"540\" height=\"675\"\
          style=\"max-width:100%;max-height:260px;display:block;margin:0 auto;border-radius:6px;background:#111\"></canvas>\
      </div>\
      <div id=\"eu-vorschau\" style=\"background:var(--slzb-bg-secondary);border-radius:8px;padding:8px 14px;\
           font-size:.78rem;color:var(--slzb-text-muted);min-height:32px;border:1px solid var(--slzb-border);margin-top:6px\">\
        ← Athlet und Platz wählen für Vorschau\
      </div>\
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-outline" onclick="euErstellePoster('${veranstaltungsId}', false)">🖼️ Nur Poster</button>
      <button class="btn btn-primary" onclick="euErstellePoster('${veranstaltungsId}', true)">📤 Poster + Meldung</button>
    </div>`;

  // State
  window._euPlatz = null;
  window._euAthlet = null;
  window._euVeranstaltungsId = veranstaltungsId;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Keyboard-Shortcuts: 1-8 für Platz
  const keyHandler = e => {
    if (!document.querySelector('.modal-overlay')) { document.removeEventListener('keydown', keyHandler); return; }
    const n = parseInt(e.key);
    if (n >= 1 && n <= 8) {
      const btn = document.getElementById(`eu-platz-btn-${n}`);
      if (btn) btn.click();
    }
  };
  document.addEventListener('keydown', keyHandler);
}

// Athlet wählen
function euWaehleAthlet(name, btn) {
  window._euAthlet = name;
  document.querySelectorAll('[onclick^="euWaehleAthlet"]').forEach(b => {
    b.style.borderColor = 'var(--slzb-border)';
    b.style.background = 'var(--slzb-bg-secondary)';
    b.style.color = 'var(--slzb-text)';
  });
  btn.style.borderColor = '#003366';
  btn.style.background = '#003366';
  btn.style.color = '#fff';
  euAktualisierePoster();
}

// Platz wählen
function euSetPlatz(platz) {
  window._euPlatz = platz;
  const farben = {1:'#C9A227',2:'#8A9BB0',3:'#C2783A'};
  document.querySelectorAll('[id^="eu-platz-btn-"]').forEach(b => {
    b.style.borderColor = 'var(--slzb-border)';
    b.style.background = 'var(--slzb-bg-secondary)';
    b.style.color = 'var(--slzb-text)';
  });
  const btn = document.getElementById(`eu-platz-btn-${platz}`);
  if (btn) {
    const f = farben[platz] || '#003366';
    btn.style.borderColor = f;
    btn.style.background = f;
    btn.style.color = platz <= 3 ? '#000' : '#fff';
  }
  euAktualisierePoster();
}

// Live-Vorschau aktualisieren
async function euAktualisierePoster() {
  const vorschau = document.getElementById('eu-vorschau');
  const vorschauWrap = document.getElementById('eu-vorschau-wrap');
  if (!vorschau) return;
  const athlet = window._euAthlet;
  const platz = window._euPlatz;
  const disziplin = document.getElementById('eu-disziplin')?.value.trim();
  const ergebnis = document.getElementById('eu-ergebnis')?.value.trim();
  const zusatz = document.getElementById('eu-zusatz')?.value.trim();

  if (!athlet || !platz) {
    vorschau.textContent = '← Athlet und Platz wählen für Vorschau';
    if (vorschauWrap) vorschauWrap.style.display = 'none';
    return;
  }

  const mi = {1:'🥇',2:'🥈',3:'🥉'};
  const platzText = `${mi[platz]||''} ${platz}. Platz`;
  const parts = [
    athlet !== '__alle__' ? `<strong>${esc(athlet)}</strong>` : '<strong>Alle Athleten</strong>',
    platzText,
    disziplin ? `in ${esc(disziplin)}` : '',
    ergebnis ? `(${esc(ergebnis)})` : '',
    zusatz ? `· ${esc(zusatz)}` : '',
  ].filter(Boolean);

  vorschau.innerHTML = `✅ ${parts.join(' ')}`;
  vorschau.style.color = 'var(--slzb-text)';
  vorschau.style.borderColor = '#4caf50';

  // Canvas-Vorschau zeichnen
  const canvas = document.getElementById('eu-preview-canvas');
  if (!canvas || typeof zeichneAthletPortrait !== 'function') return;

  if (vorschauWrap) vorschauWrap.style.display = 'block';

  // Zoom-Controls anzeigen wenn Bild vorhanden
  const zoomControls = document.getElementById('eu-zoom-controls');
  if (zoomControls) zoomControls.style.display = window._euBildDataUrl ? 'block' : 'none';

  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  // Bild laden
  let bild = null;
  if (window._euBildDataUrl) {
    try {
      bild = await new Promise((res) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = window._euBildDataUrl;
      });
      // Zoom/Position anwenden
      if (bild) {
        window._bildZoom = window._euBildZoom || 1.0;
        window._bildOffset = { x: 0.5, y: window._euBildPosY || 0.2 };
      }
    } catch(e) { bild = null; }
  }

  // Veranstaltung aus Workspace
  const v = window._euVeranstaltungsId
    ? (ladeGespeicherteVeranstaltungen() || []).find(x => x.id === window._euVeranstaltungsId)
    : null;

  const athletName = athlet === '__alle__' ? (v?.veranstaltung || 'Alle') : athlet;
  const nameParts = athletName.trim().split(' ');

  await zeichneAthletPortrait(ctx, W, H, {
    vorname: nameParts.slice(0, -1).join(' ') || athletName,
    nachname: nameParts.length > 1 ? nameParts[nameParts.length-1] : '',
    sportart: v?.sportart || '',
    veranstaltung: v?.veranstaltung || '',
    ort: v?.ort || '',
    kader: disziplin || '',
    erfolge: [
      `${platz}. Platz${disziplin ? ' – ' + disziplin : ''}${ergebnis ? ' (' + ergebnis + ')' : ''}`,
      ...(zusatz ? [zusatz] : []),
    ],
    bild,
    akzent: 'rot',
  });
}



// ── Instagram Teilen ──────────────────────────────────────────
async function teileAufInstagram(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) { toast('Kein Poster gefunden', 'warning'); return; }

  // Poster als Blob
  const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
  const dateiname = `SLZB_${new Date().toISOString().slice(0,10)}.png`;

  // Methode 1: Web Share API (Mobile - öffnet direkt Instagram)
  if (navigator.share && navigator.canShare?.({ files: [new File([blob], dateiname, {type:'image/png'})] })) {
    try {
      await navigator.share({
        files: [new File([blob], dateiname, { type: 'image/png' })],
        title: 'SLZB-Erfolge',
      });
      toast('✅ Teilen-Dialog geöffnet', 'success');
      return;
    } catch(e) {
      if (e.name !== 'AbortError') console.warn('Share:', e.message);
    }
  }

  // Methode 2: Clipboard API (Desktop)
  if (navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
      ]);
      toast('📋 Bild in Zwischenablage kopiert! Jetzt Instagram öffnen und einfügen.', 'success', 6000);
      // Instagram öffnen
      setTimeout(() => {
        window.open('https://www.instagram.com/', '_blank');
      }, 1500);
      return;
    } catch(e) {
      console.warn('Clipboard:', e.message);
    }
  }

  // Methode 3: Download + Instagram-Link
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = dateiname;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 300);

  // Instagram-Hinweis
  zeigeInstagramHinweis(dateiname);
}

function zeigeInstagramHinweis(dateiname) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '400px';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>📱 Auf Instagram teilen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div style="text-align:center;padding:8px 0">
        <div style="font-size:3rem;margin-bottom:12px">📥</div>
        <p style="font-weight:700;margin-bottom:8px">Bild wurde heruntergeladen!</p>
        <p style="font-size:.85rem;color:var(--slzb-text-muted);line-height:1.6;margin-bottom:16px">
          <strong>Auf dem Smartphone:</strong><br>
          1. Instagram App öffnen<br>
          2. Neuer Beitrag → Bild aus Galerie wählen<br>
          3. „${esc(dateiname)}" auswählen
        </p>
        <p style="font-size:.85rem;color:var(--slzb-text-muted);line-height:1.6">
          <strong>Auf dem Desktop:</strong><br>
          1. instagram.com öffnen<br>
          2. Neuer Beitrag → Bild hochladen
        </p>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
      <button class="btn btn-primary" onclick="window.open('https://www.instagram.com/','_blank');this.closest('.modal-overlay').remove()">
        📱 Instagram öffnen
      </button>
    </div>`;
  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

function euBildVorschau(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const preview = document.getElementById('eu-bild-preview');
    const editor = document.getElementById('eu-bild-editor');
    if (preview) { preview.src = ev.target.result; }
    if (editor) editor.style.display = 'block';
    window._euBildDataUrl = ev.target.result;
    // Zoom zurücksetzen
    const zoom = document.getElementById('eu-bild-zoom');
    const posY = document.getElementById('eu-bild-pos-y');
    if (zoom) zoom.value = 100;
    if (posY) posY.value = 20;
    euBildZoomAktualisieren();
  };
  reader.readAsDataURL(file);
}

function euBildZoomAktualisieren() {
  const zoom = parseInt(document.getElementById('eu-bild-zoom')?.value || 100);
  const posY = parseInt(document.getElementById('eu-bild-pos-y')?.value || 20);
  const zoomVal = document.getElementById('eu-bild-zoom-val');
  if (zoomVal) zoomVal.textContent = zoom + '%';
  // Speichere Zoom/Position für Poster-Rendering
  window._euBildZoom = zoom / 100;
  window._euBildPosY = posY / 100;
  // Vorschau-Bild aktualisieren
  const preview = document.getElementById('eu-bild-preview');
  if (preview) {
    preview.style.objectFit = 'cover';
    preview.style.objectPosition = `center ${posY}%`;
    preview.style.transform = `scale(${zoom/100})`;
    preview.style.transformOrigin = `center ${posY}%`;
  }
  euAktualisierePoster();
}

function euBildEntfernen() {
  window._euBildDataUrl = null;
  window._euBildZoom = 1.0;
  window._euBildPosY = 0.2;
  const preview = document.getElementById('eu-bild-preview');
  const editor = document.getElementById('eu-bild-editor');
  const input = document.getElementById('eu-bild');
  if (preview) { preview.src = ''; }
  if (editor) editor.style.display = 'none';
  if (input) input.value = '';
  euAktualisierePoster();
}

async function euErstellePoster(veranstaltungsId, mitMeldung) {
  const liste = ladeGespeicherteVeranstaltungen();
  const v = liste.find(x => x.id === veranstaltungsId);
  if (!v) return;

  const athletName = document.getElementById('eu-athlet')?.value;
  const disziplin  = document.getElementById('eu-disziplin')?.value.trim();
  const platz      = parseInt(document.getElementById('eu-platz')?.value) || null;
  const ergebnis   = document.getElementById('eu-ergebnis')?.value.trim();
  const zusatz     = document.getElementById('eu-zusatz')?.value.trim();

  if (!athletName) { toast('Bitte Athleten auswählen', 'warning'); return; }
  if (!platz) { toast('Bitte Platzierung wählen', 'warning'); return; }

  document.querySelector('.modal-overlay')?.remove();
  toast('⏳ Poster wird erstellt...', 'info');

  // Bild laden (mit Zoom/Position)
  let bild = null;
  if (window._euBildDataUrl) {
    bild = await new Promise(res => {
      const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null);
      img.src = window._euBildDataUrl;
    });
    // Zoom und Position für Canvas übernehmen
    window._bildZoom = window._euBildZoom || 1.0;
    window._bildOffset = { x: 0.5, y: window._euBildPosY || 0.2 };
    // NICHT zurücksetzen - damit Bild beim nächsten Mal noch da ist
  }

  // Athlet-Daten aus Workspace
  const athlet = athletName === '__alle__'
    ? { name: v.veranstaltung, vorname: '', nachname: '' }
    : (v.athleten||[]).find(a => (a.name||a.vorname+' '+a.nachname) === athletName) || { name: athletName };

  // Poster erstellen
  const W = 1080, H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  window._bildOffset = { x: 0.5, y: 0.2 };
  window._bildZoom = 1.0;

  await zeichneAthletPortrait(ctx, W, H, {
    ...athlet,
    sportart: v.sportart || '',
    veranstaltung: v.veranstaltung,
    ort: v.ort || '',
    kader: disziplin || athlet.kader || '',
    ziel: ergebnis ? `${platz ? platz+'. Platz' : ''} ${ergebnis}`.trim() : zusatz || '',
    erfolge: [
      ...(platz ? [`${platz}. Platz${disziplin?' – '+disziplin:''}${ergebnis?' ('+ergebnis+')':''}`] : []),
      ...(zusatz ? [zusatz] : []),
    ],
    bild,
    akzent: 'rot',
  });

  // Download
  const a = document.createElement('a');
  a.download = `SLZB_Update_${(athlet.name||'').replace(/\s+/g,'_')}_${new Date().toISOString().slice(0,10)}.png`;
  canvas.toBlob(blob => { a.href = URL.createObjectURL(blob); a.click(); }, 'image/png');

  // Optional: Meldung direkt in Supabase erstellen (mit Bild)
  if (mitMeldung && platz) {
    toast('⏳ Meldung wird erstellt...', 'info');
    try {
      const beteiligte = athlet.name !== v.veranstaltung
        ? [{ schuelerId: null, anzeigename: athlet.name || athletName, rolle: 'Athlet', einwilligungsstatus: 'Nicht geprüft' }]
        : [];

      const result = await DB.erstelleErfolg({
        meldungsart: 'Einzelerfolg',
        titel: `${platz}. Platz${disziplin ? ' – ' + disziplin : ''} bei ${v.veranstaltung}`,
        sportartText: v.sportart || '',
        sportartId: null,
        wettbewerbText: v.veranstaltung,
        wettbewerbId: null,
        datum: new Date().toISOString().slice(0, 10),
        ort: v.ort || '',
        ebene: 'International',
        platzierung: platz,
        medaille: platz===1?'Gold':platz===2?'Silber':platz===3?'Bronze':'keine',
        ergebnisText: `${platz}. Platz${disziplin?' – '+disziplin:''}${ergebnis?' ('+ergebnis+')':''}`,
        kurzinfo: zusatz || '',
        quelleUrl: '',
        videoUrl: null,
        status: 'Eingereicht',
      }, beteiligte);

      if (result?.ok) {
        // Bild in Supabase hochladen wenn vorhanden
        if (window._euBildDataUrl) {
          try {
            const userId = Auth.id();
            const dateiname = `${Date.now()}_update_${athlet.name?.replace(/\s+/g,'_')||'athlet'}.jpg`;
            const pfad = `${userId}/${result.id}/${dateiname}`;
            // DataURL → Blob
            const res = await fetch(window._euBildDataUrl);
            const blob = await res.blob();
            const { data: uploadData, error: uploadError } = await Backend.client.storage
              .from('achievement-media').upload(pfad, blob, { cacheControl: '3600', upsert: false, contentType: 'image/jpeg' });
            if (!uploadError) {
              await Backend.client.from('achievement_media').insert([{
                achievement_id: result.id,
                storage_path: uploadData.path || pfad,
                original_name: dateiname,
                mime_type: 'image/jpeg',
                creator: 'Wettkampf-Update',
                source: v.veranstaltung,
                uploaded_by: userId,
                created_at: new Date().toISOString(),
              }]);
              toast(`✅ Meldung ${result.nr} erstellt + Bild gespeichert!`, 'success');
            } else {
              toast(`✅ Meldung ${result.nr} erstellt (Bild-Upload fehlgeschlagen)`, 'warning');
            }
          } catch(imgErr) {
            toast(`✅ Meldung ${result.nr} erstellt (Bild: ${imgErr.message})`, 'warning');
          }
        } else {
          toast(`✅ Meldung ${result.nr} erstellt!`, 'success');
        }
        APP._erfolgeCache = null;
        navigateTo('erfolg-detail', { currentErfolgId: result.id });
      } else {
        throw new Error(result?.fehler || 'Unbekannter Fehler');
      }
    } catch(e) {
      toast('Fehler beim Erstellen der Meldung: ' + e.message, 'danger');
    }
  } else {
    toast('✅ Poster heruntergeladen!', 'success');
  }
}
