// ============================================================
// SLZB-Erfolge v3 - Athleten-Renderer
// ============================================================
//
// Renderer für Athletenvorstellung, Carousel und Banner.
// Gemeinsame Canvas-/Poster-Helfer verbleiben in poster.js.
// ============================================================
// ══════════════════════════════════════════════════════════════
// ATHLETEN-VORSTELLUNG (Weltcup / Turnier)
// Erzeugt pro Athlet 2 Poster: Porträt + Erfolge
// ══════════════════════════════════════════════════════════════

// Poster 1: Athleten-Porträt (1080×1350)
async function zeichneAthletPortrait(ctx, W, H, opts) {
  // opts: { name, vorname, nachname, sportart, kader, klasse, ziel, bild, akzent }
  const akzent = opts.akzent || 'blau';
  await ladeMontserrat(); await ladeLogo();

  // Hintergrund
  if (opts.bild) {
    zeichneSlzbHintergrund(ctx, W, H, opts.bild, akzent);
  } else {
    zeichneErsatzbild(ctx, W, H, opts.sportart || '');
    // Akzentfarbe für Fallback-Gradient
    const _akzentFarben = {
      rot:   [226,0,26], blau: [11,99,206], gruen: [0,160,64],
      grau:  [138,155,176], gold: [201,162,39]
    };
    const _af = _akzentFarben[akzent] || _akzentFarben.blau;
    const _g = ctx.createLinearGradient(0,0,0,H);
    _g.addColorStop(0,'rgba(0,0,0,0.15)'); _g.addColorStop(0.35,'rgba(0,0,0,0.20)');
    _g.addColorStop(0.65,`rgba(${Math.round(_af[0]*0.3)},${Math.round(_af[1]*0.3)},${Math.round(_af[2]*0.3)},0.55)`);
    _g.addColorStop(1,`rgba(${Math.round(_af[0]*0.5)},${Math.round(_af[1]*0.5)},${Math.round(_af[2]*0.5)},0.92)`);
    ctx.fillStyle=_g; ctx.fillRect(0,0,W,H);
  }
  zeichneSlzbDeko(ctx, W, H);

  // Header
  zeichneSlzbHeader(ctx, W, H, opts.sportart||'SLZB', '', akzent);

  // Glasbox unten
  const erfolge = opts.erfolge || [];
  const erfolgTextP = erfolge.length > 0
    ? erfolge.join(' | ')
    : null;
  const nameText = [opts.vorname, opts.nachname].filter(Boolean).join(' ') ||
    String(opts.name || '');
  const fitNames = nameText.length > 32;
  const inferredNameParts = fitNames && !opts.vorname && !opts.nachname
    ? nameText.trim().split(/\s+/)
    : [];
  const vorname = opts.vorname || inferredNameParts[0] || '';
  const nachname = opts.nachname || inferredNameParts.slice(1).join(' ');

  // Ort + Veranstaltung kombinieren
  const wettbewerbMitOrt = opts.ort
    ? `${opts.veranstaltung || ''} · ${opts.ort}`.trim().replace(/^·\s*/, '')
    : (opts.veranstaltung || null);

  zeichneSlzbKarte(ctx, W, H, {
    subtitle: opts.kader || opts.sportart || '',
    vorname,
    nachname,
    fitNames,
    fitResults: erfolge.length > 3 ||
      erfolge.some(result => String(result).length > 60),
    titel: (!vorname && !nachname) ? opts.name : null,
    zusatz: opts.klasse || null,
    wettbewerb: wettbewerbMitOrt,
    ergebnis: erfolgTextP,
  }, akzent);

  // Nächster Start als Hinweis
  const naechsterStart = (opts.starts||[])[0];
  if (naechsterStart) {
    const MARGIN = Math.round(W * 0.055);
    const boxY = H * 0.84;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#003366';
    slzbRoundRect(ctx, MARGIN, boxY, W - MARGIN*2, 44, 8);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(W*0.022)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🏁 ${naechsterStart}`, W/2, boxY + 22);
    ctx.restore();
  }

  zeichneSlzbFooterNeu(ctx, W, H, akzent);
}

// Poster 2: Athleten-Erfolge (1080×1350)
async function zeichneAthletErfolge(ctx, W, H, opts) {
  // opts: { name, sportart, erfolge[], bild, akzent }
  const akzent = opts.akzent || 'blau';
  await ladeMontserrat(); await ladeLogo();

  if (opts.bild) {
    zeichneSlzbHintergrund(ctx, W, H, opts.bild, akzent);
  } else {
    zeichneErsatzbild(ctx, W, H, opts.sportart || '');
    const _akzentFarbenE = {rot:[226,0,26],blau:[11,99,206],gruen:[0,160,64],grau:[138,155,176],gold:[201,162,39]};
    const _afE = _akzentFarbenE[akzent] || _akzentFarbenE.blau;
    const _g = ctx.createLinearGradient(0,0,0,H);
    _g.addColorStop(0,'rgba(0,0,0,0.15)'); _g.addColorStop(0.35,'rgba(0,0,0,0.20)');
    _g.addColorStop(0.65,`rgba(${Math.round(_afE[0]*0.3)},${Math.round(_afE[1]*0.3)},${Math.round(_afE[2]*0.3)},0.55)`);
    _g.addColorStop(1,`rgba(${Math.round(_afE[0]*0.5)},${Math.round(_afE[1]*0.5)},${Math.round(_afE[2]*0.5)},0.92)`);
    ctx.fillStyle=_g; ctx.fillRect(0,0,W,H);
  }
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, opts.sportart||'SLZB', '', akzent);

  // Erfolge als Text
  const erfolgText = (opts.erfolge||[]).join(' | ');

  // Starts/Rennen separat anzeigen wenn vorhanden
  const starts = opts.starts || [];
  let zusatzText = null;
  if (starts.length) {
    zusatzText = '🏁 ' + starts.slice(0, 3).join(' · ');
    if (starts.length > 3) zusatzText += ` (+${starts.length - 3} weitere)`;
  }

  zeichneSlzbKarte(ctx, W, H, {
    subtitle: 'BISHERIGE ERFOLGE',
    vorname: opts.vorname || '',
    nachname: opts.nachname || '',
    titel: (!opts.vorname && !opts.nachname) ? opts.name : null,
    ergebnis: erfolgText || 'Erste internationale Erfahrungen',
    zusatz: zusatzText,
  }, akzent);

  // Anstehende Starts als extra Block wenn vorhanden
  if (starts.length) {
    const MARGIN = Math.round(W * 0.055);
    const boxY = H * 0.82;
    const boxH = Math.min(starts.length * 28 + 40, H * 0.14);
    // Hintergrund
    ctx.save();
    ctx.globalAlpha = 0.82;
    ctx.fillStyle = '#003366';
    slzbRoundRect(ctx, MARGIN, boxY, W - MARGIN*2, boxH, 10);
    ctx.fill();
    ctx.globalAlpha = 1;
    // Titel
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${Math.round(W*0.022)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('🏁 ANSTEHENDE STARTS', MARGIN + 14, boxY + 10);
    // Einträge
    ctx.font = `${Math.round(W*0.019)}px Montserrat, Arial, sans-serif`;
    ctx.fillStyle = '#C9CCD2';
    starts.slice(0, 3).forEach((s, i) => {
      ctx.fillText(`• ${s}`, MARGIN + 14, boxY + 34 + i * 26);
    });
    ctx.restore();
  }

  zeichneSlzbFooterNeu(ctx, W, H, akzent);
}


// ── Carousel-Nummerierungs-Badge ──────────────────────────────
function zeichneCarouselBadge(ctx, W, H, aktuell, gesamt) {
  const txt = `${aktuell}/${gesamt}`;
  const sz = Math.round(W * 0.032);
  ctx.font = `bold ${sz}px Montserrat, Arial, sans-serif`;
  const tw = ctx.measureText(txt).width;
  const bw = tw + 24, bh = sz + 14;
  const bx = W - bw - 20, by = 20;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  slzbRoundRect(ctx, bx, by, bw, bh, bh/2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(txt, bx + bw/2, by + bh/2);
}

// ── Carousel Deckblatt (1080×1350) ───────────────────────────
async function zeichneCarouselDeckblatt(ctx, W, H, opts) {
  const akzent = opts.akzent || 'blau';
  await ladeMontserrat(); await ladeLogo();

  if (opts.bild) {
    // Teamfoto: vollflächig mit Abdunkelung
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();
    drawCover(ctx, opts.bild, 0, 0, W, H); ctx.restore();
    // Abdunkelung: oben leicht, unten stark (für Lesbarkeit)
    const _abd = ctx.createLinearGradient(0,0,0,H);
    _abd.addColorStop(0,'rgba(0,0,0,0.35)'); _abd.addColorStop(0.4,'rgba(0,0,0,0.25)');
    _abd.addColorStop(0.7,'rgba(0,20,70,0.65)'); _abd.addColorStop(1,'rgba(0,30,100,0.90)');
    ctx.fillStyle=_abd; ctx.fillRect(0,0,W,H);
  } else {
    // Fallback: ansprechender Gradient mit Sportart-Silhouette
    const _bg = ctx.createLinearGradient(0,0,W,H);
    _bg.addColorStop(0,'#001a4d'); _bg.addColorStop(0.5,'#003366'); _bg.addColorStop(1,'#001a4d');
    ctx.fillStyle=_bg; ctx.fillRect(0,0,W,H);
    // Großes SLZB-Logo als Wasserzeichen
    if (_slzbLogo) {
      ctx.save(); ctx.globalAlpha=0.06;
      const lw=Math.round(W*0.7), lh=Math.round(lw*(_slzbLogo.height/_slzbLogo.width));
      ctx.drawImage(_slzbLogo, (W-lw)/2, (H-lh)/2, lw, lh);
      ctx.restore();
    }
    // Sportart-Silhouette
    zeichneErsatzbild(ctx, W, H, opts.sportart || '');
    const _g = ctx.createLinearGradient(0,0,0,H);
    _g.addColorStop(0,'rgba(0,0,0,0.1)'); _g.addColorStop(0.4,'rgba(0,0,0,0.15)');
    _g.addColorStop(0.7,'rgba(0,30,90,0.60)'); _g.addColorStop(1,'rgba(0,51,153,0.92)');
    ctx.fillStyle=_g; ctx.fillRect(0,0,W,H);
  }
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, opts.sportart||'SLZB', opts.datum||'', akzent);
  zeichneSlzbKarte(ctx, W, H, {
    subtitle: 'UNSERE ATHLETEN',
    titel: opts.veranstaltung || 'Weltcup-Vorschau',
    wettbewerb: opts.ort ? `📍 ${opts.ort}` : (opts.datum || ''),
    ergebnis: opts.ort && opts.datum ? opts.datum : null,
  }, akzent);
  zeichneSlzbFooterNeu(ctx, W, H, akzent);
  if (opts.gesamt) zeichneCarouselBadge(ctx, W, H, 1, opts.gesamt);
}

// ── Carousel Abschluss-Slide (1080×1350) ─────────────────────
async function zeichneCarouselAbschluss(ctx, W, H, opts) {
  const akzent = opts.akzent || 'blau';
  await ladeMontserrat(); await ladeLogo();

  if (opts.bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();
    drawCover(ctx, opts.bild, 0, 0, W, H); ctx.restore();
    const _abd = ctx.createLinearGradient(0,0,0,H);
    _abd.addColorStop(0,'rgba(0,0,0,0.35)'); _abd.addColorStop(0.4,'rgba(0,0,0,0.25)');
    _abd.addColorStop(0.7,'rgba(0,20,70,0.65)'); _abd.addColorStop(1,'rgba(0,30,100,0.90)');
    ctx.fillStyle=_abd; ctx.fillRect(0,0,W,H);
  } else {
    // Fallback: dunklerer Gradient als Deckblatt (Abschluss-Stimmung)
    const _bg = ctx.createLinearGradient(0,0,W,H);
    _bg.addColorStop(0,'#0a0c1a'); _bg.addColorStop(0.5,'#001a4d'); _bg.addColorStop(1,'#0a0c1a');
    ctx.fillStyle=_bg; ctx.fillRect(0,0,W,H);
    if (_slzbLogo) {
      ctx.save(); ctx.globalAlpha=0.08;
      const lw=Math.round(W*0.65), lh=Math.round(lw*(_slzbLogo.height/_slzbLogo.width));
      ctx.drawImage(_slzbLogo, (W-lw)/2, (H-lh)/2, lw, lh);
      ctx.restore();
    }
    zeichneErsatzbild(ctx, W, H, opts.sportart || '');
    const _g = ctx.createLinearGradient(0,0,0,H);
    _g.addColorStop(0,'rgba(0,0,0,0.1)'); _g.addColorStop(0.4,'rgba(0,0,0,0.15)');
    _g.addColorStop(0.7,'rgba(0,30,90,0.60)'); _g.addColorStop(1,'rgba(0,51,153,0.92)');
    ctx.fillStyle=_g; ctx.fillRect(0,0,W,H);
    // Keine Akzentlinie - würde als störender Strich erscheinen
  }
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, opts.sportart||'SLZB', '', akzent);
  zeichneSlzbKarte(ctx, W, H, {
    subtitle: 'DRÜCKT UNS DIE DAUMEN!',
    titel: opts.veranstaltung || 'Viel Erfolg!',
    wettbewerb: '#SLZBerlin',
  }, akzent);
  zeichneSlzbFooterNeu(ctx, W, H, akzent);
  if (opts.gesamt) zeichneCarouselBadge(ctx, W, H, opts.gesamt, opts.gesamt);
}

// ── Athleten-Porträt Quadrat (1080×1080) ─────────────────────
async function zeichneAthletQuadrat(ctx, W, H, opts) {
  const akzent = opts.akzent || 'blau';
  await ladeMontserrat(); await ladeLogo();
  if (opts.bild) {
    zeichneSlzbHintergrund(ctx, W, H, opts.bild, akzent);
  } else {
    zeichneErsatzbild(ctx, W, H, opts.sportart || '');
    const _g = ctx.createLinearGradient(0,0,0,H);
    _g.addColorStop(0,'rgba(0,0,0,0.15)'); _g.addColorStop(1,'rgba(0,51,153,0.92)');
    ctx.fillStyle=_g; ctx.fillRect(0,0,W,H);
  }
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, opts.sportart||'SLZB', '', akzent);
  // Erfolge als | -getrennte Liste
  const erfolgText = (opts.erfolge||[]).length > 0
    ? (opts.erfolge||[]).join(' | ')
    : null;

  zeichneSlzbKarte(ctx, W, H, {
    subtitle: opts.kader || opts.sportart || '',
    vorname: opts.vorname || '',
    nachname: opts.nachname || '',
    titel: (!opts.vorname && !opts.nachname) ? opts.name : null,
    zusatz: opts.klasse || null,
    wettbewerb: opts.ziel || null,
    ergebnis: erfolgText,
  }, akzent);
  zeichneSlzbFooterNeu(ctx, W, H, akzent);
  if (opts.nr && opts.gesamt) zeichneCarouselBadge(ctx, W, H, opts.nr, opts.gesamt);
}

async function athletAusgabeAlsBild(
  opts,
  W = 1080,
  H = 1350,
  bildSettings = { x: 0.5, y: 0.5, zoom: 1 },
  renderer = zeichneAthletQuadrat
) {
  if (!Number.isInteger(W) || !Number.isInteger(H) || W <= 0 || H <= 0) {
    throw new Error('Ungültige Abmessungen für die Athletenausgabe.');
  }
  if (typeof renderer !== 'function') {
    throw new Error('Originalrenderer für die Athletenausgabe nicht verfügbar.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas-Kontext für Athletenausgabe nicht verfügbar.');
  const bildSettingsNormalisiert =
    typeof outputBildCropNormalisieren === 'function'
      ? outputBildCropNormalisieren(bildSettings)
      : {
          x: typeof bildSettings?.x === 'number' && Number.isFinite(bildSettings.x)
            ? Math.min(1, Math.max(0, bildSettings.x))
            : 0.5,
          y: typeof bildSettings?.y === 'number' && Number.isFinite(bildSettings.y)
            ? Math.min(1, Math.max(0, bildSettings.y))
            : 0.5,
          zoom: typeof bildSettings?.zoom === 'number' &&
            Number.isFinite(bildSettings.zoom) &&
            bildSettings.zoom >= 0.3 &&
            bildSettings.zoom <= 3
            ? bildSettings.zoom
            : 1
        };

  const previousOffset = window._bildOffset;
  const previousZoom = window._bildZoom;
  try {
    window._bildOffset = { x: bildSettingsNormalisiert.x, y: bildSettingsNormalisiert.y };
    window._bildZoom = bildSettingsNormalisiert.zoom;
    await renderer(ctx, W, H, opts);
    return {
      width: W,
      height: H,
      dataUrl: canvas.toDataURL('image/png')
    };
  } finally {
    if (previousOffset === undefined) delete window._bildOffset;
    else window._bildOffset = previousOffset;
    if (previousZoom === undefined) delete window._bildZoom;
    else window._bildZoom = previousZoom;
  }
}

function athletAusgabeSzenenLayout(output, format = 'events', availableWidth, availableHeight) {
  const targets = {
    original: { width: 1080, height: 1350 },
    events: { width: 1920, height: 1080 },
    split: { width: 1080, height: 1215 },
    story: { width: 1080, height: 1920 },
    reel: { width: 1080, height: 1920 },
    social: { width: 1080, height: 1350 }
  };
  const target = targets[format];
  if (
    !target ||
    !Number.isFinite(output?.width) ||
    !Number.isFinite(output?.height) ||
    output.width <= 0 ||
    output.height <= 0
  ) {
    throw new Error('Ungültiges Format für die Athletenausgabe.');
  }

  const width = Number.isFinite(availableWidth) && availableWidth > 0
    ? availableWidth
    : target.width;
  const height = Number.isFinite(availableHeight) && availableHeight > 0
    ? availableHeight
    : target.height;
  const stageScale = Math.min(width / target.width, height / target.height);
  const imageScale = Math.min(
    target.width / output.width,
    target.height / output.height
  ) * stageScale;
  const stageWidth = target.width * stageScale;
  const stageHeight = target.height * stageScale;
  const imageWidth = output.width * imageScale;
  const imageHeight = output.height * imageScale;
  const stageX = (width - stageWidth) / 2;
  const stageY = (height - stageHeight) / 2;

  return {
    targetWidth: target.width,
    targetHeight: target.height,
    stageX,
    stageY,
    stageWidth,
    stageHeight,
    imageX: stageX + (stageWidth - imageWidth) / 2,
    imageY: stageY + (stageHeight - imageHeight) / 2,
    imageWidth,
    imageHeight,
    scale: imageScale
  };
}

function ausgabeSzenenSteuerung(count, duration, motionEnabled, render, onPauseChange, options = {}) {
  let index = options.initialIndex || 0;
  let timer;
  let stopped = false;
  let paused = false;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  function clearTimer() {
    clearTimeout(timer);
    timer = null;
    options.onTimer?.(null);
  }
  function schedule() {
    clearTimer();
    if (!stopped && !paused && count > 1) {
      const delay = typeof duration === 'function' ? duration(index) : duration;
      timer = setTimeout(() => show(index + 1), delay);
      options.onTimer?.(timer);
    }
  }
  function show(next) {
    index = (next + count) % count;
    render(index);
    schedule();
  }
  function update() {
    paused = !motionEnabled || preference.matches;
    onPauseChange(paused);
    schedule();
  }
  preference.addEventListener('change', update);
  update();
  show(index);
  return {
    previous: () => show(index - 1),
    next: () => show(index + 1),
    stop: () => {
      stopped = true;
      clearTimer();
      preference.removeEventListener('change', update);
    }
  };
}

function athletAusgabeStandaloneHtml(outputs, sceneDuration = 7000, format = 'events') {
  if (
    !Array.isArray(outputs) ||
    !outputs.length ||
    outputs.some(output =>
      output?.width !== 1080 ||
      output?.height !== 1350 ||
      !output.dataUrl
    )
  ) {
    throw new Error('Standalone enthält keine gültigen Originalausgaben.');
  }
  if (!Number.isFinite(sceneDuration) || sceneDuration <= 0) {
    throw new Error('Ungültige Szenendauer für die Standalone-Ausgabe.');
  }
  athletAusgabeSzenenLayout(outputs[0], format);

  const images = JSON.stringify(
    outputs.map(output => ({
      width: output.width,
      height: output.height,
      dataUrl: output.dataUrl
    }))
  ).replace(/</g, '\\u003c');
  const layoutFunction = athletAusgabeSzenenLayout.toString();
  const sceneFormat = JSON.stringify(format).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>SLZB Athletenvorstellung</title>
<style>
*{box-sizing:border-box}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#000}
.scene-controls{position:fixed;bottom:0;left:50%;transform:translateX(-50%);opacity:0}
.scene-controls:hover,.scene-controls:focus-within{opacity:1}
.scene-controls button{font:inherit;padding:.5em 1em}
</style>
</head>
<body>
<div id="athlete-stage" aria-label="Athletenausgabe"></div>
<nav class="scene-controls" aria-label="Ausgaben wechseln" hidden><button type="button" id="previous">Zurück</button><button type="button" id="next">Weiter</button></nav>
<script>
const outputs=${images};
const format=${sceneFormat};
const athleteSceneLayout=${layoutFunction};
${ausgabeSzenenSteuerung.toString()}
let index=0;
const stage=document.getElementById('athlete-stage');
function renderOutput(){
  const output=outputs[index];
  const layout=athleteSceneLayout(output,format,window.innerWidth,window.innerHeight);
  stage.style.cssText='position:absolute;left:'+layout.stageX+'px;top:'+layout.stageY+'px;width:'+layout.stageWidth+'px;height:'+layout.stageHeight+'px;background:#000;overflow:hidden';
  stage.dataset.targetWidth=layout.targetWidth;
  stage.dataset.targetHeight=layout.targetHeight;
  stage.replaceChildren();
  const image=new Image(output.width,output.height);
  image.id='athlete-output';
  image.alt='';
  image.src=output.dataUrl;
  image.style.cssText='position:absolute;left:'+(layout.imageX-layout.stageX)+'px;top:'+(layout.imageY-layout.stageY)+'px;width:'+layout.imageWidth+'px;height:'+layout.imageHeight+'px;display:block';
  stage.appendChild(image);
}
window.addEventListener('resize',renderOutput);
const controls=document.querySelector('.scene-controls');
const controller=ausgabeSzenenSteuerung(outputs.length,${sceneDuration},true,
  next=>{index=next;renderOutput()},paused=>{controls.hidden=!paused||outputs.length<2});
document.getElementById('previous').addEventListener('click',controller.previous);
document.getElementById('next').addEventListener('click',controller.next);
</script>
</body>
</html>`;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ausgabeSzenenSteuerung };
}

