// ============================================================
// SLZB-Erfolge v3 - A3-Druck-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── A3 DRUCKFREUNDLICH (3 Layouts) ───────────────────────────

// ── Hilfsfunktion: Text auf Breite begrenzen (Font-Scaling) ──
function fitText(ctx, text, maxW, maxFontSz, minFontSz=10, fontStyle='bold') {
  let sz = maxFontSz;
  while (sz >= minFontSz) {
    ctx.font = `${fontStyle} ${sz}px Montserrat, Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxW) return sz;
    sz -= 1;
  }
  return minFontSz;
}

// ── Hilfsfunktion: Text mit Ellipsis abschneiden ──
function truncateText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 3 && ctx.measureText(t + '…').width > maxW) {
    t = t.slice(0, -1);
  }
  return t + '…';
}

async function zeichneA3Druckfreundlich(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  await ladeMontserrat(); await ladeLogo();
  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  let bild = null;
  if (hauptbild?.signedUrl) {
    bild = await ladeBild(hauptbild.signedUrl);
    console.log('[A3] Bild geladen:', bild ? `${bild.width}x${bild.height}` : 'FEHLER');
  }
  const fmt = bildFormat(bild);
  console.log('[A3] Format:', fmt);
  if (bild && fmt==='landscape') await zeichneA3Landscape(canvas, e, bild, hauptbild);
  else if (bild) await zeichneA3Portrait(canvas, e, bild, hauptbild);
  else await zeichneA3KeinBild(canvas, e);
}

// A3 Layout A: Querformat-Bild → Bild oben 55%, Text unten

// ── A3-DRUCK: Wasserzeichen-Silhouette (sehr hell, druckfreundlich) ──
function zeichneA3Wasserzeichen(ctx, W, H, sportartName, offsetX=0, offsetY=90) {
  const kategorie = SLZB_SPORT_KATEGORIE[sportartName] || 'lauf';
  const silhouette = SLZB_SPORT_SILHOUETTEN[kategorie] || SLZB_SPORT_SILHOUETTEN['lauf'];
  if (!silhouette) return;

  // Silhouette zentriert, 40% der verfügbaren Fläche
  const verfH = H - offsetY - 60; // ohne Header und Footer
  const silH = Math.round(verfH * 0.55);
  const silW = Math.round(silH * 0.8);
  const silX = offsetX + (W - offsetX - silW) / 2;
  const silY = offsetY + Math.round(verfH * 0.15);

  ctx.save();
  ctx.globalAlpha = 0.07; // Sehr hell – Wasserzeichen-Effekt
  ctx.fillStyle = '#003366'; // Dunkelblau (druckfreundlich)
  ctx.translate(silX, silY);
  ctx.scale(silW, silH);
  try {
    const p = new Path2D(silhouette);
    ctx.fill(p);
  } catch(e) {
    ctx.beginPath(); ctx.arc(0.5, 0.4, 0.25, 0, Math.PI*2); ctx.fill();
  }
  ctx.restore();
}


// ── A3-Header: groß und gut lesbar für Aushang ───────────────────────────────

// ── Druckerrand für A3-Ausdrucke ─────────────────────────────
// Zeichnet einen weißen Rand (~7mm) ZUERST als Hintergrund
// Muss VOR dem Inhalt aufgerufen werden!
function zeichneDruckerrand(ctx, W, H) {
  // Kein nachträgliches Überzeichnen mehr – Rand wird als Clip-Region gesetzt
  // Diese Funktion ist jetzt ein No-Op; der Rand wird durch zeichneA3Hintergrund gesetzt
}

// Setzt Clip-Region für A3 mit Druckerrand (vor dem Zeichnen aufrufen)

// Weißen Rand am Ende sauber zeichnen (nach restore)
function zeichneA3DruckerrandFinal(ctx, W, H) {
  // Druckerrand: oben/unten doppelt so groß wie links/rechts
  const RAND_SEITE = 20;   // links/rechts ~5mm
  const RAND_OB    = 40;   // oben/unten ~10mm (doppelt)
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, RAND_OB);           // oben
  ctx.fillRect(0, H-RAND_OB, W, RAND_OB);   // unten
  ctx.fillRect(0, 0, RAND_SEITE, H);         // links
  ctx.fillRect(W-RAND_SEITE, 0, RAND_SEITE, H); // rechts
}

function zeichneA3Header(ctx, W, e, transparent=false) {
  const HEADER_H = 120;
  const MARGIN = 60; // Sicherheitsabstand für Einspannrahmen (~15mm bei A3)
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const datum = formatDatumZeitraum(e.datum, e.datumBis, true);

  // Druckerrand berücksichtigen: Header-Balken beginnt nach dem Rand
  const RAND_OB_H = 40; // muss mit zeichneA3DruckerrandFinal übereinstimmen
  // Blauer Header-Balken (bei Vollbild halbtransparent)
  ctx.fillStyle = transparent ? 'rgba(0,51,102,0.55)' : SLZB_COLORS.blue;
  ctx.fillRect(0, 0, W, HEADER_H + RAND_OB_H);

  // Logo (korrekte Ratio) – mit Sicherheitsabstand und vertikalem Abstand
  const TOP = 46; // Abstand von oben (Druckerrand 40px + 6px Luft)
  let logoEndX = MARGIN;
  if (_slzbLogo) {
    const _lRatio = _slzbLogo.width / _slzbLogo.height;
    const _lH = 88; const _lW = Math.round(_lH * _lRatio);
    ctx.drawImage(_slzbLogo, MARGIN, TOP, _lW, _lH);
    logoEndX = MARGIN + _lW + 20;
  }

  // Roter Trennstrich
  ctx.fillStyle = '#E2001A';
  ctx.fillRect(logoEndX, TOP + 4, 4, 80);
  logoEndX += 16;

  // Schulname – groß und fett
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 32px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', logoEndX, TOP + 4);

  // Sportart + Datum – zweite Zeile
  ctx.fillStyle = '#E2001A';
  const zeile2 = [sportart.toUpperCase(), datum].filter(Boolean).join('  ·  ');
  const zeile2MaxWidth = W - logoEndX - MARGIN;
  let zeile2FontSize = 22;
  ctx.font = `bold ${zeile2FontSize}px Montserrat, Arial, sans-serif`;
  while (ctx.measureText(zeile2).width > zeile2MaxWidth && zeile2FontSize > 14) {
    zeile2FontSize -= 2;
    ctx.font = `bold ${zeile2FontSize}px Montserrat, Arial, sans-serif`;
  }
  ctx.fillText(zeile2, logoEndX, TOP + 50, zeile2MaxWidth);

  // Hashtag rechts – mit Sicherheitsabstand
  ctx.font = 'bold italic 26px Montserrat, Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'right';
  ctx.fillText('#SLZBerlin', W - MARGIN, TOP + 30);

  return HEADER_H;
}

async function zeichneA3Landscape(canvas, e, bild, meta) {
  const W=1587, H=1123;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColorDruck(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  // Platzierungsangaben aus Titel entfernen wenn Platzierung separat angezeigt wird
  const titelBereinigt = platz ? titel
    .replace(/\b\d+\.?\s*PLATZ\b/gi, '')
    .replace(/\b(1\.|2\.|3\.)\s*(PLATZ)?\b/gi, '')
    .replace(/\s+–\s*$/, '').replace(/–\s*$/, '').trim()
    : titel;

  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H);

  // Großer A3-Header (gut lesbar im Vorbeigehen)
  const HEADER_H_L = zeichneA3Header(ctx, W, e);

  // Bild oben (50%) oder Wasserzeichen-Silhouette
  const FOOTER_H_L = 70; // Platz für Footer
  const verfuegbarH = H - HEADER_H_L - FOOTER_H_L;
  const fotoH = Math.round(verfuegbarH * 0.50); // 50% für Foto
  if (bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,HEADER_H_L,W,fotoH); ctx.clip();
    drawCover(ctx, bild, 0, HEADER_H_L, W, fotoH); ctx.restore();
  } else {
    zeichneA3Wasserzeichen(ctx, W, H, sportart, 0, HEADER_H_L);
  }

  // Textbereich: dynamische Schriftgröße je nach verfügbarem Platz
  const textStartY = HEADER_H_L + fotoH + 12;
  const textEndY = H - FOOTER_H_L - 10;
  const textH = textEndY - textStartY;
  let y = textStartY;

  // Sportart (klein)
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 13px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText(sportart.toUpperCase(), W/2, y); y+=18;

  // Wettbewerb (wenn vorhanden) - Font-Scaling für lange Namen
  if (e.wettbewerbText) {
    const wbText = e.wettbewerbText.toUpperCase();
    const maxWbW = W - 100;
    const wbSz = fitText(ctx, wbText, maxWbW, 14, 9, 'bold');
    ctx.fillStyle='#444'; ctx.font=`bold ${wbSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(truncateText(ctx, wbText, maxWbW), W/2, y); y+=wbSz+6;
  }

  // Trennlinie
  ctx.fillStyle=SLZB_COLORS.blue; ctx.fillRect((W-60)/2, y, 60, 2); y+=8;

  // Titel: dynamische Schriftgröße
  const woerter = titelBereinigt.toUpperCase().split(' ');
  const mid = Math.ceil(woerter.length/2);
  const zeilen = woerter.slice(mid).length > 0 ? 2 : 1;
  // Berechne verfügbaren Platz für Titel
  const restH = textEndY - y - 80; // 80px für Platz/Athlet/Datum
  const maxTitelSz = Math.min(56, Math.floor(restH / (zeilen * 1.3)));
  const titelSz = Math.max(24, maxTitelSz);
  const zeilenH = Math.round(titelSz * 1.2);

  ctx.font=`bold italic ${titelSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.blue;
  ctx.fillText(woerter.slice(0,mid).join(' '), W/2, y, W-80); y+=zeilenH;
  ctx.fillStyle=SLZB_COLORS.red;
  if (woerter.slice(mid).length) { ctx.fillText(woerter.slice(mid).join(' '), W/2, y, W-80); y+=zeilenH; }

  y += 10;
  // Platzierung: professionelles Badge mit Verlauf
  if (platz) {
    const medal = platz===1?'🥇':platz===2?'🥈':platz===3?'🥉':null;
    const platzText = `${platz}. Platz`;
    const badgeH = 40;
    const badgePad = 20;
    ctx.font='bold 18px Montserrat, Arial, sans-serif';
    const textW = ctx.measureText(platzText).width;
    const badgeW = Math.min(textW + badgePad*2 + (medal?36:0), W*0.5);
    const badgeX = W/2 - badgeW/2;
    const badgeR = badgeH/2; // Vollständig abgerundet

    // Verlauf: Gold/Silber/Bronze je nach Platz
    const grad = ctx.createLinearGradient(badgeX, y, badgeX, y+badgeH);
    if (platz===1) { grad.addColorStop(0,'#FFD700'); grad.addColorStop(0.5,'#FFA500'); grad.addColorStop(1,'#B8860B'); }
    else if (platz===2) { grad.addColorStop(0,'#E8E8E8'); grad.addColorStop(0.5,'#C0C0C0'); grad.addColorStop(1,'#909090'); }
    else if (platz===3) { grad.addColorStop(0,'#CD7F32'); grad.addColorStop(0.5,'#A0522D'); grad.addColorStop(1,'#8B4513'); }
    else { grad.addColorStop(0,mColor); grad.addColorStop(1,mColor); }

    // Badge zeichnen
    ctx.fillStyle=grad; slzbRoundRect(ctx,badgeX,y,badgeW,badgeH,badgeR); ctx.fill();

    // Glanz-Effekt oben
    const glanz = ctx.createLinearGradient(badgeX, y, badgeX, y+badgeH*0.5);
    glanz.addColorStop(0,'rgba(255,255,255,0.35)'); glanz.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=glanz; slzbRoundRect(ctx,badgeX,y,badgeW,badgeH*0.5,badgeR); ctx.fill();

    // Dünner Rahmen
    ctx.strokeStyle='rgba(0,0,0,0.15)'; ctx.lineWidth=1;
    slzbRoundRect(ctx,badgeX,y,badgeW,badgeH,badgeR); ctx.stroke();

    // Text: Emoji + Platz
    ctx.textAlign='center'; ctx.textBaseline='middle';
    const textY = y + badgeH/2;
    if (medal) {
      ctx.font='20px Arial'; // Emoji-Font
      ctx.fillStyle='rgba(0,0,0,0.7)';
      ctx.fillText(medal, W/2 - textW/2 - 2, textY);
    }
    ctx.font='bold 17px Montserrat, Arial, sans-serif';
    ctx.fillStyle='rgba(0,0,0,0.75)';
    ctx.fillText(platzText, medal ? W/2 + 16 : W/2, textY);
    y += badgeH + 10;
  }

  // Athletenname – dynamische Größe
  const _athL = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  if (_athL && y < textEndY - 20) {
    const athSz = Math.min(24, Math.max(14, Math.floor((textEndY - y - 24) * 0.7)));
    ctx.fillStyle=SLZB_COLORS.blue; ctx.font=`bold italic ${athSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(_athL.toUpperCase(), W/2, y, W-80); y += athSz + 6;
  }
  // Ergebnis / Erfolgs-Liste
  if ((e.ergebnisText || e.ergebnisWert) && y < textEndY - 20) {
    const ergRawA3 = e.ergebnisWert ? `${e.ergebnisWert} ${e.ergebnisEinheit||''}` : e.ergebnisText;
    const verfA3 = textEndY - y - 30;
    ctx.textAlign='left';
    y = zeichneErgebnisListe(ctx, ergRawA3, Math.round(W*0.05), y, W*0.9, verfA3, null);
    y += 6;
  }

  // Datum
  const _datumL2 = formatDatumZeitraum(e.datum, e.datumBis, true);
  if (_datumL2 && y < textEndY - 16) {
    ctx.fillStyle='#666'; ctx.font='13px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top'; ctx.fillText(_datumL2, W/2, y);
  }
  zeichneA3Footer(ctx, W, H, meta);
  zeichneA3DruckerrandFinal(ctx, W, H);
}

// A3 Layout B: Hochformat-Bild → Bild links, Text rechts
async function zeichneA3Portrait(canvas, e, bild, meta) {
  const W=1587, H=1123;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColorDruck(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');

  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H);

  // Großer A3-Header (gut lesbar im Vorbeigehen)
  const HEADER_H_P = zeichneA3Header(ctx, W, e);

  // Bild links (45%) oder Wasserzeichen-Silhouette
  const fotoW = Math.round(W*0.45);
  const fotoH = H-HEADER_H_P-60;
  if (bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,HEADER_H_P,fotoW,fotoH); ctx.clip();
    drawCover(ctx, bild, 0, HEADER_H_P, fotoW, fotoH); ctx.restore();
    // Blauer Streifen als Trenner
    ctx.fillStyle=SLZB_COLORS.blue; ctx.fillRect(fotoW, 90, 6, fotoH);
  } else {
    zeichneA3Wasserzeichen(ctx, W, H, sportart, 0, 90);
    // Dezente Trennlinie auch ohne Bild
    ctx.fillStyle='rgba(0,51,102,0.15)'; ctx.fillRect(fotoW, 90, 2, fotoH);
  }

  // Text rechts
  const tx = fotoW+40, tw = W-tx-40;
  let y = HEADER_H_P + 20;
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 14px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText(sportart.toUpperCase(), tx, y); y+=22;
  if (e.wettbewerbText) {
    ctx.fillStyle='#555'; ctx.font='13px Montserrat, Arial, sans-serif';
    ctx.fillText(e.wettbewerbText.toUpperCase(), tx, y, tw); y+=18;
  }
  ctx.fillStyle=SLZB_COLORS.blue; ctx.fillRect(tx, y, 60, 3); y+=14;

  const woerter = titel.toUpperCase().split(' ');
  const mid = Math.ceil(woerter.length/2);
  ctx.font='bold italic 72px Montserrat, Arial, sans-serif';
  ctx.fillStyle=SLZB_COLORS.blue;
  ctx.fillText(woerter.slice(0,mid).join(' '), tx, y, tw); y+=82;
  ctx.fillStyle=SLZB_COLORS.red;
  if (woerter.slice(mid).length) { ctx.fillText(woerter.slice(mid).join(' '), tx, y, tw); y+=82; }

  if (platz) {
    const ovalW=100, ovalH=50, ovalX=tx, ovalY=y;
    ctx.fillStyle=mColor; slzbRoundRect(ctx,ovalX,ovalY,ovalW,ovalH,25); ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='bold italic 30px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), ovalX+ovalW/2, ovalY+ovalH/2);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle=SLZB_COLORS.blue; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(pt, ovalX+ovalW+16, ovalY+8); y+=70;
  }

  // Athletenname
  const _athP = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  if (_athP) {
    y += 8;
    ctx.fillStyle=SLZB_COLORS.blue; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(_athP.toUpperCase(), tx, y, tw); y+=34;
  }
  // Datum
  const _datumP = formatDatumZeitraum(e.datum, e.datumBis, true);
  if (_datumP) {
    ctx.fillStyle='#666'; ctx.font='14px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.fillText(_datumP, tx, y); y+=22;
  }
  if (e.kurzinfo) {
    ctx.fillStyle='#444'; ctx.font='16px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    const zeilen = slzbWrapText(ctx, e.kurzinfo, tw);
    zeilen.slice(0,3).forEach(z => { ctx.fillText(z, tx, y); y+=22; });
  }

  // Ergebnis / Erfolgs-Liste
  if (e.ergebnisText || e.ergebnisWert) {
    const _ergRawA3 = e.ergebnisWert ? `${e.ergebnisWert} ${e.ergebnisEinheit||''}` : e.ergebnisText;
    ctx.textAlign='left';
    zeichneErgebnisListe(ctx, _ergRawA3, Math.round(W*0.05), y, W*0.9, 120, null);
  }
  zeichneA3Footer(ctx, W, H, meta);
  zeichneA3DruckerrandFinal(ctx, W, H);
}

