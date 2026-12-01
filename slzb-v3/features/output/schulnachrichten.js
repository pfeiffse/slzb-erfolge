// ============================================================
// SLZB-Erfolge v3 - Schulnachrichten
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function renderSchulnachrichtenSeite() {
  return `<div class="page">
    <div class="page-header">
      <h1>📰 Schulnachrichten-Poster</h1>
      <p>Informationsplakate für schulinterne Mitteilungen und Ankündigungen</p>
    </div>
    <div class="card mb-3">
      <div class="card-body">
        <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
          <span>Neutraler Stahlblau-Grau-Akzent für allgemeine Schulnachrichten, Ankündigungen und Informationen.</span></div>
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          <div style="flex:1;min-width:200px">
            <p class="text-sm text-muted">Überschrift, Nachrichtentext, Datum und optionales Bild. Ideal für Digital Signage und Aushänge.</p>
          </div>
          <button class="btn btn-primary" onclick="zeigeSchulnachrichtModal()" style="white-space:nowrap;background:#8A9BB0;border-color:#8A9BB0">
            📰 Poster erstellen
          </button>
        </div>
      </div>
    </div>

    <div class="card mb-3">
      <div class="card-header"><h2>📸 Foto-Karussell</h2></div>
      <div class="card-body">
        <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
          <span>Deckblatt + mehrere Fotos als Instagram-Karussell. Ideal für Events wie Frühstück der Champions, Schulveranstaltungen, Ausflüge.</span>
        </div>
        <div style="display:flex;gap:16px;align-items:center;flex-wrap:wrap">
          <div style="flex:1;min-width:200px">
            <p class="text-sm text-muted">Deckblatt mit Titel und Datum, dann jedes Foto einzeln mit Header und Footer im SLZB-Stil. Download als ZIP.</p>
          </div>
          <button class="btn btn-primary" onclick="zeigeFotoKarussellModal()" style="white-space:nowrap;background:#8A9BB0;border-color:#8A9BB0">
            📸 Karussell erstellen
          </button>
        </div>
      </div>
    </div>
  </div>`;
}

function zeigeSchulnachrichtModal() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>📰 Schulnachrichten-Poster erstellen</h3>
      <button class="btn btn-ghost btn-sm close-x">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="color:#fff">Überschrift <span class="required">*</span></label>
          <input type="text" id="sn-titel" placeholder="z.B. Wichtige Mitteilung" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Kategorie</label>
          <input type="text" id="sn-kategorie" placeholder="z.B. Schulleitung · Information" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Datum</label>
          <input type="date" id="sn-datum" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        ${posterBildInputHTML('sn-bild','Hintergrundbild')}
        <div class="form-group" style="grid-column:1/-1">
          <label style="color:#fff">Nachrichtentext (optional)</label>
          <textarea id="sn-text" rows="3" placeholder="Kurzer Informationstext..." style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px;width:100%"></textarea>
        </div>
      </div>
      <div class="tabs mb-3" style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="tab-btn active" onclick="snFormatWechsel('hochformat')">📱 Hochformat (4:5)</button>
        <button class="tab-btn" onclick="snFormatWechsel('querformat')">🖥️ Querformat (16:9)</button>
        <button class="tab-btn" onclick="snFormatWechsel('a3')">🖨️ A3 Druck (quer)</button>
      </div>
      <div style="text-align:center;background:#0a0c10;padding:16px;border-radius:8px">
        <canvas id="sn-canvas" width="1080" height="1350"
          style="max-width:100%;max-height:60vh;display:block;margin:0 auto;border-radius:8px"></canvas>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost close-btn">Schließen</button>
      <button class="btn btn-outline" onclick="snVorschau()">👁️ Vorschau</button>
      <button class=\"btn btn-outline\" onclick=\"snEinreichen()\" style=\"border-color:#8A9BB0;color:#8A9BB0\">📤 Zur Redaktion einreichen</button>
      <button class="btn btn-primary" onclick="snHerunterladen()" style="background:#8A9BB0;border-color:#8A9BB0">🖼️ PNG herunterladen</button>
    </div>`;
  modal.querySelector('.close-x').onclick = ()=>overlay.remove();
  modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
  window._snFormat = 'hochformat';
  const heute = new Date();
  setTimeout(()=>{ const el=document.getElementById('sn-datum'); if(el) el.value=heute.toISOString().slice(0,10); },50);
}

function snFormatWechsel(format) {
  window._snFormat = format;
  document.querySelectorAll('.modal .tab-btn').forEach(b=>{
    const t=b.textContent.toLowerCase();
    b.classList.toggle('active',(format==='hochformat'&&t.includes('hochformat'))||(format==='querformat'&&t.includes('querformat'))||(format==='a3'&&t.includes('a3')));
  });
  const canvas = document.getElementById('sn-canvas');
  if (canvas) {
    if (format==='querformat') { canvas.width=1920; canvas.height=1080; canvas.style.maxHeight='45vh'; }
    else if (format==='a3') { canvas.width=1587; canvas.height=1123; canvas.style.maxHeight='45vh'; }
    else { canvas.width=1080; canvas.height=1350; canvas.style.maxHeight='60vh'; }
  }
}

async function snVorschau() {
  const titel = document.getElementById('sn-titel')?.value||'';
  const kategorie = document.getElementById('sn-kategorie')?.value||'';
  const datum = document.getElementById('sn-datum')?.value||'';
  const text = document.getElementById('sn-text')?.value||'';
  if (!titel) { toast('Überschrift ist Pflichtfeld','warning'); return; }
  const format = window._snFormat||'hochformat';
  snFormatWechsel(format);
  const canvas = document.getElementById('sn-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();
  const W=canvas.width, H=canvas.height;
  const bildUrl = await posterBildLaden('sn-bild','poster-schulnachricht');
  const bild = bildUrl ? await ladeBild(bildUrl) : null;
  const datumStr = datum ? new Date(datum).toLocaleDateString('de-DE',{day:'2-digit',month:'long',year:'numeric'}) : '';
  const teile = titel.trim().split(' ');
  const vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
  const nachname = teile.length>1 ? teile[teile.length-1] : titel;
  const karteOpts = { subtitle:kategorie||'INFORMATION', vorname:vorname||null, nachname, titel:teile.length===1?titel:null, zusatz:text?text.slice(0,80)+(text.length>80?'…':''):datumStr, wettbewerb:datumStr };
  if (format==='a3') {
    await zeichnePosterA3Allgemein(ctx, W, H, bild, karteOpts, 'grau', datumStr);
  } else {
    zeichneSlzbHintergrund(ctx, W, H, bild, 'grau');
    zeichneSlzbDeko(ctx, W, H);
    zeichneSlzbHeader(ctx, W, H, kategorie||'Schulnachricht', datumStr, 'grau');
    zeichneSlzbKarte(ctx, W, H, karteOpts, 'grau');
    zeichneSlzbFooterNeu(ctx, W, H, 'grau');
  }
}

function snHerunterladen() {
  const canvas = document.getElementById('sn-canvas');
  if (!canvas) return;
  const titel = (document.getElementById('sn-titel')?.value||'schulnachricht').replace(/\s/g,'-');
  const a = document.createElement('a');
  a.download = `SLZB_Nachricht_${titel}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}
