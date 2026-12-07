// ============================================================
// SLZB-Erfolge v3 - Standard-Poster-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── POSTER-GENERATOR (Social/Bildschirm) ─────────────────────
async function zeichneSLZBPoster(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const athleteNames =
    typeof outputAthletenNamen === 'function'
      ? outputAthletenNamen(e)
      : [
          ...new Set(
            (e?.beteiligte || [])
              .map(item =>
                String(
                  item?.anzeigename ||
                  item?.name ||
                  ''
                ).trim()
              )
              .filter(name =>
                name &&
                name !== 'Athlet' &&
                name !== '\u2013'
              )
          )
        ];

  if (athleteNames.length) {
    if (
      typeof zeigeDatenschutzAusgabeSperre !==
      'function'
    ) {
      if (
        typeof outputCanvasLeeren ===
        'function'
      ) {
        outputCanvasLeeren(canvas);
      }

      console.error(
        '[Datenschutz] Print-Gate nicht geladen.'
      );

      if (typeof toast === 'function') {
        toast(
          'Datenschutzpr?fung nicht verf?gbar. Printausgabe abgebrochen.',
          'danger'
        );
      }

      return;
    }

    const usesPhoto =
      typeof outputVerwendetPersonenbild ===
      'function'
        ? outputVerwendetPersonenbild(e)
        : Boolean(
            (e?.bilder || []).some(item =>
              item?.signedUrl ||
              item?.url
            ) ||
            e?.bild_url ||
            e?.bildUrl ||
            e?.foto_url
          );

    const privacyAllowed =
      await zeigeDatenschutzAusgabeSperre(
        athleteNames,
        'print',
        {
          requiresPhoto: usesPhoto
        }
      );

    if (!privacyAllowed) {
      if (
        typeof outputCanvasLeeren ===
        'function'
      ) {
        outputCanvasLeeren(canvas);
      }

      return;
    }
  }
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();
  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  // Bild laden - mehrere Versuche
  let bild = null;
  if (hauptbild?.signedUrl) {
    bild = await ladeBild(hauptbild.signedUrl);
    console.log('[Poster] Bild geladen:', bild ? `${bild.width}x${bild.height}` : 'FEHLER');
  }
  const fmt = bildFormat(bild);
  console.log('[Poster] Format:', fmt);
  if (bild && fmt === 'landscape') await zeichnePosterLandscape(ctx, e, bild, hauptbild);
  else if (bild && fmt === 'portrait') await zeichnePosterPortrait(ctx, e, bild, hauptbild);
  else if (bild) await zeichnePosterPortrait(ctx, e, bild, hauptbild); // square → portrait-layout
  else await zeichnePosterKeinBild(ctx, e);

}

