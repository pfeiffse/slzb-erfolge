// ============================================================
// SLZB-Erfolge v3 - Foto-Karussell
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Foto-Karussell ────────────────────────────────────────────
function zeigeFotoKarussellModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.style.maxWidth = '700px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>📸 Foto-Karussell erstellen</h3>
      <button class="btn btn-ghost btn-sm close-x">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="color:#fff">Titel <span class="required">*</span></label>
          <input type="text" id="fk-titel" placeholder="z.B. Frühstück der Champions 2026"
            style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px;width:100%">
        </div>
        <div class="form-group">
          <label style="color:#fff">Untertitel / Kategorie</label>
          <input type="text" id="fk-untertitel" placeholder="z.B. SLZB Berlin · November 2026"
            style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px;width:100%">
        </div>
        <div class="form-group">
          <label style="color:#fff">Datum</label>
          <input type="date" id="fk-datum"
            style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px;width:100%">
        </div>
        <div class="form-group">
          <label style="color:#fff">Akzentfarbe</label>
          <select id="fk-akzent" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px;width:100%">
            <option value="grau">⚪ Grau (Schulnachrichten)</option>
            <option value="rot">🔴 Rot (Sporterfolge)</option>
            <option value="blau">🔵 Blau (Personen/Events)</option>
            <option value="gruen">🟢 Grün (Events/Termine)</option>
          </select>
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label style="color:#fff">Deckblatt-Hintergrundbild (optional)</label>
          <input type="file" id="fk-deckbild" accept="image/jpeg,image/png,image/webp"
            style="width:100%;font-size:.85rem" onchange="fkDeckbildVorschau(this)">
          <img id="fk-deckbild-preview" src="" alt="Vorschau"
            style="display:none;max-height:80px;max-width:100%;margin-top:6px;border-radius:6px;object-fit:cover">
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label style="color:#fff">📸 Fotos hochladen (mehrere möglich)</label>
          <input type="file" id="fk-fotos" accept="image/jpeg,image/png,image/webp"
            multiple style="width:100%;font-size:.85rem" onchange="fkFotosVorschau(this)">
          <div id="fk-fotos-preview" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"></div>
          <div class="form-hint">Jedes Foto wird eine eigene Karussell-Folie. Reihenfolge = Upload-Reihenfolge.</div>
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label style="color:#fff">Bildunterschrift (gilt für alle Fotos, optional)</label>
          <input type="text" id="fk-caption" placeholder="z.B. Frühstück der Champions · SLZB Berlin"
            style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px;width:100%">
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost close-btn">Abbrechen</button>
      <button class="btn btn-primary" onclick="erstelleFotoKarussell()">📸 Karussell erstellen & herunterladen</button>
    </div>`;

  modal.querySelector('.close-x').onclick = () => overlay.remove();
  modal.querySelector('.close-btn').onclick = () => overlay.remove();
  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Heutiges Datum vorausfüllen
  const heute = new Date().toISOString().slice(0,10);
  document.getElementById('fk-datum').value = heute;
}

function fkDeckbildVorschau(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const preview = document.getElementById('fk-deckbild-preview');
    if (preview) { preview.src = ev.target.result; preview.style.display = 'block'; }
    window._fkDeckbildDataUrl = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function fkFotosVorschau(input) {
  const files = [...(input?.files || [])];
  const container = document.getElementById('fk-fotos-preview');
  if (!container) return;
  container.innerHTML = '';
  window._fkFotoDataUrls = [];

  files.forEach((file, i) => {
    const reader = new FileReader();
    reader.onload = ev => {
      window._fkFotoDataUrls[i] = ev.target.result;
      // Vorschau-Thumbnail
      const img = document.createElement('img');
      img.src = ev.target.result;
      img.style.cssText = 'height:60px;width:60px;object-fit:cover;border-radius:4px;border:2px solid #444';
      img.title = file.name;
      container.appendChild(img);
    };
    reader.readAsDataURL(file);
  });
}

async function erstelleFotoKarussell() {
  const titel      = document.getElementById('fk-titel')?.value.trim();
  const untertitel = document.getElementById('fk-untertitel')?.value.trim() || '';
  const datum      = document.getElementById('fk-datum')?.value || '';
  const akzent     = document.getElementById('fk-akzent')?.value || 'grau';
  const caption    = document.getElementById('fk-caption')?.value.trim() || '';

  if (!titel) { toast('Bitte Titel eingeben', 'warning'); return; }

  const fotoUrls = window._fkFotoDataUrls?.filter(Boolean) || [];
  if (!fotoUrls.length) { toast('Bitte mindestens ein Foto hochladen', 'warning'); return; }

  document.querySelector('.modal-overlay')?.remove();

  // Deckbild laden
  let deckbild = null;
  if (window._fkDeckbildDataUrl) {
    deckbild = await new Promise(res => {
      const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null);
      img.src = window._fkDeckbildDataUrl;
    });
  }

  // Fotos laden
  const fotoImgs = await Promise.all(fotoUrls.map(url => new Promise(res => {
    const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null);
    img.src = url;
  })));

  // Datum formatieren
  const datumText = datum ? new Date(datum + 'T12:00:00').toLocaleDateString('de-DE', {
    day: '2-digit', month: 'long', year: 'numeric'
  }) : '';

  // Optionen speichern
  window._fkOpts = { titel, untertitel, datum: datumText, akzent, caption };
  window._fkDeckbild = deckbild;
  window._fkFotoImgs = fotoImgs;
  window._fkBildSettings = fotoImgs.map(() => ({ x: 0.5, y: 0.5, zoom: 1.0 }));
  // Deckbild-Settings separat
  window._fkDeckbildSettings = { x: 0.5, y: 0.5, zoom: 1.0 };
  // Individuelle Captions pro Foto (leer = Standard-Caption)
  window._fkCaptions = fotoImgs.map(() => '');

  // Vorschau-Modal öffnen (0 = Deckblatt, 1..n = Fotos)
  await zeigeFotoKarussellVorschau();
}

async function zeigeFotoKarussellVorschau() {
  const opts    = window._fkOpts;
  const fotos   = window._fkFotoImgs;
  const gesamt  = fotos.length + 1;

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.style.maxWidth = '900px';

  // Tab-Labels: Deckblatt + Foto 1..n
  const tabs = ['Deckblatt', ...fotos.map((_,i) => `Foto ${i+1}`)];

  modal.innerHTML = `
    <div class="modal-header">
      <h3>📸 Vorschau & Bildausschnitt</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove();zeigeFotoKarussellModal()">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">
      <div id="fkv-tabs" class="tabs mb-3" style="flex-wrap:wrap;gap:4px;display:flex">
        ${tabs.map((t,i) => `<button class="tab-btn ${i===0?'active':''}" onclick="fkvWechsle(${i})">${t}</button>`).join('')}
      </div>
      <div style="text-align:center;margin-bottom:12px">
        <canvas id="fkv-canvas" width="540" height="675"
          style="max-width:100%;max-height:55vh;display:block;margin:0 auto;border-radius:8px;background:#000"></canvas>
      </div>
      <div id="fkv-editor" style="background:rgba(255,255,255,.06);border-radius:8px;padding:12px">
        <div style="font-size:.78rem;color:#888;font-weight:700;letter-spacing:1px;text-transform:uppercase;margin-bottom:8px">Bildausschnitt</div>
        <div style="margin-bottom:10px">
          <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:4px;font-size:.82rem">
            <span>🔍 Zoom</span><span id="fkv-zoom-lbl" style="color:#E2001A">100%</span>
          </label>
          <input type="range" id="fkv-zoom" min="30" max="300" step="5" value="100"
            style="width:100%;accent-color:#E2001A" oninput="fkvAktualisiere()">
        </div>
        <div style="margin-bottom:10px">
          <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:4px;font-size:.82rem">
            <span>↔ Horizontal</span><span id="fkv-ox-lbl" style="color:#888">50%</span>
          </label>
          <input type="range" id="fkv-ox" min="0" max="100" value="50"
            style="width:100%;accent-color:#003366" oninput="fkvAktualisiere()">
        </div>
        <div style="margin-bottom:10px">
          <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:4px;font-size:.82rem">
            <span>↕ Vertikal</span><span id="fkv-oy-lbl" style="color:#888">50%</span>
          </label>
          <input type="range" id="fkv-oy" min="0" max="100" value="50"
            style="width:100%;accent-color:#003366" oninput="fkvAktualisiere()">
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="fkvEinpassen()">⊡ Einpassen</button>
          <button class="btn btn-ghost btn-sm" onclick="fkvPreset(50,20,100)">↑ Gesicht oben</button>
          <button class="btn btn-ghost btn-sm" onclick="fkvPreset(50,50,100)">⊙ Zentrieren</button>
          <button class="btn btn-ghost btn-sm" onclick="fkvPreset(50,30,150)">🔍 Zoom Gesicht</button>
        </div>
        <div id="fkv-caption-wrap" style="margin-top:12px;display:none">
          <label style="font-weight:600;font-size:.82rem;color:#ccc;display:block;margin-bottom:4px">
            💬 Bildunterschrift für dieses Foto
          </label>
          <input type="text" id="fkv-caption-einzeln"
            placeholder="z.B. Ehrengäste beim Frühstück der Champions"
            maxlength="80"
            style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:7px 10px;font-size:.85rem"
            oninput="fkvCaptionSpeichern();fkvCaptionZaehler(this)">
          <div style="display:flex;justify-content:space-between;margin-top:3px">
            <span style="font-size:.72rem;color:#666">Leer lassen = Standard-Bildunterschrift verwenden</span>
            <span id="fkv-caption-zaehler" style="font-size:.72rem;color:#666">0/80</span>
          </div>
          <div id="fkv-caption-hinweis" style="font-size:.72rem;margin-top:2px;display:none"></div>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove();zeigeFotoKarussellModal()">← Zurück</button>
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-primary" onclick="fkvStarteDownload()">📥 Alle herunterladen</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  window._fkvAktuellerIdx = 0;

  // Globale Editor-Funktionen
  window.fkvWechsle = async (idx) => {
    // Aktuelle Settings + Caption speichern
    fkvSpeichereSettings(window._fkvAktuellerIdx);
    fkvCaptionSpeichern();
    window._fkvAktuellerIdx = idx;
    // Tabs aktualisieren
    document.querySelectorAll('#fkv-tabs .tab-btn').forEach((b,i) => b.classList.toggle('active', i===idx));
    // Regler auf gespeicherte Werte setzen
    fkvLadeSettings(idx);
    // Caption-Feld: nur bei Fotos (nicht Deckblatt)
    const captionWrap = document.getElementById('fkv-caption-wrap');
    const captionInput = document.getElementById('fkv-caption-einzeln');
    if (captionWrap) captionWrap.style.display = idx === 0 ? 'none' : 'block';
    if (captionInput && idx > 0) {
      captionInput.value = window._fkCaptions?.[idx-1] || '';
      captionInput.placeholder = window._fkOpts?.caption
        ? `Standard: "${window._fkOpts.caption}"`
        : 'z.B. Ehrengäste beim Frühstück der Champions';
    }
    await fkvRenderVorschau(idx);
  };

  window.fkvCaptionSpeichern = () => {
    const idx = window._fkvAktuellerIdx;
    if (idx === 0) return;
    const val = document.getElementById('fkv-caption-einzeln')?.value || '';
    if (!window._fkCaptions) window._fkCaptions = [];
    window._fkCaptions[idx-1] = val;
  };

  window.fkvCaptionZaehler = (input) => {
    const len = input.value.length;
    const zaehler = document.getElementById('fkv-caption-zaehler');
    const hinweis = document.getElementById('fkv-caption-hinweis');
    if (!zaehler) return;
    zaehler.textContent = `${len}/80`;
    // Farbliche Warnung
    if (len > 70) {
      zaehler.style.color = '#E2001A';
      if (hinweis) {
        hinweis.style.display = 'block';
        hinweis.style.color = '#E2001A';
        hinweis.textContent = len > 50
          ? '⚠️ Langer Text wird auf 2 Zeilen umgebrochen – Lesbarkeit prüfen'
          : '';
      }
    } else if (len > 50) {
      zaehler.style.color = '#C9A227';
      if (hinweis) {
        hinweis.style.display = 'block';
        hinweis.style.color = '#C9A227';
        hinweis.textContent = '💡 Text wird auf 2 Zeilen umgebrochen';
      }
    } else {
      zaehler.style.color = '#4caf50';
      if (hinweis) hinweis.style.display = 'none';
    }
  };

  window.fkvAktualisiere = async () => {
    const x    = parseInt(document.getElementById('fkv-ox')?.value||50)/100;
    const y    = parseInt(document.getElementById('fkv-oy')?.value||50)/100;
    const zoom = parseInt(document.getElementById('fkv-zoom')?.value||100)/100;
    document.getElementById('fkv-zoom-lbl').textContent = Math.round(zoom*100)+'%';
    document.getElementById('fkv-ox-lbl').textContent   = Math.round(x*100)+'%';
    document.getElementById('fkv-oy-lbl').textContent   = Math.round(y*100)+'%';
    fkvSpeichereSettings(window._fkvAktuellerIdx);
    await fkvRenderVorschau(window._fkvAktuellerIdx);
  };

  window.fkvPreset = async (ox, oy, zoom) => {
    document.getElementById('fkv-ox').value   = ox;
    document.getElementById('fkv-oy').value   = oy;
    document.getElementById('fkv-zoom').value = zoom;
    await fkvAktualisiere();
  };

  window.fkvEinpassen = async () => {
    // Berechne optimalen Zoom damit das Bild vollständig sichtbar ist
    const idx  = window._fkvAktuellerIdx;
    const bild = idx === 0 ? window._fkDeckbild : window._fkFotoImgs?.[idx-1];
    if (!bild) return;
    const canvas = document.getElementById('fkv-canvas');
    if (!canvas) return;
    const W = canvas.width, H = canvas.height;
    const bildRatio   = bild.width / bild.height;
    const canvasRatio = W / H;
    let fitZoom;
    if (bildRatio > canvasRatio) {
      // Querformat: Breite passt, Höhe wird abgeschnitten → rauszoomen
      fitZoom = Math.round(canvasRatio / bildRatio * 100);
    } else {
      // Hochformat: passt bereits bei 100%
      fitZoom = 100;
    }
    fitZoom = Math.max(30, Math.min(300, fitZoom));
    document.getElementById('fkv-ox').value   = 50;
    document.getElementById('fkv-oy').value   = 50;
    document.getElementById('fkv-zoom').value = fitZoom;
    await fkvAktualisiere();
  };

  window.fkvStarteDownload = async () => {
    fkvSpeichereSettings(window._fkvAktuellerIdx);
    await fkvDownloadAlle();
  };

  // Caption-Feld initial ausblenden (Deckblatt hat keine Caption)
  const captionWrapInit = document.getElementById('fkv-caption-wrap');
  if (captionWrapInit) captionWrapInit.style.display = 'none';

  await fkvRenderVorschau(0);
}

