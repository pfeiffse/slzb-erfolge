// ============================================================
// SLZB-Erfolge v3 - Nachwuchs-Sieger-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// NACHWUCHS-SIEGER-POSTER (Blau, Einzelperson mit Erfolgen)
// ══════════════════════════════════════════════════════════════
async function zeichneNachwuchsSiegerPoster(canvasId, opts) {
  // opts: { name, sport, zeitraum, bildUrl, erfolge[] }
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1080, H=1350;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const bild = opts.bildUrl ? await ladeBild(opts.bildUrl) : null;
  const nameParts = (opts.name||'').trim().split(' ');
  const vorname = nameParts.length>1 ? nameParts.slice(0,-1).join(' ') : opts.name;
  const nachname = nameParts.length>1 ? nameParts[nameParts.length-1] : '';
  const erfolge = (opts.erfolge||[]).slice(0,6);

  // Hintergrund blau
  zeichneSlzbHintergrund(ctx, W, H, bild, 'blau');
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, opts.sport||'SLZB', opts.zeitraum||'', 'blau');

  // Glasmorphismus-Karte (etwas höher für Erfolge)
  const cardTop = Math.round(H*0.40);
  const cardX = Math.round(W*0.026);
  const cardW = W - 2*cardX;
  const cardH = H - cardTop - Math.round(H*0.06);
  ctx.fillStyle='rgba(0,0,0,0.50)';
  slzbRoundRect(ctx, cardX, cardTop, cardW, cardH, Math.round(W*0.017)); ctx.fill();
  ctx.strokeStyle='rgba(11,99,206,0.35)'; ctx.lineWidth=2;
  slzbRoundRect(ctx, cardX, cardTop, cardW, cardH, Math.round(W*0.017)); ctx.stroke();

  let y = cardTop + Math.round(H*0.030);
  const cx = W/2;

  // Subtitle
  ctx.fillStyle='#0B63CE'; ctx.font=`800 ${Math.round(H*0.016)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='center'; ctx.textBaseline='top'; ctx.letterSpacing='5px';
  ctx.fillText('NACHWUCHSSPORTLER/IN DES ' + (opts.zeitraum?.match(/^\d{4}$/) ? 'JAHRES' : 'MONATS'), cx, y);
  ctx.letterSpacing='0px'; y+=Math.round(H*0.028);

  // Vorname weiß
  ctx.fillStyle='#fff'; ctx.font=`800 italic ${Math.round(H*0.065)}px Montserrat, Arial, sans-serif`;
  ctx.fillText(vorname.toUpperCase(), cx, y, cardW-40); y+=Math.round(H*0.058);

  // Nachname blau
  if (nachname) {
    ctx.fillStyle='#1a7fff'; ctx.font=`900 italic ${Math.round(H*0.080)}px Montserrat, Arial, sans-serif`;
    ctx.fillText(nachname.toUpperCase(), cx, y, cardW-40); y+=Math.round(H*0.072);
  }

  // Sportart
  ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font=`700 ${Math.round(H*0.018)}px Montserrat, Arial, sans-serif`;
  ctx.letterSpacing='3px';
  ctx.fillText((opts.sport||'').toUpperCase(), cx, y); y+=Math.round(H*0.030);
  ctx.letterSpacing='0px';

  // Trennlinie
  ctx.fillStyle='#0B63CE'; ctx.fillRect(cx-60, y, 120, 2); y+=Math.round(H*0.022);

  // Erfolge-Liste
  if (erfolge.length > 0) {
    ctx.textAlign='left'; ctx.textBaseline='top';
    const listX = cardX + Math.round(W*0.05);
    const listW = cardW - Math.round(W*0.10);
    erfolge.forEach((erf, i) => {
      const rowY = y + i*Math.round(H*0.052);
      // Hintergrund-Zeile
      ctx.fillStyle = i%2===0 ? 'rgba(11,99,206,0.12)' : 'rgba(0,0,0,0.15)';
      slzbRoundRect(ctx, listX-8, rowY-4, listW+16, Math.round(H*0.044), 8); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font=`600 ${Math.round(H*0.022)}px Montserrat, Arial, sans-serif`;
      ctx.fillText(erf, listX, rowY+Math.round(H*0.010), listW);
    });
    y += erfolge.length * Math.round(H*0.052) + Math.round(H*0.010);
  }

  // Zeitraum-Badge
  if (opts.zeitraum) {
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillStyle='rgba(11,99,206,0.25)';
    slzbRoundRect(ctx, cx-100, y, 200, Math.round(H*0.038), Math.round(H*0.019)); ctx.fill();
    ctx.fillStyle='#a0c4ff'; ctx.font=`700 ${Math.round(H*0.018)}px Montserrat, Arial, sans-serif`;
    ctx.fillText(opts.zeitraum, cx, y+Math.round(H*0.010));
  }

  // Footer
  zeichneSlzbFooterNeu(ctx, W, H, 'blau');
}