// Layout 1: Querformat-Bild → Bild oben, Text unten
async function zeichnePosterLandscape(ctx, e, bild, meta) {
  const W=1080, H=1350;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum);
  // Athletenname: aus beteiligte oder Titel
  const _ath = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(' & ');
  const _istMehrere = _ath.includes(' & ') || _ath.includes(', ');
  let vorname = '', nachname = '';
  if (_istMehrere) {
    // Mehrere Athleten: vorname = gesamter String, nachname leer
    // zeichneSlzbKarte erkennt & und stellt gleichberechtigt dar
    vorname = _ath;
    nachname = '';
  } else {
    const teile = _ath ? _ath.trim().split(' ') : [];
    vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
    nachname = teile.length>0 ? teile[teile.length-1] : '';
  }
  zeichneSlzbKarte(ctx, W, H, {
    subtitle: sportart,
    vorname: vorname || null, nachname: nachname || null,
    titel: _ath ? null : titel,
    platz, medaille,
    zusatz: e.disziplin||null,
    wettbewerb: e.wettbewerbText,
  });
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}
// Layout 2: Hochformat-Bild → HTML-Design (Vollhintergrund)
async function zeichnePosterPortrait(ctx, e, bild, meta) {
  const W=1080, H=1350;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum);
  // Athletenname: aus beteiligte oder Titel
  const _ath = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const _istMehrereAth = _ath.includes(' & ') || _ath.includes(', ');
  let vorname, nachname;
  if (_istMehrereAth) {
    vorname = _ath; nachname = '';
  } else {
    const teile = _ath ? _ath.trim().split(' ') : [];
    vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
    nachname = teile.length>0 ? teile[teile.length-1] : '';
  }
  zeichneSlzbKarte(ctx, W, H, {
    subtitle: sportart,
    vorname: vorname || null, nachname: nachname || null,
    titel: null,
    platz, medaille,
    zusatz: e.disziplin||null,
    wettbewerb: e.wettbewerbText,
  });
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}
// Layout 3: Kein Bild → HTML-Design ohne Foto
async function zeichnePosterKeinBild(ctx, e) {
  const W=1080, H=1350;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);

  zeichneSlzbHintergrundMitFallback(ctx, W, H, null, 'rot', sportart); // kein Bild → Ersatzbild
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum);

  // Athletenname: aus beteiligte oder Titel
  const _ath = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const _istMehrereAth = _ath.includes(' & ') || _ath.includes(', ');
  let vorname, nachname;
  if (_istMehrereAth) {
    vorname = _ath; nachname = '';
  } else {
    const teile = _ath ? _ath.trim().split(' ') : [];
    vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
    nachname = teile.length>0 ? teile[teile.length-1] : '';
  }

  zeichneSlzbKarte(ctx, W, H, {
    subtitle: sportart,
    vorname: vorname || null,
    nachname: nachname || null,
    titel: null,
    platz, medaille,
    zusatz: e.disziplin||null,
    wettbewerb: e.wettbewerbText,
  });
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}

// Gemeinsamer Textbereich
function zeichneTextbereich(ctx, e, W, H, startY, mColor, sportart, platz, medaille, titel) {
  let y = startY + 20;

  // Kategorie
  ctx.fillStyle = SLZB_COLORS.red;
  ctx.font = 'bold 22px Montserrat, Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.fillText(sportart.toUpperCase(), W/2, y); y += 36;

  // Titel zweizeilig
  const woerter = titel.toUpperCase().split(' ');
  const mid = Math.ceil(woerter.length/2);
  ctx.font = 'bold italic 68px Montserrat, Arial, sans-serif';
  ctx.fillStyle = SLZB_COLORS.white;
  ctx.fillText(woerter.slice(0,mid).join(' '), W/2, y, W-80); y += 78;
  ctx.fillStyle = SLZB_COLORS.red;
  if (woerter.slice(mid).length) {
    ctx.fillText(woerter.slice(mid).join(' '), W/2, y, W-80); y += 78;
  }

  // Platzierung
  if (platz) {
    const ovalW=110, ovalH=56, ovalX=W/2-ovalW/2-70, ovalY=y;
    ctx.fillStyle = mColor;
    slzbRoundRect(ctx, ovalX, ovalY, ovalW, ovalH, 28); ctx.fill();
    ctx.strokeStyle='rgba(255,255,255,0.3)'; ctx.lineWidth=2;
    slzbRoundRect(ctx, ovalX, ovalY, ovalW, ovalH, 28); ctx.stroke();
    ctx.fillStyle = SLZB_COLORS.bgDark;
    ctx.font='bold italic 34px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), ovalX+ovalW/2, ovalY+ovalH/2);

    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    const pl = platzLabel(platz, e.meldungsart);
    ctx.fillStyle=SLZB_COLORS.white;
    ctx.font='bold italic 30px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(pt, ovalX+ovalW+18, ovalY+4);
    if (pl) {
      ctx.fillStyle=mColor; ctx.font='bold 14px Montserrat, Arial, sans-serif';
      ctx.fillText(pl, ovalX+ovalW+18, ovalY+38);
    }
    y += 80;
  }

  // Ergebnis (einfach oder mehrzeilige Erfolgs-Liste)
  if (e.ergebnisWert || e.ergebnisText) {
    const ergRaw = e.ergebnisWert ? `${e.ergebnisWert} ${e.ergebnisEinheit||''}` : e.ergebnisText;
    const ergZeilen = ergRaw.includes(' | ')
      ? ergRaw.split(' | ').filter(z=>z.trim())
      : ergRaw.split('\n').filter(z=>z.trim());
    const istMehrzeilig = ergZeilen.length > 1;
    const ergSz = istMehrzeilig ? Math.max(13, Math.min(18, Math.floor(200 / ergZeilen.length))) : 20;
    const ergZH = Math.round(ergSz * 1.4);
    ctx.textBaseline='top';
    if (istMehrzeilig) {
      ctx.textAlign='left';
      const listX = Math.round(W*0.06);
      const maxW = W - listX*2;
      y = zeichneErgebnisListe(ctx, ergRaw, listX, y, maxW, H - y - 120, ergSz);
    } else {
      ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='20px Montserrat, Arial, sans-serif';
      ctx.textAlign='center';
      ctx.fillText(ergRaw, W/2, y); y += 32;
    }
  }

  // Datum + Ort
  const datumStr = formatDatumZeitraum(e.datum, e.datumBis);
  const ortStr = [datumStr, e.ort, e.ebene].filter(Boolean).join(' · ');
  if (ortStr) {
    ctx.fillStyle='rgba(201,204,210,0.8)'; ctx.font='16px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(ortStr, W/2, y); y += 28;
  }

  // Kurzinfo
  if (e.kurzinfo) {
    ctx.fillStyle='rgba(255,255,255,0.7)'; ctx.font='18px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top';
    const zeilen = slzbWrapText(ctx, e.kurzinfo, W-120);
    zeilen.slice(0,2).forEach(z => { ctx.fillText(z, W/2, y); y+=26; });
  }
}

