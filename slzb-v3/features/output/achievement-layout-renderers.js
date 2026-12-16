// ============================================================
// SLZB-Erfolge v3 - Erfolgslayout-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Hilfsfunktion: SLZB-Footer (wiederverwendbar) ────────────
function slzbFooterQuer(ctx, W, H) {
  const FH = 70;
  // Kein eigener Hintergrund – liegt auf dem Fade
  ctx.fillStyle = SLZB_COLORS.red; ctx.fillRect(0, H-FH, W, 2);
  ctx.fillStyle = SLZB_COLORS.white;
  ctx.font = 'bold 16px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', W/2, H-FH+22);
  ctx.fillStyle = SLZB_COLORS.pinkLight;
  ctx.font = 'bold italic 19px Montserrat, Arial, sans-serif';
  ctx.fillText('#SLZBerlin', W/2, H-FH+46);
}

// ── Hilfsfunktion: Medaillen-Oval ────────────────────────────
function zeichneOval(ctx, x, y, w, h, farbe, text) {
  ctx.fillStyle = farbe;
  slzbRoundRect(ctx, x, y, w, h, h/2); ctx.fill();
  ctx.fillStyle = SLZB_COLORS.bgDark;
  ctx.font = `bold italic ${Math.round(h*0.55)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(text), x+w/2, y+h/2);
}

// ══════════════════════════════════════════════════════════════
// FORMAT 1: TABELLEN-LAYOUT (Staffel/Team) – 1920×1080
// Bild links 45%, Ergebnistabelle rechts
// ══════════════════════════════════════════════════════════════
async function zeichneTabellenLayout(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1920, H=1080;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const bild = hauptbild ? await ladeBild(hauptbild.signedUrl) : null;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const wettbewerb = e.wettbewerbText || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColor(medaille);

  // Hintergrund
  if (bild) {
    ctx.fillStyle = SLZB_COLORS.bg; ctx.fillRect(0,0,W,H);
  } else {
    // Kein Bild: Silhouette links, dunkler Hintergrund
    zeichneErsatzbild(ctx, W, H, sportart || '');
    const _gradTL = ctx.createLinearGradient(0, 0, 0, H);
    _gradTL.addColorStop(0,   'rgba(0,0,0,0.15)');
    _gradTL.addColorStop(0.35,'rgba(0,0,0,0.20)');
    _gradTL.addColorStop(0.65,'rgba(115,0,10,0.55)');
    _gradTL.addColorStop(1,   'rgba(180,0,20,0.92)');
    ctx.fillStyle = _gradTL; ctx.fillRect(0, 0, W, H);
  }

  // Bild links 45%
  const FOTO_W = Math.round(W*0.45);
  if (bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,FOTO_W,H); ctx.clip();
    drawCover(ctx, bild, 0, 0, FOTO_W, H); ctx.restore();
    // Fade rechts
    const fg = ctx.createLinearGradient(FOTO_W-180, 0, FOTO_W+20, 0);
    fg.addColorStop(0,'rgba(27,28,31,0)'); fg.addColorStop(1,'rgba(27,28,31,1)');
    ctx.fillStyle=fg; ctx.fillRect(FOTO_W-180, 0, 200, H);
  }

  // Rechte Spalte
  const TX = FOTO_W + 60;
  const TW = W - TX - 60;
  const FOOTER_H = 70;
  let y = 80;

  // Sportart + Datum + Trennlinie
  const _datumTL = formatDatumZeitraum(e.datum, e.datumBis);
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 20px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText(sportart.toUpperCase(), TX, y); y+=28;
  if (_datumTL) {
    ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font='14px Montserrat, Arial, sans-serif';
    ctx.fillText(_datumTL, TX, y); y+=22;
  }
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect(TX, y, 80, 3); y+=12;

  // Titel (dynamische Größe)
  const tSz = querTitelFontSize(titel, TW, ctx);
  const woerter = titel.toUpperCase().split(' ');
  const mid = woerter.length > 3 ? Math.ceil(woerter.length/2) : woerter.length;
  ctx.font=`bold italic ${tSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.white;
  ctx.fillText(woerter.slice(0,mid).join(' '), TX, y, TW); y+=tSz+10;
  if (woerter.slice(mid).length) {
    ctx.fillStyle=SLZB_COLORS.red;
    ctx.fillText(woerter.slice(mid).join(' '), TX, y, TW); y+=tSz+10;
  }

  // Platzierung
  if (platz) {
    zeichneOval(ctx, TX, y, 100, 50, mColor, platz);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.fillText(pt, TX+116, y+25); y+=62;
  }

  y += 10;

  // Teilnehmer-Tabelle aus achievement_participants
  const teilnehmer = (e.beteiligte||[]).filter(b=>b.anzeigename||b.schuelerId);
  if (teilnehmer.length > 0) {
    // Tabellenheader
    const ROW_H = 44;
    const COL_NAME = TX;
    const COL_ROLLE = TX + Math.round(TW*0.55);
    const COL_ERG = TX + Math.round(TW*0.80);
    const TABLE_W = TW;

    ctx.fillStyle='rgba(226,0,26,0.15)'; ctx.fillRect(TX, y, TABLE_W, ROW_H);
    ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 15px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.fillText('NAME', COL_NAME+10, y+ROW_H/2);
    ctx.fillText('ROLLE', COL_ROLLE, y+ROW_H/2);
    ctx.fillText('ERGEBNIS', COL_ERG, y+ROW_H/2);
    y += ROW_H;

    const maxZeilen = Math.min(teilnehmer.length, Math.floor((H - FOOTER_H - y - 10) / ROW_H));
    teilnehmer.slice(0, maxZeilen).forEach((b, i) => {
      const rowY = y + i*ROW_H;
      // Zebra-Streifen
      ctx.fillStyle = i%2===0 ? 'rgba(42,44,49,0.6)' : 'rgba(27,28,31,0.4)';
      ctx.fillRect(TX, rowY, TABLE_W, ROW_H);
      // Name
      ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 16px Montserrat, Arial, sans-serif';
      ctx.textAlign='left'; ctx.textBaseline='middle';
      ctx.fillText(b.anzeigename||'–', COL_NAME+10, rowY+ROW_H/2, COL_ROLLE-COL_NAME-20);
      // Rolle
      ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='14px Montserrat, Arial, sans-serif';
      ctx.fillText(b.rolle||'–', COL_ROLLE, rowY+ROW_H/2, COL_ERG-COL_ROLLE-10);
      // Ergebnis (falls vorhanden)
      if (b.ergebnis) {
        ctx.fillStyle=mColor; ctx.font='bold 15px Montserrat, Arial, sans-serif';
        ctx.fillText(b.ergebnis, COL_ERG, rowY+ROW_H/2);
      }
    });
    if (teilnehmer.length > maxZeilen) {
      const restY = y + maxZeilen*ROW_H + 8;
      ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='14px Montserrat, Arial, sans-serif';
      ctx.fillText(`+ ${teilnehmer.length-maxZeilen} weitere Teilnehmer`, TX+10, restY);
    }
  } else {
    // Gruppenauswahlen bleiben auch ohne Einzelteilnehmerliste sichtbar.
    if (e.kurzinfo || e.ergebnisText) {
      ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='18px Montserrat, Arial, sans-serif';
      ctx.textAlign='left'; ctx.textBaseline='top';
      const info = e.meldungsart === 'Sammelmeldung'
        ? [e.kurzinfo, e.ergebnisText].filter(Boolean).join('\n')
        : e.kurzinfo || e.ergebnisText || '';
      const zeilen = slzbWrapText(ctx, info, TW);
      const maxZeilen = Math.max(0, Math.floor((H - FOOTER_H - y - 10) / 26));
      zeilen.slice(0, maxZeilen).forEach((zeile, index) => {
        ctx.fillText(zeile, TX, y + index * 26, TW);
      });
    }
  }

  // Logo + Footer
  drawLogo(ctx, 30, 20, 50);
  slzbFooterQuer(ctx, W, H);
}

// ══════════════════════════════════════════════════════════════
// FORMAT 2: MULTI-ERFOLG-LAYOUT (mehrere Disziplinen) – 1080×1350
// 3 Ergebnisblöcke untereinander, kein Hauptbild
// ══════════════════════════════════════════════════════════════
async function zeichneMultiErfolgLayout(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1080, H=1350;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColor(medaille);
  const beteiligte = (e.beteiligte||[]).filter(b=>b.anzeigename);

  // Hintergrund: Dunkelgradient
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#0d0e14'); grad.addColorStop(1,'#1B1C1F');
  ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);

  // Dezente rote Diagonale als Hintergrund-Element
  ctx.save(); ctx.globalAlpha=0.04;
  ctx.fillStyle=SLZB_COLORS.red;
  ctx.beginPath(); ctx.moveTo(0,H*0.3); ctx.lineTo(W,0); ctx.lineTo(W,H*0.1); ctx.lineTo(0,H*0.5); ctx.closePath(); ctx.fill();
  ctx.restore();

  // Kopfzeile
  drawLogo(ctx, 54, 36, 60);
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect(194, 44, 3, 49);
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 17px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText((e.wettbewerbText||'').toUpperCase(), 206, 40);
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 11px Montserrat, Arial, sans-serif';
  const _datumML = formatDatumZeitraum(e.datum, e.datumBis);
  ctx.fillText([sportart, _datumML].filter(Boolean).join(' · ').toUpperCase(), 206, 64);

  // Haupttitel
  let y = 130;
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 14px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText('MEHRFACH-ERFOLG', W/2, y); y+=22;
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect((W-80)/2, y, 80, 3); y+=14;

  const woerter = titel.toUpperCase().split(' ');
  const mid = Math.ceil(woerter.length/2);
  ctx.font='bold italic 64px Montserrat, Arial, sans-serif';
  ctx.fillStyle=SLZB_COLORS.white;
  ctx.fillText(woerter.slice(0,mid).join(' '), W/2, y, W-80); y+=76;
  if (woerter.slice(mid).length) {
    ctx.fillStyle=SLZB_COLORS.red;
    ctx.fillText(woerter.slice(mid).join(' '), W/2, y, W-80); y+=76;
  }

  y += 20;

  // Ergebnisblöcke: Haupterfolg + Beteiligte mit Einzelergebnissen
  const bloecke = [];

  // Block 1: Haupterfolg
  if (platz) {
    bloecke.push({ label: sportart, platz, medaille, mColor, extra: e.disziplin||'' });
  }

  // Blöcke 2+: Beteiligte mit Einzelergebnissen
  beteiligte.filter(b=>b.ergebnis||b.rolle).slice(0,4).forEach(b=>{
    bloecke.push({ label: b.anzeigename, platz: b.ergebnis||'', medaille:'', mColor: SLZB_COLORS.white, extra: b.rolle||'' });
  });

  // Fallback: 3 generische Blöcke wenn keine Daten
  if (bloecke.length === 0) {
    ['Gold','Silber','Bronze'].forEach((m,i)=>{
      bloecke.push({ label: sportart, platz: i+1, medaille: m, mColor: medailleColor(m), extra: e.disziplin||'' });
    });
  }

  const BLOCK_H = 140;
  const BLOCK_W = W - 108;
  const BLOCK_X = 54;

  bloecke.slice(0,4).forEach((bl, i) => {
    const by = y + i*(BLOCK_H+16);
    // Block-Hintergrund
    ctx.fillStyle='rgba(18,19,21,0.75)';
    slzbRoundRect(ctx, BLOCK_X, by, BLOCK_W, BLOCK_H, 12); ctx.fill();
    // Linke Akzentlinie
    ctx.fillStyle=bl.mColor; ctx.fillRect(BLOCK_X, by, 4, BLOCK_H);
    // Oval
    zeichneOval(ctx, BLOCK_X+20, by+BLOCK_H/2-28, 90, 56, bl.mColor, bl.platz||'–');
    // Label
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 22px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(bl.label, BLOCK_X+130, by+28, BLOCK_W-200);
    if (bl.extra) {
      ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='16px Montserrat, Arial, sans-serif';
      ctx.fillText(bl.extra, BLOCK_X+130, by+58, BLOCK_W-200);
    }
    if (bl.medaille) {
      ctx.fillStyle=bl.mColor; ctx.font='bold italic 18px Montserrat, Arial, sans-serif';
      ctx.textAlign='right';
      ctx.fillText(bl.medaille.toUpperCase(), BLOCK_X+BLOCK_W-20, by+28);
    }
  });

  // Footer
  zeichneFusszeile(ctx, W, H);
}

