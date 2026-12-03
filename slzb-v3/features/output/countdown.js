// ============================================================
// SLZB-Erfolge v3 - Countdown
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// FEATURE 3: COUNTDOWN-POSTER MODAL
// ══════════════════════════════════════════════════════════════
function zeigeCountdownModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>⏳ Countdown-Poster erstellen</h3>
      <button class="btn btn-ghost btn-sm close-x">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="color:#fff">Event-Name <span class="required">*</span></label>
          <input type="text" id="cd-name" placeholder="z.B. Berliner Meisterschaften" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Datum & Uhrzeit <span class="required">*</span></label>
          <input type="datetime-local" id="cd-datum" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Ort</label>
          <input type="text" id="cd-ort" placeholder="z.B. Schwimmhalle Landsberger Allee" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px"
            oninput="const f=document.getElementById('cd-flagge-override');const p=document.getElementById('cd-flagge-preview');const l=document.getElementById('cd-land')?.value||'';if(!f?.value)p.textContent=ortZuFlagge(l||this.value)||'🌍'">
        </div>
        <div class="form-group">
          <label style="color:#fff">Sportart (optional)</label>
          <input type="text" id="cd-sportart" placeholder="z.B. Schwimmen" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Link zur Veranstaltung / Livestream <span style="font-size:.72rem;color:#888">(optional)</span></label>
          <input type="url" id="cd-link" placeholder="https://..." style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
          <div style="font-size:.72rem;color:#888;margin-top:3px">Erscheint als QR-Code oder Kurzlink auf dem Poster</div>
        </div>
        <div class="form-group">
          <label style="color:#fff">Land <span style="font-size:.72rem;color:#888">(für Flagge, optional)</span></label>
          <div style="display:flex;gap:8px;align-items:center">
            <input type="text" id="cd-land" placeholder="z.B. Kanada, Österreich..."
              style="flex:1;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px"
              oninput="const v=this.value||document.getElementById('cd-ort')?.value||'';const f=ortZuFlagge(v)||'🌍';document.getElementById('cd-flagge-preview').textContent=document.getElementById('cd-flagge-override')?.value||f">
            <span id="cd-flagge-preview" style="font-size:2rem;min-width:44px;text-align:center">🌍</span>
            <input type="text" id="cd-flagge-override" placeholder="✏️ Eigene" maxlength="4"
              style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:6px 8px;width:72px;font-size:1.2rem;text-align:center"
              oninput="document.getElementById('cd-flagge-preview').textContent=this.value||(ortZuFlagge(document.getElementById('cd-land')?.value||document.getElementById('cd-ort')?.value||'')||'🌍')">
          </div>
          <div style="font-size:.7rem;color:#666;margin-top:3px">Wird automatisch aus Ort/Land erkannt · Emoji direkt eingeben zum Überschreiben</div>
        </div>
        ${posterBildInputHTML('cd-bild','Hintergrundbild')}
      </div>
      <div class="tabs mb-3" style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="tab-btn active" onclick="cdFormatWechsel('hochformat')">📱 Hochformat (4:5)</button>
        <button class="tab-btn" onclick="cdFormatWechsel('querformat')">🖥️ Querformat (16:9)</button>
        <button class="tab-btn" onclick="cdFormatWechsel('a3')">🖨️ A3 Druck (quer)</button>
      </div>
      <div style="text-align:center;background:#0a0a1e;padding:16px;border-radius:8px">
        <canvas id="cd-canvas" width="1080" height="1350"
          style="max-width:100%;max-height:60vh;display:block;margin:0 auto;border-radius:8px"></canvas>
        <p class="text-xs mt-2" style="color:#888" id="cd-info">Countdown wird berechnet...</p>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost close-btn">Schließen</button>
      <button class="btn btn-outline" onclick="cdVorschau()">👁️ Vorschau aktualisieren</button>
      <button class=\"btn btn-outline\" onclick=\"cdEinreichen()\" style=\"border-color:#00a040;color:#00a040\">📤 Zur Redaktion einreichen</button>
      <button class="btn btn-primary" onclick="cdHerunterladen()">🖼️ PNG herunterladen</button>
    </div>`;

  modal.querySelector('.close-x').onclick = ()=>overlay.remove();
  modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
  window._cdFormat = 'hochformat';
  // Datum vorausfüllen (morgen)
  const morgen = new Date(Date.now()+24*60*60*1000);
  morgen.setHours(10,0,0,0);
  const iso = morgen.toISOString().slice(0,16);
  setTimeout(()=>{ const el=document.getElementById('cd-datum'); if(el) el.value=iso; },50);
}

function cdFormatWechsel(format) {
  window._cdFormat = format;
  document.querySelectorAll('.modal .tab-btn').forEach(b=>{
    const t=b.textContent.toLowerCase();
    b.classList.toggle('active',(format==='hochformat'&&t.includes('hochformat'))||(format==='querformat'&&t.includes('querformat'))||(format==='a3'&&t.includes('a3')));
  });
  const canvas = document.getElementById('cd-canvas');
  if (canvas) {
    if (format==='querformat') { canvas.width=1920; canvas.height=1080; canvas.style.maxHeight='45vh'; }
    else if (format==='a3') { canvas.width=1587; canvas.height=1123; canvas.style.maxHeight='45vh'; }
    else { canvas.width=1080; canvas.height=1350; canvas.style.maxHeight='60vh'; }
  }
}


// ── Flagge als HTML-Overlay über Canvas (CORS-sicher, draggable) ──────────────
// Wird nach dem Canvas-Rendering aufgerufen
// canvasId: ID des Canvas-Elements
// flagge: Flaggen-Emoji (z.B. '🇦🇹')
// land: ISO-Code oder Land-Name
// opts: { x, y, w, removable, draggable }
function slzbZeigeFlaggeAlsOverlay(canvasId, flagge, land, opts = {}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || !flagge || flagge === '🌍') return;

  // Bestehende Flagge entfernen
  const existingFlag = document.getElementById(canvasId + '-flagge');
  if (existingFlag) existingFlag.remove();

  const isoCode = typeof flagEmojiZuIso === 'function' ? flagEmojiZuIso(flagge) : null;
  if (!isoCode) return;

  // Canvas-Position und -Größe
  const rect = canvas.getBoundingClientRect();
  const scaleX = rect.width / canvas.width;
  const scaleY = rect.height / canvas.height;

  // Standard-Position: oben links
  const defaultX = opts.x !== undefined ? opts.x : (canvas.width * 0.025);
  const defaultY = opts.y !== undefined ? opts.y : (canvas.height * 0.24);
  const flagW = opts.w || (canvas.width * 0.09);
  const flagH = flagW * 0.67;

  // HTML-Overlay erstellen
  const wrapper = document.createElement('div');
  wrapper.id = canvasId + '-flagge';
  wrapper.style.cssText = `
    position: absolute;
    left: ${defaultX * scaleX}px;
    top: ${defaultY * scaleY}px;
    width: ${flagW * scaleX}px;
    height: ${flagH * scaleY}px;
    z-index: 10;
    cursor: ${opts.draggable !== false ? 'grab' : 'default'};
    user-select: none;
    border-radius: 3px;
    overflow: hidden;
    box-shadow: 2px 2px 8px rgba(0,0,0,0.4);
    border: 1px solid rgba(255,255,255,0.25);
    transition: box-shadow .15s;
  `;

  // Flaggen-Bild
  const img = document.createElement('img');
  img.src = `https://flagcdn.com/w${Math.round(flagW * scaleX * 2)}/${isoCode}.png`;
  img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;pointer-events:none';
  img.onerror = () => {
    // Fallback: Emoji-Text
    wrapper.innerHTML = '';
    wrapper.style.background = 'rgba(0,0,0,0.5)';
    wrapper.style.display = 'flex';
    wrapper.style.alignItems = 'center';
    wrapper.style.justifyContent = 'center';
    wrapper.style.fontSize = `${flagW * scaleX * 0.6}px`;
    wrapper.textContent = flagge;
  };
  wrapper.appendChild(img);

  // Entfernen-Button (erscheint bei Hover)
  if (opts.removable !== false) {
    const removeBtn = document.createElement('button');
    removeBtn.textContent = '✕';
    removeBtn.title = 'Flagge entfernen';
    removeBtn.style.cssText = `
      position: absolute; top: -8px; right: -8px;
      width: 20px; height: 20px;
      background: #E2001A; color: #fff; border: none;
      border-radius: 50%; font-size: 10px; font-weight: 700;
      cursor: pointer; display: none; align-items: center;
      justify-content: center; z-index: 20; line-height: 1;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    `;
    removeBtn.onclick = (e) => {
      e.stopPropagation();
      wrapper.remove();
      // Merke dass Flagge entfernt wurde
      window[canvasId + '_flaggeEntfernt'] = true;
    };
    wrapper.addEventListener('mouseenter', () => { removeBtn.style.display = 'flex'; });
    wrapper.addEventListener('mouseleave', () => { removeBtn.style.display = 'none'; });
    wrapper.appendChild(removeBtn);
  }

  // Drag-and-Drop
  if (opts.draggable !== false) {
    let isDragging = false, startX, startY, startLeft, startTop;

    wrapper.addEventListener('mousedown', (e) => {
      if (e.target === wrapper.querySelector('button')) return;
      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;
      startLeft = parseInt(wrapper.style.left) || 0;
      startTop = parseInt(wrapper.style.top) || 0;
      wrapper.style.cursor = 'grabbing';
      wrapper.style.boxShadow = '4px 4px 16px rgba(0,0,0,0.6)';
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      wrapper.style.left = (startLeft + dx) + 'px';
      wrapper.style.top = (startTop + dy) + 'px';
    });

    document.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        wrapper.style.cursor = 'grab';
        wrapper.style.boxShadow = '2px 2px 8px rgba(0,0,0,0.4)';
      }
    });

    // Touch-Support
    wrapper.addEventListener('touchstart', (e) => {
      const touch = e.touches[0];
      isDragging = true;
      startX = touch.clientX;
      startY = touch.clientY;
      startLeft = parseInt(wrapper.style.left) || 0;
      startTop = parseInt(wrapper.style.top) || 0;
      e.preventDefault();
    }, { passive: false });

    document.addEventListener('touchmove', (e) => {
      if (!isDragging) return;
      const touch = e.touches[0];
      wrapper.style.left = (startLeft + touch.clientX - startX) + 'px';
      wrapper.style.top = (startTop + touch.clientY - startY) + 'px';
    });

    document.addEventListener('touchend', () => { isDragging = false; });
  }

  // Canvas-Container muss position:relative haben
  const container = canvas.parentElement;
  if (container) {
    if (getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }
    container.appendChild(wrapper);
  }
}

