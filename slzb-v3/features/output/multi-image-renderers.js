// ============================================================
// SLZB-Erfolge v3 - Multi-Bild-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── MULTI-BILD LAYOUTS ────────────────────────────────────────

// 2 Bilder: Collage (links groß, rechts klein oben+unten)
async function zeichnePoster2Bilder(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  canvas.width=1080; canvas.height=1350;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();
  const bilder = (e.bilder||[]).filter(b=>b.signedUrl).slice(0,2);
  const imgs = await Promise.all(bilder.map(b=>ladeBild(b.signedUrl)));
  const W=1080, H=1350;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColor(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');

  ctx.fillStyle=SLZB_COLORS.bg; ctx.fillRect(0,0,W,H);

  const fotoH = Math.round(H*0.55);
  if (imgs[0]) {
    // Bild 1: links 60%
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,Math.round(W*0.6),fotoH); ctx.clip();
    drawCover(ctx, imgs[0], 0, 0, Math.round(W*0.6), fotoH); ctx.restore();
  }
  if (imgs[1]) {
    // Bild 2: rechts 40%, mit 4px Abstand
    const rx = Math.round(W*0.6)+4;
    ctx.save(); ctx.beginPath(); ctx.rect(rx,0,W-rx,fotoH); ctx.clip();
    drawCover(ctx, imgs[1], rx, 0, W-rx, fotoH); ctx.restore();
  }
  // Trennlinie
  ctx.fillStyle=SLZB_COLORS.bg; ctx.fillRect(Math.round(W*0.6),0,4,fotoH);

  // Fade: startet bei 65% der Bildhöhe, läuft bis Canvas-Ende
  const fadeStart2 = Math.round(fotoH * 0.65);
  const fadeGrad = ctx.createLinearGradient(0, fadeStart2, 0, H);
  fadeGrad.addColorStop(0,'rgba(27,28,31,0)'); fadeGrad.addColorStop(1,'rgba(27,28,31,1)');
  ctx.fillStyle=fadeGrad; ctx.fillRect(0, fadeStart2, W, H - fadeStart2);

  zeichneTextbereich(ctx, e, W, H, fotoH, mColor, sportart, platz, medaille, titel);
  zeichneKopfzeile(ctx, e.wettbewerbText, e.disziplin);
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}

// 4 Bilder: 2×2 Grid oben, Text unten
async function zeichnePoster4Bilder(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  canvas.width=1080; canvas.height=1350;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();
  const bilder = (e.bilder||[]).filter(b=>b.signedUrl).slice(0,4);
  const imgs = await Promise.all(bilder.map(b=>ladeBild(b.signedUrl)));
  const W=1080, H=1350;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColor(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');

  ctx.fillStyle=SLZB_COLORS.bg; ctx.fillRect(0,0,W,H);

  // 2×2 Grid (obere 52%)
  const gridH = Math.round(H*0.52);
  const cellW = Math.round(W/2)-2, cellH = Math.round(gridH/2)-2;
  const positions = [[0,0],[cellW+4,0],[0,cellH+4],[cellW+4,cellH+4]];
  imgs.forEach((img,i) => {
    if (!img) return;
    const [gx,gy] = positions[i];
    ctx.save(); ctx.beginPath(); ctx.rect(gx,gy,cellW,cellH); ctx.clip();
    drawCover(ctx, img, gx, gy, cellW, cellH); ctx.restore();
  });

  // Fade: startet bei 65% der Grid-Höhe, läuft bis Canvas-Ende
  const fadeStart4 = Math.round(gridH * 0.65);
  const fadeGrad = ctx.createLinearGradient(0, fadeStart4, 0, H);
  fadeGrad.addColorStop(0,'rgba(27,28,31,0)'); fadeGrad.addColorStop(1,'rgba(27,28,31,1)');
  ctx.fillStyle=fadeGrad; ctx.fillRect(0, fadeStart4, W, H - fadeStart4);

  zeichneTextbereich(ctx, e, W, H, gridH, mColor, sportart, platz, medaille, titel);
  zeichneKopfzeile(ctx, e.wettbewerbText, e.disziplin);
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}