// ══════════════════════════════════════════════════════════════
// FORMAT 3: INFOGRAFIK-LAYOUT (Jahresrückblick/Bilanz) – 1920×1080
// Gold/Silber/Bronze-Blöcke nebeneinander, große Zahlen
// ══════════════════════════════════════════════════════════════
async function zeichneInfografikLayout(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1920, H=1080;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColor(medaille);

  // Hintergrund
  const grad = ctx.createLinearGradient(0,0,W,H);
  grad.addColorStop(0,'#0a0a1e'); grad.addColorStop(0.5,'#1B1C1F'); grad.addColorStop(1,'#0d0e14');
  ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);

  // Dezente Gitterlinien
  ctx.save(); ctx.globalAlpha=0.04; ctx.strokeStyle=SLZB_COLORS.white; ctx.lineWidth=1;
  for (let x=0; x<W; x+=120) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  ctx.restore();

  // Kopfzeile
  drawLogo(ctx, 54, 30, 55);
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect(180, 38, 3, 44);
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 16px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText((e.wettbewerbText||'JAHRESRÜCKBLICK').toUpperCase(), 194, 34);
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 11px Montserrat, Arial, sans-serif';
  const _datumIL = formatDatumZeitraum(e.datum, e.datumBis);
  ctx.fillText([sportart||'SLZB BERLIN', _datumIL].filter(Boolean).join(' · ').toUpperCase(), 194, 58);

  // Haupttitel
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 72px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  const woerter = titel.toUpperCase().split(' ');
  const mid = Math.ceil(woerter.length/2);
  ctx.fillText(woerter.slice(0,mid).join(' '), W/2, 110, W-200);
  ctx.fillStyle=SLZB_COLORS.red;
  if (woerter.slice(mid).length) ctx.fillText(woerter.slice(mid).join(' '), W/2, 190, W-200);

  // Rote Trennlinie
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect((W-200)/2, 280, 200, 3);

  // 3 Medaillen-Blöcke nebeneinander
  const medaillen = [
    { farbe: SLZB_COLORS.gold,   label: 'GOLD',   icon: '🥇', zahl: platz===1?1:0 },
    { farbe: SLZB_COLORS.silver, label: 'SILBER',  icon: '🥈', zahl: platz===2?1:0 },
    { farbe: SLZB_COLORS.bronze, label: 'BRONZE',  icon: '🥉', zahl: platz===3?1:0 },
  ];
  // Wenn Platzierung vorhanden, entsprechende Zahl auf 1 setzen
  if (medaille==='Gold') medaillen[0].zahl=1;
  else if (medaille==='Silber') medaillen[1].zahl=1;
  else if (medaille==='Bronze') medaillen[2].zahl=1;

  const BLOCK_W = Math.round(W/3) - 60;
  const BLOCK_H = 480;
  const BLOCK_Y = 310;
  const GAP = 30;

  medaillen.forEach((m, i) => {
    const bx = 30 + i*(BLOCK_W+GAP+30);
    // Block-Hintergrund
    ctx.fillStyle='rgba(18,19,21,0.7)';
    slzbRoundRect(ctx, bx, BLOCK_Y, BLOCK_W, BLOCK_H, 16); ctx.fill();
    // Farbige Oberkante
    ctx.fillStyle=m.farbe; ctx.fillRect(bx, BLOCK_Y, BLOCK_W, 5);
    // Große Zahl
    ctx.save(); ctx.globalAlpha=0.12; ctx.fillStyle=m.farbe;
    ctx.font='bold italic 320px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(m.zahl), bx+BLOCK_W/2, BLOCK_Y+BLOCK_H/2+20);
    ctx.restore();
    // Vordergrundzahl
    ctx.fillStyle=m.farbe; ctx.font='bold italic 180px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(m.zahl), bx+BLOCK_W/2, BLOCK_Y+BLOCK_H/2-20);
    // Label
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 28px Montserrat, Arial, sans-serif';
    ctx.textBaseline='bottom';
    ctx.fillText(m.label, bx+BLOCK_W/2, BLOCK_Y+BLOCK_H-20);
    // Kleine Beschriftung
    ctx.fillStyle=m.farbe; ctx.font='bold 16px Montserrat, Arial, sans-serif';
    ctx.textBaseline='top';
    ctx.fillText('MEDAILLE(N)', bx+BLOCK_W/2, BLOCK_Y+BLOCK_H-16);
  });

  // Gesamtbilanz unten
  const gesamt = medaillen.reduce((s,m)=>s+m.zahl,0);
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 36px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText(`GESAMT: ${gesamt} MEDAILLE${gesamt!==1?'N':''}`, W/2, H-80);

  // Logo + Footer
  slzbFooterQuer(ctx, W, H);
}

