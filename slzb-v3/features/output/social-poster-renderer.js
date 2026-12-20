// ============================================================
// SLZB-Erfolge v3 - Social-Poster-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── SOCIAL MEDIA MULTI-FORMAT ─────────────────────────────────
function outputAthletenNamen(e) {
  return [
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
}


function outputVerwendetPersonenbild(e) {
  return Boolean(
    (e?.bilder || []).some(item =>
      item?.signedUrl ||
      item?.url
    ) ||
    e?.bild_url ||
    e?.bildUrl ||
    e?.foto_url
  );
}


function outputCanvasLeeren(canvas) {
  if (!canvas) return;

  const ctx =
    canvas.getContext('2d');

  if (!ctx) return;

  ctx.clearRect(
    0,
    0,
    canvas.width || 1,
    canvas.height || 1
  );
}


async function outputDatenschutzPruefen(
  canvas,
  e,
  channel
) {
  const names =
    outputAthletenNamen(e);

  if (!names.length) {
    return true;
  }

  /*
   * Fail closed:
   * Wenn die zentrale Datenschutzpr?fung fehlt,
   * wird keine personenbezogene Ausgabe erzeugt.
   */
  if (
    typeof zeigeDatenschutzAusgabeSperre !==
    'function'
  ) {
    console.error(
      '[Datenschutz] Ausgabe-Gate nicht geladen.'
    );

    outputCanvasLeeren(canvas);

    if (typeof toast === 'function') {
      toast(
        'Datenschutzpr?fung nicht verf?gbar. Ausgabe abgebrochen.',
        'danger'
      );
    }

    return false;
  }

  const allowed =
    await zeigeDatenschutzAusgabeSperre(
      names,
      channel,
      {
        requiresPhoto:
          outputVerwendetPersonenbild(e)
      }
    );

  if (!allowed) {
    outputCanvasLeeren(canvas);
  }

  return allowed;
}


async function zeichneSocialFormat(canvasId, e, format) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const privacyAllowed =
    await outputDatenschutzPruefen(
      canvas,
      e,
      'social'
    );

  if (!privacyAllowed) {
    return;
  }
  await ladeMontserrat(); await ladeLogo();
  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const bild = hauptbild ? await ladeBild(hauptbild.signedUrl) : null;
  const fmt = bildFormat(bild);

  // Dimensionen je Format
  const dims = {
    beitrag: [1080, 1350],
    story:   [1080, 1920],
    reel:    [1080, 1920],
  };
  const [W, H] = dims[format] || [1080, 1080];
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');

  if (format==='story' || format==='reel') {
    await zeichneSocialStory(ctx, e, bild, hauptbild, W, H);
  } else {
    // Beitrag: kein Bild → KeinBild, Hochformat → Portrait, sonst Landscape
    if (!bild) await zeichneSocialBeitragKeinBild(ctx, e, W, H);
    else if (fmt==='portrait') await zeichneSocialBeitragPortrait(ctx, e, bild, hauptbild, W, H);
    else await zeichneSocialBeitragLandscape(ctx, e, bild, hauptbild, W, H);
  }

}

// Social Beitrag: Querformat-Bild
function socialPosterSportartLabel(e) {
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  return [sportart, e.disziplin].map(value => String(value || '').trim())
    .filter(Boolean).join(' · ');
}

async function zeichneSocialBeitragLandscape(ctx, e, bild, meta, W, H) {
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);
  // Athletenname: aus beteiligte oder Titel
  const _athletS = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const teile = _athletS ? _athletS.trim().split(' ') : [];
  const vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
  const nachname = teile.length>0 ? teile[teile.length-1] : '';
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart, meta?.crop);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum, 'rot', true);
  zeichneSlzbKarte(ctx, W, H, { subtitle: socialPosterSportartLabel(e), fitSubtitle: true, fitResults: true, vorname: vorname||null, nachname: nachname||null, fitNames: true, titel: nachname?null:titel, platz, medaille, zusatz:null, wettbewerb:e.wettbewerbText,
    ergebnis: e.ergebnisWert ? `${e.ergebnisWert}${e.ergebnisEinheit?' '+e.ergebnisEinheit:''}` : (e.ergebnisText||null),
    ort: e.ort||null });
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}

