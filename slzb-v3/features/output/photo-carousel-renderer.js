// ============================================================
// SLZB-Erfolge v3 - Foto-Karussell Renderer
// ============================================================
//
// Enthält die Canvas-Renderer für Deckblatt und Foto-Folien.
// Verwendet gemeinsame Poster-Helfer aus poster.js.
// ============================================================
// ══════════════════════════════════════════════════════════════
// FOTO-KARUSSELL (1080×1350)
// ══════════════════════════════════════════════════════════════

// Deckblatt für Foto-Karussell
async function zeichneFotoKarussellDeckblatt(ctx, W, H, opts) {
  const akzent = opts.akzent || 'grau';
  await ladeMontserrat(); await ladeLogo();

  // Hintergrund
  if (opts.bild) {
    const akzentFarbenD = {
      rot:   { r:226, g:0,   b:26  },
      blau:  { r:11,  g:99,  b:206 },
      gruen: { r:0,   g:160, b:64  },
      grau:  { r:138, g:155, b:176 },
      gold:  { r:201, g:162, b:39  },
    };
    const afD = akzentFarbenD[akzent] || akzentFarbenD.grau;
    const zoomD = window._bildZoom || 1.0;

    // Blur-Backdrop wenn Bild nicht vollflächig (Querformat)
    if (zoomD < 0.99) {
      ctx.save();
      ctx.filter = 'blur(18px) brightness(0.40) saturate(1.4)';
      const savedOff = window._bildOffset, savedZ = window._bildZoom;
      window._bildOffset = { x:0.5, y:0.5 }; window._bildZoom = 1.0;
      drawCover(ctx, opts.bild, 0, 0, W, H);
      window._bildOffset = savedOff; window._bildZoom = savedZ;
      ctx.filter = 'none';
      ctx.restore();
      ctx.fillStyle = `rgba(${afD.r},${afD.g},${afD.b},0.12)`;
      ctx.fillRect(0,0,W,H);
    }

    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();
    drawCover(ctx, opts.bild, 0, 0, W, H); ctx.restore();

    // Akzentfarbiger Fade
    const grad = ctx.createLinearGradient(0,0,0,H);
    grad.addColorStop(0,'rgba(0,0,0,0.25)');
    grad.addColorStop(0.40,'rgba(0,0,0,0.15)');
    grad.addColorStop(0.65,`rgba(${afD.r},${afD.g},${afD.b},0.45)`);
    grad.addColorStop(1,  `rgba(${Math.round(afD.r*0.4)},${Math.round(afD.g*0.4)},${Math.round(afD.b*0.4)},0.92)`);
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
  } else {
    // Fallback: Gradient im Akzent-Stil
    zeichneSlzbHintergrund(ctx, W, H, null, akzent);
  }

  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, opts.untertitel || 'SLZB BERLIN', '', akzent);

  // Haupttitel-Karte
  zeichneSlzbKarte(ctx, W, H, {
    subtitle: opts.untertitel ? '' : 'SCHUL- UND LEISTUNGSSPORTZENTRUM BERLIN',
    titel: opts.titel || 'Foto-Galerie',
    wettbewerb: opts.datum || '',
    ergebnis: opts.untertitel || '',
  }, akzent);

  zeichneSlzbFooterNeu(ctx, W, H, akzent);
  if (opts.gesamt) zeichneCarouselBadge(ctx, W, H, 1, opts.gesamt);
}