// ══════════════════════════════════════════════════════════════
// FORMAT 4: PORTRÄT-LAYOUT (Einzelperson-Ehrung) – 1080×1350
// Foto oben 50%, Name sehr groß, Sportart klein
// ══════════════════════════════════════════════════════════════
async function zeichnePortraitLayout(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1080, H=1350;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const bild = hauptbild ? await ladeBild(hauptbild.signedUrl) : null;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColor(medaille);
  const wettbewerb = e.wettbewerbText || '';

  // Athletenname aus Beteiligten oder Titel
  const athlet = (e.beteiligte||[]).find(b=>b.anzeigename);
  const name = athlet?.anzeigename || titel;
  const nameParts = name.split(' ');
  const vorname = nameParts.slice(0,-1).join(' ') || name;
  const nachname = nameParts.slice(-1)[0] || '';

  // Hintergrund (mit Silhouetten-Fallback)
  if (!bild) {
    zeichneErsatzbild(ctx, W, H, sportart || '');
    const _gradPL = ctx.createLinearGradient(0, 0, 0, H);
    _gradPL.addColorStop(0,   'rgba(0,0,0,0.15)');
    _gradPL.addColorStop(0.35,'rgba(0,0,0,0.20)');
    _gradPL.addColorStop(0.65,'rgba(115,0,10,0.55)');
    _gradPL.addColorStop(1,   'rgba(180,0,20,0.92)');
    ctx.fillStyle = _gradPL; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = SLZB_COLORS.bg; ctx.fillRect(0,0,W,H);
  }

  // Foto oben 52% (Hochformat-Foto füllt gut)
  const FOTO_H = Math.round(H*0.52);
  if (bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,FOTO_H); ctx.clip();
    drawCover(ctx, bild, 0, 0, W, FOTO_H); ctx.restore();
    // Fade: startet bei 65% der Bildhöhe, läuft bis Canvas-Ende (deckt Text ab)
    // Fade: beginnt bei 65% der Bildhöhe, läuft ins Bild aus, endet bei H
    const fadeStart_p = Math.round(FOTO_H * 0.65);
    const fg = ctx.createLinearGradient(0, fadeStart_p, 0, H);
    fg.addColorStop(0,'rgba(27,28,31,0)');
    fg.addColorStop(1,'rgba(27,28,31,1)');
    ctx.fillStyle=fg; ctx.fillRect(0, fadeStart_p, W, H - fadeStart_p);
  } else {
    // Kein Bild: Initialen-Kreis
    ctx.fillStyle='rgba(226,0,26,0.15)';
    ctx.beginPath(); ctx.arc(W/2, FOTO_H/2, 200, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold italic 180px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText((vorname[0]||'')+(nachname[0]||''), W/2, FOTO_H/2);
  }

  // Kopfzeile über dem Foto
  drawLogo(ctx, 40, 28, 55);
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect(170, 36, 3, 44);
  const _datumPL = formatDatumZeitraum(e.datum, e.datumBis);
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 15px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText(wettbewerb.toUpperCase()||sportart.toUpperCase(), 182, 32);
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 10px Montserrat, Arial, sans-serif';
  ctx.fillText(['EHRUNG', _datumPL].filter(Boolean).join(' · '), 182, 56);

  // Textbereich unter dem Foto
  let y = FOTO_H + 20;

  // Sportart-Label
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 18px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText(sportart.toUpperCase(), W/2, y); y+=26;
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect((W-60)/2, y, 60, 3); y+=14;

  // Vorname (weiß, groß)
  const vSz = querTitelFontSize(vorname, W-80, ctx);
  ctx.font=`bold italic ${vSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.white; ctx.textAlign='center';
  ctx.fillText(vorname.toUpperCase(), W/2, y, W-60); y+=vSz+8;

  // Nachname (rot, etwas kleiner)
  if (nachname) {
    const nSz = Math.round(vSz*0.85);
    ctx.font=`bold italic ${nSz}px Montserrat, Arial, sans-serif`;
    ctx.fillStyle=SLZB_COLORS.red;
    ctx.fillText(nachname.toUpperCase(), W/2, y, W-60); y+=nSz+20;
  }

  // Platzierungs-Oval zentriert
  if (platz) {
    const ovalW=120, ovalH=60;
    const ovalX=(W-ovalW)/2;
    zeichneOval(ctx, ovalX, y, ovalW, ovalH, mColor, platz);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(pt, W/2, y+ovalH+10); y+=ovalH+50;
  }

  // Wettbewerb
  if (wettbewerb) {
    ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='18px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(wettbewerb, W/2, y, W-80);
  }

  // Footer
  zeichneFusszeile(ctx, W, H);
}

// ══════════════════════════════════════════════════════════════
// A3-DRUCK-LAYOUT FÜR NICHT-SPORT-POSTER (1587×1123, quer)
// Gemeinsame Funktion für Jubiläum, Schulnachricht, Countdown
// Druckfreundlich: weißer Hintergrund, blauer Header, wenig Farbe
