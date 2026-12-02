// ============================================================
// SLZB-Erfolge v3 - Countdown-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// FEATURE 3: COUNTDOWN-POSTER
// 1080×1350 oder 1920×1080 mit Tagen/Stunden bis Event
// ══════════════════════════════════════════════════════════════

// Hilfsfunktion: "BIS ZUM" / "BIS ZUR" / "BIS ZU DEN" automatisch bestimmen
function bisZumLabel(eventName) {
  if (!eventName) return 'BIS ZUM';
  const name = eventName.trim().toLowerCase();
  const woerter = name.split(/\s+/);
  const erstesWort = woerter[0];

  // Femininum → "BIS ZUR"
  const femininum = [
    'deutschen','deutsche','berliner','landesmeisterschaft','bundesmeisterschaft',
    'stadtmeisterschaft','kreismeisterschaft','schulmeisterschaft','vereinsmeisterschaft',
    'europameisterschaft','weltmeisterschaft','em','wm','dm','lm','bm',
    'qualifikation','sichtung','rangliste','bundesliga','regionalliga',
    'meisterschaft','championship','open','cup','trophy','challenge',
    'gala','veranstaltung','feier','ehrung','auszeichnung','verleihung',
  ];
  // Plural → "BIS ZU DEN"
  const plural = [
    'deutschen meisterschaften','berliner meisterschaften','landesmeisterschaften',
    'bundesmeisterschaften','stadtmeisterschaften','kreismeisterschaften',
    'schulmeisterschaften','europameisterschaften','weltmeisterschaften',
    'meisterschaften','championships','games','spielen','wettkämpfen',
    'olympischen','youth olympic','olympic',
  ];

  // Prüfe Plural zuerst (längere Matches)
  for (const p of plural) {
    if (name.includes(p)) return 'BIS ZU DEN';
  }

  // Prüfe Femininum
  for (const f of femininum) {
    if (erstesWort === f || name.startsWith(f + ' ') || name.includes(' ' + f)) {
      // Ausnahmen: "Cup", "Open", "Trophy" sind maskulin/neutral
      if (['cup','open','trophy','challenge','grand prix'].some(m => name.includes(m))) break;
      return 'BIS ZUR';
    }
  }

  // Spezifische Endungen
  if (name.endsWith('meisterschaft') || name.includes('meisterschaft ')) return 'BIS ZUR';
  if (name.endsWith('meisterschaften')) return 'BIS ZU DEN';
  if (name.endsWith('liga') || name.endsWith('runde')) return 'BIS ZUR';
  if (name.endsWith('cup') || name.endsWith('open') || name.endsWith('grand prix')) return 'BIS ZUM';
  if (name.endsWith('turnier') || name.endsWith('wettkampf') || name.endsWith('lehrgang')) return 'BIS ZUM';
  if (name.endsWith('games') || name.endsWith('spielen')) return 'BIS ZU DEN';

  // Standard: "BIS ZUM"
  return 'BIS ZUM';
}

// ── Flaggen-Emoji → ISO-Ländercode (für flagcdn.com) ─────────────────────────
function flagEmojiZuIso(emoji) {
  if (!emoji || emoji.length < 2) return null;
  // Flaggen-Emojis bestehen aus zwei Regional Indicator Symbols (U+1F1E6 bis U+1F1FF)
  const codePoints = [...emoji].map(c => c.codePointAt(0));
  if (codePoints.length >= 2 && codePoints[0] >= 0x1F1E6 && codePoints[0] <= 0x1F1FF) {
    const a = String.fromCodePoint(codePoints[0] - 0x1F1E6 + 65);
    const b = String.fromCodePoint(codePoints[1] - 0x1F1E6 + 65);
    return (a + b).toLowerCase();
  }
  // Berliner Flagge (🏴) → de-be (nicht standard, fallback zu de)
  if (emoji === '🏴') return 'de';
  return null;
}

