// ============================================================
// SLZB-Erfolge v3 - JTFO-Ausgaben
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// Hilfsfunktion: HTML als Blob-URL in iframe laden (sicherer als srcdoc)
function htmlZuBlobUrl(html) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  return URL.createObjectURL(blob);
}


// ── Datenschutz-Prüfung für Poster ───────────────────────────
async function pruefeAthletDatenschutz(athletenName, sportart) {
  if (!athletenName) return { gesperrt: false, einschraenkungen: [] };
  try {
    // Suche nach Vor- und Nachname (flexibel)
    const teile = athletenName.trim().split(/\s+/);
    const ersterTeil = teile[0] || '';
    const letzterTeil = teile[teile.length - 1] || '';

    let query = Backend.client
      .from('datenschutz_widerspruch')
      .select('*')
      .or(`nachname.ilike.%${ersterTeil}%,vorname.ilike.%${ersterTeil}%,nachname.ilike.%${letzterTeil}%,vorname.ilike.%${letzterTeil}%`)
      .limit(10);

    // Sportart-Filter wenn angegeben
    if (sportart) {
      query = query.or(`sportart.ilike.%${sportart}%,sportart.is.null`);
    }

    const { data } = await query;
    if (!data?.length) return { gesperrt: false, einschraenkungen: [] };

    const einschraenkungen = [];
    for (const e of data) {
      const name = `${e.vorname} ${e.nachname}`.trim();
      const details = [];
      if (e.foto_print)    details.push('Foto-Print');
      if (e.foto_presse)   details.push('Foto-Presse');
      if (e.foto_homepage) details.push('Foto-Homepage');
      if (e.foto_events)   details.push('Foto-Events');
      if (e.foto_social)   details.push('Foto-Social');
      if (e.name_print)    details.push('Name-Print');
      if (e.name_presse)   details.push('Name-Presse');
      if (e.name_homepage) details.push('Name-Homepage');
      if (e.name_events)   details.push('Name-Events');
      if (e.name_social)   details.push('Name-Social');
      if (details.length) {
        einschraenkungen.push(`${name}: ${details.join(', ')} gesperrt`);
      }
    }
    return { gesperrt: einschraenkungen.length > 0, einschraenkungen, eintraege: data };
  } catch(e) {
    return { gesperrt: false, einschraenkungen: [] };
  }
}

function zeichneDatenschutzWarnung(canvas, ctx) {
  const w = canvas.width, h = canvas.height;
  // Rotes Kreuz über das Poster
  ctx.save();
  ctx.globalAlpha = 0.75;
  ctx.strokeStyle = '#E2001A';
  ctx.lineWidth = Math.min(w, h) * 0.04;
  ctx.lineCap = 'round';
  const pad = Math.min(w, h) * 0.08;
  ctx.beginPath();
  ctx.moveTo(pad, pad); ctx.lineTo(w - pad, h - pad);
  ctx.moveTo(w - pad, pad); ctx.lineTo(pad, h - pad);
  ctx.stroke();
  // Warnung-Box
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = '#E2001A';
  const bh = h * 0.12, by = h * 0.44;
  ctx.fillRect(0, by, w, bh);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${Math.round(bh * 0.45)}px Montserrat, Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('⚠ DATENSCHUTZ – NICHT VERÖFFENTLICHEN', w/2, by + bh/2);
  ctx.restore();
}

