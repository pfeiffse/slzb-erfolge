// ============================================================
// SLZB-Erfolge v3 – Poster-Generator (vollständig)
// ============================================================

const SLZB_COLORS = {
  bg:        '#1B1C1F',
  bgDark:    '#121315',
  red:       '#E2001A',
  blue:      '#003366',
  blueLight: '#0B63CE',
  white:     '#FFFFFF',
  gray1:     '#C9CCD2',
  gray2:     '#DDE0E4',
  gold:      '#E3B23C',
  silver:    '#BFC8D2',
  bronze:    '#C2783A',
  pinkLight: '#FFD2D6',
};

// ── Hilfsfunktionen ──────────────────────────────────────────

// ══════════════════════════════════════════════════════════════
// SLZB POSTER – HTML-DESIGN (Spieler des Jahres Stil)
// Gradient: schwarz oben → dunkelrot unten (wie HTML-Vorlage)
// ══════════════════════════════════════════════════════════════


// ── Datum/Zeitraum formatieren ────────────────────────────────
// Gibt "15.11.2026" oder "15.–20.11.2026" zurück
function formatDatumZeitraum(datumVon, datumBis, lang=false) {
  if (!datumVon) return '';
  const opts = lang
    ? {day:'2-digit', month:'long', year:'numeric'}
    : {day:'2-digit', month:'2-digit', year:'numeric'};
  const von = new Date(datumVon);
  if (!datumBis || datumBis === datumVon) {
    return von.toLocaleDateString('de-DE', opts);
  }
  const bis = new Date(datumBis);
  // Gleiches Jahr + Monat: "15.–20.11.2026"
  if (von.getFullYear() === bis.getFullYear() && von.getMonth() === bis.getMonth()) {
    return `${von.getDate().toString().padStart(2,'0')}.–${bis.toLocaleDateString('de-DE', opts)}`;
  }
  // Gleiches Jahr, verschiedene Monate: "28.11.–03.12.2026"
  if (von.getFullYear() === bis.getFullYear()) {
    const vonStr = von.toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'});
    return `${vonStr}–${bis.toLocaleDateString('de-DE', opts)}`;
  }
  // Verschiedene Jahre: "28.12.2026–03.01.2027"
  return `${von.toLocaleDateString('de-DE', opts)}–${bis.toLocaleDateString('de-DE', opts)}`;
}


// ── Datenschutz-Warnung auf Canvas zeichnen ──────────────────
// Zeichnet ein rotes X über das Bild wenn Datenschutz-Einschränkung
function zeichneDatenschutzWarnung(ctx, x, y, w, h, typ='foto') {
  // Halbtransparenter roter Overlay
  ctx.save();
  ctx.fillStyle = 'rgba(226,0,26,0.75)';
  ctx.fillRect(x, y, w, h);
  // Weißes X
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = Math.round(Math.min(w,h) * 0.08);
  ctx.lineCap = 'round';
  const pad = Math.round(Math.min(w,h) * 0.15);
  ctx.beginPath();
  ctx.moveTo(x+pad, y+pad); ctx.lineTo(x+w-pad, y+h-pad);
  ctx.moveTo(x+w-pad, y+pad); ctx.lineTo(x+pad, y+h-pad);
  ctx.stroke();
  // Text
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${Math.round(Math.min(w,h)*0.1)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  ctx.fillText('Datenschutz', x+w/2, y+h-8);
  ctx.restore();
}

function zeichneSlzbHintergrund(ctx, W, H, bild, akzent='rot') {
  ctx.fillStyle = '#000'; ctx.fillRect(0,0,W,H);
  if (bild) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    drawCover(ctx, bild, 0, 0, W, H);
    ctx.restore();
  }
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  if (akzent === 'blau') {
    grad.addColorStop(0,   'rgba(0,0,0,0.15)');
    grad.addColorStop(0.35,'rgba(0,0,0,0.20)');
    grad.addColorStop(0.65,'rgba(0,30,90,0.60)');
    grad.addColorStop(1,   'rgba(0,51,153,0.93)');
  } else if (akzent === 'gruen') {
    grad.addColorStop(0,   'rgba(0,0,0,0.15)');
    grad.addColorStop(0.35,'rgba(0,0,0,0.20)');
    grad.addColorStop(0.65,'rgba(0,80,30,0.60)');
    grad.addColorStop(1,   'rgba(0,120,50,0.93)');
  } else if (akzent === 'gold') {
    grad.addColorStop(0,   'rgba(0,0,0,0.15)');
    grad.addColorStop(0.35,'rgba(0,0,0,0.20)');
    grad.addColorStop(0.65,'rgba(80,55,0,0.60)');
    grad.addColorStop(1,   'rgba(130,85,0,0.93)');
  } else if (akzent === 'grau') {
    grad.addColorStop(0,   'rgba(0,0,0,0.15)');
    grad.addColorStop(0.35,'rgba(0,0,0,0.20)');
    grad.addColorStop(0.65,'rgba(40,50,65,0.60)');
    grad.addColorStop(1,   'rgba(20,30,50,0.93)');
  } else {
    // rot (Standard)
    grad.addColorStop(0,   'rgba(0,0,0,0.15)');
    grad.addColorStop(0.35,'rgba(0,0,0,0.20)');
    grad.addColorStop(0.65,'rgba(115,0,10,0.55)');
    grad.addColorStop(1,   'rgba(180,0,20,0.92)');
  }
  ctx.fillStyle = grad; ctx.fillRect(0,0,W,H);
}

// Obere Deko-Elemente (schräges Rechteck + Kreise)
function zeichneSlzbDeko(ctx, W, H) {
  // Schräges weißes Rechteck links
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = '#fff';
  ctx.translate(-Math.round(W*0.065), -Math.round(H*0.024));
  ctx.rotate(12 * Math.PI / 180);
  ctx.fillRect(0, 0, Math.round(W*0.13), Math.round(H*0.285));
  ctx.restore();
  // Kreis 1 rechts oben (groß)
  ctx.save(); ctx.globalAlpha=0.6; ctx.fillStyle='#fff';
  ctx.beginPath(); ctx.arc(W+Math.round(W*0.037), -Math.round(H*0.042), Math.round(W*0.088), 0, Math.PI*2); ctx.fill();
  ctx.restore();
  // Kreis 2 rechts oben (klein)
  ctx.save(); ctx.globalAlpha=0.45; ctx.fillStyle='#fff';
  ctx.beginPath(); ctx.arc(W-Math.round(W*0.083), -Math.round(H*0.030), Math.round(W*0.069), 0, Math.PI*2); ctx.fill();
  ctx.restore();
}