function fkvSpeichereSettings(idx) {
  const x    = parseInt(document.getElementById('fkv-ox')?.value||50)/100;
  const y    = parseInt(document.getElementById('fkv-oy')?.value||50)/100;
  const zoom = parseInt(document.getElementById('fkv-zoom')?.value||100)/100;
  if (idx === 0) {
    window._fkDeckbildSettings = { x, y, zoom };
  } else {
    window._fkBildSettings[idx-1] = { x, y, zoom };
  }
}

function fkvLadeSettings(idx) {
  const s = idx === 0
    ? (window._fkDeckbildSettings || { x:0.5, y:0.5, zoom:1.0 })
    : (window._fkBildSettings?.[idx-1] || { x:0.5, y:0.5, zoom:1.0 });
  document.getElementById('fkv-ox').value   = Math.round(s.x*100);
  document.getElementById('fkv-oy').value   = Math.round(s.y*100);
  document.getElementById('fkv-zoom').value = Math.round(s.zoom*100);
  document.getElementById('fkv-zoom-lbl').textContent = Math.round(s.zoom*100)+'%';
  document.getElementById('fkv-ox-lbl').textContent   = Math.round(s.x*100)+'%';
  document.getElementById('fkv-oy-lbl').textContent   = Math.round(s.y*100)+'%';
}