async function zeigeA3Vorschau(erfolgId) {
  toast('A3-Ausgabe wird vorbereitet...','info');
  try {
    const e = await DB.getErfolgById(erfolgId);
    if (!e) { toast('Erfolg nicht gefunden','danger'); return; }

    // Datenschutz-Prüfung
    const athletenName = e.athletenName || e.result_text || '';
    const dsCheck = await pruefeAthletDatenschutz(athletenName);
    if (dsCheck.gesperrt) {
      window._posterDsGesperrt = true;
      window._posterDsHinweise = dsCheck.einschraenkungen;
    } else {
      window._posterDsGesperrt = false;
      window._posterDsHinweise = [];
    }

    // Poster-Canvas erstellen (1080×1350 → A3 Querformat via CSS)
    const anzBilder = (e.bilder||[]).filter(b=>b.signedUrl).length;
    const extraTabs = anzBilder>=2 ? `<button class="tab-btn" style="color:#aaa;flex:1" onclick="wechsleA3Variante(4)">4: 2 Bilder</button>` : '';
    const extraTabs2 = anzBilder>=4 ? `<button class="tab-btn" style="color:#aaa;flex:1" onclick="wechsleA3Variante(5)">5: 4 Bilder</button>` : '';
    const hatTeam = (e.beteiligte||[]).length > 1;
    const extraTabTeam = hatTeam ? `<button class="tab-btn" style="color:#aaa;flex:1" onclick="wechsleA3Variante(6)">6: Tabelle</button>` : '';
    const extraTabPortrait = `<button class="tab-btn" style="color:#aaa;flex:1" onclick="wechsleA3Variante(7)">7: Porträt</button>`;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const modal = document.createElement('div');
    modal.className = 'modal modal-xl';
    modal.innerHTML = `
      <div class="modal-header">
        <h3>📄 A3-Aushang – SLZB Poster-Stil</h3>
        <button class="btn btn-ghost btn-sm close-x">✕</button>
      </div>
      <div class="modal-body" style="background:#111;padding:16px">
        <div class="tabs mb-3" style="background:rgba(255,255,255,.08);border-radius:8px;padding:4px;display:flex;gap:4px;flex-wrap:wrap">
          <button class=\"tab-btn active\" style=\"color:#fff;flex:1\" onclick=\"wechsleA3Variante(1)\">1: Bild oben</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleA3Variante(2)\">2: Split</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleA3Variante(3)\">3: Vollbild</button>
          ${extraTabs}${extraTabs2}${extraTabTeam}${extraTabPortrait}
        </div>
        ${posterEditorHTML(e)}
        <div style="text-align:center">
          <canvas id="a3-canvas" width="1587" height="1123"
            style="max-width:100%;max-height:55vh;display:block;margin:0 auto;border-radius:8px"></canvas>
          <p class="text-xs mt-2" style="color:#888" id="a3-variante-info">Variante 1: Bild oben · A3 Querformat</p>
          <div style="display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap">
            <span style="color:#888;font-size:.75rem">Hintergrund (ohne Foto):</span>
            <select id="ersatzbild-modus" onchange="setErsatzbildModus(this.value);wechsleA3Variante(window._a3Variante||1)"
              style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:4px 8px;font-size:.75rem">
              <option value="neutral">⚫ Neutral (empfohlen)</option>
              <option value="farbig">🎨 Sportart-Farben</option>
            </select>
          </div>
        </div>
      </div>
      ${window._posterDsGesperrt ? `<div style="background:#E2001A;color:#fff;padding:10px 16px;font-weight:700;font-size:.85rem;text-align:center;border-radius:6px;margin:8px 16px">
        ⚠️ DATENSCHUTZ: ${(window._posterDsHinweise||[]).join(' · ')||'Einschränkungen vorhanden'} – Nicht veröffentlichen!
      </div>` : ''}
      <div class="modal-footer">
        <button class="btn btn-ghost close-btn">Schließen</button>
        <button class="btn btn-outline dl-png">🖼️ PNG herunterladen</button>\n        <button class=\"btn btn-primary ig-share\" style=\"background:#E1306C;border-color:#E1306C\">\xf0\x9f\x93\xb1 Instagram teilen</button>
        <button class="btn btn-primary print-btn">🖨️ Drucken</button>
      </div>`;
    modal.querySelector('.close-x').onclick = ()=>overlay.remove();
    modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
    modal.querySelector('.dl-png').onclick = ()=>exportPosterPNG(e,'a3-canvas');
    modal.querySelector('.print-btn').onclick = ()=>{
      const canvas = document.getElementById('a3-canvas');
      if (!canvas) return;
      const url = canvas.toDataURL('image/png');
      const win = window.open('','_blank');
      if (win) {
        win.document.write(`<!DOCTYPE html><html><head><style>
          body{margin:0;background:#fff}
          img{width:100%;height:auto;display:block}
          @page{size:A3 landscape;margin:0}
        </style></head><body><img src="${url}"></body></html>`);
        win.document.close();
        setTimeout(()=>win.print(), 800);
      }
    };
    overlay.appendChild(modal);
    schutzeModalVorAussenklick(overlay, modal);
    document.body.appendChild(overlay);

    // Variante 1 als Standard
    window._a3Erfolg = e;
    window._a3Variante = 1;
    setTimeout(()=>zeichneA3Variante('a3-canvas', e, 1), 100);
    toast('A3-Aushang wird gezeichnet...','success');
  } catch(err) {
    toast('Fehler: '+err.message,'danger');
    console.error('A3 Fehler:', err);
  }
}