// ── Twitter/X-Banner (1500×500) ──────────────────────────────
async function zeichneTwitterBanner(ctx, W, H, opts) {
  // opts: { veranstaltung, sportart, athleten[], bild, akzent }
  const akzent = opts.akzent || 'blau';
  await ladeMontserrat(); await ladeLogo();

  // Hintergrund
  if (opts.bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();
    drawCover(ctx, opts.bild, 0, 0, W, H); ctx.restore();
  } else {
    zeichneErsatzbild(ctx, W, H, opts.sportart || '');
  }
  // Gradient
  const _g = ctx.createLinearGradient(0,0,W,0);
  _g.addColorStop(0,'rgba(0,0,0,0.1)'); _g.addColorStop(0.4,'rgba(0,0,0,0.1)');
  _g.addColorStop(0.7,'rgba(0,51,102,0.7)'); _g.addColorStop(1,'rgba(0,51,102,0.95)');
  ctx.fillStyle=_g; ctx.fillRect(0,0,W,H);

  // Logo links
  drawLogo(ctx, 30, (H-60)/2, 60);

  // Roter Trennstrich
  ctx.fillStyle='#E2001A'; ctx.fillRect(120, H*0.2, 3, H*0.6);

  // Sportart + Veranstaltung
  ctx.fillStyle='#E2001A'; ctx.font=`bold ${Math.round(H*0.12)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText((opts.sportart||'SLZB').toUpperCase(), 140, H*0.18);

  ctx.fillStyle='#fff'; ctx.font=`bold italic ${Math.round(H*0.16)}px Montserrat, Arial, sans-serif`;
  ctx.fillText(opts.veranstaltung||'Weltcup-Vorschau', 140, H*0.35);

  // Athleten-Namen rechts
  if (opts.athleten?.length) {
    const namen = opts.athleten.slice(0,5).join('  ·  ');
    ctx.fillStyle='rgba(255,255,255,0.7)'; ctx.font=`${Math.round(H*0.1)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='right';
    ctx.fillText(namen, W-30, H*0.72);
  }

  // Footer
  ctx.fillStyle='rgba(255,255,255,0.4)'; ctx.font=`bold ${Math.round(H*0.09)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='right';
  ctx.fillText('#SLZBerlin', W-30, H*0.84);
}
