// ============================================================
// SLZB-Erfolge v3 - Jubilaeum
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// JUBILÄUMS-POSTER (Gold)
// ══════════════════════════════════════════════════════════════
function renderJubilaeumSeite() {
  return `<div class="page">
    <div class="page-header">
      <h1>🏅 Jubiläums-Poster</h1>
      <p>Festliche Poster für Jubiläen, Ehrungen und besondere Anlässe</p>
    </div>
    <div class="card mb-3">
      <div class="card-body">
        <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
          <span>Goldener Akzent für Jubiläen, runde Geburtstage, Schuljubiläen und Festveranstaltungen.</span></div>
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          <div style="flex:1;min-width:200px">
            <p class="text-sm text-muted">Titel, Untertitel, Datum und optionales Hintergrundbild. Export als PNG in Hoch- oder Querformat.</p>
          </div>
          <button class="btn btn-primary" onclick="zeigeJubilaeumModal()" style="white-space:nowrap;background:#C9A227;border-color:#C9A227">
            🏅 Poster erstellen
          </button>
        </div>
      </div>
    </div>
  </div>`;
}

function zeigeJubilaeumModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>🏅 Jubiläums-Poster erstellen</h3>
      <button class="btn btn-ghost btn-sm close-x">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="color:#fff">Titel / Anlass <span class="required">*</span></label>
          <input type="text" id="jub-titel" placeholder="z.B. 25 Jahre SLZB Berlin" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Untertitel</label>
          <input type="text" id="jub-untertitel" placeholder="z.B. Festveranstaltung" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Datum</label>
          <input type="date" id="jub-datum" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Ort</label>
          <input type="text" id="jub-ort" placeholder="z.B. SLZB Berlin" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        ${posterBildInputHTML('jub-bild','Hintergrundbild')}
      </div>
      <div class="tabs mb-3" style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="tab-btn active" onclick="jubFormatWechsel('hochformat')">📱 Hochformat (4:5)</button>
        <button class="tab-btn" onclick="jubFormatWechsel('querformat')">🖥️ Querformat (16:9)</button>
        <button class="tab-btn" onclick="jubFormatWechsel('a3')">🖨️ A3 Druck (quer)</button>
      </div>
      <div style="text-align:center;background:#0a0800;padding:16px;border-radius:8px">
        <canvas id="jub-canvas" width="1080" height="1350"
          style="max-width:100%;max-height:60vh;display:block;margin:0 auto;border-radius:8px"></canvas>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost close-btn">Schließen</button>
      <button class="btn btn-outline" onclick="jubVorschau()">👁️ Vorschau</button>
      <button class=\"btn btn-outline\" onclick=\"jubEinreichen()\" style=\"border-color:#C9A227;color:#C9A227\">📤 Zur Redaktion einreichen</button>
      <button class="btn btn-primary" onclick="jubHerunterladen()" style="background:#C9A227;border-color:#C9A227">🖼️ PNG herunterladen</button>
    </div>`;
  modal.querySelector('.close-x').onclick = ()=>overlay.remove();
  modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
  window._jubFormat = 'hochformat';
  const morgen = new Date(); morgen.setHours(0,0,0,0);
  setTimeout(()=>{ const el=document.getElementById('jub-datum'); if(el) el.value=morgen.toISOString().slice(0,10); },50);
}

function jubFormatWechsel(format) {
  window._jubFormat = format;
  document.querySelectorAll('.modal .tab-btn').forEach(b=>{
    const t=b.textContent.toLowerCase();
    b.classList.toggle('active',(format==='hochformat'&&t.includes('hochformat'))||(format==='querformat'&&t.includes('querformat'))||(format==='a3'&&t.includes('a3')));
  });
  const canvas = document.getElementById('jub-canvas');
  if (canvas) {
    if (format==='querformat') { canvas.width=1920; canvas.height=1080; canvas.style.maxHeight='45vh'; }
    else if (format==='a3') { canvas.width=1587; canvas.height=1123; canvas.style.maxHeight='45vh'; }
    else { canvas.width=1080; canvas.height=1350; canvas.style.maxHeight='60vh'; }
  }
}

async function jubVorschau() {
  const titel = document.getElementById('jub-titel')?.value||'';
  const untertitel = document.getElementById('jub-untertitel')?.value||'';
  const datum = document.getElementById('jub-datum')?.value||'';
  const ort = document.getElementById('jub-ort')?.value||'';
  if (!titel) { toast('Titel ist Pflichtfeld','warning'); return; }
  const format = window._jubFormat||'hochformat';
  jubFormatWechsel(format);
  const canvas = document.getElementById('jub-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();
  const W=canvas.width, H=canvas.height;
  const bildUrl = await posterBildLaden('jub-bild','poster-jubilaeum');
  const bild = bildUrl ? await ladeBild(bildUrl) : null;
  const datumStr = datum ? new Date(datum).toLocaleDateString('de-DE',{day:'2-digit',month:'long',year:'numeric'}) : '';
  const teile = titel.trim().split(' ');
  const vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
  const nachname = teile.length>1 ? teile[teile.length-1] : titel;
  const karteOpts = { subtitle: untertitel||'JUBILÄUM', vorname: vorname||null, nachname, titel: teile.length===1?titel:null, zusatz:ort, wettbewerb:datumStr };
  if (format==='a3') {
    await zeichnePosterA3Allgemein(ctx, W, H, bild, karteOpts, 'gold', datumStr);
  } else {
    zeichneSlzbHintergrund(ctx, W, H, bild, 'gold');
    zeichneSlzbDeko(ctx, W, H);
    zeichneSlzbHeader(ctx, W, H, untertitel||'Jubiläum', datumStr, 'gold');
    zeichneSlzbKarte(ctx, W, H, karteOpts, 'gold');
    zeichneSlzbFooterNeu(ctx, W, H, 'gold');
  }
}

function jubHerunterladen() {
  const canvas = document.getElementById('jub-canvas');
  if (!canvas) return;
  const titel = (document.getElementById('jub-titel')?.value||'jubilaeum').replace(/\s/g,'-');
  const a = document.createElement('a');
  a.download = `SLZB_Jubilaeum_${titel}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}

// ══════════════════════════════════════════════════════════════
// SCHULNACHRICHTEN-POSTER (Grau/Stahlblau)
// ══════════════════════════════════════════════════════════════