async function zeigeBildschirmModal(erfolgId) {
  toast('Bildschirm-Ausgabe wird vorbereitet...','info');
  try {
    const e = await DB.getErfolgById(erfolgId);
    if (!e) { toast('Erfolg nicht gefunden','danger'); return; }

    // Datenschutz-Prüfung
    const athletenName = e.athletenName || e.result_text || '';
    const dsCheck = await pruefeAthletDatenschutz(athletenName);
    window._posterDsGesperrt = dsCheck.gesperrt;
    window._posterDsHinweise = dsCheck.einschraenkungen;
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const modal = document.createElement('div');
    modal.className = 'modal modal-xl';
    modal.innerHTML = `
      <div class="modal-header">
        <h3>🖥️ Bildschirm-Ausgabe (SLZB-Poster-Stil)</h3>
        <button class="btn btn-ghost btn-sm close-x">✕</button>
      </div>
      <div class="modal-body" style="background:#111;padding:16px">
        <div class=\"tabs mb-3\" style=\"background:rgba(255,255,255,.08);border-radius:8px;padding:4px;display:flex;gap:4px;flex-wrap:wrap\">
          <button class=\"tab-btn active\" style=\"color:#fff;flex:1\" onclick=\"wechsleBildschirmFormat('hochformat')\">📱 Hochformat (4:5)</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleBildschirmFormat('querformat')\">🖥️ Querformat (16:9)</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleBildschirmFormat('tabelle')\">📊 Tabelle</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleBildschirmFormat('infografik')\">📈 Infografik</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleBildschirmFormat('portrait')\">👤 Porträt</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleBildschirmFormat('multierfolg')\">🏅 Multi-Erfolg</button>
          <button class=\"tab-btn\" style=\"color:#aaa;flex:1\" onclick=\"wechsleBildschirmFormat('slzb-screen')\">📺 SLZB-Bildschirm</button>
        </div>
        ${posterEditorHTML(e)}
        <div style=\"text-align:center\">
          <canvas id=\"screen-canvas\" width=\"1080\" height=\"1350\"
            style=\"max-width:100%;max-height:65vh;display:block;margin:0 auto;border-radius:8px\"></canvas>
          <p class=\"text-xs mt-2\" style=\"color:#888\" id=\"screen-format-info\">1080×1350 px · Hochformat</p>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost close-btn">Schließen</button>
        <button class="btn btn-primary dl-png">🖼️ PNG herunterladen</button>
      </div>`;
    modal.querySelector('.close-x').onclick = ()=>overlay.remove();
    modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
    modal.querySelector('.dl-png').onclick = ()=>exportPosterPNG(e,'screen-canvas');
    overlay.appendChild(modal);
    schutzeModalVorAussenklick(overlay, modal);
    document.body.appendChild(overlay);
    // Modus-Select dynamisch einfügen
    const _infoEl = document.getElementById('screen-format-info');
    if (_infoEl) {
      const _sel = document.createElement('div');
      _sel.style.cssText='display:flex;gap:8px;align-items:center;margin-top:6px';
      _sel.innerHTML=`<span style="color:#888;font-size:.75rem">Hintergrund (ohne Foto):</span>
        <select id="screen-modus-select" onchange="setErsatzbildModus(this.value);wechsleBildschirmFormat(window._screenFormat||'hochformat')"
          style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:3px 8px;font-size:.75rem">
          <option value="neutral">⚫ Neutral</option>
          <option value="farbig">🎨 Sportart-Farben</option>
        </select>`;
      _infoEl.parentNode.insertBefore(_sel, _infoEl.nextSibling);
    }
    window._screenErfolg = e;
    window._bsErfolg = e;
    window._screenFormat = 'hochformat';
    setTimeout(()=>zeichneSLZBPoster('screen-canvas', e), 100);
  } catch(err) {
    toast('Fehler: '+err.message,'danger');
    console.error('Bildschirm Fehler:', err);
  }
}