// A3 Layout C: Kein Bild → Volltext
async function zeichneA3KeinBild(canvas, e) {
  const W=1587, H=1123;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColorDruck(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');

  ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H);
  // Wasserzeichen-Silhouette (sehr hell, druckfreundlich)
  zeichneA3Wasserzeichen(ctx, W, H, sportart, 0, 120);

  // Großer A3-Header (gut lesbar im Vorbeigehen)
  const HEADER_H_K = zeichneA3Header(ctx, W, e);

  // Große Platzierungszahl als Hintergrund
  if (platz) {
    ctx.save(); ctx.globalAlpha=0.05; ctx.fillStyle=mColor;
    ctx.font=`bold italic 700px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), W/2, H/2+30); ctx.restore();
  }

  let y = HEADER_H_K + 30;
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 18px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText(sportart.toUpperCase(), W/2, y); y+=28;
  ctx.fillStyle=SLZB_COLORS.blue; ctx.fillRect((W-100)/2, y, 100, 4); y+=18;

  const woerter = titel.toUpperCase().split(' ');
  const mid = Math.ceil(woerter.length/2);
  ctx.font='bold italic 96px Montserrat, Arial, sans-serif';
  ctx.fillStyle=SLZB_COLORS.blue;
  ctx.fillText(woerter.slice(0,mid).join(' '), W/2, y, W-120); y+=108;
  ctx.fillStyle=SLZB_COLORS.red;
  if (woerter.slice(mid).length) { ctx.fillText(woerter.slice(mid).join(' '), W/2, y, W-120); y+=108; }

  if (platz) {
    const ovalW=130, ovalH=65, ovalX=W/2-ovalW/2-90, ovalY=y;
    ctx.fillStyle=mColor; slzbRoundRect(ctx,ovalX,ovalY,ovalW,ovalH,32); ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='bold italic 40px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), ovalX+ovalW/2, ovalY+ovalH/2);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle=SLZB_COLORS.blue; ctx.font='bold italic 34px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(pt, ovalX+ovalW+20, ovalY+12);
  }

  // Athletenname
  const _athK = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  if (_athK) {
    const _yK = y + (platz ? 80 : 20);
    ctx.fillStyle=SLZB_COLORS.blue; ctx.font='bold italic 34px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(_athK.toUpperCase(), W/2, _yK, W-120);
  }
  // Datum
  const _datumK = formatDatumZeitraum(e.datum, e.datumBis, true);
  if (_datumK) {
    const _yDK = y + (platz ? 80 : 20) + (_athK ? 44 : 0);
    ctx.fillStyle='#666'; ctx.font='16px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.fillText(_datumK, W/2, _yDK);
  }
  // Ergebnis / Erfolgs-Liste
  if (e.ergebnisText || e.ergebnisWert) {
    const _ergRawA3 = e.ergebnisWert ? `${e.ergebnisWert} ${e.ergebnisEinheit||''}` : e.ergebnisText;
    ctx.textAlign='left';
    zeichneErgebnisListe(ctx, _ergRawA3, Math.round(W*0.05), y, W*0.9, 120, null);
  }
  zeichneA3Footer(ctx, W, H, null);
  zeichneA3DruckerrandFinal(ctx, W, H);
}

function zeichneA3Footer(ctx, W, H, meta) {
  const FOOTER_H = 80; // Footer-Bereich
  const RAND_UNTEN = 40; // Druckerrand unten
  // Footer-Hintergrund
  ctx.fillStyle='#F0F0F0'; ctx.fillRect(0, H-FOOTER_H, W, FOOTER_H);
  ctx.fillStyle=SLZB_COLORS.blue; ctx.fillRect(0, H-FOOTER_H, W, 3);
  ctx.fillStyle='#333'; ctx.font='bold 14px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  let footer = 'Schul- und Leistungssportzentrum Berlin  ·  #SLZBerlin';
  if (meta?.creator) footer += `  ·  Foto: ${meta.creator}`;
  // Text mittig im sichtbaren Bereich (zwischen Footer-Start und Druckerrand)
  const sichtbarerBereich = FOOTER_H - RAND_UNTEN;
  const textY = H - FOOTER_H + sichtbarerBereich / 2;
  ctx.fillText(footer, W/2, textY);
}