async function cdVorschau() {
  const name = document.getElementById('cd-name')?.value||'';
  const datum = document.getElementById('cd-datum')?.value||'';
  const ort = document.getElementById('cd-ort')?.value||'';
  if (!name||!datum) { toast('Event-Name und Datum sind Pflichtfelder','warning'); return; }
  const format = window._cdFormat||'hochformat';
  cdFormatWechsel(format);
  const bildUrl = await posterBildLaden('cd-bild','poster-countdown');
  const sportartCd = document.getElementById('cd-sportart')?.value||'';
  const cdLink = document.getElementById('cd-link')?.value?.trim() || '';
  const cdLand = document.getElementById('cd-land')?.value?.trim() || '';
  const cdFlaggeOverride = document.getElementById('cd-flagge-override')?.value?.trim() || '';
  const cdFlagge = cdFlaggeOverride || (typeof ortZuFlagge === 'function' ? ortZuFlagge(cdLand || ort) : null);
  const opts = { eventName:name, eventDatum:datum, ort, land:cdLand, sportart:sportartCd, format: format==='a3'?'hochformat':format, hintergrundbild:bildUrl, link: cdLink, flagge: cdFlagge };
  if (format==='a3') {
    // A3-Druck: Countdown-Zahl + Event-Name im A3-Layout
    const canvas = document.getElementById('cd-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    await ladeMontserrat(); await ladeLogo();
    const W=canvas.width, H=canvas.height;
    const bild = bildUrl ? await ladeBild(bildUrl) : null;
    const eventDatum = datum ? new Date(datum) : null;
    const diff = eventDatum ? eventDatum - new Date() : 0;
    const tage = diff>0 ? Math.floor(diff/(1000*60*60*24)) : 0;
    const datumStr = eventDatum ? eventDatum.toLocaleDateString('de-DE',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}) : '';
    const karteOpts = {
      subtitle: 'COUNTDOWN',
      vorname: tage>0 ? `NOCH ${tage}` : 'HEUTE',
      nachname: tage===1?'TAG':'TAGE',
      titel: null,
      zusatz: [name, ort, datumStr].filter(Boolean).join(' · '),
      wettbewerb: name,
    };
    await zeichnePosterA3Allgemein(ctx, W, H, bild, karteOpts, 'gruen', datumStr);
  } else {
    await zeichneCountdownPoster('cd-canvas', opts);
  }
  // Countdown-Info
  const eventD = new Date(datum);
  const diff = eventD - new Date();
  const info = document.getElementById('cd-info');
  if (info) {
    if (diff<=0) info.textContent='Event hat bereits stattgefunden';
    else {
      const t=Math.floor(diff/(1000*60*60*24)), h=Math.floor((diff%(1000*60*60*24))/(1000*60*60));
      info.textContent=`Noch ${t} Tag(e) und ${h} Stunde(n) bis zum Event`;
    }
  }
}

function cdHerunterladen() {
  const canvas = document.getElementById('cd-canvas');
  if (!canvas) return;
  const name = (document.getElementById('cd-name')?.value||'countdown').replace(/\s/g,'-');
  const a = document.createElement('a');
  a.download = `SLZB_Countdown_${name}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}