async function zeigeSocialModal(erfolgId) {
  toast('Social-Media-Ausgabe wird vorbereitet...','info');
  try {
    const e = await DB.getErfolgById(erfolgId);
    if (!e) { toast('Erfolg nicht gefunden','danger'); return; }

    // Datenschutz-Prüfung
    const athletenName = e.athletenName || e.result_text || '';
    const dsCheck = await pruefeAthletDatenschutz(athletenName);
    window._posterDsGesperrt = dsCheck.gesperrt;
    window._posterDsHinweise = dsCheck.einschraenkungen;

    const anzBilder = (e.bilder||[]).filter(b=>b.signedUrl).length;
    const tab2 = anzBilder>=2 ? `<button class="tab-btn" onclick="wechsleSocialFormat('2bilder','${e.id}')">🖼️ 2 Bilder</button>` : '';
    const tab4 = anzBilder>=4 ? `<button class="tab-btn" onclick="wechsleSocialFormat('4bilder','${e.id}')">🖼️ 4 Bilder</button>` : '';
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const modal = document.createElement('div');
    modal.className = 'modal modal-xl';
    modal.innerHTML = `
      <div class="modal-header">
        <h3>📱 Social-Media-Ausgabe</h3>
        <button class="btn btn-ghost btn-sm close-x">✕</button>
      </div>
      <div class="modal-body">
        <div class="alert alert-danger mb-3">
          <span class="alert-icon">🔒</span>
          <span><strong>Social Media ist standardmäßig gesperrt.</strong> Kein Auto-Posting.</span>
        </div>
        <div class="tabs mb-3" style="flex-wrap:wrap;gap:4px;display:flex">
          <button class="tab-btn active" onclick="wechsleSocialFormat('beitrag','${e.id}')">📸 Beitrag (1:1)</button>
          <button class="tab-btn" onclick="wechsleSocialFormat('story','${e.id}')">📱 Story/Reel (9:16)</button>
          ${tab2}${tab4}
          <button class="tab-btn" onclick="wechsleSocialFormat('portrait','${e.id}')">👤 Porträt</button>
          <button class="tab-btn" onclick="wechsleSocialFormat('multierfolg','${e.id}')">🏅 Multi</button>
        </div>
        ${posterEditorHTML(e)}
        <div style="text-align:center;background:#111;padding:16px;border-radius:8px">
          <canvas id="social-canvas" width="1080" height="1080"
            style="max-width:100%;max-height:60vh;display:block;margin:0 auto;border-radius:8px"></canvas>
          <p class="text-xs mt-2" style="color:#888" id="social-format-info">1080×1080 px · Beitrag</p>
          <div style="display:flex;gap:8px;align-items:center;margin-top:6px">
            <span style="color:#888;font-size:.75rem">Hintergrund (ohne Foto):</span>
            <select onchange="setErsatzbildModus(this.value);wechsleSocialFormat(window._socialFormat||'beitrag','')"
              style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:3px 8px;font-size:.75rem">
              <option value="neutral">⚫ Neutral</option>
              <option value="farbig">🎨 Sportart-Farben</option>
            </select>
          </div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost close-btn">Schließen</button>
        <button class="btn btn-primary dl-png">🖼️ PNG herunterladen</button>
      </div>`;

    modal.querySelector('.close-x').onclick = ()=>overlay.remove();
    modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
    modal.querySelector('.dl-png').onclick = ()=>exportPosterPNG(e,'social-canvas');
    // Instagram-Teilen-Button
    const igBtn = modal.querySelector('.ig-share');
    if (igBtn) igBtn.onclick = ()=>teileAufInstagram('social-canvas');
    overlay.appendChild(modal);
    schutzeModalVorAussenklick(overlay, modal);
    document.body.appendChild(overlay);

    // Aktuelles Format merken
    window._socialErfolg = e;
    window._smErfolg = e;
    window._socialFormat = 'beitrag';
    setTimeout(()=>zeichneSocialFormat('social-canvas', e, 'beitrag'), 100);
  } catch(err) {
    toast('Fehler: '+err.message,'danger');
    console.error('Social Fehler:', err);
  }
}

