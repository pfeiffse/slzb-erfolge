// ============================================================
// SLZB-Erfolge v3 - Wochenvorschau
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function wvAusgeblendetZuruecksetzen() {
  localStorage.removeItem('slzb_wv_ausgeblendet');
  toast('Alle Termine wieder eingeblendet', 'success');
  document.querySelector('.modal-overlay')?.remove();
}

async function zeigeWochenvorschau(wochen = 1) {
  const _eigene = await ladeKalenderEintraege();
  const alleTermine = [...((typeof SLZB_TERMINE !== 'undefined') ? SLZB_TERMINE : []), ..._eigene];
  const jetzt = new Date(); jetzt.setHours(0,0,0,0);

  // Zeitraum: ab HEUTE bis Ende der gewählten Wochen-Anzahl
  const heute = new Date(jetzt); heute.setHours(0,0,0,0);
  const tag = jetzt.getDay(); // 0=So, 1=Mo...
  const diffMo = tag === 0 ? -6 : 1 - tag;
  const montag = new Date(jetzt); montag.setDate(jetzt.getDate() + diffMo); montag.setHours(0,0,0,0);
  // Sonntag = Ende der letzten gewählten Woche
  const sonntag = new Date(montag); sonntag.setDate(montag.getDate() + (wochen * 7) - 1); sonntag.setHours(23,59,59,999);

  const monatNamen = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
  const tagNamen = ['So','Mo','Di','Mi','Do','Fr','Sa'];

  // Ausgeblendete Termine (vom Nutzer deaktiviert, gespeichert in localStorage)
  const ausgeblendetIds = new Set(JSON.parse(localStorage.getItem('slzb_wv_ausgeblendet') || '[]'));

  const wocheTermine = alleTermine.filter(t => {
    if (!t.datum) return false;
    // Datum normalisieren: YYYY-MM-DD → Date ohne Zeitzone-Probleme
    const parts = t.datum.split('-');
    const d = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
    d.setHours(0,0,0,0);
    // Ab heute (nicht ab Montag) bis Sonntag
    return d >= heute && d <= sonntag;
  }).sort((a,b) => (a.datum||'').localeCompare(b.datum||''));

  const prioFarbe = (p) => p===1?'#E2001A':p===2?'#E07000':p===3?'#0B63CE':'#666';
  const prioLabel = (p) => p===1?'🏆 Meisterschaft':p===2?'⚡ Wettkampf':p===3?'📋 Lehrgang':'📅 Regulär';

  const wocheLabel = `${montag.getDate()}. ${monatNamen[montag.getMonth()]} – ${sonntag.getDate()}. ${monatNamen[sonntag.getMonth()]} ${sonntag.getFullYear()}`;
  const wocheLabelHeute = heute > montag
    ? `${heute.getDate()}. ${monatNamen[heute.getMonth()]} – ${sonntag.getDate()}. ${monatNamen[sonntag.getMonth()]} ${sonntag.getFullYear()}`
    : wocheLabel;
  const zeitraumLabel = wochen > 1 ? `${wochen}-Wochen-Vorschau` : 'Wochenvorschau';

  // Gruppiere nach Tag
  const nachTag = {};
  wocheTermine.forEach(t => {
    const d = new Date(t.datum);
    const key = t.datum;
    if (!nachTag[key]) nachTag[key] = { datum: d, termine: [] };
    nachTag[key].termine.push(t);
  });

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>📅 ${esc(zeitraumLabel)} – ${esc(wocheLabelHeute)}</h3>
      <button class="btn btn-ghost btn-sm close-x">✕</button>
    </div>
    <div class="modal-body">
      ${wocheTermine.length === 0
        ? `<div class="alert alert-success"><span class="alert-icon">✅</span>
            <span>Diese Woche stehen keine Veranstaltungen an.</span></div>`
        : `<div class="alert alert-info mb-3">
            <span class="alert-icon">📅</span>
            <span><strong>${wocheTermine.length} Veranstaltung(en)</strong> diese Woche
              ${ausgeblendetIds.size > 0 ? `<span style="color:#888;font-size:.8rem"> · ${ausgeblendetIds.size} ausgeblendet</span>` : ''}
            </span>
          </div>
          ${Object.entries(nachTag).map(([key, {datum, termine}]) => `
            <div class="card mb-3">
              <div class="card-header" style="background:rgba(0,51,102,0.08)">
                <h3 style="margin:0;font-size:1rem">
                  <span style="color:#003366;font-weight:800">${tagNamen[datum.getDay()]}, ${datum.getDate()}. ${monatNamen[datum.getMonth()]}</span>
                  <span class="badge badge-info ml-2">${termine.length}</span>
                </h3>
              </div>
              <div class="table-wrap"><table>
                <thead><tr>
                  <th>Sportart</th><th>Veranstaltung</th><th>Ort</th><th>Klasse</th><th>Priorität</th><th></th>
                </tr></thead>
                <tbody>${termine.map(t => `<tr>
                  <td class=\"text-sm\" style=\"border-left:3px solid ${typeof sportartFarbe==='function'?sportartFarbe(t.sportart):'#003366'};padding-left:8px\">${esc(t.sportart)}</td>\

                  <td><strong>${esc(t.veranstaltung)}</strong></td>
                  <td class="text-sm text-muted">
                    ${typeof ortZuFlagge === 'function' && (t.land||t.ort) ? `<span class="flagge-inline">${ortZuFlagge(t.land||t.ort)||''}</span>` : ''}${esc(t.ort||'–')}
                    ${t.link ? `<a href="${esc(t.link)}" target="_blank" style="margin-left:6px;font-size:.7rem;color:var(--slzb-primary)" title="Veranstaltungsseite">🔗</a>` : ''}
                  </td>
                  <td class="text-sm text-muted">${esc(t.klasse||'–')}</td>
                  <td><span style="color:${prioFarbe(t.prioritaet)};font-size:.75rem;font-weight:700">${prioLabel(t.prioritaet)}</span></td>
                  <td><button class="btn btn-ghost btn-sm" style="font-size:.7rem;padding:2px 8px"
                    onclick="kalenderCountdown(${JSON.stringify(t).replace(/"/g,'&quot;')})">⏳</button></td>
                </tr>`).join('')}
                </tbody>
              </table></div>
            </div>`).join('')}`}
    </div>
    <div class="modal-footer" style="display:flex;gap:8px;flex-wrap:wrap">
      <button class="btn btn-ghost close-btn">Schließen</button>
      ${ausgeblendetIds.size > 0 ? `<button class="btn btn-ghost btn-sm" onclick="wvAusgeblendetZuruecksetzen()" style="color:#888;font-size:.8rem">↺ Alle einblenden</button>` : ''}
      <div style="display:flex;gap:4px;align-items:center">
        <span style="font-size:.75rem;color:#888">Zeitraum:</span>
        <button class="btn btn-ghost btn-sm ${wochen===1?'active':''}" onclick="document.querySelector('.modal-overlay')?.remove();zeigeWochenvorschau(1)" style="font-size:.75rem;padding:3px 8px">1W</button>
        <button class="btn btn-ghost btn-sm ${wochen===2?'active':''}" onclick="document.querySelector('.modal-overlay')?.remove();zeigeWochenvorschau(2)" style="font-size:.75rem;padding:3px 8px">2W</button>
        <button class="btn btn-ghost btn-sm ${wochen===4?'active':''}" onclick="document.querySelector('.modal-overlay')?.remove();zeigeWochenvorschau(4)" style="font-size:.75rem;padding:3px 8px">4W</button>
      </div>
      <button class="btn btn-outline" onclick="wochenvorschauPoster()">🖼️ Poster (1:1)</button>
      <button class="btn btn-outline" onclick="wochenvorschauStories()">📱 Instagram Stories</button>
      <button class="btn btn-primary" onclick="navigateTo('kalender');document.querySelector('.modal-overlay')?.remove()">📅 Zum Kalender</button>
    </div>`;

  modal.querySelector('.close-x').onclick = ()=>overlay.remove();
  modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
  overlay.appendChild(modal);
  overlay.addEventListener('click', ev=>{ if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);

  // Wochentermine für Poster merken
  window._wocheTermine = wocheTermine;
  window._wocheLabel = wocheLabel;
}

// Wochenvorschau als Poster exportieren (1080×1350)
async function wochenvorschauPoster() {
  // Eigene Einträge nachladen und mit window._wocheTermine zusammenführen
  const _eigene = await ladeKalenderEintraege();
  const _statisch = window._wocheTermine || [];
  // Eigene Einträge die in dieser Woche liegen hinzufügen
  const _wocheLabel = window._wocheLabel || '';
  // Woche aus Label extrahieren oder neu berechnen
  const jetzt2 = new Date(); jetzt2.setHours(0,0,0,0);
  const tag2 = jetzt2.getDay();
  const diffMo2 = tag2 === 0 ? -6 : 1 - tag2;
  const montag2 = new Date(jetzt2); montag2.setDate(jetzt2.getDate() + diffMo2);
  const sonntag2 = new Date(montag2); sonntag2.setDate(montag2.getDate() + 6);
  const heute2 = new Date(jetzt2); heute2.setHours(0,0,0,0);
  const eigeneWoche = _eigene.filter(t => {
    if (!t.datum) return false;
    const parts = t.datum.split('-');
    const d = new Date(parseInt(parts[0]), parseInt(parts[1])-1, parseInt(parts[2]));
    d.setHours(0,0,0,0);
    // Ab heute (nicht ab Montag)
    return d >= heute2 && d <= sonntag2;
  });
  // Zusammenführen und Duplikate vermeiden
  const vorhandeneIds = new Set(_statisch.map(t => t._id).filter(Boolean));
  const neueEigene = eigeneWoche.filter(t => !vorhandeneIds.has(t._id));
  const alleTermineWoche = [..._statisch, ...neueEigene].sort((a,b) => (a.datum||'').localeCompare(b.datum||''));
  // Ausgeblendete Termine herausfiltern
  const ausgeblendetPoster = new Set(JSON.parse(localStorage.getItem('slzb_wv_ausgeblendet') || '[]'));
  const termine = alleTermineWoche.filter(t => {
    const termId = (t._id || t.veranstaltung + t.datum).replace(/[^a-z0-9]/gi, '_');
    return !ausgeblendetPoster.has(termId);
  });
  const wocheLabel = _wocheLabel;
  if (!termine.length) { toast('Keine sichtbaren Termine diese Woche','warning'); return; }

  // Canvas erstellen
  const canvas = document.createElement('canvas');
  canvas.width=1080; canvas.height=1350;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const W=1080, H=1350;
  const monatNamen = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  const tagNamen = ['So','Mo','Di','Mi','Do','Fr','Sa'];

  // Hintergrund mit rotem Fade unten
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#0a0c1a');
  grad.addColorStop(0.55,'#1B1C1F');
  grad.addColorStop(0.78,'rgba(80,0,10,0.85)');
  grad.addColorStop(1,'rgba(140,0,20,0.97)');
  ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);

  // Deko
  zeichneSlzbDeko(ctx, W, H);

  // Header
  drawLogo(ctx, 40, 24, 55);
  ctx.fillStyle='#E2001A'; ctx.fillRect(120, 32, 2, 44);
  ctx.fillStyle='#fff'; ctx.font='bold 16px Montserrat, Arial, sans-serif';
  ctx.textAlign='left'; ctx.textBaseline='top';
  ctx.fillText('WOCHENVORSCHAU', 130, 30);
  ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font='12px Montserrat, Arial, sans-serif';
  ctx.fillText(wocheLabel.toUpperCase(), 130, 52);

  // Titel
  ctx.fillStyle='#E2001A'; ctx.font='bold italic 48px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='top';
  ctx.fillText('DIESE WOCHE', W/2, 110);
  ctx.fillStyle='#fff'; ctx.font='bold italic 36px Montserrat, Arial, sans-serif';
  ctx.fillText('BEI UNS', W/2, 166);
  ctx.fillStyle='#E2001A'; ctx.fillRect((W-120)/2, 212, 120, 3);

  // Termine-Liste
  let y = 240;
  // Dynamische Zeilenhöhe: bei vielen Terminen kleiner
  const anzahlTermine = termine.length;
  const ROW_H = anzahlTermine > 12 ? 52 : anzahlTermine > 8 ? 62 : 72;
  const PAD = 40;
  const prioFarbe = (p) => p===1?'#E2001A':p===2?'#E07000':p===3?'#0B63CE':'#555';

  // Gruppiere nach Tag
  const nachTag = {};
  termine.forEach(t => {
    if (!nachTag[t.datum]) nachTag[t.datum] = [];
    nachTag[t.datum].push(t);
  });

  Object.entries(nachTag).forEach(([datum, tage]) => {
    const d = new Date(datum);
    const tagLabel = `${tagNamen[d.getDay()]}, ${d.getDate()}. ${monatNamen[d.getMonth()]}`;

    // Tag-Header
    if (y + 30 > H - 100) return;
    ctx.fillStyle='rgba(226,0,26,0.15)';
    ctx.fillRect(PAD, y, W-2*PAD, 28);
    ctx.fillStyle='#E2001A'; ctx.font='bold 13px Montserrat, Arial, sans-serif';
    ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.letterSpacing='2px';
    ctx.fillText(tagLabel.toUpperCase(), PAD+10, y+14);
    ctx.letterSpacing='0px';
    y += 32;

    tage.forEach(t => {
      if (y + ROW_H > H - 100) return;
      // Zeilen-Hintergrund
      ctx.fillStyle='rgba(255,255,255,0.04)';
      ctx.fillRect(PAD, y, W-2*PAD, ROW_H-4);
      // Prioritäts-Akzent
      ctx.fillStyle=prioFarbe(t.prioritaet);
      ctx.fillRect(PAD, y, 3, ROW_H-4);
      // Schriftgrößen und Positionen relativ zu ROW_H
      const sportSz = Math.max(9, Math.round(ROW_H * 0.18));
      const veranstSz = Math.max(11, Math.round(ROW_H * 0.26));
      const infoSz = Math.max(9, Math.round(ROW_H * 0.18));
      const y1 = y + Math.round(ROW_H * 0.12);  // Sportart
      const y2 = y + Math.round(ROW_H * 0.38);  // Veranstaltung
      const y3 = y + Math.round(ROW_H * 0.68);  // Info
      // Sportart
      ctx.fillStyle=prioFarbe(t.prioritaet); ctx.font=`bold ${sportSz}px Montserrat, Arial, sans-serif`;
      ctx.textAlign='left'; ctx.textBaseline='top';
      ctx.fillText(t.sportart.toUpperCase(), PAD+14, y1);
      // Veranstaltung (mit Zeitraum wenn mehrtägig)
      const zeitraum = t.datumBis && t.datumBis !== t.datum
        ? formatDatumZeitraum(t.datum, t.datumBis) : null;
      const veranstText = zeitraum
        ? `${t.veranstaltung} (${zeitraum})`
        : t.veranstaltung;
      ctx.fillStyle='#fff'; ctx.font=`bold ${veranstSz}px Montserrat, Arial, sans-serif`;
      ctx.fillText(veranstText, PAD+14, y2, W-2*PAD-80);
      // Ort + Klasse
      const info = [t.ort, t.klasse].filter(Boolean).join(' · ');
      if (info && ROW_H >= 60) {
        ctx.fillStyle='rgba(255,255,255,0.5)'; ctx.font=`${infoSz}px Montserrat, Arial, sans-serif`;
        ctx.fillText(info, PAD+14, y3, W-2*PAD-80);
      }
      y += ROW_H;
    });
    y += 8;
  });

  // Footer
  zeichneSlzbFooterNeu(ctx, W, H);

  // Download
  const a = document.createElement('a');
  a.download = `SLZB_Wochenvorschau_${wocheLabel.replace(/[^a-zA-Z0-9]/g,'-')}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
  toast('Wochenvorschau-Poster heruntergeladen!', 'success');
}

