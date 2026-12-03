// ============================================================
// SLZB-Erfolge v3 - Lightbox
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
function zeigeLightbox(src, caption, creator) {
  // Entferne bestehende Lightbox
  document.getElementById('slzb-lightbox')?.remove();

  const lb = document.createElement('div');
  lb.id = 'slzb-lightbox';
  lb.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.92);z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;cursor:zoom-out;padding:20px';
  lb.onclick = ()=>lb.remove();

  lb.innerHTML = `
    <button style="position:absolute;top:16px;right:20px;background:none;border:none;color:#fff;font-size:2rem;cursor:pointer;line-height:1" onclick="document.getElementById('slzb-lightbox').remove()">✕</button>
    <img src="${esc(src)}" alt="${esc(caption||'')}"
      style="max-width:90vw;max-height:80vh;object-fit:contain;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,.6)"
      onclick="event.stopPropagation()">
    ${caption||creator ? `<div style="margin-top:12px;text-align:center">
      ${caption?`<p style="color:#fff;font-size:1rem;margin:0 0 4px">${esc(caption)}</p>`:''}
      ${creator?`<p style="color:rgba(255,255,255,0.5);font-size:.8rem;margin:0">📷 ${esc(creator)}</p>`:''}
    </div>` : ''}`;

  document.body.appendChild(lb);

  // Tastatur: Escape schließt
  const onKey = (e) => { if(e.key==='Escape') { lb.remove(); document.removeEventListener('keydown',onKey); }};
  document.addEventListener('keydown', onKey);
}

// ══════════════════════════════════════════════════════════════
// KERNDATEN BEARBEITEN (Redaktion / ÖA / Admin)