// Header: Logo + rote Linie + Sportart + Datum
function zeichneSlzbHeader(ctx, W, H, sportart, datum, akzent='rot') {
  const pad = Math.round(W*0.026);
  const top = Math.round(H*0.021);
  const logoH = Math.round(H*0.076);
  const logoW = drawLogo(ctx, pad, top, logoH);
  const lineX = pad + logoW + Math.round(W*0.013);
  const akzentFarbe = akzent==='blau' ? '#0B63CE' : akzent==='gruen' ? '#00a040' : akzent==='gold' ? '#C9A227' : akzent==='grau' ? '#8A9BB0' : '#ff002f';
  ctx.fillStyle = akzentFarbe;
  ctx.fillRect(lineX, top+Math.round(H*0.002), 2, Math.round(H*0.038));
  ctx.fillStyle = '#fff';
  ctx.font = `800 ${Math.round(H*0.026)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  ctx.letterSpacing = '2px';
  ctx.fillText((sportart||'SLZB').toUpperCase(), lineX+Math.round(W*0.013), top+Math.round(H*0.002));
  ctx.font = `700 ${Math.round(H*0.015)}px Montserrat, Arial, sans-serif`;
  ctx.fillText((datum||'').toUpperCase(), lineX+Math.round(W*0.013), top+Math.round(H*0.002)+Math.round(H*0.030));
  ctx.letterSpacing = '0px';
}

// Glasmorphismus-Karte mit Vorname/Nachname/Platz

// ── Mehrzeilige Erfolgs-Liste zeichnen ───────────────────────
// Gibt die neue Y-Position zurück
// Zentrierte Version der Ergebnisliste (für Update-Poster und Athletenvorstellung)
function zeichneErgebnisListeZentriert(ctx, ergRaw, cx, y, maxW, maxH, fontSize) {
  if (!ergRaw) return y;
  const zeilen = ergRaw.includes(' | ')
    ? ergRaw.split(' | ').filter(z=>z.trim())
    : ergRaw.split('\n').filter(z=>z.trim());
  if (!zeilen.length) return y;

  // Gemeinsamen Athletennamen-Präfix entfernen
  const prefixMatch = zeilen[0].match(/^([^:]+):/);
  const gemeinsamerName = prefixMatch && zeilen.every(z=>z.startsWith(prefixMatch[1]+':'))
    ? prefixMatch[1].trim() : null;
  const bereinigte = gemeinsamerName
    ? zeilen.map(z=>z.replace(gemeinsamerName+':', '').trim())
    : zeilen;

  const sz = fontSize || Math.max(11, Math.min(16, Math.floor(maxH / (bereinigte.length * 1.5))));
  const zH = Math.round(sz * 1.45);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  for (const zeile of bereinigte) {
    if (y + zH > y + maxH) break;
    // Platz fett, Rest normal – aber zentriert
    const platzMatch = zeile.match(/^(\d+\.\s*Platz\s*[–-]\s*)(.*)/i);
    if (platzMatch) {
      // Platz in Akzentfarbe, Disziplin darunter
      ctx.fillStyle = 'rgba(0,51,102,0.9)';
      ctx.font = `bold ${sz}px Montserrat, Arial, sans-serif`;
      ctx.fillText(platzMatch[1].trim(), cx, y, maxW);
      y += Math.round(sz * 1.2);
      if (platzMatch[2]) {
        ctx.fillStyle = '#1B1C1F';
        ctx.font = `${Math.round(sz*0.9)}px Montserrat, Arial, sans-serif`;
        ctx.fillText(platzMatch[2].trim(), cx, y, maxW);
        y += Math.round(sz * 1.1);
      }
    } else {
      ctx.fillStyle = '#1B1C1F';
      ctx.font = `${sz}px Montserrat, Arial, sans-serif`;
      ctx.fillText(zeile, cx, y, maxW);
      y += zH;
    }
  }
  return y;
}

function zeichneErgebnisListe(ctx, ergRaw, x, y, maxW, maxH, fontSize) {
  if (!ergRaw) return y;
  // Athletennamen entfernen wenn alle gleich (z.B. "Willy Hoffmann: ...")
  const zeilen = ergRaw.includes(' | ')
    ? ergRaw.split(' | ').filter(z=>z.trim())
    : ergRaw.split('\n').filter(z=>z.trim());
  if (!zeilen.length) return y;

  // Athletennamen-Präfix entfernen wenn alle Zeilen mit gleichem Namen beginnen
  const prefixMatch = zeilen[0].match(/^([^:]+):/);
  const gemeinsamerName = prefixMatch && zeilen.every(z=>z.startsWith(prefixMatch[1]+':'))
    ? prefixMatch[1].trim() : null;

  const bereinigte = gemeinsamerName
    ? zeilen.map(z=>z.replace(gemeinsamerName+':', '').trim())
    : zeilen;

  const sz = fontSize || Math.max(11, Math.min(16, Math.floor(maxH / (bereinigte.length * 1.5))));
  const zH = Math.round(sz * 1.45);

  ctx.textBaseline = 'top';
  for (const zeile of bereinigte) {
    if (y + zH > y + maxH) break;
    // Platz fett, Rest normal
    const platzMatch = zeile.match(/^(\d+\.\s*Platz\s*[–-]\s*)(.*)/i);
    if (platzMatch) {
      ctx.fillStyle = 'rgba(0,51,102,0.9)';
      ctx.font = `bold ${sz}px Montserrat, Arial, sans-serif`;
      const platzW = ctx.measureText(platzMatch[1]).width;
      ctx.fillText(platzMatch[1], x, y, maxW * 0.35);
      ctx.fillStyle = '#1B1C1F';
      ctx.font = `${sz}px Montserrat, Arial, sans-serif`;
      ctx.fillText(platzMatch[2], x + Math.min(platzW + 4, maxW * 0.37), y, maxW * 0.63);
    } else {
      ctx.fillStyle = '#1B1C1F';
      ctx.font = `${sz}px Montserrat, Arial, sans-serif`;
      ctx.fillText(zeile, x, y, maxW);
    }
    y += zH;
  }
  return y;
}

function zeichneSlzbKarte(ctx, W, H, opts, akzent='rot') {
  // opts: { subtitle, vorname, nachname, platz, medaille, zusatz, wettbewerb }
  const cardPad = Math.round(W*0.030);
  const cardX = Math.round(W*0.026);
  const cardW = W - 2*cardX;
  const _cardTopBase = Math.round(H*0.58); // Tiefer = mehr Bild sichtbar
  const FOOTER_H = Math.round(H*0.095); // Platz für Footer

  // ── Inhaltshöhe vorab berechnen (für dynamische Kartenhöhe) ──
  let _contentH = Math.round(H*0.045); // oberer Innenabstand
  if (opts.subtitle) _contentH += Math.round(H*0.030);
  // Höhenberechnung für Namen (Einzel oder mehrere Athleten)
  const _vollNameH = [opts.vorname, opts.nachname].filter(Boolean).join(' ');
  const _istMehrereH = _vollNameH.includes(' & ') || _vollNameH.includes(', ');
  if (_istMehrereH) {
    const _namenH = _vollNameH.split(/\s*[&,]\s*/).filter(Boolean);
    const _istZweiH = _namenH.length === 2;
    if (_istZweiH) {
      // 2 Athleten: begrenzt auf max 10% der Höhe pro Name
      const _zweiSzH = Math.min(Math.round(H*0.075), Math.round(H*0.10), Math.round(W*0.12));
      _contentH += _zweiSzH * 2 * 1.25 + Math.round(H*0.006);
    } else {
      // 3+ Athleten: nameSz × 1.35 × anzahl
      const _nameSzH = Math.max(Math.round(H*0.032), Math.min(Math.round(H*0.052), Math.floor((H*0.20) / (_namenH.length * 1.3))));
      _contentH += _namenH.length * Math.round(_nameSzH * 1.35) + Math.round(H*0.010);
    }
  } else {
    if (opts.vorname)  _contentH += Math.round(H*0.062);
    if (opts.nachname) _contentH += Math.round(H*0.078);
  }
  if (!opts.vorname && !opts.nachname && opts.titel) {
    const _w = opts.titel.toUpperCase().split(' ');
    const _zeilen = _w.length>3 ? 2 : 1;
    _contentH += _zeilen * (Math.round(H*0.072) + 8);
  }
  _contentH += Math.round(H*0.012); // Abstand vor Oval
  // Medaille-Fallback für Höhenberechnung
  const _platzAusMedailleH = !opts.platz && opts.medaille && opts.medaille!=='keine'
    ? (opts.medaille==='Gold'?1:opts.medaille==='Silber'?2:opts.medaille==='Bronze'?3:null) : null;
  if (opts.platz || _platzAusMedailleH || opts.wettbewerb) _contentH += Math.round(H*0.047) + Math.round(H*0.020);
  if (opts.zusatz) _contentH += Math.round(H*0.020);
  if (opts.ergebnis) {
    const _ergZeilen = String(opts.ergebnis).includes(' | ')
      ? String(opts.ergebnis).split(' | ').filter(z=>z.trim())
      : String(opts.ergebnis).split('\n').filter(z=>z.trim());
    const _ergAnz = Math.max(1, _ergZeilen.length);
    const _ergSzEst = Math.max(Math.round(H*0.012), Math.min(Math.round(H*0.015), Math.floor((H*0.35) / (_ergAnz * 1.4))));
    _contentH += _ergAnz * Math.round(_ergSzEst * 1.45) + Math.round(H*0.01);
  }
  if (opts.ort) _contentH += Math.round(H*0.020);
  _contentH += Math.round(H*0.030); // unterer Innenabstand

  // Kartenhöhe: Inhalt + Mindesthöhe, aber nie über Footer
  const minCardH = Math.round(H*0.25);
  // cardTop_dyn dynamisch nach oben verschieben wenn Inhalt groß
  const _benoetigtH = Math.max(minCardH, _contentH);
  const _maxCardTop = Math.round(H*0.58); // Standard
  const _minCardTop = Math.round(H*0.25); // Minimum (Bild bleibt sichtbar)
  const FOOTER_H_DYN = FOOTER_H;
  const _verfuegbarH = H - _maxCardTop - FOOTER_H_DYN;
  const cardTop_dyn = _benoetigtH > _verfuegbarH
    ? Math.max(_minCardTop, H - _benoetigtH - FOOTER_H_DYN - Math.round(H*0.02))
    : _maxCardTop;
  const maxCardH = H - cardTop_dyn - FOOTER_H;
  const cardH = Math.min(maxCardH, Math.max(minCardH, _contentH));

  // Glasmorphismus-Hintergrund
  // Halbtransparentes Weiß – Bild bleibt sichtbar
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  slzbRoundRect(ctx, cardX, cardTop_dyn, cardW, cardH, Math.round(W*0.017)); ctx.fill();
  // Schatten-Effekt
  ctx.shadowColor = 'rgba(0,0,30,0.25)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = -3;
  slzbRoundRect(ctx, cardX, cardTop_dyn, cardW, cardH, Math.round(W*0.017)); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(0,51,102,0.20)'; ctx.lineWidth = 1.5;
  slzbRoundRect(ctx, cardX, cardTop_dyn, cardW, cardH, Math.round(W*0.017)); ctx.stroke();

  let y = cardTop_dyn + Math.round(H*0.045);
  const cx = W/2;

  // Subtitle (akzentfarbe, gesperrt)
  const _akzentFarbe = akzent==='blau' ? '#0B63CE' : akzent==='gruen' ? '#00a040' : akzent==='gold' ? '#C9A227' : akzent==='grau' ? '#8A9BB0' : '#ff163d';
  if (opts.subtitle) {
    ctx.fillStyle = _akzentFarbe;
    ctx.font = `800 ${Math.round(H*0.017)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    ctx.letterSpacing = '6px';
    ctx.fillText(opts.subtitle.toUpperCase(), cx, y);
    ctx.letterSpacing = '0px';
    y += Math.round(H*0.030);
  }

  // Vorname (dunkelblau, groß, italic)
  // Namen-Rendering: Einzelperson = Vorname klein + Nachname groß/farbig
  // Mehrere Personen (& oder ,) = alle gleichberechtigt, gleiche Größe
  const vollName = [opts.vorname, opts.nachname].filter(Boolean).join(' ');
  const istMehrerePersonen = vollName.includes(' & ') || vollName.includes(', ') ||
    (opts.titel && (opts.titel.includes(' & ') || opts.titel.includes(', ')));

  if (istMehrerePersonen) {
    // Mehrere Athleten: abwechselnd dunkelblau und Akzentfarbe (wie Vorname/Nachname)
    const nameText = vollName || opts.titel || '';
    const namen = nameText.split(/\s*[&,]\s*/).map(n => n.trim()).filter(Boolean);
    const akzentFarbe = akzent==='blau' ? '#1a7fff' : akzent==='gruen' ? '#00cc55' : akzent==='gold' ? '#e8b830' : akzent==='grau' ? '#a0b4cc' : '#ff0027';
    // Schriftgröße: erster Name etwas kleiner (wie Vorname), zweiter größer (wie Nachname)
    // Bei mehr als 2: alle gleich groß
    const istZwei = namen.length === 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    namen.forEach((name, i) => {
      if (istZwei) {
        // Beide Namen: gleiche Größe, begrenzt durch Kartenbreite UND Höhe
        // Max-Breite: cardW - padding, Max-Höhe: H*0.075
        const zweiSzMax = Math.round(H*0.075);
        // Schriftgröße so wählen dass beide Namen in die Breite passen
        ctx.font = `800 italic ${zweiSzMax}px Montserrat, Arial, sans-serif`;
        const maxNameBreite = namen.reduce((max, n) => Math.max(max, ctx.measureText(n.toUpperCase()).width), 0);
        const verfBreite = cardW - cardPad*2 - 20;
        const zweiSz = maxNameBreite > verfBreite
          ? Math.floor(zweiSzMax * verfBreite / maxNameBreite)
          : zweiSzMax;
        // Zusätzlich: max 10% der Canvas-Höhe
        const zweiSzFinal = Math.min(zweiSz, Math.round(H*0.10), Math.round(W*0.12));
        ctx.fillStyle = i === 0 ? '#003366' : akzentFarbe;
        ctx.font = `800 italic ${zweiSzFinal}px Montserrat, Arial, sans-serif`;
        ctx.fillText(name.toUpperCase(), cx, y, cardW-cardPad*2);
        y += Math.round(zweiSzFinal * 1.25);
        if (i === 0) y += Math.round(H*0.006); // kleiner Abstand zwischen den Namen
      } else {
        // Mehr als 2: abwechselnd dunkelblau / Akzentfarbe, GLEICHE Größe + Weight
        const nameSz = Math.max(Math.round(H*0.032), Math.min(Math.round(H*0.052), Math.floor((H*0.20) / (namen.length * 1.3))));
        ctx.fillStyle = i % 2 === 0 ? '#003366' : akzentFarbe;
        ctx.font = `800 italic ${nameSz}px Montserrat, Arial, sans-serif`;
        ctx.fillText(name.toUpperCase(), cx, y, cardW-cardPad*2);
        y += Math.round(nameSz * 1.35);
      }
    });
    y += Math.round(H*0.010);
  } else {
    // Einzelperson: Vorname klein + Nachname groß/farbig
    if (opts.vorname) {
      ctx.fillStyle = '#003366';
      ctx.font = `800 italic ${Math.round(H*0.069)}px Montserrat, Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(opts.vorname.toUpperCase(), cx, y, cardW-cardPad*2);
      y += Math.round(H*0.062);
    }
    // Nachname (akzentfarbe, größer, italic)
    if (opts.nachname) {
      ctx.fillStyle = akzent==='blau' ? '#1a7fff' : akzent==='gruen' ? '#00cc55' : akzent==='gold' ? '#e8b830' : akzent==='grau' ? '#a0b4cc' : '#ff0027';
      ctx.font = `900 italic ${Math.round(H*0.086)}px Montserrat, Arial, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'top';
      ctx.fillText(opts.nachname.toUpperCase(), cx, y, cardW-cardPad*2);
      y += Math.round(H*0.078);
    }
  }

  // Wenn kein Vor/Nachname: Titel zweizeilig
  if (!opts.vorname && !opts.nachname && opts.titel) {
    const woerter = opts.titel.toUpperCase().split(' ');
    const mid = woerter.length>3 ? Math.ceil(woerter.length/2) : woerter.length;
    const tSz = Math.round(H*0.072);
    ctx.font = `800 italic ${tSz}px Montserrat, Arial, sans-serif`;
    ctx.fillStyle = '#003366'; ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(woerter.slice(0,mid).join(' '), cx, y, cardW-cardPad*2); y+=tSz+8;
    ctx.fillStyle = akzent==='blau' ? '#0044aa' : akzent==='gruen' ? '#007733' : akzent==='gold' ? '#b8860b' : akzent==='grau' ? '#556677' : '#cc0011';
    if (woerter.slice(mid).length) { ctx.fillText(woerter.slice(mid).join(' '), cx, y, cardW-cardPad*2); y+=tSz+8; }
  }

  y += Math.round(H*0.012);

  // Info-Row: Professionelles Medaillen-Badge + Wettbewerb
  // Medaille als Platz-Fallback: Gold=1, Silber=2, Bronze=3
  const _platzAusMedaille = !opts.platz && opts.medaille && opts.medaille!=='keine'
    ? (opts.medaille==='Gold'?1:opts.medaille==='Silber'?2:opts.medaille==='Bronze'?3:null)
    : null;
  const _platzEffektiv = opts.platz || _platzAusMedaille;
  if (_platzEffektiv || opts.wettbewerb) {
    const autoMedaille = _platzEffektiv===1?'Gold':_platzEffektiv===2?'Silber':_platzEffektiv===3?'Bronze':null;
    const mColor = (opts.medaille && opts.medaille!=='keine') ? medailleColor(opts.medaille) : autoMedaille ? medailleColor(autoMedaille) : '#efc54d';
    const medalEmoji = _platzEffektiv===1?'🥇':_platzEffektiv===2?'🥈':_platzEffektiv===3?'🥉':null;

    if (_platzEffektiv) {
      // Kompaktes Badge: nur Emoji + Zahl, zentriert
      const badgeSz = Math.round(H*0.032);
      const badgeH = Math.round(H*0.055);
      const platzStr = `${_platzEffektiv}. Platz`;
      ctx.font=`bold ${badgeSz}px Montserrat, Arial, sans-serif`;
      const platzW = ctx.measureText(platzStr).width;
      const emojiW = medalEmoji ? badgeSz * 1.3 : 0;
      const badgeW = Math.min(platzW + emojiW + Math.round(W*0.04), cardW*0.7);
      const badgeX = cx - badgeW/2;

      // Verlauf je nach Medaille
      const grad = ctx.createLinearGradient(badgeX, y, badgeX, y+badgeH);
      if (_platzEffektiv===1||autoMedaille==='Gold') { grad.addColorStop(0,'#FFD700'); grad.addColorStop(0.5,'#FFC200'); grad.addColorStop(1,'#B8860B'); }
      else if (_platzEffektiv===2||autoMedaille==='Silber') { grad.addColorStop(0,'#E8E8E8'); grad.addColorStop(0.5,'#C8C8C8'); grad.addColorStop(1,'#909090'); }
      else if (_platzEffektiv===3||autoMedaille==='Bronze') { grad.addColorStop(0,'#CD7F32'); grad.addColorStop(0.5,'#B87333'); grad.addColorStop(1,'#8B4513'); }
      else { grad.addColorStop(0,mColor); grad.addColorStop(1,mColor); }

      ctx.fillStyle=grad; slzbRoundRect(ctx,badgeX,y,badgeW,badgeH,badgeH/2); ctx.fill();
      // Glanz
      const gl=ctx.createLinearGradient(badgeX,y,badgeX,y+badgeH*0.5);
      gl.addColorStop(0,'rgba(255,255,255,0.4)'); gl.addColorStop(1,'rgba(255,255,255,0)');
      ctx.fillStyle=gl; slzbRoundRect(ctx,badgeX,y,badgeW,badgeH*0.5,badgeH/2); ctx.fill();
      ctx.strokeStyle='rgba(0,0,0,0.12)'; ctx.lineWidth=1;
      slzbRoundRect(ctx,badgeX,y,badgeW,badgeH,badgeH/2); ctx.stroke();

      // Emoji + Text
      ctx.textAlign='center'; ctx.textBaseline='middle';
      const midY = y + badgeH/2;
      if (medalEmoji) {
        ctx.font=`${Math.round(badgeSz*1.1)}px Arial`;
        ctx.fillStyle='rgba(0,0,0,0.6)';
        ctx.fillText(medalEmoji, cx - platzW/2 - 4, midY);
      }
      ctx.font=`bold ${badgeSz}px Montserrat, Arial, sans-serif`;
      ctx.fillStyle='rgba(0,0,0,0.75)';
      ctx.fillText(platzStr, medalEmoji ? cx + emojiW/2 : cx, midY);
      y += badgeH + Math.round(H*0.012);
    }

    // Wettbewerb + Disziplin unter dem Badge (zentriert, mit Font-Scaling)
    const rechtsText = opts.wettbewerb || opts.zusatz || '';
    if (rechtsText) {
      const maxTW = cardW - cardPad*2;
      const wbSz = Math.round(H*0.016);
      ctx.font=`700 ${wbSz}px Montserrat, Arial, sans-serif`;
      ctx.fillStyle='#003366';
      ctx.textAlign='center'; ctx.textBaseline='top';
      // Font-Scaling
      let sz = wbSz;
      while (sz > 9 && ctx.measureText(rechtsText.toUpperCase()).width > maxTW) {
        sz--; ctx.font=`700 ${sz}px Montserrat, Arial, sans-serif`;
      }
      ctx.fillText(rechtsText.toUpperCase(), cx, y, maxTW);
      y += sz + 4;
      if (opts.wettbewerb && opts.zusatz) {
        ctx.fillStyle='rgba(0,51,102,0.65)'; ctx.font=`600 ${Math.round(sz*0.85)}px Montserrat, Arial, sans-serif`;
        ctx.fillText(opts.zusatz.toUpperCase(), cx, y, maxTW);
      }
    }
  }

  // Ergebnis anzeigen (Wert + Einheit oder mehrzeilige Erfolgs-Liste)
  if (opts.ergebnis) {
    y += Math.round(H*0.012);
    // Trennzeichen: | (neu) oder \n (alt) oder – als Fallback
    const ergRaw = String(opts.ergebnis);
    const ergZeilen = ergRaw.includes(' | ')
      ? ergRaw.split(' | ').filter(z=>z.trim())
      : ergRaw.split('\n').filter(z=>z.trim());
    const istMehrzeilig = ergZeilen.length > 1;
    const ergSz = istMehrzeilig
      ? Math.max(Math.round(H*0.012), Math.min(Math.round(H*0.015), Math.floor((cardH * 0.45) / (ergZeilen.length * 1.4))))
      : Math.round(H*0.018);
    const ergZH = Math.round(ergSz * 1.35);
    const maxErgW = cardW - cardPad*2;

    if (istMehrzeilig) {
      // Mehrzeilige Erfolgs-Liste → zentrale Hilfsfunktion
      ctx.textAlign='left';
      const listX = cardX + cardPad;
      const verfH = cardTop_dyn + cardH - y - Math.round(H*0.03);
      y = zeichneErgebnisListe(ctx, String(opts.ergebnis), listX, y, maxErgW, verfH, ergSz);
    } else {
      // Einzelne Ergebnis-Zeile
      ctx.fillStyle='#1B1C1F'; ctx.font=`700 ${ergSz}px Montserrat, Arial, sans-serif`;
      ctx.textAlign='center'; ctx.textBaseline='top';
      ctx.fillText('⏱ ' + opts.ergebnis, cx, y, maxErgW);
      y += Math.round(H*0.022);
    }
  }

  // Ort anzeigen
  if (opts.ort && !opts.ergebnis) {
    y += Math.round(H*0.075);
    ctx.fillStyle='rgba(0,30,80,0.65)'; ctx.font=`${Math.round(H*0.015)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText('📍 ' + opts.ort, cx, y, cardW-cardPad*2);
  } else if (opts.ort && opts.ergebnis) {
    ctx.fillStyle='rgba(0,30,80,0.65)'; ctx.font=`${Math.round(H*0.015)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText('📍 ' + opts.ort, cx, y, cardW-cardPad*2);
  }
}

// Footer: Schulname + Hashtag
function zeichneSlzbFooterNeu(ctx, W, H, akzent='rot') {
  const bot = Math.round(H*0.042);
  ctx.fillStyle='#fff'; ctx.font=`700 ${Math.round(H*0.021)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', W/2, H-bot-Math.round(H*0.033));
  ctx.fillStyle='#fff'; ctx.font=`900 italic ${Math.round(H*0.033)}px Montserrat, Arial, sans-serif`;
  ctx.fillText('#SLZBerlin', W/2, H-bot);
}

function slzbRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x+r,y); ctx.lineTo(x+w-r,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);
  ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r);
  ctx.quadraticCurveTo(x,y,x+r,y);
  ctx.closePath();
}

function slzbWrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = []; let current = '';
  for (const word of words) {
    const test = current ? current+' '+word : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current); current = word;
    } else { current = test; }
  }
  if (current) lines.push(current);
  return lines;
}

function medailleColor(m) {
  if (!m || m==='keine') return SLZB_COLORS.white;
  const ml = m.toLowerCase();
  if (ml==='gold') return SLZB_COLORS.gold;
  if (ml==='silber') return SLZB_COLORS.silver;
  if (ml==='bronze') return SLZB_COLORS.bronze;
  return SLZB_COLORS.white;
}

function medailleColorDruck(m) {
  if (!m || m==='keine') return SLZB_COLORS.blue;
  const ml = m.toLowerCase();
  if (ml==='gold') return '#B8860B';
  if (ml==='silber') return '#607080';
  if (ml==='bronze') return '#8B4513';
  return SLZB_COLORS.blue;
}

function platzLabel(platz, meldungsart) {
  if (platz===1) return meldungsart==='Teamerfolg' ? 'BUNDESSIEGER' : 'SIEGER';
  if (platz===2) return 'VIZE-BUNDESSIEGER';
  if (platz===3) return 'BRONZE';
  return '';
}

// ── Assets laden ─────────────────────────────────────────────
let _slzbLogo = null;
async function ladeLogo() {
  if (_slzbLogo) return _slzbLogo;
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => { _slzbLogo = img; resolve(img); };
    img.onerror = () => resolve(null);
    img.src = 'slzb-logo.png';
  });
}


// Logo proportional zeichnen
function drawLogo(ctx, x, y, maxH) {
  if (!_slzbLogo) return 0;
  const ratio = _slzbLogo.width / _slzbLogo.height;
  const w = maxH * ratio;
  ctx.drawImage(_slzbLogo, x, y, w, maxH);
  return w;
}


async function ladeBild(url) {
  if (!url) return null;
  // Methode 1: Mit crossOrigin (für Canvas-Nutzung nötig)
  const tryLoad = (withCors) => new Promise(resolve => {
    const img = new Image();
    if (withCors) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url + (withCors ? '' : (url.includes('?') ? '&_nc=1' : '?_nc=1'));
  });

  // Versuche zuerst mit CORS
  let img = await tryLoad(true);
  if (img) return img;

  // Fallback: Bild über fetch als DataURL laden (umgeht CORS, kein Memory-Leak)
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = await res.blob();
    // DataURL statt Blob-URL: dauerhaft gültig, kein Revoke nötig
    const dataUrl = await new Promise((res2, rej) => {
      const reader = new FileReader();
      reader.onload = ev => res2(ev.target.result);
      reader.onerror = rej;
      reader.readAsDataURL(blob);
    });
    return new Promise(resolve => {
      const img2 = new Image();
      img2.onload = () => resolve(img2);
      img2.onerror = () => resolve(null);
      img2.src = dataUrl;
    });
  } catch(e) {
    console.warn('[ladeBild] Fehler:', e.message, url.substring(0,60));
    // Letzter Fallback: ohne CORS (kann nicht in Canvas gezeichnet werden)
    return tryLoad(false);
  }
}

async function ladeMontserrat() {
  if (document.fonts) {
    try {
      await document.fonts.load('bold italic 60px Montserrat');
      await document.fonts.load('bold 60px Montserrat');
    } catch(e) {}
  }
}

// Bildformat ermitteln
function bildFormat(img) {
  if (!img) return 'none';
  const ratio = img.width / img.height;
  if (ratio > 1.4) return 'landscape'; // Querformat
  if (ratio < 0.8) return 'portrait';  // Hochformat
  return 'square';
}

// Bild cover-fit zeichnen (mit optionalem Offset und Zoom für Bildausschnitt)
// offsetX/Y: 0=links/oben, 0.5=mitte, 1=rechts/unten
// zoom: 1.0=normal, >1=hineingezoomt (z.B. 1.5 = 150%)
function drawCover(ctx, img, x, y, w, h, offsetX, offsetY) {
  const ox = typeof offsetX === 'number' ? offsetX : (window._bildOffset?.x ?? 0.5);
  const oy = typeof offsetY === 'number' ? offsetY : (window._bildOffset?.y ?? 0.5);
  const zoom = window._bildZoom ?? 1.0;

  // Basis-Scale: Bild füllt den Bereich vollständig (cover-fit)
  const baseScale = Math.max(w / img.width, h / img.height);
  // Zoom multipliziert den Scale – Bild wird größer, sichtbarer Ausschnitt kleiner
  const scale = baseScale * zoom;

  const sw = img.width * scale;
  const sh = img.height * scale;

  // Offset bestimmt, welcher Teil des (vergrößerten) Bildes sichtbar ist
  const dx = x + (w - sw) * ox;
  const dy = y + (h - sh) * oy;
  ctx.drawImage(img, dx, dy, sw, sh);
}

// ── POSTER-GENERATOR (Social/Bildschirm) ─────────────────────
async function zeichneSLZBPoster(canvasId, e) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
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

  // Datenschutz-Warnung
  if (window._posterDsGesperrt) {
    if (typeof zeigeDatenschutzWarnung === 'function') zeigeDatenschutzWarnung(canvas, ctx);
  }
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
function setzeA3DruckerrandClip(ctx, W, H) { /* nicht mehr verwendet */ }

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
  ctx.font = 'bold 22px Montserrat, Arial, sans-serif';
  ctx.fillStyle = '#E2001A';
  const zeile2 = [sportart.toUpperCase(), datum].filter(Boolean).join('  ·  ');
  ctx.fillText(zeile2, logoEndX, TOP + 50);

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

// ── SOCIAL MEDIA MULTI-FORMAT ─────────────────────────────────
async function zeichneSocialFormat(canvasId, e, format) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  await ladeMontserrat(); await ladeLogo();
  const hauptbild = (e.bilder||[]).find(b=>b.signedUrl) || null;
  const bild = hauptbild ? await ladeBild(hauptbild.signedUrl) : null;
  const fmt = bildFormat(bild);

  // Dimensionen je Format
  const dims = {
    beitrag: [1080, 1080],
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

  // Datenschutz-Warnung
  if (window._posterDsGesperrt) {
    if (typeof zeigeDatenschutzWarnung === 'function') zeigeDatenschutzWarnung(canvas, ctx);
  }
}

// Social Beitrag: Querformat-Bild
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
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum);
  zeichneSlzbKarte(ctx, W, H, { subtitle: sportart, vorname: vorname||null, nachname: nachname||null, titel: nachname?null:titel, platz, medaille, zusatz:e.disziplin||null, wettbewerb:e.wettbewerbText,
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
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum);
  zeichneSlzbKarte(ctx, W, H, {
    subtitle: sportart,
    vorname: vorname||null,
    nachname: nachname||null,
    titel: nachname?null:titel,
    platz, medaille,
    zusatz: e.disziplin||null,
    wettbewerb: e.wettbewerbText,
    ergebnis: e.ergebnisWert ? `${e.ergebnisWert}${e.ergebnisEinheit?' '+e.ergebnisEinheit:''}` : (e.ergebnisText||null),
    ort: e.ort||null
  });
  zeichneSlzbFooterNeu(ctx, W, H);

  // Datenschutz-Warnung
  if (window._posterDsGesperrt) {
    if (typeof zeigeDatenschutzWarnung === 'function') zeigeDatenschutzWarnung(canvas, ctx);
  }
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
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart);
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, sportart, datum);
  zeichneSlzbKarte(ctx, W, H, { subtitle: sportart, vorname: vorname||null, nachname: nachname||null, titel: nachname?null:titel, platz, medaille, zusatz:e.disziplin||null, wettbewerb:e.wettbewerbText,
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
  zeichneSlzbHeader(ctx, W, H, sportart, datum);
  zeichneSlzbKarte(ctx, W, H, { subtitle: sportart, vorname: vorname||null, nachname: nachname||null, titel: (vorname||nachname)?null:titel, platz, medaille, zusatz:e.disziplin||null, wettbewerb:e.wettbewerbText,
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
  zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, 'rot', sportart);
  zeichneSlzbDeko(ctx, W, H);
  // Kein Header bei Story/Reel – Instagram zeigt Profilbild + Titel automatisch
  zeichneSlzbKarte(ctx, W, H, { subtitle: sportart, vorname: vorname||null, nachname: nachname||null, titel: nachname?null:titel, platz, medaille, zusatz:e.disziplin||null, wettbewerb:e.wettbewerbText,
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
  const sportart = e.sportartText || SLZB_DB.getSportart(e.sportartId)?.name || '';
  const platz = e.platzierung || '';
  const medaille = e.medaille && e.medaille!=='keine' ? e.medaille : '';
  const mColor = medailleColorDruck(medaille);
  const titel = (e.titel||'').replace('[SYNTHETISCH] ','').replace('[Aus Artikel] ','');

  // Hintergrund
  ctx.fillStyle='#1B1C1F'; ctx.fillRect(0,0,W,H);

  // Vollbild-Foto
  if (bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip();
    drawCover(ctx, bild, 0, 0, W, H); ctx.restore();
    // Dunkles Overlay unten 40%
    const fadeGrad = ctx.createLinearGradient(0, H*0.55, 0, H);
    fadeGrad.addColorStop(0,'rgba(0,0,0,0)');
    fadeGrad.addColorStop(0.4,'rgba(0,0,30,0.7)');
    fadeGrad.addColorStop(1,'rgba(0,0,30,0.95)');
    ctx.fillStyle=fadeGrad; ctx.fillRect(0, H*0.55, W, H*0.45);
  }

  // Zentraler A3-Header (konsistent mit allen anderen Varianten)
  const HEADER_H_V = zeichneA3Header(ctx, W, e, true); // transparent für Vollbild

  // Glasmorphismus-Karte unten (garantiert lesbarer Text)
  const CARD_PAD = 50;
  const CARD_X = 50;
  const CARD_W = W - 100;
  const FOOTER_H_V = 80; // Groß genug damit Text über Druckerrand (40px) liegt

  // Athletenname + Datum vorbereiten
  const _athV = (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(n=>n&&n!=='–'&&n!=='Athlet'&&n.trim()!=='').join(', ');
  const _datumV = formatDatumZeitraum(e.datum, e.datumBis, true);

  // Kartenhöhe dynamisch berechnen
  const woerter = titel.toUpperCase().split(' ');
  const mid = Math.ceil(woerter.length/2);
  const tSz = 72;
  let cardH = CARD_PAD; // oben
  cardH += 20 + 8; // Sportart
  cardH += tSz + 8; // Titel Z1
  if (woerter.slice(mid).length) cardH += tSz + 8; // Titel Z2
  if (platz) cardH += 66 + 12; // Oval
  if (_athV) cardH += 34 + 6; // Athlet
  if (_datumV) cardH += 22; // Datum
  cardH += CARD_PAD; // unten
  cardH = Math.min(cardH, H - 80 - FOOTER_H_V - 20);

  const CARD_Y = H - FOOTER_H_V - cardH - 10;

  // Glasmorphismus-Hintergrund
  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.fillStyle = '#0a0a1e';
  slzbRoundRect(ctx, CARD_X, CARD_Y, CARD_W, cardH, 16); ctx.fill();
  ctx.globalAlpha = 1;
  // Linker Akzentstreifen
  ctx.fillStyle = '#E2001A';
  slzbRoundRect(ctx, CARD_X, CARD_Y, 5, cardH, [8,0,0,8]); ctx.fill();
  // Dünner weißer Rahmen
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 1;
  slzbRoundRect(ctx, CARD_X, CARD_Y, CARD_W, cardH, 16); ctx.stroke();
  ctx.restore();

  // Text in der Karte
  let y = CARD_Y + CARD_PAD;
  const TX = CARD_X + 30;
  const TW = CARD_W - 60;

  // Sportart
  ctx.fillStyle='#E2001A'; ctx.font='bold 16px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText(sportart.toUpperCase(), TX, y); y+=20;
  if (e.wettbewerbText) {
    ctx.fillStyle='rgba(255,255,255,0.55)'; ctx.font='12px Montserrat, Arial, sans-serif';
    ctx.fillText(e.wettbewerbText.toUpperCase(), TX, y); y+=16;
  }
  y+=8;

  // Titel
  ctx.font=`bold italic ${tSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle='#fff';
  ctx.fillText(woerter.slice(0,mid).join(' '), TX, y, TW); y+=tSz+8;
  if (woerter.slice(mid).length) {
    ctx.fillStyle='#E2001A';
    ctx.fillText(woerter.slice(mid).join(' '), TX, y, TW); y+=tSz+8;
  }

  // Platzierung
  if (platz) {
    y+=4;
    const ovalW=100, ovalH=52, ovalX=TX;
    ctx.fillStyle=mColor; slzbRoundRect(ctx,ovalX,y,ovalW,ovalH,26); ctx.fill();
    ctx.fillStyle='#fff'; ctx.font='bold italic 32px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), ovalX+ovalW/2, y+ovalH/2);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle='#fff'; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(pt, ovalX+ovalW+14, y+10);
    y+=ovalH+12;
  }

  // Athletenname
  if (_athV) {
    ctx.fillStyle='rgba(255,255,255,0.9)'; ctx.font='bold italic 26px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(_athV.toUpperCase(), TX, y, TW); y+=34;
  }

  // Datum
  if (_datumV) {
    ctx.fillStyle='rgba(255,255,255,0.55)'; ctx.font='13px Montserrat, Arial, sans-serif';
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

// Bildschirm Querformat (1920×1080)
// ── QUERFORMAT 16:9 – optimiertes Layout ─────────────────────
// Hilfsfunktion: dynamische Schriftgröße je nach Titellänge
function querTitelFontSize(titel, maxW, ctx) {
  const sizes = [96, 80, 68, 56, 46, 38];
  for (const sz of sizes) {
    ctx.font = `bold italic ${sz}px Montserrat, Arial, sans-serif`;
    const w = ctx.measureText(titel.toUpperCase()).width;
    if (w <= maxW) return sz;
  }
  return 36;
}

// Hilfsfunktion: Textblock-Höhe berechnen (für vertikale Zentrierung)
function querTextblockHoehe(titel, platz, sportart, titelSize) {
  const zeilen = titel.split(' ').length > 3 ? 2 : 1;
  let h = 28 + 16; // Sportart + Linie
  h += zeilen * (titelSize + 12);
  if (platz) h += 70;
  h += 20; // Wettbewerb
  return h;
}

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

// ══════════════════════════════════════════════════════════════
// NEUE LAYOUTS – 4 identifizierte Lücken
// ══════════════════════════════════════════════════════════════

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
    // Kein Teilnehmer: Kurzinfo anzeigen
    if (e.kurzinfo || e.ergebnisText) {
      ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='18px Montserrat, Arial, sans-serif';
      ctx.textAlign='left'; ctx.textBaseline='top';
      const info = e.kurzinfo || e.ergebnisText || '';
      ctx.fillText(info, TX, y, TW);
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
// FEATURE 1: HIGHLIGHTS-KARUSSELL (Monatliche Social-Media-Serie)
// Einzelne Karte 1080×1080 mit Nummerierung (z.B. 1/5)
// ══════════════════════════════════════════════════════════════
async function zeichneHighlightKarte(canvasId, e, nr, gesamt) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1080, H=1080;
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

  // Hintergrund
  if (bild) {
    ctx.fillStyle = SLZB_COLORS.bg; ctx.fillRect(0,0,W,H);
  } else {
    zeichneErsatzbild(ctx, W, H, sportart || '');
    const _gradHL = ctx.createLinearGradient(0, 0, 0, H);
    _gradHL.addColorStop(0,   'rgba(0,0,0,0.15)');
    _gradHL.addColorStop(0.35,'rgba(0,0,0,0.20)');
    _gradHL.addColorStop(0.65,'rgba(115,0,10,0.55)');
    _gradHL.addColorStop(1,   'rgba(180,0,20,0.92)');
    ctx.fillStyle = _gradHL; ctx.fillRect(0, 0, W, H);
  }

  // Bild (obere 60%)
  if (bild) {
    const fotoH = Math.round(H*0.60);
    ctx.save(); ctx.beginPath(); ctx.rect(0,0,W,fotoH); ctx.clip();
    drawCover(ctx, bild, 0, 0, W, fotoH); ctx.restore();
    // Fade
    const fg = ctx.createLinearGradient(0, fotoH*0.60, 0, H);
    fg.addColorStop(0,'rgba(27,28,31,0)'); fg.addColorStop(1,'rgba(27,28,31,1)');
    ctx.fillStyle=fg; ctx.fillRect(0, fotoH*0.60, W, H - fotoH*0.60);
  }

  // Karussell-Nummer oben rechts
  ctx.fillStyle='rgba(226,0,26,0.9)';
  slzbRoundRect(ctx, W-90, 16, 74, 36, 18); ctx.fill();
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 16px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(`${nr} / ${gesamt}`, W-53, 34);

  // Sportart + Datum
  const _datumHL = formatDatumZeitraum(e.datum, e.datumBis);
  ctx.fillStyle=SLZB_COLORS.red; ctx.font='bold 18px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText([sportart, _datumHL].filter(Boolean).join(' · ').toUpperCase(), W/2, 620);

  // Titel
  const tSz = querTitelFontSize(titel, W-80, ctx);
  const woerter = titel.toUpperCase().split(' ');
  const mid = woerter.length>3 ? Math.ceil(woerter.length/2) : woerter.length;
  ctx.font=`bold italic ${tSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.white; ctx.textAlign='center';
  ctx.fillText(woerter.slice(0,mid).join(' '), W/2, 650, W-60);
  if (woerter.slice(mid).length) {
    ctx.fillStyle=SLZB_COLORS.red;
    ctx.fillText(woerter.slice(mid).join(' '), W/2, 650+tSz+8, W-60);
  }

  // Platzierung
  if (platz) {
    const ow=100, oh=50, ox=(W-ow)/2, oy=780;
    ctx.fillStyle=mColor; slzbRoundRect(ctx,ox,oy,ow,oh,25); ctx.fill();
    ctx.fillStyle=SLZB_COLORS.bgDark; ctx.font='bold italic 30px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(String(platz), ox+ow/2, oy+oh/2);
    const pt = platz===1?'1. PLATZ':platz===2?'2. PLATZ':platz===3?'3. PLATZ':`${platz}. PLATZ`;
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 22px Montserrat, Arial, sans-serif';
    ctx.textBaseline='top'; ctx.fillText(pt, W/2, oy+oh+8);
  }

  // Logo + Footer
  drawLogo(ctx, 20, 16, 48);
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 14px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='bottom';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', W/2, H-28);
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect((W-200)/2, H-22, 200, 2);
  ctx.fillStyle=SLZB_COLORS.pinkLight; ctx.font='bold italic 18px Montserrat, Arial, sans-serif';
  ctx.fillText('#SLZBerlin', W/2, H-4);
}

// ══════════════════════════════════════════════════════════════
// FEATURE 2: NACHWUCHSSPORTLER-WAHL (Abstimmungsaufruf)
// 1080×1350 mit 1-3 Kandidaten, blauer Akzent
// ══════════════════════════════════════════════════════════════
async function zeichneNachwuchswahlPoster(canvasId, opts) {
  // opts: { monat, kandidaten: [{name, sportart, bild}], abstimmungslink }
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1080, H=1350;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const kandidaten = (opts.kandidaten||[]).slice(0,3);
  const monat = opts.monat || '';
  const link = opts.abstimmungslink || '';

  // Hintergrund: blau (Personen-Stil)
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#0a0c1a'); grad.addColorStop(0.5,'#0a1535'); grad.addColorStop(1,'#001a66');
  ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);

  // Standard-Header (wie Erfolgsmeldungen)
  const nwSportart = (opts.kandidaten?.[0]?.sportart || 'Nachwuchs').toUpperCase();
  zeichneSlzbHeader(ctx, W, H, nwSportart, monat, 'blau');

  // Titel
  let y = 130;
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold italic 52px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText('JETZT', W/2, y); y+=60;
  ctx.fillStyle='#0B63CE'; ctx.font='bold italic 52px Montserrat, Arial, sans-serif';
  ctx.fillText('ABSTIMMEN!', W/2, y); y+=68;
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 20px Montserrat, Arial, sans-serif';
  const nwTitelText = opts.titelOverride || `Nachwuchssportler/in des Monats ${monat}`;
  ctx.fillText(nwTitelText, W/2, y, W-80); y+=36;
  ctx.fillStyle='#0B63CE'; ctx.fillRect((W-120)/2, y, 120, 3); y+=20;

  // Kandidaten-Fotos
  if (kandidaten.length === 1) {
    // Einzeln zentriert
    const k = kandidaten[0];
    const bild = k.bild ? await ladeBild(k.bild) : null;
    const bW=500, bH=500, bX=(W-bW)/2;
    if (bild) {
      ctx.save(); ctx.beginPath();
      ctx.arc(bX+bW/2, y+bH/2, bW/2, 0, Math.PI*2); ctx.clip();
      drawCover(ctx, bild, bX, y, bW, bH); ctx.restore();
      ctx.strokeStyle='#0B63CE'; ctx.lineWidth=6;
      ctx.beginPath(); ctx.arc(bX+bW/2, y+bH/2, bW/2, 0, Math.PI*2); ctx.stroke();
    } else {
      ctx.fillStyle='rgba(11,99,206,0.2)';
      ctx.beginPath(); ctx.arc(bX+bW/2, y+bH/2, bW/2, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle='#0B63CE'; ctx.font='bold italic 120px Montserrat, Arial, sans-serif';
      ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.fillText((k.name||'?')[0].toUpperCase(), bX+bW/2, y+bH/2);
    }
    y+=bH+20;
    ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 32px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(k.name||'', W/2, y); y+=40;
    ctx.fillStyle='#0B63CE'; ctx.font='bold 18px Montserrat, Arial, sans-serif';
    ctx.fillText((k.sportart||'').toUpperCase(), W/2, y); y+=28;
    // Erfolge anzeigen
    if (k.erfolge?.length) {
      ctx.fillStyle='rgba(255,255,255,0.8)'; ctx.font='16px Montserrat, Arial, sans-serif';
      k.erfolge.slice(0,3).forEach(e => {
        ctx.fillText(e, W/2, y, W-120); y+=24;
      });
    }
  } else {
    // 2-3 Kandidaten nebeneinander
    const bW = kandidaten.length===2 ? 380 : 280;
    const bH = bW;
    const gap = (W - kandidaten.length*bW) / (kandidaten.length+1);
    const bilder = await Promise.all(kandidaten.map(k=>k.bild?ladeBild(k.bild):Promise.resolve(null)));
    kandidaten.forEach((k,i)=>{
      const bX = gap + i*(bW+gap);
      const bild = bilder[i];
      if (bild) {
        ctx.save(); ctx.beginPath();
        ctx.arc(bX+bW/2, y+bH/2, bW/2, 0, Math.PI*2); ctx.clip();
        drawCover(ctx, bild, bX, y, bW, bH); ctx.restore();
      } else {
        ctx.fillStyle='rgba(11,99,206,0.2)';
        ctx.beginPath(); ctx.arc(bX+bW/2, y+bH/2, bW/2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#0B63CE'; ctx.font=`bold italic ${Math.round(bW*0.35)}px Montserrat, Arial, sans-serif`;
        ctx.textAlign='center'; ctx.textBaseline='middle';
        ctx.fillText((k.name||'?')[0].toUpperCase(), bX+bW/2, y+bH/2);
      }
      ctx.strokeStyle='#0B63CE'; ctx.lineWidth=5;
      ctx.beginPath(); ctx.arc(bX+bW/2, y+bH/2, bW/2, 0, Math.PI*2); ctx.stroke();
      ctx.fillStyle=SLZB_COLORS.white; ctx.font=`bold ${Math.round(bW*0.1)}px Montserrat, Arial, sans-serif`;
      ctx.textAlign='center'; ctx.textBaseline='top';
      ctx.fillText(k.name||'', bX+bW/2, y+bH+10, bW+20);
      ctx.fillStyle='#0B63CE'; ctx.font=`bold ${Math.round(bW*0.07)}px Montserrat, Arial, sans-serif`;
      ctx.fillText((k.sportart||'').toUpperCase(), bX+bW/2, y+bH+10+Math.round(bW*0.12), bW+20);
      // Erfolge unter Sportart
      if (k.erfolge?.length) {
        ctx.fillStyle='rgba(255,255,255,0.7)'; ctx.font=`${Math.round(bW*0.055)}px Montserrat, Arial, sans-serif`;
        k.erfolge.slice(0,2).forEach((erf,ei)=>{
          ctx.fillText(erf, bX+bW/2, y+bH+10+Math.round(bW*0.12)+Math.round(bW*0.10)*(ei+1), bW+20);
        });
      }
    });
    y += bH + 80;
  }

  // Abstimmungs-Button
  y = Math.max(y, H-220);
  ctx.fillStyle='#0B63CE'; slzbRoundRect(ctx,(W-400)/2,y,400,70,35); ctx.fill();
  ctx.fillStyle=SLZB_COLORS.white; ctx.font='bold 22px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('👉 Jetzt abstimmen!', W/2, y+35);
  if (link) {
    // Link als lesbarer Text mit Pfeil
    ctx.fillStyle=SLZB_COLORS.gray1; ctx.font='bold 14px Montserrat, Arial, sans-serif';
    ctx.textBaseline='top';
    const linkText = link.length > 40 ? link.substring(0,40)+'...' : link;
    ctx.fillText('🔗 ' + linkText, W/2, y+78, W-80);
  }

  // Standard-Footer (wie Erfolgsmeldungen)
  zeichneSlzbFooterNeu(ctx, W, H, 'blau');
}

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

// ══════════════════════════════════════════════════════════════
// NACHWUCHS-SIEGER-POSTER (Blau, Einzelperson mit Erfolgen)
// ══════════════════════════════════════════════════════════════
async function zeichneNachwuchsSiegerPoster(canvasId, opts) {
  // opts: { name, sport, zeitraum, bildUrl, erfolge[] }
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const W=1080, H=1350;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const bild = opts.bildUrl ? await ladeBild(opts.bildUrl) : null;
  const nameParts = (opts.name||'').trim().split(' ');
  const vorname = nameParts.length>1 ? nameParts.slice(0,-1).join(' ') : opts.name;
  const nachname = nameParts.length>1 ? nameParts[nameParts.length-1] : '';
  const erfolge = (opts.erfolge||[]).slice(0,6);

  // Hintergrund blau
  zeichneSlzbHintergrund(ctx, W, H, bild, 'blau');
  zeichneSlzbDeko(ctx, W, H);
  zeichneSlzbHeader(ctx, W, H, opts.sport||'SLZB', opts.zeitraum||'', 'blau');

  // Glasmorphismus-Karte (etwas höher für Erfolge)
  const cardTop = Math.round(H*0.40);
  const cardX = Math.round(W*0.026);
  const cardW = W - 2*cardX;
  const cardH = H - cardTop - Math.round(H*0.06);
  ctx.fillStyle='rgba(0,0,0,0.50)';
  slzbRoundRect(ctx, cardX, cardTop, cardW, cardH, Math.round(W*0.017)); ctx.fill();
  ctx.strokeStyle='rgba(11,99,206,0.35)'; ctx.lineWidth=2;
  slzbRoundRect(ctx, cardX, cardTop, cardW, cardH, Math.round(W*0.017)); ctx.stroke();

  let y = cardTop + Math.round(H*0.030);
  const cx = W/2;

  // Subtitle
  ctx.fillStyle='#0B63CE'; ctx.font=`800 ${Math.round(H*0.016)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='center'; ctx.textBaseline='top'; ctx.letterSpacing='5px';
  ctx.fillText('NACHWUCHSSPORTLER/IN DES ' + (opts.zeitraum?.match(/^\d{4}$/) ? 'JAHRES' : 'MONATS'), cx, y);
  ctx.letterSpacing='0px'; y+=Math.round(H*0.028);

  // Vorname weiß
  ctx.fillStyle='#fff'; ctx.font=`800 italic ${Math.round(H*0.065)}px Montserrat, Arial, sans-serif`;
  ctx.fillText(vorname.toUpperCase(), cx, y, cardW-40); y+=Math.round(H*0.058);

  // Nachname blau
  if (nachname) {
    ctx.fillStyle='#1a7fff'; ctx.font=`900 italic ${Math.round(H*0.080)}px Montserrat, Arial, sans-serif`;
    ctx.fillText(nachname.toUpperCase(), cx, y, cardW-40); y+=Math.round(H*0.072);
  }

  // Sportart
  ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font=`700 ${Math.round(H*0.018)}px Montserrat, Arial, sans-serif`;
  ctx.letterSpacing='3px';
  ctx.fillText((opts.sport||'').toUpperCase(), cx, y); y+=Math.round(H*0.030);
  ctx.letterSpacing='0px';

  // Trennlinie
  ctx.fillStyle='#0B63CE'; ctx.fillRect(cx-60, y, 120, 2); y+=Math.round(H*0.022);

  // Erfolge-Liste
  if (erfolge.length > 0) {
    ctx.textAlign='left'; ctx.textBaseline='top';
    const listX = cardX + Math.round(W*0.05);
    const listW = cardW - Math.round(W*0.10);
    erfolge.forEach((erf, i) => {
      const rowY = y + i*Math.round(H*0.052);
      // Hintergrund-Zeile
      ctx.fillStyle = i%2===0 ? 'rgba(11,99,206,0.12)' : 'rgba(0,0,0,0.15)';
      slzbRoundRect(ctx, listX-8, rowY-4, listW+16, Math.round(H*0.044), 8); ctx.fill();
      ctx.fillStyle='#fff'; ctx.font=`600 ${Math.round(H*0.022)}px Montserrat, Arial, sans-serif`;
      ctx.fillText(erf, listX, rowY+Math.round(H*0.010), listW);
    });
    y += erfolge.length * Math.round(H*0.052) + Math.round(H*0.010);
  }

  // Zeitraum-Badge
  if (opts.zeitraum) {
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillStyle='rgba(11,99,206,0.25)';
    slzbRoundRect(ctx, cx-100, y, 200, Math.round(H*0.038), Math.round(H*0.019)); ctx.fill();
    ctx.fillStyle='#a0c4ff'; ctx.font=`700 ${Math.round(H*0.018)}px Montserrat, Arial, sans-serif`;
    ctx.fillText(opts.zeitraum, cx, y+Math.round(H*0.010));
  }

  // Footer
  zeichneSlzbFooterNeu(ctx, W, H, 'blau');
}

// ══════════════════════════════════════════════════════════════
// A3-DRUCK-LAYOUT FÜR NICHT-SPORT-POSTER (1587×1123, quer)
// Gemeinsame Funktion für Jubiläum, Schulnachricht, Countdown
// Druckfreundlich: weißer Hintergrund, blauer Header, wenig Farbe
// ══════════════════════════════════════════════════════════════
async function zeichnePosterA3Allgemein(ctx, W, H, bild, karteOpts, akzent='rot', datumStr='') {
  await ladeMontserrat(); await ladeLogo();

  const akzentFarbe = akzent==='blau' ? '#0B63CE' : akzent==='gruen' ? '#00a040' : akzent==='gold' ? '#C9A227' : akzent==='grau' ? '#8A9BB0' : '#E2001A';

  // Weißer Hintergrund (druckfreundlich)
  ctx.fillStyle = '#fff'; ctx.fillRect(0,0,W,H);

  // Blauer Header (SLZB-Standard für Druck)
  ctx.fillStyle = '#003366'; ctx.fillRect(0,0,W,90);
  if (_slzbLogo) {
    const logoH=70, logoW=_slzbLogo.width/(_slzbLogo.height/logoH);
    ctx.drawImage(_slzbLogo, 20, 10, logoW, logoH);
  }
  ctx.fillStyle='#fff'; ctx.font='bold 20px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin', W/2, 45);
  ctx.font='bold italic 18px Montserrat, Arial, sans-serif';
  ctx.textAlign='right'; ctx.fillStyle=akzentFarbe;
  ctx.fillText('#SLZBerlin', W-30, 45);

  // Akzentlinie unter Header
  ctx.fillStyle=akzentFarbe; ctx.fillRect(0, 90, W, 4);

  // Bild (linke Hälfte, wenn vorhanden)
  const FOTO_W = bild ? Math.round(W*0.45) : 0;
  const FOTO_Y = 94;
  const FOTO_H = H - 94 - 60;

  if (bild) {
    ctx.save(); ctx.beginPath(); ctx.rect(0, FOTO_Y, FOTO_W, FOTO_H); ctx.clip();
    drawCover(ctx, bild, 0, FOTO_Y, FOTO_W, FOTO_H); ctx.restore();
    // Trennlinie
    ctx.fillStyle=akzentFarbe; ctx.fillRect(FOTO_W, FOTO_Y, 4, FOTO_H);
  }

  // Textbereich (rechts oder volle Breite)
  const TX = bild ? FOTO_W + 40 : 60;
  const TW = W - TX - 40;
  let y = 130;

  // Subtitle
  if (karteOpts.subtitle) {
    ctx.fillStyle=akzentFarbe; ctx.font=`800 16px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='top'; ctx.letterSpacing='4px';
    ctx.fillText(karteOpts.subtitle.toUpperCase(), TX, y); y+=26;
    ctx.letterSpacing='0px';
    ctx.fillStyle=akzentFarbe; ctx.fillRect(TX, y, 80, 3); y+=14;
  }

  // Vorname (dunkel, groß)
  if (karteOpts.vorname) {
    const vSz = querTitelFontSize(karteOpts.vorname, TW, ctx);
    ctx.fillStyle='#1a1a2e'; ctx.font=`800 italic ${vSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(karteOpts.vorname.toUpperCase(), TX, y, TW); y+=vSz+8;
  }

  // Nachname (akzentfarbe, größer)
  if (karteOpts.nachname) {
    const nSz = Math.round(querTitelFontSize(karteOpts.nachname, TW, ctx)*1.1);
    ctx.fillStyle=akzentFarbe; ctx.font=`900 italic ${nSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(karteOpts.nachname.toUpperCase(), TX, y, TW); y+=nSz+16;
  }

  // Titel (wenn kein Vor/Nachname)
  if (!karteOpts.vorname && !karteOpts.nachname && karteOpts.titel) {
    const tSz = querTitelFontSize(karteOpts.titel, TW, ctx);
    const woerter = karteOpts.titel.toUpperCase().split(' ');
    const mid = woerter.length>3 ? Math.ceil(woerter.length/2) : woerter.length;
    ctx.fillStyle='#1a1a2e'; ctx.font=`800 italic ${tSz}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(woerter.slice(0,mid).join(' '), TX, y, TW); y+=tSz+8;
    ctx.fillStyle=akzentFarbe;
    if (woerter.slice(mid).length) { ctx.fillText(woerter.slice(mid).join(' '), TX, y, TW); y+=tSz+16; }
  }

  // Datum
  if (datumStr) {
    ctx.fillStyle='#444'; ctx.font='bold 16px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    ctx.fillText(datumStr, TX, y); y+=28;
  }

  // Zusatz-Info
  if (karteOpts.zusatz) {
    ctx.fillStyle='#666'; ctx.font='15px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='top';
    // Zeilenumbruch bei langen Texten
    const zeilen = slzbWrapText(ctx, karteOpts.zusatz, TW);
    zeilen.slice(0,3).forEach(z=>{ ctx.fillText(z, TX, y); y+=22; });
  }

  // "Folge uns auf Instagram"-Hinweis (Druck)
  ctx.fillStyle='#666'; ctx.font='11px Montserrat, Arial, sans-serif';
  ctx.textAlign='right'; ctx.textBaseline='middle';
  ctx.fillText('📸 @slzberlin', W-20, H-30);
  // Footer
  ctx.fillStyle='#F0F0F0'; ctx.fillRect(0, H-60, W, 60);
  ctx.fillStyle=akzentFarbe; ctx.fillRect(0, H-60, W, 3);
  ctx.fillStyle='#333'; ctx.font='13px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText('Schul- und Leistungssportzentrum Berlin · #SLZBerlin', W/2-40, H-30);
}

// ══════════════════════════════════════════════════════════════
// QR-CODE GENERATOR (Canvas-basiert, kein externes CDN)
// Erzeugt einen einfachen QR-Code als Canvas-Zeichnung
// Für komplexe URLs wird qrcode.js verwendet (via CDN-Fallback)
// ══════════════════════════════════════════════════════════════

// QR-Code auf Canvas zeichnen (nutzt qrcode-generator wenn verfügbar)
async function zeichneQRCode(ctx, x, y, size, url, hintergrund='#fff', vordergrund='#000') {
  // Versuche qrcode-generator zu laden (falls nicht vorhanden: Fallback-Box)
  if (typeof qrcode === 'undefined') {
    // Fallback: Weißes Quadrat mit URL-Text
    ctx.fillStyle = hintergrund;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = vordergrund;
    ctx.font = `bold ${Math.round(size*0.08)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('QR', x+size/2, y+size/2);
    return;
  }
  try {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const moduleCount = qr.getModuleCount();
    const cellSize = size / moduleCount;
    ctx.fillStyle = hintergrund;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = vordergrund;
    for (let row=0; row<moduleCount; row++) {
      for (let col=0; col<moduleCount; col++) {
        if (qr.isDark(row, col)) {
          ctx.fillRect(
            x + col*cellSize, y + row*cellSize,
            cellSize, cellSize
          );
        }
      }
    }
  } catch(e) {
    // Fallback
    ctx.fillStyle = hintergrund; ctx.fillRect(x,y,size,size);
    ctx.fillStyle = '#888'; ctx.font=`${Math.round(size*0.1)}px Arial`;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText('QR', x+size/2, y+size/2);
  }
}

// QR-Code-Konfiguration für SLZB
const SLZB_QR_URLS = {
  website:   'https://tinyurl.com/slzb-erfolge',
  instagram: 'https://www.instagram.com/slzb_berlin/',
};

// ══════════════════════════════════════════════════════════════
// ERSATZBILD-SYSTEM: Sportart-Gradient + SVG-Silhouette
// Wird verwendet wenn kein Foto hochgeladen wurde
// ══════════════════════════════════════════════════════════════

// Sportart-Farbkonfiguration
const SLZB_SPORT_FARBEN = {
  'Schwimmen':        { grad: ['#0a1a3a','#003366','#0066aa'], akzent: '#00aaff' },
  'Para-Schwimmen':   { grad: ['#0a1a3a','#003366','#0066aa'], akzent: '#00aaff' },
  'Wasserspringen':   { grad: ['#0a2a3a','#004466','#0088aa'], akzent: '#00ccff' },
  'Eishockey':        { grad: ['#0a1a2a','#1a3a5a','#2a5a8a'], akzent: '#88ccff' },
  'Eiskunstlaufen':   { grad: ['#1a0a3a','#3a1a6a','#6a3aaa'], akzent: '#cc88ff' },
  'Eisschnelllauf':   { grad: ['#0a1a3a','#1a3a6a','#3a6aaa'], akzent: '#88aaff' },
  'Leichtathletik':   { grad: ['#3a0a0a','#6a1a0a','#aa3a0a'], akzent: '#ff6600' },
  'Judo':             { grad: ['#1a0a0a','#3a1a0a','#6a2a0a'], akzent: '#cc4400' },
  'Boxen':            { grad: ['#2a0a0a','#5a0a0a','#8a1a0a'], akzent: '#ff2200' },
  'Gewichtheben':     { grad: ['#1a1a0a','#3a3a0a','#6a5a0a'], akzent: '#ccaa00' },
  'Basketball':       { grad: ['#2a1a0a','#5a2a0a','#aa5a0a'], akzent: '#ff8800' },
  'Handball':         { grad: ['#0a2a0a','#1a5a1a','#2a8a2a'], akzent: '#44cc44' },
  'Volleyball':       { grad: ['#0a1a3a','#1a3a6a','#2a5aaa'], akzent: '#4488ff' },
  'Volleyball / Beachvolleyball': { grad: ['#2a1a0a','#5a3a0a','#aa7a0a'], akzent: '#ffaa00' },
  'Bogenschießen':    { grad: ['#0a2a0a','#1a4a1a','#2a6a2a'], akzent: '#44aa44' },
  'Radsport':         { grad: ['#1a2a0a','#3a5a0a','#6a8a0a'], akzent: '#aacc00' },
  'Turnen':           { grad: ['#2a0a2a','#5a0a5a','#8a1a8a'], akzent: '#cc44cc' },
  'Gerätturnen männlich': { grad: ['#2a0a2a','#5a0a5a','#8a1a8a'], akzent: '#cc44cc' },
  'Gerätturnen weiblich': { grad: ['#3a0a2a','#6a0a4a','#aa1a7a'], akzent: '#ff44aa' },
  'Fechten':          { grad: ['#1a1a2a','#2a2a5a','#3a3a8a'], akzent: '#8888ff' },
  'default':          { grad: ['#1B1C1F','#2a2c31','#003366'], akzent: '#E2001A' },
};

// Sportart-Silhouetten (eine pro Sportart, SVG-Path 0-1 normiert)
const SLZB_SPORT_SILHOUETTEN = {
  'schwimmen':       'M 0.15 0.38 C 0.18 0.28 0.28 0.22 0.38 0.26 L 0.52 0.32 L 0.62 0.20 C 0.65 0.14 0.73 0.12 0.78 0.16 C 0.83 0.20 0.83 0.28 0.78 0.32 L 0.68 0.42 L 0.78 0.52 L 0.72 0.58 L 0.60 0.48 L 0.42 0.54 L 0.22 0.60 L 0.08 0.54 L 0.06 0.44 Z',
  'wasserspringen':  'M 0.50 0.05 C 0.50 0.00 0.56 -0.02 0.61 0.01 C 0.66 0.04 0.66 0.11 0.61 0.14 L 0.55 0.22 L 0.80 0.18 L 0.82 0.26 L 0.58 0.34 L 0.52 0.50 L 0.58 0.68 L 0.72 0.82 L 0.64 0.88 L 0.48 0.72 L 0.32 0.88 L 0.24 0.82 L 0.40 0.66 L 0.44 0.48 L 0.36 0.32 L 0.14 0.28 L 0.16 0.20 L 0.44 0.22 Z',
  'eishockey':       'M 0.52 0.06 C 0.52 0.01 0.58 -0.02 0.63 0.01 C 0.68 0.04 0.68 0.11 0.63 0.14 L 0.58 0.24 L 0.72 0.18 L 0.78 0.28 L 0.62 0.36 L 0.58 0.52 L 0.68 0.70 L 0.60 0.74 L 0.50 0.58 L 0.40 0.74 L 0.32 0.70 L 0.42 0.52 L 0.36 0.36 L 0.18 0.42 L 0.12 0.32 L 0.32 0.26 L 0.46 0.24 Z M 0.10 0.44 L 0.20 0.40 L 0.22 0.52 L 0.08 0.58 Z',
  'eiskunstlaufen':  'M 0.50 0.06 C 0.50 0.01 0.56 -0.02 0.61 0.01 C 0.66 0.04 0.66 0.11 0.61 0.14 L 0.55 0.26 L 0.82 0.20 L 0.84 0.30 L 0.58 0.38 L 0.60 0.56 L 0.70 0.74 L 0.62 0.80 L 0.50 0.62 L 0.38 0.80 L 0.30 0.74 L 0.40 0.56 L 0.42 0.38 L 0.16 0.30 L 0.18 0.20 L 0.45 0.26 Z',
  'eisschnelllauf':  'M 0.55 0.08 C 0.55 0.03 0.61 0.00 0.66 0.03 C 0.71 0.06 0.71 0.13 0.66 0.16 L 0.60 0.26 L 0.78 0.20 L 0.82 0.30 L 0.62 0.38 L 0.58 0.52 L 0.72 0.62 L 0.80 0.78 L 0.70 0.82 L 0.56 0.66 L 0.42 0.82 L 0.32 0.78 L 0.44 0.60 L 0.38 0.48 L 0.20 0.52 L 0.14 0.40 L 0.36 0.34 L 0.48 0.24 Z M 0.60 0.38 L 0.88 0.32 L 0.90 0.40 L 0.62 0.46 Z',
  'gewichtheben':    'M 0.50 0.06 C 0.50 0.01 0.56 -0.02 0.61 0.01 C 0.66 0.04 0.66 0.11 0.61 0.14 L 0.55 0.26 L 0.72 0.20 L 0.82 0.28 L 0.82 0.36 L 0.72 0.36 L 0.60 0.40 L 0.60 0.60 L 0.66 0.82 L 0.56 0.86 L 0.50 0.64 L 0.44 0.86 L 0.34 0.82 L 0.40 0.60 L 0.40 0.40 L 0.28 0.36 L 0.18 0.36 L 0.18 0.28 L 0.28 0.20 L 0.45 0.26 Z M 0.06 0.26 L 0.18 0.26 L 0.18 0.40 L 0.06 0.40 Z M 0.82 0.26 L 0.94 0.26 L 0.94 0.40 L 0.82 0.40 Z',
  'handball':        'M 0.45 0.06 C 0.45 0.01 0.51 -0.02 0.56 0.01 C 0.61 0.04 0.61 0.11 0.56 0.14 L 0.50 0.24 L 0.72 0.16 L 0.82 0.26 L 0.68 0.38 L 0.55 0.42 L 0.58 0.60 L 0.64 0.82 L 0.54 0.86 L 0.48 0.64 L 0.36 0.82 L 0.26 0.78 L 0.36 0.58 L 0.32 0.42 L 0.16 0.48 L 0.10 0.36 L 0.28 0.28 L 0.44 0.24 Z M 0.76 0.10 C 0.80 0.06 0.88 0.06 0.90 0.12 C 0.92 0.18 0.88 0.24 0.82 0.22 Z',
  'judo':            'M 0.35 0.06 C 0.35 0.01 0.41 -0.02 0.46 0.01 C 0.51 0.04 0.51 0.11 0.46 0.14 L 0.40 0.24 L 0.58 0.18 L 0.72 0.28 L 0.60 0.40 L 0.44 0.38 L 0.42 0.56 L 0.50 0.76 L 0.40 0.80 L 0.34 0.60 L 0.22 0.76 L 0.12 0.72 L 0.24 0.52 L 0.22 0.36 L 0.08 0.40 L 0.06 0.28 L 0.24 0.22 L 0.38 0.24 Z M 0.62 0.06 C 0.62 0.01 0.68 -0.02 0.73 0.01 C 0.78 0.04 0.78 0.11 0.73 0.14 L 0.68 0.22 L 0.80 0.30 L 0.88 0.18 L 0.94 0.24 L 0.84 0.40 L 0.66 0.32 Z',
  'leichtathletik':  'M 0.55 0.06 C 0.55 0.01 0.61 -0.02 0.66 0.01 C 0.71 0.04 0.71 0.11 0.66 0.14 L 0.60 0.24 L 0.76 0.18 L 0.82 0.28 L 0.64 0.38 L 0.58 0.52 L 0.70 0.68 L 0.62 0.74 L 0.50 0.58 L 0.36 0.74 L 0.28 0.68 L 0.40 0.50 L 0.30 0.36 L 0.14 0.44 L 0.08 0.32 L 0.28 0.26 L 0.46 0.26 Z M 0.68 0.52 L 0.82 0.62 L 0.78 0.72 L 0.62 0.62 Z',
  'radsport':        'M 0.50 0.08 C 0.50 0.03 0.56 0.00 0.61 0.03 C 0.66 0.06 0.66 0.13 0.61 0.16 L 0.55 0.26 L 0.68 0.20 L 0.74 0.30 L 0.60 0.40 L 0.56 0.54 L 0.62 0.54 C 0.74 0.54 0.84 0.64 0.84 0.76 C 0.84 0.88 0.74 0.96 0.62 0.96 C 0.50 0.96 0.40 0.88 0.40 0.76 L 0.44 0.54 L 0.38 0.54 C 0.26 0.54 0.16 0.64 0.16 0.76 C 0.16 0.88 0.26 0.96 0.38 0.96',
  'turnen':          'M 0.50 0.92 C 0.50 0.97 0.44 1.00 0.39 0.97 C 0.34 0.94 0.34 0.87 0.39 0.84 L 0.45 0.74 L 0.20 0.80 L 0.18 0.70 L 0.44 0.62 L 0.48 0.46 L 0.38 0.28 L 0.46 0.24 L 0.50 0.40 L 0.54 0.24 L 0.62 0.28 L 0.52 0.46 L 0.56 0.62 L 0.82 0.70 L 0.80 0.80 L 0.55 0.74 Z',
  'volleyball':      'M 0.45 0.06 C 0.45 0.01 0.51 -0.02 0.56 0.01 C 0.61 0.04 0.61 0.11 0.56 0.14 L 0.50 0.24 L 0.70 0.16 L 0.80 0.26 L 0.66 0.40 L 0.52 0.44 L 0.56 0.62 L 0.62 0.84 L 0.52 0.88 L 0.46 0.66 L 0.34 0.84 L 0.24 0.80 L 0.34 0.60 L 0.30 0.44 L 0.14 0.50 L 0.08 0.38 L 0.28 0.28 L 0.44 0.24 Z M 0.72 0.04 C 0.78 0.00 0.86 0.02 0.88 0.08 C 0.90 0.14 0.86 0.20 0.80 0.18 Z',
  'fussball':        'M 0.48 0.06 C 0.48 0.01 0.54 -0.02 0.59 0.01 C 0.64 0.04 0.64 0.11 0.59 0.14 L 0.53 0.24 L 0.70 0.18 L 0.78 0.28 L 0.62 0.40 L 0.56 0.54 L 0.68 0.70 L 0.60 0.76 L 0.48 0.60 L 0.34 0.76 L 0.26 0.70 L 0.38 0.52 L 0.32 0.38 L 0.14 0.44 L 0.08 0.32 L 0.28 0.26 L 0.46 0.24 Z M 0.68 0.72 L 0.84 0.60 L 0.90 0.68 L 0.74 0.82 Z',
  'bogenschiessen':  'M 0.30 0.45 L 0.08 0.42 L 0.08 0.38 L 0.30 0.35 L 0.55 0.24 L 0.60 0.08 C 0.62 0.03 0.68 0.01 0.72 0.04 C 0.76 0.07 0.76 0.14 0.72 0.17 L 0.65 0.30 L 0.55 0.40 L 0.55 0.60 L 0.65 0.80 L 0.55 0.85 L 0.45 0.65 L 0.35 0.85 L 0.25 0.80 L 0.35 0.60 Z',
  'boxen':           'M 0.42 0.06 C 0.42 0.01 0.48 -0.02 0.53 0.01 C 0.58 0.04 0.58 0.11 0.53 0.14 L 0.47 0.24 L 0.62 0.18 L 0.72 0.28 L 0.58 0.40 L 0.52 0.54 L 0.60 0.72 L 0.52 0.78 L 0.44 0.60 L 0.32 0.76 L 0.22 0.72 L 0.34 0.52 L 0.28 0.38 L 0.12 0.44 L 0.06 0.32 L 0.26 0.26 L 0.42 0.24 Z M 0.72 0.22 C 0.80 0.16 0.90 0.18 0.92 0.26 C 0.94 0.34 0.88 0.40 0.80 0.38 Z',
  'fechten':         'M 0.35 0.06 C 0.35 0.01 0.41 -0.02 0.46 0.01 C 0.51 0.04 0.51 0.11 0.46 0.14 L 0.40 0.22 L 0.56 0.16 L 0.66 0.26 L 0.52 0.38 L 0.44 0.50 L 0.52 0.66 L 0.44 0.72 L 0.36 0.56 L 0.24 0.72 L 0.14 0.68 L 0.26 0.50 L 0.22 0.36 L 0.06 0.42 L 0.02 0.30 L 0.22 0.24 L 0.38 0.22 Z M 0.66 0.20 L 0.96 0.14 L 0.96 0.18 L 0.66 0.26 Z',
  'basketball':      'M 0.42 0.06 C 0.42 0.01 0.48 -0.02 0.53 0.01 C 0.58 0.04 0.58 0.11 0.53 0.14 L 0.47 0.22 L 0.68 0.14 L 0.78 0.24 L 0.64 0.38 L 0.50 0.42 L 0.54 0.60 L 0.60 0.82 L 0.50 0.86 L 0.44 0.64 L 0.32 0.82 L 0.22 0.78 L 0.32 0.58 L 0.28 0.42 L 0.12 0.48 L 0.06 0.36 L 0.26 0.28 L 0.42 0.22 Z M 0.78 0.18 C 0.84 0.12 0.92 0.12 0.94 0.18 C 0.96 0.24 0.92 0.30 0.86 0.28 Z',
  'para_schwimmen':  'M 0.15 0.38 C 0.18 0.28 0.28 0.22 0.38 0.26 L 0.52 0.32 L 0.62 0.20 C 0.65 0.14 0.73 0.12 0.78 0.16 C 0.83 0.20 0.83 0.28 0.78 0.32 L 0.68 0.42 L 0.78 0.52 L 0.72 0.58 L 0.60 0.48 L 0.42 0.54 L 0.22 0.60 L 0.08 0.54 L 0.06 0.44 Z M 0.08 0.54 L 0.02 0.66 L 0.10 0.70 L 0.16 0.58 Z',
  'geraetturnen_m':  'M 0.50 0.92 C 0.50 0.97 0.44 1.00 0.39 0.97 C 0.34 0.94 0.34 0.87 0.39 0.84 L 0.45 0.74 L 0.20 0.80 L 0.18 0.70 L 0.44 0.62 L 0.48 0.46 L 0.38 0.28 L 0.46 0.24 L 0.50 0.40 L 0.54 0.24 L 0.62 0.28 L 0.52 0.46 L 0.56 0.62 L 0.82 0.70 L 0.80 0.80 L 0.55 0.74 Z',
  'geraetturnen_w':  'M 0.50 0.06 C 0.50 0.01 0.56 -0.02 0.61 0.01 C 0.66 0.04 0.66 0.11 0.61 0.14 L 0.55 0.24 L 0.75 0.16 L 0.80 0.26 L 0.60 0.36 L 0.62 0.54 L 0.74 0.70 L 0.66 0.76 L 0.52 0.60 L 0.38 0.76 L 0.30 0.70 L 0.42 0.54 L 0.40 0.36 L 0.20 0.26 L 0.25 0.16 L 0.45 0.24 Z',
  'lauf':            'M 0.55 0.06 C 0.55 0.01 0.61 -0.02 0.66 0.01 C 0.71 0.04 0.71 0.11 0.66 0.14 L 0.60 0.24 L 0.76 0.18 L 0.82 0.28 L 0.64 0.38 L 0.58 0.52 L 0.70 0.68 L 0.62 0.74 L 0.50 0.58 L 0.36 0.74 L 0.28 0.68 L 0.40 0.50 L 0.30 0.36 L 0.14 0.44 L 0.08 0.32 L 0.28 0.26 L 0.46 0.26 Z',
};

// Direkte Sportart → Silhouetten-Key Zuordnung
const SLZB_SPORT_KATEGORIE = {
  'Schwimmen':                    'schwimmen',
  'Para-Schwimmen':               'para_schwimmen',
  'Wasserspringen':               'wasserspringen',
  'Eishockey':                    'eishockey',
  'Eiskunstlaufen':               'eiskunstlaufen',
  'Eisschnelllauf':               'eisschnelllauf',
  'Leichtathletik':               'leichtathletik',
  'Judo':                         'judo',
  'Boxen':                        'boxen',
  'Fechten':                      'fechten',
  'Gewichtheben':                 'gewichtheben',
  'Basketball':                   'basketball',
  'Handball':                     'handball',
  'Volleyball':                   'volleyball',
  'Volleyball / Beachvolleyball': 'volleyball',
  'Bogenschießen':                'bogenschiessen',
  'Radsport':                     'radsport',
  'Turnen':                       'turnen',
  'Gerätturnen männlich':         'geraetturnen_m',
  'Gerätturnen weiblich':         'geraetturnen_w',
  'Fußball':                      'fussball',
};

// Ersatzbild-Modus: 'neutral' (Option A) oder 'farbig' (Option B)
// Umschaltbar über SLZB_ERSATZBILD_MODUS
let SLZB_ERSATZBILD_MODUS = 'neutral'; // Standard: neutral

// Hauptfunktion: Ersatzbild zeichnen
function zeichneErsatzbild(ctx, W, H, sportartName) {
  const config = SLZB_SPORT_FARBEN[sportartName] || SLZB_SPORT_FARBEN['default'];
  const kategorie = SLZB_SPORT_KATEGORIE[sportartName] || 'lauf';
  const silhouette = SLZB_SPORT_SILHOUETTEN[kategorie] || SLZB_SPORT_SILHOUETTEN['lauf'];

  if (SLZB_ERSATZBILD_MODUS === 'farbig') {
    // ── Option B: Sportart-Gradient + farbige Silhouette ──────
    const grad = ctx.createLinearGradient(0, 0, W*0.3, H);
    grad.addColorStop(0, config.grad[0]);
    grad.addColorStop(0.5, config.grad[1]);
    grad.addColorStop(1, config.grad[2]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

    // Dezente Kreise
    ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = config.akzent;
    ctx.beginPath(); ctx.arc(W*0.85, H*0.15, W*0.35, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(W*0.1, H*0.8, W*0.25, 0, Math.PI*2); ctx.fill();
    ctx.restore();

    // Silhouette in Sportart-Akzentfarbe
    _zeichneSilhouette(ctx, W, H, silhouette, config.akzent, 0.22);

  } else {
    // ── Option A: Neutraler Hintergrund + farbige Silhouette ──
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0a0c1a');
    grad.addColorStop(0.5, '#111318');
    grad.addColorStop(1, '#1B1C1F');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

    // Dezente Kreise (neutral)
    ctx.save(); ctx.globalAlpha = 0.04; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(W*0.85, H*0.15, W*0.35, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(W*0.1, H*0.8, W*0.25, 0, Math.PI*2); ctx.fill();
    ctx.restore();

    // Silhouette in Sportart-Akzentfarbe (tritt stärker hervor auf neutralem BG)
    _zeichneSilhouette(ctx, W, H, silhouette, config.akzent, 0.28);
  }

  // Sportart-Wasserzeichen (beide Modi)
  ctx.save(); ctx.globalAlpha = 0.05; ctx.fillStyle = '#ffffff';
  ctx.font = `bold italic ${Math.round(W*0.12)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(sportartName.toUpperCase(), W/2, H*0.5);
  ctx.restore();
}

// Silhouette zeichnen (intern)
function _zeichneSilhouette(ctx, W, H, silhouette, farbe, alpha) {
  const silH = H * 0.55;
  const silW = silH * 0.8;
  const silX = (W - silW) / 2;
  const silY = H * 0.18;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = farbe;
  ctx.translate(silX, silY);
  ctx.scale(silW, silH);
  try {
    const p = new Path2D(silhouette);
    ctx.fill(p);
  } catch(e) {
    ctx.beginPath(); ctx.arc(0.5, 0.4, 0.3, 0, Math.PI*2); ctx.fill();
  }
  ctx.restore();
}

// Integration in zeichneSlzbHintergrund: Ersatzbild wenn kein Foto
const _origZeichneSlzbHintergrund = zeichneSlzbHintergrund;
// Überschreibe nicht – stattdessen neue Funktion für Poster-Layouts

// ── Datum/Zeitraum formatieren ────────────────────────────────
// Gibt "15.11.2026" oder "15.–20.11.2026" zurück
function formatDatumZeitraum(datumVon, datumBis, lang=false) {
  if (!datumVon) return '';
  const opts = lang
    ? {day:'2-digit', month:'long', year:'numeric'}
    : {day:'2-digit', month:'2-digit', year:'numeric'};
  const von = new Date(datumVon);
  if (!datumBis || datumBis === datumVon) {
    return von.toLocaleDateString('de-DE', opts);
  }
  const bis = new Date(datumBis);
  // Gleiches Jahr + Monat: "15.–20.11.2026"
  if (von.getFullYear() === bis.getFullYear() && von.getMonth() === bis.getMonth()) {
    return `${von.getDate().toString().padStart(2,'0')}.–${bis.toLocaleDateString('de-DE', opts)}`;
  }
  // Gleiches Jahr, verschiedene Monate: "28.11.–03.12.2026"
  if (von.getFullYear() === bis.getFullYear()) {
    const vonStr = von.toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit'});
    return `${vonStr}–${bis.toLocaleDateString('de-DE', opts)}`;
  }
  // Verschiedene Jahre: "28.12.2026–03.01.2027"
  return `${von.toLocaleDateString('de-DE', opts)}–${bis.toLocaleDateString('de-DE', opts)}`;
}

function zeichneSlzbHintergrundMitFallback(ctx, W, H, bild, akzent, sportartName) {
  if (bild) {
    zeichneSlzbHintergrund(ctx, W, H, bild, akzent);
  } else {
    // Kein Bild: Sportart-Gradient + Silhouette
    // Reihenfolge: 1. Hintergrund, 2. Silhouette, 3. Fade (Fade muss oben liegen!)
    zeichneErsatzbild(ctx, W, H, sportartName || '');
    // Fade NACH der Silhouette zeichnen – immer rot (SLZB-Sporterfolg-Stil)
    const grad4 = ctx.createLinearGradient(0, 0, 0, H);
    grad4.addColorStop(0,   'rgba(0,0,0,0.15)');
    grad4.addColorStop(0.35,'rgba(0,0,0,0.20)');
    grad4.addColorStop(0.65,'rgba(115,0,10,0.55)');
    grad4.addColorStop(1,   'rgba(180,0,20,0.92)');
    ctx.fillStyle = grad4; ctx.fillRect(0, 0, W, H);
  }
}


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
  const erfolgTextP = (opts.erfolge||[]).length > 0
    ? (opts.erfolge||[]).join(' | ')
    : null;

  // Ort + Veranstaltung kombinieren
  const wettbewerbMitOrt = opts.ort
    ? `${opts.veranstaltung || ''} · ${opts.ort}`.trim().replace(/^·\s*/, '')
    : (opts.veranstaltung || null);

  zeichneSlzbKarte(ctx, W, H, {
    subtitle: opts.kader || opts.sportart || '',
    vorname: opts.vorname || '',
    nachname: opts.nachname || '',
    titel: (!opts.vorname && !opts.nachname) ? opts.name : null,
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

