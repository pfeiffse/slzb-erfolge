// ============================================================
// SLZB-Erfolge v3 - A3-Layout-Varianten
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── A3 VARIANTE 2: Split (Bild links, Text rechts) ───────────
async function zeichneA3Split(canvasId, e) {
  // Echtes Split-Layout: Bild links 55%, Text rechts – SLZB-Dunkelstil
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1587, H=1123;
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
  const datum = formatDatumZeitraum(e.datum, e.datumBis);

  // Hintergrund (Basis-Funktion mit Fallback)
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart);

  // Bild links 55%
  const FOTO_W = Math.round(W*0.55);
  if (bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,FOTO_W,H); ctx.clip();
    drawCover(ctx, bild, 0, 0, FOTO_W, H); ctx.restore();
    // Fade von ganz links der Bildkante nach rechts ins Bild
    const fg = ctx.createLinearGradient(FOTO_W-300, 0, FOTO_W+20, 0);
    fg.addColorStop(0,'rgba(27,28,31,0)');
    fg.addColorStop(1,'rgba(27,28,31,1)');
    ctx.fillStyle=fg; ctx.fillRect(FOTO_W-300, 0, 320, H);
    // Vignette oben/unten
    const fgT = ctx.createLinearGradient(0,0,0,100);
    fgT.addColorStop(0,'rgba(27,28,31,0.5)'); fgT.addColorStop(1,'rgba(27,28,31,0)');
    ctx.fillStyle=fgT; ctx.fillRect(0,0,FOTO_W,100);
    const fgB = ctx.createLinearGradient(0,H-100,0,H);
    fgB.addColorStop(0,'rgba(27,28,31,0)'); fgB.addColorStop(1,'rgba(27,28,31,0.6)');
    ctx.fillStyle=fgB; ctx.fillRect(0,H-100,FOTO_W,100);
  }

  // Zentraler A3-Header (konsistent mit allen anderen Varianten)
  const HEADER_H_S = zeichneA3Header(ctx, W, e);

  // Text rechts – mit Glasmorphismus-Hintergrund für Lesbarkeit
  const TX = FOTO_W + 50;
  const TW = W - TX - 50;
  // Halbtransparenter Hintergrund für Textspalte
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = '#0a0a1e';
  ctx.fillRect(FOTO_W, 0, W - FOTO_W, H);
  ctx.restore();
  const FOOTER_H = 60;
  const nutzH = H - HEADER_H_S - FOOTER_H;
  const tSz = querTitelFontSize(titel, TW, ctx);
  const woerter = titel.toUpperCase().split(' ');
  const mid = woerter.length > 3 ? Math.ceil(woerter.length/2) : woerter.length;
  const z1 = woerter.slice(0,mid).join(' ');
  const z2 = woerter.slice(mid).join(' ');
  let blockH = 26+14 + tSz+12 + (z2?tSz+12:0) + (platz?70:0);
  let y = HEADER_H_S + Math.round((nutzH - blockH)/2);
  if (y < HEADER_H_S + 20) y = HEADER_H_S + 20;

  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 20px Montserrat, Arial, sans-serif';
  ctx.fillText(sportart.toUpperCase(), TX, y); y+=26;
  if (e.wettbewerbText) {
    ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='13px Montserrat, Arial, sans-serif';
    ctx.fillText(e.wettbewerbText.toUpperCase(), TX, y, TW); y+=18;
  }
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect(TX, y, 80, 3); y+=14;
  ctx.font=`bold italic ${tSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.white;
  ctx.fillText(z1, TX, y, TW); y+=tSz+12;
  if (z2) { ctx.fillStyle=SLZB_COLORS.red; ctx.fillText(z2, TX, y, TW); y+=tSz+12; }
  y+=8;
  if (platz) {
    const ow=110, oh=56;
    ctx.fillStyle=mColor; slzbRoundRect(ctx,TX,y,ow,oh,28); ctx.fill();
    ctx.fillStyle=SLZB_COLORS.bgDark; ctx.font=`bold italic 34px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), TX+ow/2, y+oh/2);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle=SLZB_COLORS.white; ctx.font=`bold italic 28px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.fillText(pt, TX+ow+16, y+oh/2);
  }

    // Athletenname
  const _athSp = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  if (_athSp) {
    const _ySp = y + (platz ? 70 : 10);
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(_athSp.toUpperCase(), TX, _ySp, TW);
  }
// Footer (Basis-Funktion)
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
  zeichneA3DruckerrandFinal(ctx, W, H);
}

// ── A3 VARIANTE 3: Vollbild mit Overlay ──────────────────────
async function zeichneA3Vollbild(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1587, H=1123;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const bild = hauptbild ? await ladeBild(hauptbild.signedUrl) : null;
  const crop = typeof outputBildCropNormalisieren === 'function'
    ? outputBildCropNormalisieren(hauptbild?.crop)
    : { x: 0.5, y: 0.5, zoom: 1 };
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColorDruck(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');

  zeichneSlzbHintergrund(ctx, W, H, bild, 'rot', crop);

  // Zentraler A3-Header (konsistent mit allen anderen Varianten)
  const HEADER_H_V = zeichneA3Header(ctx, W, e, true); // transparent für Vollbild

  // Glasmorphismus-Karte unten (garantiert lesbarer Text)
  const CARD_PAD = 50;
  const CARD_X = 50;
  const CARD_W = W - 100;
  const FOOTER_H_V = 80; // Groß genug damit Text über Druckerrand (40px) liegt

  // Athletenname, Ergebnis und Datum vorbereiten
  const _athV = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const _datumV = formatDatumZeitraum(e.datum, e.datumBis, true);
  const TX = CARD_X + 30;
  const TW = CARD_W - 60;
  ctx.font = 'bold italic 56px Montserrat, Arial, sans-serif';
  const titleLines = slzbWrapPosterText(ctx, titel.toUpperCase(), TW);
  ctx.font = 'bold italic 30px Montserrat, Arial, sans-serif';
  const athleteLines = _athV ? slzbWrapPosterText(ctx, _athV.toUpperCase(), TW) : [];
  const sportartDisziplin = [sportart, e.disziplin]
    .map(value => String(value || '').trim())
    .filter(Boolean)
    .join(' · ')
    .toUpperCase();
  ctx.font = 'bold 16px Montserrat, Arial, sans-serif';
  const sportartDisziplinLines = sportartDisziplin
    ? slzbWrapPosterText(ctx, sportartDisziplin, TW)
    : [];
  const resultText = e.ergebnisWert
    ? `${e.ergebnisWert}${e.ergebnisEinheit ? ` ${e.ergebnisEinheit}` : ''}`
    : String(e.ergebnisText || '');
  ctx.font = '600 22px Montserrat, Arial, sans-serif';
  const resultLines = resultText
    ? resultText.split(/\s+\|\s+|\n/).filter(Boolean)
      .flatMap(line => slzbWrapPosterText(ctx, line, TW))
    : [];
  const resultEntries = resultText
    ? resultText.split(/\s+\|\s+|\n/).filter(Boolean)
    : [];
  const competitionLines = e.wettbewerbText
    ? slzbWrapPosterText(ctx, String(e.wettbewerbText).toUpperCase(), TW)
    : [];

  // Kartenhöhe dynamisch berechnen
  let cardH = CARD_PAD + sportartDisziplinLines.length * 20 + 8 + competitionLines.length * 22;
  cardH += titleLines.length * 66 + 8;
  if (platz) cardH += 66 + 12;
  if (athleteLines.length) cardH += athleteLines.length * 36 + 8;
  if (resultLines.length) cardH += resultLines.length * 28 + 8;
  if (_datumV) cardH += 22;
  cardH += CARD_PAD;
  let resultFontSize = 22;
  let resultLineHeight = 28;
  let renderedResultLines = resultLines;
  if (resultEntries.length > 1) {
    const cardHeightWithoutResults = cardH - resultLines.length * 28 - 8;
    const maxCardHeight = H - 80 - FOOTER_H_V - 20;
    ctx.font = '600 20px Montserrat, Arial, sans-serif';
    renderedResultLines = resultEntries.flatMap(line =>
      slzbWrapPosterText(ctx, line, TW)
    );
    resultFontSize = 20;
    resultLineHeight = 26;
    cardH = cardHeightWithoutResults + renderedResultLines.length * resultLineHeight + 8;
    for (let fontSize = 28; fontSize >= 20; fontSize -= 1) {
      ctx.font = `600 ${fontSize}px Montserrat, Arial, sans-serif`;
      const wrappedLines = resultEntries.flatMap(line =>
        slzbWrapPosterText(ctx, line, TW)
      );
      const lineHeight = Math.round(fontSize * 1.3);
      if (
        cardHeightWithoutResults + wrappedLines.length * lineHeight + 8 <=
        maxCardHeight
      ) {
        resultFontSize = fontSize;
        resultLineHeight = lineHeight;
        renderedResultLines = wrappedLines;
        cardH = cardHeightWithoutResults + wrappedLines.length * lineHeight + 8;
        break;
      }
    }
  }
  cardH = Math.min(cardH, H - 80 - FOOTER_H_V - 20);

  const CARD_Y = H - FOOTER_H_V - cardH - 10;

  // Glasmorphismus-Hintergrund
  ctx.save();
  ctx.globalAlpha = 0.84;
  ctx.fillStyle = '#fff';
  slzbRoundRect(ctx, CARD_X, CARD_Y, CARD_W, cardH, 16); ctx.fill();
  ctx.globalAlpha = 1;
  // Linker Akzentstreifen
  ctx.fillStyle = '#E2001A';
  slzbRoundRect(ctx, CARD_X, CARD_Y, 5, cardH, [8,0,0,8]); ctx.fill();
  // Dünner weißer Rahmen
  ctx.strokeStyle = 'rgba(0,51,102,0.2)';
  ctx.lineWidth = 1;
  slzbRoundRect(ctx, CARD_X, CARD_Y, CARD_W, cardH, 16); ctx.stroke();
  ctx.restore();

  // Text in der Karte
  let y = CARD_Y + CARD_PAD;

  // Sportart und Disziplin
  ctx.fillStyle='#E2001A'; ctx.font='bold 16px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  sportartDisziplinLines.forEach(line => {
    ctx.fillText(line, TX, y);
    y += 20;
  });
  if (competitionLines.length) {
    ctx.fillStyle='rgba(0,51,102,0.65)'; ctx.font='12px Montserrat, Arial, sans-serif';
    competitionLines.forEach(line => { ctx.fillText(line, TX, y); y+=15; });
  }
  y+=8;

  // Titel
  ctx.font='bold italic 56px Montserrat, Arial, sans-serif';
  ctx.fillStyle='#003366';
  titleLines.forEach(line => { ctx.fillText(line, TX, y); y+=66; });
  y+=8;

  // Platzierung
  if (platz) {
    y+=4;
    const ovalW=100, ovalH=52, ovalX=TX;
    ctx.fillStyle=mColor; slzbRoundRect(ctx,ovalX,y,ovalW,ovalH,26); ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='bold italic 32px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), ovalX+ovalW/2, y+ovalH/2);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle='#003366'; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(pt, ovalX+ovalW+14, y+10);
    y+=ovalH+12;
  }

  // Athletenname
  if (athleteLines.length) {
    ctx.fillStyle='rgba(0,51,102,0.9)'; ctx.font='bold italic 30px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    athleteLines.forEach(line => { ctx.fillText(line, TX, y); y+=36; });
  }

  if (resultLines.length) {
    ctx.fillStyle='#243d56';
    ctx.font=`600 ${resultFontSize}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='top';
    renderedResultLines.forEach(line => {
      ctx.fillText(line, TX, y);
      y += resultLineHeight;
    });
  }

  // Datum
  if (_datumV) {
    ctx.fillStyle='rgba(0,51,102,0.65)'; ctx.font='13px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.fillText(_datumV, TX, y);
  }

  // Footer
  ctx.fillStyle='rgba(0,51,102,0.92)'; ctx.fillRect(0, H-FOOTER_H_V, W, FOOTER_H_V);
  ctx.fillStyle='#E2001A'; ctx.fillRect(0, H-FOOTER_H_V, W, 2);
  ctx.fillStyle='#fff'; ctx.font='bold 14px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin  ·  #SLZBerlin', W/2, H - FOOTER_H_V + (FOOTER_H_V - 40) / 2);
  zeichneA3DruckerrandFinal(ctx, W, H);
}