// ══════════════════════════════════════════════════════════════
// WOCHENVORSCHAU – INSTAGRAM STORY EXPORT (1080×1920)
// Eine Story pro Wochentag mit Terminen
// ══════════════════════════════════════════════════════════════
async function wochenvorschauStories() {
  const termine = window._wocheTermine || [];
  const wocheLabel = window._wocheLabel || '';
  if (!termine.length) { toast('Keine Termine diese Woche', 'warning'); return; }

  await ladeMontserrat(); await ladeLogo();

  const monatNamen = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  const tagNamen = ['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
  const tagKurz = ['So','Mo','Di','Mi','Do','Fr','Sa'];

  // Gruppiere nach Tag
  const nachTag = {};
  termine.forEach(t => {
    if (!nachTag[t.datum]) nachTag[t.datum] = [];
    nachTag[t.datum].push(t);
  });

  const prioFarbe = (p) => p===1?'#E2001A':p===2?'#E07000':p===3?'#0B63CE':'#888';
  const prioIcon = (p) => p===1?'🏆':p===2?'⚡':p===3?'📋':'📅';

  let storyNr = 0;
  const gesamt = Object.keys(nachTag).length + 1; // +1 für Titelkarte

  // ── Story 0: Titelkarte ──────────────────────────────────────
  await exportStoryKarte(async (ctx, W, H) => {
    // Hintergrund
    const grad = ctx.createLinearGradient(0,0,0,H);
    grad.addColorStop(0,'#0a0c1a'); grad.addColorStop(1,'#1B1C1F');
    ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
    zeichneSlzbDeko(ctx, W, H);

    // Deko-Kreis
    ctx.save(); ctx.globalAlpha=0.08; ctx.fillStyle='#E2001A';
    ctx.beginPath(); ctx.arc(W/2, H*0.38, 320, 0, Math.PI*2); ctx.fill();
    ctx.restore();

    // Header
    drawLogo(ctx, 40, 40, 60);

    // Titel
    ctx.fillStyle='#E2001A'; ctx.font='bold 22px Montserrat, Arial, sans-serif';
    ctx.textAlign='center'; ctx.textBaseline='top'; ctx.letterSpacing='6px';
    ctx.fillText('WOCHENVORSCHAU', W/2, H*0.28);
    ctx.letterSpacing='0px';
    ctx.fillStyle='#E2001A'; ctx.fillRect((W-100)/2, H*0.28+30, 100, 3);

    ctx.fillStyle='#fff'; ctx.font='bold italic 88px Montserrat, Arial, sans-serif';
    ctx.fillText('DIESE', W/2, H*0.34);
    ctx.fillStyle='#E2001A'; ctx.font='bold italic 88px Montserrat, Arial, sans-serif';
    ctx.fillText('WOCHE', W/2, H*0.34+96);

    ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font='20px Montserrat, Arial, sans-serif';
    ctx.fillText(wocheLabel, W/2, H*0.34+200);

    // Anzahl Termine
    ctx.fillStyle='rgba(226,0,26,0.15)';
    ctx.beginPath(); ctx.roundRect((W-280)/2, H*0.62, 280, 80, 40); ctx.fill();
    ctx.fillStyle='#E2001A'; ctx.font='bold italic 48px Montserrat, Arial, sans-serif';
    ctx.fillText(String(termine.length), W/2, H*0.62+40);
    ctx.fillStyle='#fff'; ctx.font='bold 18px Montserrat, Arial, sans-serif';
    ctx.fillText(termine.length===1?'VERANSTALTUNG':'VERANSTALTUNGEN', W/2, H*0.62+62);
    zeichneSlzbFooterNeu(ctx, W, H);
  }, `SLZB_Woche_Story_01_Titel.png`);

  storyNr = 1;

  // ── Story pro Wochentag ──────────────────────────────────────
  for (const [datum, tage] of Object.entries(nachTag)) {
    storyNr++;
    const d = new Date(datum);
    const tagName = tagNamen[d.getDay()];
    const datumLabel = `${d.getDate()}. ${monatNamen[d.getMonth()]}`;

    await exportStoryKarte(async (ctx, W, H) => {
      // Hintergrund
      const grad = ctx.createLinearGradient(0,0,0,H);
      grad.addColorStop(0,'#0a0c1a'); grad.addColorStop(1,'#1B1C1F');
      ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
      zeichneSlzbDeko(ctx, W, H);

      // Header
      drawLogo(ctx, 40, 40, 55);
      ctx.fillStyle='#E2001A'; ctx.fillRect(120, 48, 2, 40);
      ctx.fillStyle='rgba(255,255,255,0.6)'; ctx.font='12px Montserrat, Arial, sans-serif';
      ctx.textAlign='left'; ctx.textBaseline='top'; ctx.letterSpacing='3px';
      ctx.fillText('WOCHENVORSCHAU', 130, 48);
      ctx.letterSpacing='0px';

      // Wochentag groß
      ctx.fillStyle='#E2001A'; ctx.font='bold 18px Montserrat, Arial, sans-serif';
      ctx.textAlign='center'; ctx.textBaseline='top'; ctx.letterSpacing='4px';
      ctx.fillText(tagName.toUpperCase(), W/2, 140);
      ctx.letterSpacing='0px';
      ctx.fillStyle='#fff'; ctx.font='bold italic 72px Montserrat, Arial, sans-serif';
      ctx.fillText(datumLabel, W/2, 170);
      ctx.fillStyle='#E2001A'; ctx.fillRect((W-80)/2, 250, 80, 3);

      // Termine-Liste
      let y = 290;
      const ROW_H = Math.min(200, Math.floor((H - 290 - 120) / tage.length));

      tage.forEach((t, i) => {
        if (y + ROW_H > H - 120) return;

        // Karten-Hintergrund
        ctx.fillStyle='rgba(255,255,255,0.05)';
        ctx.beginPath(); ctx.roundRect(40, y, W-80, ROW_H-12, 12); ctx.fill();

        // Prioritäts-Akzent
        ctx.fillStyle=prioFarbe(t.prioritaet);
        ctx.beginPath(); ctx.roundRect(40, y, 4, ROW_H-12, [2,0,0,2]); ctx.fill();

        // Prioritäts-Icon
        ctx.font=`${Math.round(ROW_H*0.28)}px Arial`;
        ctx.textAlign='left'; ctx.textBaseline='top';
        ctx.fillText(prioIcon(t.prioritaet), 56, y+12);

        // Sportart
        ctx.fillStyle=prioFarbe(t.prioritaet);
        ctx.font=`bold 14px Montserrat, Arial, sans-serif`;
        ctx.letterSpacing='2px';
        ctx.fillText(t.sportart.toUpperCase(), 100, y+14);
        ctx.letterSpacing='0px';

        // Veranstaltung
        ctx.fillStyle='#fff'; ctx.font=`bold ${Math.min(22, Math.round(ROW_H*0.22))}px Montserrat, Arial, sans-serif`;
        ctx.fillText(veranstTextS || t.veranstaltung, 100, y+36, W-160);

        // Ort + Klasse
        const zeitraumS = t.datumBis && t.datumBis !== t.datum ? formatDatumZeitraum(t.datum, t.datumBis) : null;
        const info = [t.ort, t.klasse].filter(Boolean).join(' · ');
        const veranstTextS = zeitraumS ? `${t.veranstaltung} (${zeitraumS})` : t.veranstaltung;
        if (info && ROW_H > 80) {
          ctx.fillStyle='rgba(255,255,255,0.5)'; ctx.font='13px Montserrat, Arial, sans-serif';
          ctx.fillText(info, 100, y+64, W-160);
        }

        y += ROW_H;
      });
      zeichneSlzbFooterNeu(ctx, W, H);
    }, `SLZB_Woche_Story_${String(storyNr).padStart(2,'0')}_${tagName}.png`);

    await new Promise(r=>setTimeout(r,150)); // kurze Pause zwischen Downloads
  }

  toast(`${storyNr} Story-Bilder heruntergeladen! 📱`, 'success');
}

// Hilfsfunktion: Story-Canvas erstellen und herunterladen
async function exportStoryKarte(drawFn, filename) {
  const canvas = document.createElement('canvas');
  canvas.width=1080; canvas.height=1920;
  const ctx = canvas.getContext('2d');
  await drawFn(ctx, 1080, 1920);
  const a = document.createElement('a');
  a.download = filename;
  a.href = canvas.toDataURL('image/png');
  a.click();
  await new Promise(r=>setTimeout(r,300));
}

// Story-Nummer oben rechts
function zeichneStoryNummer(ctx, W, H, nr, gesamt) {
  ctx.fillStyle='rgba(226,0,26,0.8)';
  ctx.beginPath(); ctx.roundRect(W-90, 36, 74, 36, 18); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 15px Montserrat, Arial, sans-serif';
  ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(`${nr} / ${gesamt}`, W-53, 54);
}

// ══════════════════════════════════════════════════════════════
// QUICK-WIN 1: JAHRESCHRONIK CSV-EXPORT