async function zeichneCountdownPoster(canvasId, opts) {
  // opts: { eventName, eventDatum, ort, sportart, format:'hochformat'|'querformat', hintergrundbild }
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const querformat = opts.format === 'querformat';
  const W = querformat ? 1920 : 1080;
  const H = querformat ? 1080 : 1350;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const eventDatum = opts.eventDatum ? new Date(opts.eventDatum) : null;
  const jetzt = new Date();
  let tage=0, stunden=0, minuten=0;
  if (eventDatum && eventDatum > jetzt) {
    const diff = eventDatum - jetzt;
    tage = Math.floor(diff / (1000*60*60*24));
    stunden = Math.floor((diff % (1000*60*60*24)) / (1000*60*60));
    minuten = Math.floor((diff % (1000*60*60)) / (1000*60));
  }
  const vorbei = eventDatum && eventDatum <= jetzt;
  const sportart = opts.sportart || '';
  const datumStr = formatDatumZeitraum(opts.datum || (eventDatum ? eventDatum.toISOString().slice(0,10) : null), opts.datumBis || null);

  // 1. Hintergrund: mit Fallback-Silhouette wenn kein Foto
  const bild = opts.hintergrundbild ? await ladeBild(opts.hintergrundbild) : null;
  if (bild) {
    zeichneSlzbHintergrund(ctx, W, H, bild, 'gruen');
  } else {
    // Kein Foto: Sportart-Silhouette + grüner Gradient
    zeichneErsatzbild(ctx, W, H, sportart || '');
    // Grüner Fade über Silhouette
    const _gradCD = ctx.createLinearGradient(0, 0, 0, H);
    _gradCD.addColorStop(0,   'rgba(0,0,0,0.15)');
    _gradCD.addColorStop(0.35,'rgba(0,0,0,0.20)');
    _gradCD.addColorStop(0.65,'rgba(0,80,30,0.55)');
    _gradCD.addColorStop(1,   'rgba(0,120,50,0.92)');
    ctx.fillStyle = _gradCD; ctx.fillRect(0, 0, W, H);
  }

  // 2. Deko: schräges Rechteck + Kreise (wie Erfolgsposter)
  zeichneSlzbDeko(ctx, W, H);

  // 3. Header: zeichneSlzbHeader (kein opaker Balken, liegt auf Bild)
  zeichneSlzbHeader(ctx, W, H, sportart || 'Event', datumStr, 'gruen');

  // 4. Grüner Fade unten (startet bei 55% der Canvas-Höhe)
  const fadeStart = H * 0.55;
  const fadeGrad = ctx.createLinearGradient(0, fadeStart, 0, H);
  fadeGrad.addColorStop(0, 'rgba(0,30,10,0)');
  fadeGrad.addColorStop(1, 'rgba(0,30,10,1)');
  ctx.fillStyle = fadeGrad; ctx.fillRect(0, fadeStart, W, H - fadeStart);

  // 5. Countdown-Zahlen (proportionale Schriftgrößen)
  const CX = W/2;
  const CY = querformat ? H*0.38 : H*0.38;
  const zahlSz = Math.round(H * (querformat ? 0.11 : 0.12));
  const subSz  = Math.round(H * (querformat ? 0.022 : 0.022));

  // Hintergrund-Kreis (grün, dezent)
  ctx.save(); ctx.globalAlpha=0.10; ctx.fillStyle='#00cc55';
  ctx.beginPath(); ctx.arc(CX, CY, Math.round(H*0.20), 0, Math.PI*2); ctx.fill();
  ctx.restore();

  ctx.textAlign='center';
  if (vorbei) {
    ctx.fillStyle='#00cc55'; ctx.font=`bold italic ${Math.round(H*0.072)}px Montserrat, Arial, sans-serif`;
    ctx.textBaseline='middle'; ctx.fillText('HEUTE!', CX, CY);
  } else if (tage > 0) {
    ctx.fillStyle='#00cc55'; ctx.font=`bold italic ${zahlSz}px Montserrat, Arial, sans-serif`;
    ctx.textBaseline='middle'; ctx.fillText(String(tage), CX, CY - Math.round(H*0.015));
    ctx.fillStyle=SLZB_COLORS.white; ctx.font=`bold ${subSz}px Montserrat, Arial, sans-serif`;
    ctx.textBaseline='top'; ctx.fillText(tage===1?'TAG NOCH':'TAGE NOCH', CX, CY + Math.round(H*0.068));
  } else {
    ctx.fillStyle='#00cc55'; ctx.font=`bold italic ${Math.round(H*0.075)}px Montserrat, Arial, sans-serif`;
    ctx.textBaseline='middle'; ctx.fillText(`${stunden}h ${minuten}m`, CX, CY);
    ctx.fillStyle=SLZB_COLORS.white; ctx.font=`bold ${subSz}px Montserrat, Arial, sans-serif`;
    ctx.textBaseline='top'; ctx.fillText('NOCH', CX, CY + Math.round(H*0.050));
  }

  // 6. Event-Name (im Fade-Bereich, proportionale Schriften)
  const textY = H * 0.62;
  const labelSz = Math.round(H*0.013);
  const evtSz = querTitelFontSize((opts.eventName||'EVENT'), W-80, ctx);

  // Sportart-Label über dem Event-Namen (wie beim Erfolgsposter)
  if (sportart) {
    ctx.fillStyle='#00cc55'; ctx.font=`bold ${Math.round(H*0.016)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top'; ctx.letterSpacing='2px';
    ctx.fillText(sportart.toUpperCase(), CX, textY - Math.round(H*0.040));
    ctx.letterSpacing='0px';
    ctx.fillStyle='#00cc55'; ctx.fillRect(CX-40, textY - Math.round(H*0.016), 80, 2);
  }

  ctx.fillStyle='#00cc55'; ctx.font=`bold ${labelSz}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='center'; ctx.textBaseline='top'; ctx.letterSpacing='4px';
  ctx.fillText(bisZumLabel(opts.eventName||''), CX, textY);
  ctx.letterSpacing='0px';

  const evtWoerter = (opts.eventName||'EVENT').toUpperCase().split(' ');
  const evtMid = evtWoerter.length>2 ? Math.ceil(evtWoerter.length/2) : evtWoerter.length;
  ctx.font=`bold italic ${evtSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.white;
  ctx.fillText(evtWoerter.slice(0,evtMid).join(' '), CX, textY+labelSz+10, W-80);
  ctx.fillStyle='#00cc55';
  if (evtWoerter.slice(evtMid).length) {
    ctx.fillText(evtWoerter.slice(evtMid).join(' '), CX, textY+labelSz+10+evtSz+8, W-80);
  }

  // 7. Datum + Ort (proportional)
  if (eventDatum) {
    const datLang = eventDatum.toLocaleDateString('de-DE',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
    const infoSz = Math.round(H*0.016);
    ctx.fillStyle='rgba(255,255,255,0.75)'; ctx.font=`${infoSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top';
    const zeilen = evtWoerter.slice(evtMid).length ? 2 : 1;
    const ortY = textY + labelSz + 10 + evtSz*zeilen + 8 + 20;
    ctx.fillText(datLang, CX, ortY, W-80);
    if (opts.ort) { ctx.fillStyle='rgba(255,255,255,0.55)'; ctx.fillText(opts.ort, CX, ortY+infoSz+6, W-80); }
  }

  // 8. Flagge: wird als HTML-Overlay über dem Canvas gerendert (CORS-sicher)
  // Die Flagge wird NACH dem Canvas-Rendering als HTML-Element eingefügt
  // Siehe: slzbZeigeFlaggeAlsOverlay() in app2.js

  // 9. Link als Kurztext (wenn angegeben)
  if (opts.link) {
    const linkText = opts.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    const linkSz = Math.round(H * 0.014);
    const linkY = H - (querformat ? 55 : 70);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = `${linkSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('🔗 ' + linkText, W/2, linkY, W - 80);
  }

  // 10. Footer: zeichneSlzbFooterNeu (grün)
  zeichneSlzbFooterNeu(ctx, W, H, 'gruen');
}