// SLZB-Bildschirm-Format: 1080x988px (18,04:16,51) – wie Insta-Beitrag
async function zeichneSlzbBildschirmFormat(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const privacyAllowed =
    await outputDatenschutzPruefen(
      canvas,
      e,
      'events'
    );

  if (!privacyAllowed) {
    return;
  }
  const W = 975, H = 1065;
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const bild = hauptbild ? await ladeBild(hauptbild.signedUrl) : null;
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);
  const _athletS = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const teile = _athletS ? _athletS.trim().split(' ') : [];
  const vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
  const nachname = teile.length>0 ? teile[teile.length-1] : '';

  // Hintergrund mit Bild (wie Insta-Beitrag)
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart, meta?.crop);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum);
  zeichneSlzbKarte(ctx, W, H, {
    subtitle: sportart,
    vorname: vorname||null,
    nachname: nachname||null,
    fitNames: true,
    titel: nachname?null:titel,
    platz, medaille,
    zusatz: e.disziplin||null,
    wettbewerb: e.wettbewerbText,
    ergebnis: e.ergebnisWert ? `${e.ergebnisWert}${e.ergebnisEinheit?' '+e.ergebnisEinheit:''}` : (e.ergebnisText||null),
    ort: e.ort||null
  });
  zeichneSlzbFooterNeu(ctx, W, H);

}

// Social Beitrag: Hochformat-Bild (Vollhintergrund)
async function zeichneSocialBeitragPortrait(ctx, e, bild, meta, W, H) {
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);
  // Athletenname: aus beteiligte oder Titel
  const _athletS = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const teile = _athletS ? _athletS.trim().split(' ') : [];
  const vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
  const nachname = teile.length>0 ? teile[teile.length-1] : '';
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart, meta?.crop);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum, 'rot', true);
  zeichneSlzbKarte(ctx, W, H, { subtitle: socialPosterSportartLabel(e), fitSubtitle: true, fitResults: true, vorname: vorname||null, nachname: nachname||null, fitNames: true, titel: nachname?null:titel, platz, medaille, zusatz:null, wettbewerb:e.wettbewerbText,
    ergebnis: e.ergebnisWert ? `${e.ergebnisWert}${e.ergebnisEinheit?' '+e.ergebnisEinheit:''}` : (e.ergebnisText||null),
    ort: e.ort||null });
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}

// Social Beitrag: Kein Bild
async function zeichneSocialBeitragKeinBild(ctx, e, W, H) {
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);
  // Athletenname aus beteiligte (nicht Titel!)
  const _athKS = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const teileKS = _athKS ? _athKS.trim().split(' ') : [];
  const vorname = teileKS.length>1 ? teileKS.slice(0,-1).join(' ') : '';
  const nachname = teileKS.length>0 ? teileKS[teileKS.length-1] : '';
  zeichneSlzbHintergrund(ctx, W, H, null);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum, 'rot', true);
  zeichneSlzbKarte(ctx, W, H, { subtitle: socialPosterSportartLabel(e), fitSubtitle: true, fitResults: true, vorname: vorname||null, nachname:nachname||null, fitNames: true, titel: (vorname||nachname)?null:titel, platz, medaille, zusatz:null, wettbewerb:e.wettbewerbText,
    ergebnis: e.ergebnisWert ? `${e.ergebnisWert}${e.ergebnisEinheit?' '+e.ergebnisEinheit:''}` : (e.ergebnisText||null),
    ort: e.ort||null });
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}

// Social Story/Reel (1080×1920) – gleiches Design, höheres Format
async function zeichneSocialStory(ctx, e, bild, meta, W, H) {
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');
  const datum = formatDatumZeitraum(e.datum, e.datumBis);
  // Athletenname: aus beteiligte oder Titel
  const _athletS = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const teile = _athletS ? _athletS.trim().split(' ') : [];
  const vorname = teile.length>1 ? teile.slice(0,-1).join(' ') : '';
  const nachname = teile.length>0 ? teile[teile.length-1] : '';
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart, meta?.crop);
  zeichneSlzbDeko(ctx, W, H);
  // Kein Header bei Story/Reel – Instagram zeigt Profilbild + Titel automatisch
  zeichneSlzbKarte(ctx, W, H, { subtitle: sportart, vorname: vorname||null, nachname: nachname||null, fitNames: true, titel: nachname?null:titel, platz, medaille, zusatz:e.disziplin||null, wettbewerb:e.wettbewerbText,
    ergebnis: e.ergebnisWert ? `${e.ergebnisWert}${e.ergebnisEinheit?' '+e.ergebnisEinheit:''}` : (e.ergebnisText||null),
    ort: e.ort||null });
  // "Folge uns auf Instagram"-Hinweis
  { const _fSz = Math.round(Math.min(W,H)*0.013);
    ctx.fillStyle='rgba(255,255,255,0.45)';
    ctx.font=`${_fSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right'; ctx.textBaseline='bottom';
    ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  }
  zeichneSlzbFooterNeu(ctx, W, H);
}