async function fkvRenderVorschau(idx) {
  const canvas = document.getElementById('fkv-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0,0,W,H);

  const opts   = window._fkOpts;
  const fotos  = window._fkFotoImgs;
  const gesamt = fotos.length + 1;

  const s = idx === 0
    ? (window._fkDeckbildSettings || { x:0.5, y:0.5, zoom:1.0 })
    : (window._fkBildSettings?.[idx-1] || { x:0.5, y:0.5, zoom:1.0 });

  // Automatisch "Fit"-Zoom berechnen wenn Bild Querformat ist
  // und noch kein manueller Zoom gesetzt wurde
  const bild = idx === 0 ? window._fkDeckbild : fotos[idx-1];
  let zoom = s.zoom;
  if (bild && zoom === 1.0) {
    const bildRatio = bild.width / bild.height;
    const canvasRatio = W / H; // 1080/1350 = 0.8
    if (bildRatio > canvasRatio) {
      // Querformat: Zoom so setzen dass Bild vollständig sichtbar ist
      zoom = canvasRatio / bildRatio;
      // Settings aktualisieren
      if (idx === 0) {
        window._fkDeckbildSettings = { ...s, zoom };
      } else {
        window._fkBildSettings[idx-1] = { ...s, zoom };
      }
      // Regler aktualisieren
      const zoomEl = document.getElementById('fkv-zoom');
      const zoomLbl = document.getElementById('fkv-zoom-lbl');
      if (zoomEl) zoomEl.value = Math.round(zoom*100);
      if (zoomLbl) zoomLbl.textContent = Math.round(zoom*100)+'%';
    }
  }

  window._bildOffset = { x: s.x, y: s.y };
  window._bildZoom   = zoom;

  if (idx === 0) {
    await zeichneFotoKarussellDeckblatt(ctx, W, H, {
      ...opts, bild: window._fkDeckbild, gesamt
    });
  } else {
    const vorschauCaption = window._fkCaptions?.[idx-1] || opts.caption || '';
    await zeichneFotoKarussellFolie(ctx, W, H, {
      bild: fotos[idx-1], akzent: opts.akzent, caption: vorschauCaption,
      nr: idx+1, gesamt
    });
  }
}

async function fkvDownloadAlle() {
  const opts   = window._fkOpts;
  const fotos  = window._fkFotoImgs;
  const gesamt = fotos.length + 1;

  const W = 1080, H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  toast('⏳ Karussell wird erstellt...', 'info');

  // Deckblatt
  const ds = window._fkDeckbildSettings || { x:0.5, y:0.5, zoom:1.0 };
  window._bildOffset = { x: ds.x, y: ds.y };
  window._bildZoom   = ds.zoom;
  await zeichneFotoKarussellDeckblatt(ctx, W, H, {
    ...opts, bild: window._fkDeckbild, gesamt
  });
  await fkvDownloadCanvas(canvas, '01_Deckblatt.png');

  // Foto-Folien
  for (let i = 0; i < fotos.length; i++) {
    ctx.clearRect(0,0,W,H);
    const s = window._fkBildSettings?.[i] || { x:0.5, y:0.5, zoom:1.0 };
    window._bildOffset = { x: s.x, y: s.y };
    window._bildZoom   = s.zoom;
    // Individuelle Caption oder Standard-Caption
    const fotoCaption = window._fkCaptions?.[i] || opts.caption || '';
    await zeichneFotoKarussellFolie(ctx, W, H, {
      bild: fotos[i], akzent: opts.akzent, caption: fotoCaption,
      nr: i+2, gesamt
    });
    const nr = String(i+2).padStart(2,'0');
    await fkvDownloadCanvas(canvas, `${nr}_Foto_${i+1}.png`);
    await new Promise(r => setTimeout(r, 200));
  }

  window._bildOffset = { x:0.5, y:0.5 }; window._bildZoom = 1.0;
  toast(`✅ ${gesamt} Folien heruntergeladen!`, 'success');
}

async function fkvDownloadCanvas(canvas, dateiname) {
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

async function canvasToDataUrl(canvas) {
  return new Promise(res => canvas.toBlob(blob => {
    const reader = new FileReader();
    reader.onload = ev => res(ev.target.result);
    reader.readAsDataURL(blob);
  }, 'image/png'));
}

async function downloadAlsZip(dateien, zipName) {
  for (const datei of dateien) {
    await new Promise(res => setTimeout(res, 300));
    const a = document.createElement('a');
    a.href = datei.url; a.download = datei.name;
    document.body.appendChild(a); a.click(); a.remove();
  }
}