async function wechsleBildschirmFormat(format) {
  // Ersatzbild-Modus aus Select lesen (falls vorhanden)
  const modusSelect = document.getElementById('screen-modus-select');
  if (modusSelect && typeof SLZB_ERSATZBILD_MODUS !== 'undefined') {
    try { eval('SLZB_ERSATZBILD_MODUS = "' + modusSelect.value + '"'); } catch(e) {}
  }
  const tabs = document.querySelectorAll('.modal .tabs .tab-btn');
  tabs.forEach(b => {
    const isActive = (format==='hochformat' && b.textContent.includes('Hochformat')) ||
                     (format==='querformat' && b.textContent.includes('Querformat'));
    b.classList.toggle('active', isActive);
    b.style.color = isActive ? '#fff' : '#aaa';
  });
  const info = document.getElementById('screen-format-info');
  const canvas = document.getElementById('screen-canvas');
  window._screenFormat = format;
  const _eBaseBS = window._screenErfolg;
  if (!_eBaseBS) return;
  const e = document.getElementById('pe-titel') ? posterEditorWerte(_eBaseBS) : _eBaseBS;
  if (format==='querformat') {
    if (canvas) { canvas.width=1920; canvas.height=1080; canvas.style.maxHeight='50vh'; }
    if (info) info.textContent='1920×1080 px · Querformat (16:9)';
    await zeichneBildschirmQuerformat('screen-canvas', e);
  } else if (format==='tabelle') {
    if (canvas) { canvas.width=1920; canvas.height=1080; canvas.style.maxHeight='50vh'; }
    if (info) info.textContent='1920×1080 px · Tabellen-Layout (Team/Staffel)';
    await zeichneTabellenLayout('screen-canvas', e);
  } else if (format==='infografik') {
    if (canvas) { canvas.width=1920; canvas.height=1080; canvas.style.maxHeight='50vh'; }
    if (info) info.textContent='1920×1080 px · Infografik-Layout (Bilanz)';
    await zeichneInfografikLayout('screen-canvas', e);
  } else if (format==='portrait') {
    if (canvas) { canvas.width=1080; canvas.height=1350; canvas.style.maxHeight='65vh'; }
    if (info) info.textContent='1080×1350 px · Porträt-Layout (Einzelperson)';
    await zeichnePortraitLayout('screen-canvas', e);
  } else if (format==='multierfolg') {
    if (canvas) { canvas.width=1080; canvas.height=1350; canvas.style.maxHeight='65vh'; }
    if (info) info.textContent='1080×1350 px · Multi-Erfolg-Layout';
    await zeichneMultiErfolgLayout('screen-canvas', e);
  } else if (format==='slzb-screen') {
    if (canvas) { canvas.width=975; canvas.height=1065; canvas.style.maxHeight='60vh'; }
    if (info) info.textContent='975×1065 px · SLZB-Bildschirm (16,51×18,04 cm bei 150 DPI)';
    await zeichneSlzbBildschirmFormat('screen-canvas', e);
  } else {
    if (canvas) { canvas.width=1080; canvas.height=1350; canvas.style.maxHeight='65vh'; }
    if (info) info.textContent='1080×1350 px · Hochformat';
    await zeichneSLZBPoster('screen-canvas', e);
  }
  // Datenschutz-Warnung auf Canvas zeichnen wenn gesperrt
  if (window._posterDsGesperrt) {
    const dsCanvas = document.getElementById('screen-canvas');
    if (dsCanvas) zeigeDatenschutzWarnung(dsCanvas, dsCanvas.getContext('2d'));
  }
}

async function wechsleSocialFormat(format, erfolgId) {
  // Tab-Buttons aktualisieren
  document.querySelectorAll('.modal .tabs .tab-btn').forEach(b=>{
    const txt = b.textContent.toLowerCase();
    let active = false;
    if (format==='beitrag') active = txt.includes('beitrag');
    else if (format==='story') active = txt.includes('story');
    else if (format==='2bilder') active = txt.includes('2 bilder');
    else if (format==='4bilder') active = txt.includes('4 bilder');
    else if (format==='portrait') active = txt.includes('porträt');
    else if (format==='multierfolg') active = txt.includes('multi');
    b.classList.toggle('active', active);
  });
  const canvas = document.getElementById('social-canvas');
  const info = document.getElementById('social-format-info');
  window._socialFormat = format;
  const _eBase = window._socialErfolg;
  if (!_eBase) return;
  // Editor-Werte verwenden wenn Poster-Editor geöffnet ist
  const e = document.getElementById('pe-titel') ? posterEditorWerte(_eBase) : _eBase;

  if (format==='story') {
    canvas.width=1080; canvas.height=1920;
    canvas.style.maxHeight='70vh';
    if(info) info.textContent='1080×1920 px · Story/Reel';
    await zeichneSocialFormat('social-canvas', e, 'story');
  } else if (format==='2bilder') {
    canvas.width=1080; canvas.height=1080;
    canvas.style.maxHeight='60vh';
    if(info) info.textContent='1080×1080 px · 2 Bilder';
    await zeichnePoster2Bilder('social-canvas', e);
  } else if (format==='4bilder') {
    canvas.width=1080; canvas.height=1080;
    canvas.style.maxHeight='60vh';
    if(info) info.textContent='1080×1080 px · 4 Bilder';
    await zeichnePoster4Bilder('social-canvas', e);
  } else if (format==='portrait') {
    canvas.width=1080; canvas.height=1350;
    canvas.style.maxHeight='65vh';
    if(info) info.textContent='1080×1350 px · Porträt-Layout';
    await zeichnePortraitLayout('social-canvas', e);
  } else if (format==='multierfolg') {
    canvas.width=1080; canvas.height=1350;
    canvas.style.maxHeight='65vh';
    if(info) info.textContent='1080×1350 px · Multi-Erfolg-Layout';
    await zeichneMultiErfolgLayout('social-canvas', e);
  } else {
    // Beitrag (Standard)
    canvas.width=1080; canvas.height=1080;
    canvas.style.maxHeight='60vh';
    if(info) info.textContent='1080×1080 px · Beitrag';
    await zeichneSocialFormat('social-canvas', e, 'beitrag');
  }
  // Datenschutz-Warnung auf Canvas zeichnen wenn gesperrt
  if (window._posterDsGesperrt) {
    const dsCanvas = document.getElementById('social-canvas');
    if (dsCanvas) zeigeDatenschutzWarnung(dsCanvas, dsCanvas.getContext('2d'));
  }
}


