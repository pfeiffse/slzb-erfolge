// ============================================================
// SLZB-Erfolge v3 - Bildschirm-Querformat-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
async function zeichneBildschirmQuerformat(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1920, H=1080;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const bild = hauptbild ? await ladeBild(hauptbild.signedUrl) : null;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColor(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const wettbewerb = e.wettbewerbText || '';
  const disziplin = e.disziplin || '';

  // Hintergrund (mit Silhouetten-Fallback)
  if (bild) {
    ctx.fillStyle = SLZB_COLORS.bg; ctx.fillRect(0,0,W,H);
  } else {
    zeichneErsatzbild(ctx, W, H, sportart || '');
    const _gradQF = ctx.createLinearGradient(0, 0, 0, H);
    _gradQF.addColorStop(0,   'rgba(0,0,0,0.15)');
    _gradQF.addColorStop(0.35,'rgba(0,0,0,0.20)');
    _gradQF.addColorStop(0.65,'rgba(115,0,10,0.55)');
    _gradQF.addColorStop(1,   'rgba(180,0,20,0.92)');
    ctx.fillStyle = _gradQF; ctx.fillRect(0, 0, W, H);
  }

  // ── Bildaufteilung: adaptiv nach Bildformat ──────────────────
  let textX, textW;
  if (bild) {
    const fmt = bildFormat(bild);
    // Hochformat-Bild → schmalere Bildspalte (40%), mehr Textplatz
    // Querformat/Quadrat → breite Bildspalte (58%)
    const fotoW = fmt === 'portrait'
      ? Math.round(W * 0.40)
      : Math.round(W * 0.58);
    const bildSeite = fmt === 'portrait' ? 'rechts' : 'links';

    if (bildSeite === 'links') {
      // Bild links, Text rechts
      ctx.save(); ctx.beginPath(); ctx.rect(0,0,fotoW,H); ctx.clip();
      drawCover(ctx, bild, 0, 0, fotoW, H); ctx.restore();
      // Fade von ganz links der Bildkante nach rechts ins Bild (letzte 25%)
      const fadeW_q = Math.round(fotoW*0.25);
      const fg = ctx.createLinearGradient(fotoW-fadeW_q, 0, fotoW+20, 0);
      fg.addColorStop(0,'rgba(27,28,31,0)'); fg.addColorStop(1,'rgba(27,28,31,1)');
      ctx.fillStyle=fg; ctx.fillRect(fotoW-fadeW_q, 0, fadeW_q+20, H);
      // Leichter vertikaler Vignette-Fade oben/unten über dem Bild
      const fgTop = ctx.createLinearGradient(0,0,0,120);
      fgTop.addColorStop(0,'rgba(27,28,31,0.55)'); fgTop.addColorStop(1,'rgba(27,28,31,0)');
      ctx.fillStyle=fgTop; ctx.fillRect(0,0,fotoW,120);
      const fgBot = ctx.createLinearGradient(0,H-100,0,H);
      fgBot.addColorStop(0,'rgba(27,28,31,0)'); fgBot.addColorStop(1,'rgba(27,28,31,0.7)');
      ctx.fillStyle=fgBot; ctx.fillRect(0,H-100,fotoW,100);
      textX = fotoW + 60;
      textW = W - textX - 80;
    } else {
      // Hochformat-Bild rechts, Text links
      const bildX = W - fotoW;
      ctx.save(); ctx.beginPath(); ctx.rect(bildX,0,fotoW,H); ctx.clip();
      drawCover(ctx, bild, bildX, 0, fotoW, H); ctx.restore();
      // Fade von ganz rechts der Bildkante nach links ins Bild (erste 25% des Bildes)
      const fadeW_p = Math.round(fotoW*0.25);
      const fg = ctx.createLinearGradient(bildX-20, 0, bildX+fadeW_p, 0);
      fg.addColorStop(0,'rgba(27,28,31,1)'); fg.addColorStop(1,'rgba(27,28,31,0)');
      ctx.fillStyle=fg; ctx.fillRect(bildX-20, 0, fadeW_p+20, H);
      textX = 80;
      textW = bildX - 120;
    }
  } else {
    // Kein Bild: Vollflächiger Hintergrund mit Gradient
    const grad = ctx.createLinearGradient(0,0,W,H);
    grad.addColorStop(0,'#0a0a1e'); grad.addColorStop(1,'#1B1C1F');
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
    // Große Platzierungszahl als Hintergrund-Element
    if (platz) {
      ctx.save(); ctx.globalAlpha=0.05;
      ctx.fillStyle=mColor;
      ctx.font='bold italic 700px Montserrat, Arial, sans-serif';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText(String(platz), W/2, H/2);
      ctx.restore();
    }
    textX = 120; textW = W - 240;
  }

  // ── Textblock vertikal zentrieren ────────────────────────────
  const FOOTER_H = 70;
  const HEADER_H = 100; // Platz für Kopfzeile
  const nutzH = H - HEADER_H - FOOTER_H;

  // Dynamische Schriftgröße
  const titelSize = querTitelFontSize(titel, textW, ctx);
  const woerter = titel.toUpperCase().split(' ');
  // Zeilenumbruch: bei >3 Wörtern zwei Zeilen
  const mid = woerter.length > 3 ? Math.ceil(woerter.length/2) : woerter.length;
  const zeile1 = woerter.slice(0, mid).join(' ');
  const zeile2 = woerter.slice(mid).join(' ');
  const zeilenH = titelSize + 14;

  // Gesamthöhe des Textblocks berechnen
  let blockH = 28 + 14 + 6; // Sportart + Linie
  blockH += zeilenH; // Zeile 1
  if (zeile2) blockH += zeilenH;
  if (platz) blockH += 72;
  if (wettbewerb || disziplin) blockH += 36;

  // Startpunkt: vertikal zentriert in der Nutzfläche
  let y = HEADER_H + Math.round((nutzH - blockH) / 2);
  if (y < HEADER_H + 20) y = HEADER_H + 20;

  ctx.textAlign='left'; ctx.textBaseline='top';

  // Sportart-Label
  ctx.fillStyle=SLZB_COLORS.red;
  ctx.font=`bold 22px Montserrat, Arial, sans-serif`;
  ctx.fillText(sportart.toUpperCase(), textX, y); y+=28;

  // Rote Trennlinie
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect(textX, y, 80, 3); y+=14;

  // Titel Zeile 1 (weiß)
  ctx.font=`bold italic ${titelSize}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.white;
  ctx.fillText(zeile1, textX, y, textW); y+=zeilenH;

  // Titel Zeile 2 (rot)
  if (zeile2) {
    ctx.fillStyle=SLZB_COLORS.red;
    ctx.fillText(zeile2, textX, y, textW); y+=zeilenH;
  }

  y += 10;

  // Platzierungs-Oval + Text
  if (platz) {
    const ovalW=110, ovalH=56;
    ctx.fillStyle=mColor;
    slzbRoundRect(ctx, textX, y, ovalW, ovalH, 28); ctx.fill();
    // Zahl im Oval
    ctx.fillStyle=SLZB_COLORS.bgDark;
    ctx.font=`bold italic 34px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), textX+ovalW/2, y+ovalH/2);
    // Platz-Text rechts
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle=SLZB_COLORS.white;
    ctx.font=`bold italic 30px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.fillText(pt, textX+ovalW+18, y+ovalH/2);
    y += ovalH + 16;
  }

  // Athletenname
  const _athQ = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  if (_athQ) {
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 22px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(_athQ.toUpperCase(), textX, y, textW); y+=30;
  }
  // Wettbewerb / Disziplin
  if (wettbewerb || disziplin) {
    ctx.fillStyle=SLZB_COLORS.gray1;
    ctx.font=`18px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='top';
    const wb = [wettbewerb, disziplin].filter(Boolean).join(' · ');
    ctx.fillText(wb, textX, y, textW);
  }

  // ── Kopfzeile (oben links, über dem Bild bei Bild-links-Layout) ──
  // Im Querformat: Kopfzeile in die Textspalte integrieren (oben)
  const _datumQF = formatDatumZeitraum(e.datum, e.datumBis);
  ctx.fillStyle=SLZB_COLORS.white;
  ctx.font='bold 15px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  if (wettbewerb) ctx.fillText(wettbewerb.toUpperCase(), textX, HEADER_H - 50);
  ctx.fillStyle=SLZB_COLORS.red;
  ctx.font='bold 11px Montserrat, Arial, sans-serif';
  const kopfZeile2 = [disziplin, _datumQF].filter(Boolean).join(' · ');
  if (kopfZeile2) ctx.fillText(kopfZeile2.toUpperCase(), textX, HEADER_H - 28);

  // Logo oben links (immer sichtbar)
  drawLogo(ctx, 40, 24, 55);

  // ── Footer ───────────────────────────────────────────────────
  ctx.fillStyle='rgba(18,19,21,0.92)'; ctx.fillRect(0, H-FOOTER_H, W, FOOTER_H);
  // Rote Akzentlinie
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect(0, H-FOOTER_H, W, 2);
  ctx.fillStyle=SLZB_COLORS.white;
  ctx.font='bold 17px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', W/2, H-FOOTER_H+22);
  ctx.fillStyle=SLZB_COLORS.pinkLight;
  ctx.font='bold italic 20px Montserrat, Arial, sans-serif';
  ctx.fillText('#SLZBerlin', W/2, H-FOOTER_H+46);
}