// Kopfzeile (dunkel, mit Logo proportional)
function zeichneKopfzeile(ctx, wettbewerb, disziplin) {
  let logoW = 0;
  if (_slzbLogo) {
    logoW = drawLogo(ctx, 20, 15, 70) + 10;
  } else {
    ctx.fillStyle = SLZB_COLORS.red;
    slzbRoundRect(ctx, 20, 20, 110, 60, 6); ctx.fill();
    ctx.fillStyle = SLZB_COLORS.white;
    ctx.font='bold 24px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('SLZB', 75, 50);
    logoW = 120;
  }
  const lineX = 20 + logoW + 10;
  ctx.fillStyle = SLZB_COLORS.red; ctx.fillRect(lineX, 28, 3, 49);
  ctx.font='bold 17px Montserrat, Arial, sans-serif';
  ctx.fillStyle=SLZB_COLORS.white; ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText((wettbewerb||'SLZB BERLIN').toUpperCase(), lineX+12, 24);
  ctx.font='bold 10.5px Montserrat, Arial, sans-serif';
  ctx.fillStyle=SLZB_COLORS.red;
  ctx.fillText((disziplin||'SCHUL- UND LEISTUNGSSPORTZENTRUM BERLIN').toUpperCase(), lineX+14, 54);
}

// Fußzeile – kein eigener Hintergrund, liegt auf dem Fade
function zeichneFusszeile(ctx, W, H) {
  // Kein fillRect – Fade läuft nahtlos bis ganz unten
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 18px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', W/2, H-68);
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect((W-360)/2, H-38, 360, 2);
  ctx.font='bold italic 28px Montserrat, Arial, sans-serif';
  ctx.fillStyle=SLZB_COLORS.white; ctx.textAlign='center'; ctx.textBaseline='top';
  const hw = ctx.measureText('#SLZB').width;
  const total = ctx.measureText('#SLZBerlin').width;
  ctx.fillText('#SLZB', W/2 - total/2 + hw/2, H-32);
  ctx.fillStyle=SLZB_COLORS.pinkLight; ctx.textAlign='left';
  ctx.fillText('erlin', W/2 - total/2 + hw, H-32);
}

// PNG-Export
function exportPosterPNG(e, canvasId='social-canvas') {
  const canvas = document.getElementById(canvasId);
  if (!canvas) { toast('Canvas nicht gefunden','danger'); return; }
  const dateiname = `SLZB_Poster_${e.erfolgNr||'ERF'}_${new Date().toISOString().slice(0,10)}.png`;
  canvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href=url; a.download=dateiname; a.click();
    URL.revokeObjectURL(url);
    toast(`PNG: ${dateiname}`,'success');
  }, 'image/png');
}