async function wechsleA3Variante(nr) {
  document.querySelectorAll('#a3-canvas').length; // ensure modal open
  const tabs = document.querySelectorAll('.modal .tabs .tab-btn');
  tabs.forEach((b,i)=>{
    b.classList.toggle('active', i===nr-1);
    b.style.color = i===nr-1 ? '#fff' : '#aaa';
  });
  const labels = {
    1: 'Variante 1: Bild oben · A3 Querformat',
    2: 'Variante 2: Split (Bild links) · A3 Querformat',
    3: 'Variante 3: Vollbild · A3 Querformat',
    4: 'Variante 4: 2 Bilder · A3 Querformat',
    5: 'Variante 5: 4 Bilder · A3 Querformat',
    6: 'Variante 6: Tabellen-Layout (Team/Staffel) · 1920×1080',
    7: 'Variante 7: Porträt-Layout (Einzelperson) · 1080×1350',
  };
  const info = document.getElementById('a3-variante-info');
  if (info) info.textContent = labels[nr] || '';
  window._a3Variante = nr;
  const e = window._a3Erfolg;
  if (e) await zeichneA3Variante('a3-canvas', e, nr);
}

async function zeichneA3Variante(canvasId, e, nr) {
  // Kein QR-Code – Instagram-Hinweis direkt im Poster
  const eQR = {...e, _qrUrl: null};
  if (nr===1) await zeichneA3Druckfreundlich(canvasId, eQR);
  else if (nr===2) await zeichneA3Split(canvasId, eQR);
  else if (nr===3) await zeichneA3Vollbild(canvasId, eQR);
  else if (nr===4) await zeichnePoster2Bilder(canvasId, eQR);
  else if (nr===5) await zeichnePoster4Bilder(canvasId, eQR);
  else if (nr===6) await zeichneTabellenLayout(canvasId, eQR);
  else if (nr===7) await zeichnePortraitLayout(canvasId, eQR);
  // Datenschutz-Warnung auf Canvas zeichnen wenn gesperrt
  if (window._posterDsGesperrt) {
    const canvas = document.getElementById(canvasId);
    if (canvas) {
      const ctx = canvas.getContext('2d');
      zeichneDatenschutzWarnung(canvas, ctx);
    }
  }
}