// Foto-Folie für Karussell
async function zeichneFotoKarussellFolie(ctx, W, H, opts) {
  const akzent = opts.akzent || 'grau';
  await ladeMontserrat(); await ladeLogo();

  // Akzentfarben-Mapping für Fade
  const akzentFarben = {
    rot:   { r:226, g:0,   b:26  },
    blau:  { r:11,  g:99,  b:206 },
    gruen: { r:0,   g:160, b:64  },
    grau:  { r:138, g:155, b:176 },
    gold:  { r:201, g:162, b:39  },
  };
  const af = akzentFarben[akzent] || akzentFarben.grau;

  if (opts.bild) {
    const zoom = window._bildZoom || 1.0;

    // Wenn Zoom < 1: verschwommener Hintergrund (Blur-Backdrop)
    if (zoom < 0.99) {
      // Schritt 1: Bild vollflächig (stark vergrößert) als Hintergrund zeichnen
      ctx.save();
      ctx.filter = 'blur(18px) brightness(0.45) saturate(1.4)';
      // Hintergrund immer vollflächig (ignoriert zoom/offset)
      const savedOffset = window._bildOffset;
      const savedZoom   = window._bildZoom;
      window._bildOffset = { x: 0.5, y: 0.5 };
      window._bildZoom   = 1.0;
      drawCover(ctx, opts.bild, 0, 0, W, H);
      window._bildOffset = savedOffset;
      window._bildZoom   = savedZoom;
      ctx.filter = 'none';
      ctx.restore();

      // Schritt 2: Akzentfarbe leicht drüberlegen für Markenkonsistenz
      ctx.fillStyle = `rgba(${af.r},${af.g},${af.b},0.15)`;
      ctx.fillRect(0,0,W,H);
    } else {
      // Kein Blur nötig – Bild füllt die Folie
      zeichneSlzbHintergrund(ctx, W, H, null, akzent);
    }

    // Schritt 3: Eigentliches Foto mit Zoom/Offset zeichnen
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();
    drawCover(ctx, opts.bild, 0, 0, W, H); ctx.restore();

    // Gradient oben (für Header-Lesbarkeit)
    const gradTop = ctx.createLinearGradient(0,0,0,H*0.25);
    gradTop.addColorStop(0,'rgba(0,0,0,0.70)');
    gradTop.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=gradTop; ctx.fillRect(0,0,W,H*0.25);

    // Akzentfarbiger Fade unten (wie bei Erfolgsmeldungen)
    const gradBot = ctx.createLinearGradient(0,H*0.65,0,H);
    gradBot.addColorStop(0,'rgba(0,0,0,0)');
    gradBot.addColorStop(0.35,`rgba(${af.r},${af.g},${af.b},0.35)`);
    gradBot.addColorStop(0.70,`rgba(${af.r},${af.g},${af.b},0.72)`);
    gradBot.addColorStop(1,  `rgba(${Math.round(af.r*0.5)},${Math.round(af.g*0.5)},${Math.round(af.b*0.5)},0.93)`);
    ctx.fillStyle=gradBot; ctx.fillRect(0,H*0.65,W,H*0.35);
  } else {
    zeichneSlzbHintergrund(ctx, W, H, null, akzent);
  }

  // Header (transparent über Foto)
  zeichneSlzbHeader(ctx, W, H, 'SLZB BERLIN', '', akzent);

  // Caption wenn vorhanden – mit automatischem Zeilenumbruch
  if (opts.caption) {
    const MARGIN = Math.round(W * 0.07);
    const maxWidth = W - MARGIN * 2;
    const fontSize = Math.round(W * 0.026);
    ctx.save();
    ctx.font = `${fontSize}px Montserrat, Arial, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 10;

    // Text in Zeilen aufteilen
    const worte = opts.caption.split(' ');
    const zeilen = [];
    let zeile = '';
    for (const wort of worte) {
      const test = zeile ? zeile + ' ' + wort : wort;
      if (ctx.measureText(test).width > maxWidth && zeile) {
        zeilen.push(zeile);
        zeile = wort;
      } else {
        zeile = test;
      }
    }
    if (zeile) zeilen.push(zeile);

    // Maximal 2 Zeilen anzeigen, Rest mit … kürzen
    const anzZeilen = Math.min(zeilen.length, 2);
    if (zeilen.length > 2) zeilen[1] = zeilen[1].replace(/\s\S+$/, '…');

    const zeilenAbstand = fontSize * 1.35;
    const gesamtHoehe = anzZeilen * zeilenAbstand;
    const startY = H * 0.845 - gesamtHoehe / 2;

    zeilen.slice(0, 2).forEach((z, i) => {
      ctx.fillText(z, W/2, startY + i * zeilenAbstand);
    });

    ctx.shadowBlur = 0;
    ctx.restore();
  }

  zeichneSlzbFooterNeu(ctx, W, H, akzent);
  if (opts.nr && opts.gesamt) zeichneCarouselBadge(ctx, W, H, opts.nr, opts.gesamt);
}