async function downloadJTFO(erfolgId, typ) {
  const e = await DB.getErfolgById(erfolgId); if(!e) return;
  const html = erzeugeJTFOHtml(e, typ);
  const blob = new Blob([html],{type:'text/html;charset=utf-8'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href=url; a.download=`SLZB_${typ}_${e.erfolgNr||'ERF'}_${new Date().toISOString().slice(0,10)}.html`;
  a.click(); URL.revokeObjectURL(url);
  toast('HTML heruntergeladen','success');
}

async function druckeJTFO(erfolgId) {
  const e = await DB.getErfolgById(erfolgId); if(!e) return;
  const html = erzeugeJTFOHtml(e, 'a3');
  const win = window.open('','_blank');
  if (win) { win.document.write(html); win.document.close(); setTimeout(()=>win.print(),800); }
}

// ── JTFO-HTML-Generator ──────────────────────────────────────
function erzeugeJTFOHtml(e, typ) {
  // Sportart: alle möglichen Quellen
  const sportart = e.sportartText ||
    SLZB_DB.getSportart(e.sportartId)?.name ||
    SLZB_DB.sportarten.find(s=>s.id===e.sportartId)?.name ||
    SLZB_DB.sportarten.find(s=>s.kuerzel===e.sportartId)?.name ||
    (e.sportartId && !e.sportartId.startsWith('SP') ? e.sportartId : '') || '';

  // Wettbewerb: alle möglichen Quellen
  const wettbewerb = e.wettbewerbText ||
    SLZB_DB.getWettbewerb(e.wettbewerbId)?.name ||
    (e.wettbewerbId && !e.wettbewerbId.startsWith('WB-') ? e.wettbewerbId : '') || '';

  // Titel bereinigt
  const titelSauber = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');

  const platz      = e.platzierung || '';
  const medaille   = e.medaille && e.medaille !== 'keine' ? e.medaille.toUpperCase() : '';
  const disziplin  = e.disziplin || '';
  const ergebnis   = e.ergebnisWert ? `${e.ergebnisWert} ${e.ergebnisEinheit||''}` : e.ergebnisText || '';
  const datum      = e.datum ? new Date(e.datum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}) : '';

  // Platzierungstext
  const platzText = platz === 1 ? '1. PLATZ' : platz === 2 ? '2. PLATZ' : platz === 3 ? '3. PLATZ' : platz ? `${platz}. PLATZ` : '';

  // Medaillen-Farbe
  const medailleColor = medaille==='GOLD' ? '#FFD700' : medaille==='SILBER' ? '#C0C0C0' : medaille==='BRONZE' ? '#CD7F32' : '#003366';

  const platzLabel = platz === 1 ? (e.meldungsart==='Teamerfolg'?'BUNDESSIEGER':'SIEGER') :
                     platz === 2 ? 'VIZE-BUNDESSIEGER' :
                     platz === 3 ? 'BRONZE BEIM BUNDESFINALE' : platzText;

  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const w = typ==='social' ? '1080px' : typ==='screen' ? '960px' : '420mm';
  const h = typ==='social' ? '1080px' : typ==='screen' ? '1080px' : '297mm';

  return `<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<title>SLZB – ${esc(e.titel)}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    width:${w}; height:${h}; overflow:hidden;
    background:#0a0a1a;
    font-family:'Segoe UI',Arial,sans-serif;
    display:flex; flex-direction:column;
    color:#fff;
  }
  .header {
    background:rgba(0,0,0,.5);
    padding:${typ==='a3'?'8mm 12mm':'20px 30px'};
    display:flex; align-items:center; justify-content:space-between;
    border-bottom:3px solid #003366;
  }
  .header-left { display:flex; align-items:center; gap:12px; }
  .header-logo {
    background:#003366; border-radius:8px;
    padding:6px 12px; font-size:${typ==='a3'?'10pt':'14px'};
    font-weight:900; color:#fff; letter-spacing:.05em;
  }
  .header-title {
    font-size:${typ==='a3'?'9pt':'12px'};
    font-weight:700; opacity:.8; text-transform:uppercase;
    letter-spacing:.1em;
  }
  .header-sub {
    font-size:${typ==='a3'?'7pt':'10px'};
    opacity:.6; text-transform:uppercase; letter-spacing:.08em;
  }
  .header-hashtag {
    font-size:${typ==='a3'?'9pt':'13px'};
    font-weight:700; color:#4a9eff; letter-spacing:.05em;
  }
  .body {
    flex:1; display:flex; flex-direction:column;
    align-items:center; justify-content:center;
    padding:${typ==='a3'?'10mm':'30px'};
    text-align:center; gap:${typ==='a3'?'6mm':'16px'};
    position:relative;
  }
  /* Hintergrund-Akzent */
  .body::before {
    content:'';
    position:absolute; inset:0;
    background:radial-gradient(ellipse at center, rgba(0,51,102,.4) 0%, transparent 70%);
    pointer-events:none;
  }
  .sport-label {
    font-size:${typ==='a3'?'14pt':'22px'};
    font-weight:900; text-transform:uppercase;
    letter-spacing:.15em; color:#4a9eff;
    position:relative;
  }
  .disziplin-label {
    font-size:${typ==='a3'?'10pt':'16px'};
    font-weight:600; opacity:.8; text-transform:uppercase;
    letter-spacing:.1em; position:relative;
  }
  .platz-number {
    font-size:${typ==='a3'?'120pt':'180px'};
    font-weight:900; line-height:.9;
    color:${medailleColor};
    text-shadow:0 0 60px ${medailleColor}66;
    position:relative;
  }
  .platz-text {
    font-size:${typ==='a3'?'18pt':'28px'};
    font-weight:900; text-transform:uppercase;
    letter-spacing:.2em; color:${medailleColor};
    position:relative;
  }
  .platz-label {
    font-size:${typ==='a3'?'11pt':'17px'};
    font-weight:700; text-transform:uppercase;
    letter-spacing:.15em; opacity:.9;
    position:relative;
  }
  .wettbewerb {
    font-size:${typ==='a3'?'9pt':'14px'};
    opacity:.7; text-transform:uppercase;
    letter-spacing:.08em; position:relative;
  }
  .ergebnis {
    font-size:${typ==='a3'?'11pt':'18px'};
    font-weight:600; color:#F5A800;
    position:relative;
  }
  .schule {
    font-size:${typ==='a3'?'9pt':'13px'};
    opacity:.7; position:relative;
  }
  .footer {
    background:rgba(0,0,0,.6);
    padding:${typ==='a3'?'5mm 12mm':'12px 30px'};
    display:flex; align-items:center; justify-content:space-between;
    border-top:2px solid rgba(255,255,255,.1);
    font-size:${typ==='a3'?'7pt':'10px'};
    opacity:.6;
  }
  
</style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <div class="header-logo">SLZB</div>
      <div>
        <div class="header-title">${esc(wettbewerb||'Sportlicher Erfolg')}</div>
        <div class="header-sub">Schul- und Leistungssportzentrum Berlin</div>
      </div>
    </div>
    <div class="header-hashtag">#SLZBerlin</div>
  </div>

  <div class="body">
    ${hauptbild ? `<div style="position:absolute;inset:0;z-index:0;overflow:hidden">
      <img src="${hauptbild.signedUrl}" alt="${esc(hauptbild.altText||hauptbild.caption||'')}"
        style="width:100%;height:100%;object-fit:cover;opacity:.2;filter:blur(3px)">
    </div>` : ''}
    <div class="sport-label" style="position:relative">${esc(sportart || titelSauber)}</div>
    ${disziplin?`<div class="disziplin-label" style="position:relative">${esc(disziplin)}</div>`:''}
    ${platz?`<div class="platz-number" style="position:relative">${platz}</div>`:''}
    ${platzText?`<div class="platz-text" style="position:relative">${platzText}</div>`:''}
    ${platzLabel?`<div class="platz-label" style="position:relative">${esc(platzLabel)}</div>`:''}
    ${ergebnis?`<div class="ergebnis" style="position:relative">${esc(ergebnis)}</div>`:''}
    ${datum?`<div class="wettbewerb" style="position:relative">${esc(datum)}${e.ort?' · '+esc(e.ort):''}</div>`:''}
    <div class="schule" style="position:relative">Schul- und Leistungssportzentrum Berlin</div>
    ${hauptbild?`
    <div style="position:relative;margin-top:${typ==='a3'?'6mm':'16px'};max-width:${typ==='a3'?'160mm':'380px'}">
      <img src="${hauptbild.signedUrl}" alt="${esc(hauptbild.altText||hauptbild.caption||'')}"
        style="width:100%;border-radius:8px;box-shadow:0 4px 20px rgba(0,0,0,.5)">
      ${hauptbild.caption?`<div style="font-size:${typ==='a3'?'7pt':'11px'};opacity:.8;margin-top:6px;font-style:italic;color:#fff">${esc(hauptbild.caption)}</div>`:''}
      <div style="font-size:${typ==='a3'?'6pt':'9px'};opacity:.5;margin-top:2px;color:#fff">© ${esc(hauptbild.creator||hauptbild.source||'')}</div>
    </div>`:''}
    ${e.kurzinfo?`<div style="font-size:${typ==='a3'?'9pt':'14px'};opacity:.85;margin-top:${typ==='a3'?'5mm':'14px'};max-width:${typ==='a3'?'180mm':'420px'};line-height:1.5;text-align:center;position:relative;color:#fff">${esc(e.kurzinfo)}</div>`:''}
  </div>

  <div class="footer">
    <span>SLZB-Erfolge · ${new Date().toLocaleDateString('de-DE')}</span>
    <span>${esc(e.erfolgNr||'')}</span>
  </div>
</body>
</html>`;
}

// ── Einwilligungen ───────────────────────────────────────────
