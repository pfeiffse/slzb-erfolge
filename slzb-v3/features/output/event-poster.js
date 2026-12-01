// ============================================================
// SLZB-Erfolge v3 - Veranstaltungs-Poster
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
async function zeigeVeranstaltungsPosterModal() {
  const select = document.getElementById('veranstaltungs-poster-select');
  const wettbewerbName = select?.value;
  if (!wettbewerbName) { toast('Bitte eine Veranstaltung auswählen', 'warning'); return; }

  // Kalender-Daten aus data-Attributen lesen (wenn aus Kalender gewählt)
  const selectedOption = select.options[select.selectedIndex];
  const kalenderDatum = selectedOption?.dataset?.datum || '';
  const kalenderOrt = selectedOption?.dataset?.ort || '';
  const kalenderSportart = selectedOption?.dataset?.sportart || '';

  toast('Lade Meldungen...', 'info');
  const alle = await ladeErfolge();
  const meldungen = alle.filter(e =>
    e.wettbewerbText === wettbewerbName &&
    ['Freigegeben','Veröffentlicht'].includes(e.status)
  ).sort((a,b) => (a.platzierung||99) - (b.platzierung||99));

  // Wenn keine Meldungen aber aus Kalender: Countdown-Poster anbieten
  if (!meldungen.length) {
    if (kalenderDatum) {
      const antwort = confirm(`Keine freigegebenen Meldungen für "${wettbewerbName}".

Möchten Sie stattdessen ein Countdown-Poster erstellen?`);
      if (antwort) {
        zeigeCountdownModal();
        setTimeout(()=>{
          const nameEl=document.getElementById('cd-name'); if(nameEl) nameEl.value=wettbewerbName;
          const datumEl=document.getElementById('cd-datum'); if(datumEl) datumEl.value=kalenderDatum+'T10:00';
          const ortEl=document.getElementById('cd-ort'); if(ortEl) ortEl.value=kalenderOrt;
          const sportEl=document.getElementById('cd-sportart'); if(sportEl) sportEl.value=kalenderSportart;
          cdVorschau();
        }, 200);
      }
    } else {
      toast('Keine freigegebenen Meldungen für diese Veranstaltung', 'warning');
    }
    return;
  }

  // Bilder laden
  for (const m of meldungen) {
    if (!m.bilder) {
      try { m.bilder = await DB.getBilder(m.id); } catch(e) { m.bilder = []; }
    }
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';

  // Datum/Ort: aus Meldungen oder Kalender-Fallback
  const _mDatum = meldungen[0]?.datum || kalenderDatum;
  const datum = _mDatum ? new Date(_mDatum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}) : '';
  const ort = meldungen[0]?.ort || kalenderOrt || '';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🏆 Veranstaltungs-Gesamtposter – ${esc(wettbewerbName)}</h3>
      <button class="btn btn-ghost btn-sm close-x">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">
      <div class="alert alert-info mb-3">
        <span class="alert-icon">ℹ️</span>
        <span>${meldungen.length} freigegebene Meldungen · ${datum}${ort?' · '+ort:''}</span>
      </div>
      <div class="tabs mb-3" style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="tab-btn active" onclick="vpFormatWechsel('hochformat')">📱 Hochformat (4:5)</button>
        <button class="tab-btn" onclick="vpFormatWechsel('querformat')">🖥️ Querformat (16:9)</button>
      </div>
      <div style="text-align:center">
        <canvas id="vp-canvas" width="1080" height="1350"
          style="max-width:100%;max-height:60vh;display:block;margin:0 auto;border-radius:8px"></canvas>
        <p class="text-xs mt-2" style="color:#888" id="vp-info">1080×1350 px · Hochformat</p>
      </div>
    </div>
    <div class="modal-footer" style="flex-wrap:wrap;gap:8px">
      <button class="btn btn-ghost close-btn">Schließen</button>
      <button class="btn btn-outline" onclick="vpHerunterladen('${esc(wettbewerbName)}')">🖼️ PNG herunterladen</button>
      <button class="btn btn-outline" onclick="vpPdfHerunterladen('${esc(wettbewerbName)}','a4')">📄 PDF A4</button>
      <button class="btn btn-primary" onclick="vpPdfHerunterladen('${esc(wettbewerbName)}','a3')">📄 PDF A3</button>
    </div>`;

  modal.querySelector('.close-x').onclick = ()=>overlay.remove();
  modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
  overlay.appendChild(modal);
  overlay.addEventListener('click', ev=>{ if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);

  window._vpMeldungen = meldungen;
  window._vpWettbewerb = wettbewerbName;
  window._vpFormat = 'hochformat';
  setTimeout(()=>zeichneVeranstaltungsPoster('vp-canvas', meldungen, wettbewerbName, datum, ort, 'hochformat'), 100);
}

function vpFormatWechsel(format) {
  window._vpFormat = format;
  document.querySelectorAll('.modal .tab-btn').forEach(b=>{
    b.classList.toggle('active', b.textContent.toLowerCase().includes(format==='hochformat'?'hochformat':'querformat'));
  });
  const canvas = document.getElementById('vp-canvas');
  const info = document.getElementById('vp-info');
  if (format==='querformat') {
    if(canvas){canvas.width=1920;canvas.height=1080;canvas.style.maxHeight='45vh';}
    if(info) info.textContent='1920×1080 px · Querformat';
  } else {
    if(canvas){canvas.width=1080;canvas.height=1350;canvas.style.maxHeight='60vh';}
    if(info) info.textContent='1080×1350 px · Hochformat';
  }
  const m=window._vpMeldungen, wb=window._vpWettbewerb;
  const datum=m[0]?.datum?new Date(m[0].datum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}):'';
  zeichneVeranstaltungsPoster('vp-canvas', m, wb, datum, m[0]?.ort||'', format);
}

function vpHerunterladen(name) {
  const canvas = document.getElementById('vp-canvas');
  if (!canvas) return;
  const a = document.createElement('a');
  a.download = `SLZB_Veranstaltung_${name.replace(/[^a-zA-Z0-9]/g,'-')}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}

// Canvas-Rendering: Veranstaltungs-Gesamtposter
async function zeichneVeranstaltungsPoster(canvasId, meldungen, wettbewerb, datum, ort, format='hochformat') {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const querformat = format === 'querformat';
  const W = querformat ? 1920 : 1080;
  const H = querformat ? 1080 : 1350;
  canvas.width=W; canvas.height=H;
  const ctx = canvas.getContext('2d');
  await ladeMontserrat(); await ladeLogo();

  const prioFarbe = (m) => {
    if (m.medaille==='Gold') return SLZB_COLORS.gold;
    if (m.medaille==='Silber') return SLZB_COLORS.silver;
    if (m.medaille==='Bronze') return SLZB_COLORS.bronze;
    if (m.platzierung===1) return SLZB_COLORS.gold;
    if (m.platzierung===2) return SLZB_COLORS.silver;
    if (m.platzierung===3) return SLZB_COLORS.bronze;
    return SLZB_COLORS.red;
  };

  // Hintergrund
  const grad = ctx.createLinearGradient(0,0,0,H);
  grad.addColorStop(0,'#0a0c1a'); grad.addColorStop(1,'#1B1C1F');
  ctx.fillStyle=grad; ctx.fillRect(0,0,W,H);
  zeichneSlzbDeko(ctx, W, H);

  // Header
  zeichneSlzbHeader(ctx, W, H, 'SLZB Berlin', datum);

  // Veranstaltungsname
  const HEADER_H = Math.round(H*0.095);
  let y = HEADER_H + Math.round(H*0.025);
  ctx.fillStyle=SLZB_COLORS.red; ctx.font=`bold ${Math.round(H*0.014)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='center'; ctx.textBaseline='top'; ctx.letterSpacing='4px';
  ctx.fillText('ERGEBNISSE', W/2, y); y+=Math.round(H*0.022);
  ctx.letterSpacing='0px';
  ctx.fillStyle=SLZB_COLORS.red; ctx.fillRect((W-80)/2, y, 80, 2); y+=Math.round(H*0.016);

  // Wettbewerbsname
  const wbSz = querTitelFontSize(wettbewerb, W-80, ctx);
  const wbWoerter = wettbewerb.toUpperCase().split(' ');
  const wbMid = wbWoerter.length>3 ? Math.ceil(wbWoerter.length/2) : wbWoerter.length;
  ctx.font=`bold italic ${wbSz}px Montserrat, Arial, sans-serif`;
  ctx.fillStyle=SLZB_COLORS.white; ctx.textAlign='center';
  ctx.fillText(wbWoerter.slice(0,wbMid).join(' '), W/2, y, W-60); y+=wbSz+6;
  ctx.fillStyle=SLZB_COLORS.red;
  if (wbWoerter.slice(wbMid).length) { ctx.fillText(wbWoerter.slice(wbMid).join(' '), W/2, y, W-60); y+=wbSz+6; }

  // Datum + Ort
  if (datum||ort) {
    ctx.fillStyle='rgba(255,255,255,0.55)'; ctx.font=`${Math.round(H*0.016)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText([datum,ort].filter(Boolean).join(' · '), W/2, y, W-80); y+=Math.round(H*0.030);
  }

  y+=Math.round(H*0.010);

  // Ergebnisliste
  const FOOTER_H = Math.round(H*0.075);
  const verfH = H - y - FOOTER_H - Math.round(H*0.010);
  const maxZeilen = Math.min(meldungen.length, querformat ? 8 : 10);
  const ROW_H = Math.floor(verfH / maxZeilen);
  const PAD = Math.round(W*0.04);

  meldungen.slice(0, maxZeilen).forEach((m, i) => {
    const ry = y + i*ROW_H;
    const farbe = prioFarbe(m);
    const athlet = (m.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', ') || m.titel || '–';
    const sportart = m.sportartText || '';

    // Zeilen-Hintergrund
    ctx.fillStyle = i%2===0 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
    ctx.fillRect(PAD, ry+2, W-2*PAD, ROW_H-4);

    // Farbiger Akzentbalken links
    ctx.fillStyle = farbe;
    ctx.fillRect(PAD, ry+2, 4, ROW_H-4);

    // Platzierungs-Oval
    const ovalW=Math.round(ROW_H*0.7), ovalH=Math.round(ROW_H*0.65);
    const ovalX=PAD+10, ovalY=ry+(ROW_H-ovalH)/2;
    ctx.fillStyle=farbe; slzbRoundRect(ctx,ovalX,ovalY,ovalW,ovalH,ovalH/2); ctx.fill();
    ctx.fillStyle='#000'; ctx.font=`bold italic ${Math.round(ovalH*0.55)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(m.platzierung?String(m.platzierung):'–', ovalX+ovalW/2, ovalY+ovalH/2);

    // Athletenname
    const textX = PAD+ovalW+20;
    const textW = W-textX-PAD-Math.round(W*0.15);
    ctx.fillStyle=SLZB_COLORS.white; ctx.font=`bold ${Math.round(ROW_H*0.38)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='left'; ctx.textBaseline='middle';
    ctx.fillText(athlet, textX, ry+ROW_H*0.38, textW);

    // Sportart + Disziplin
    const info = [sportart, m.disziplin].filter(Boolean).join(' · ');
    if (info) {
      ctx.fillStyle='rgba(255,255,255,0.5)'; ctx.font=`${Math.round(ROW_H*0.28)}px Montserrat, Arial, sans-serif`;
      ctx.fillText(info, textX, ry+ROW_H*0.72, textW);
    }

    // Medaille rechts
    if (m.medaille && m.medaille!=='keine') {
      ctx.fillStyle=farbe; ctx.font=`bold ${Math.round(ROW_H*0.30)}px Montserrat, Arial, sans-serif`;
      ctx.textAlign='right'; ctx.textBaseline='middle';
      ctx.fillText(m.medaille, W-PAD, ry+ROW_H/2);
    }
  });

  if (meldungen.length > maxZeilen) {
    ctx.fillStyle='rgba(255,255,255,0.4)'; ctx.font=`italic ${Math.round(H*0.014)}px Montserrat, Arial, sans-serif`;
    ctx.textAlign='center'; ctx.textBaseline='top';
    ctx.fillText(`+ ${meldungen.length-maxZeilen} weitere Ergebnisse`, W/2, y+maxZeilen*ROW_H+8);
  }

  // Instagram-Hinweis + Footer
  ctx.fillStyle='rgba(255,255,255,0.35)'; ctx.font=`${Math.round(H*0.012)}px Montserrat, Arial, sans-serif`;
  ctx.textAlign='right'; ctx.textBaseline='bottom';
  ctx.fillText('📸 Folge uns auf Instagram: @slzberlin', W-Math.round(W*0.03), H-Math.round(H*0.025));
  zeichneSlzbFooterNeu(ctx, W, H);
}

// ══════════════════════════════════════════════════════════════
// PDF-EXPORT FÜR POSTER (jsPDF, druckoptimiert)
// ══════════════════════════════════════════════════════════════

// jsPDF dynamisch laden
async function ladejsPDF() {
  if (typeof jspdf !== 'undefined' && jspdf.jsPDF) return jspdf.jsPDF;
  if (typeof jsPDF !== 'undefined') return jsPDF;
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js';
    s.onload = () => resolve(jspdf?.jsPDF || jsPDF);
    s.onerror = () => reject(new Error('jsPDF konnte nicht geladen werden'));
    document.head.appendChild(s);
  });
}

// Veranstaltungs-Poster als PDF exportieren
async function vpPdfHerunterladen(name, format='a4') {
  toast('PDF wird erstellt...', 'info');
  try {
    const JsPDF = await ladejsPDF();
    const m = window._vpMeldungen;
    const wb = window._vpWettbewerb;
    if (!m || !wb) { toast('Keine Daten vorhanden', 'warning'); return; }

    const datum = m[0]?.datum ? new Date(m[0].datum).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit',year:'numeric'}) : '';
    const ort = m[0]?.ort || '';

    // Druckauflösung: 300 DPI
    // A4: 210×297mm → bei 300dpi = 2480×3508px
    // A3: 297×420mm → bei 300dpi = 3508×4961px
    // Wir nutzen 2× Skalierung für gute Qualität ohne zu viel RAM
    const DPI_SCALE = 2; // 2× = ~150dpi effektiv, guter Kompromiss

    let canvasW, canvasH, pdfW, pdfH, orientation;
    if (format === 'a3') {
      canvasW = 1587 * DPI_SCALE; // A3 quer: 1587px × 2 = 3174px
      canvasH = 1123 * DPI_SCALE;
      pdfW = 420; pdfH = 297;
      orientation = 'landscape';
    } else {
      // A4 Hochformat
      canvasW = 1080 * DPI_SCALE; // 1080px × 2 = 2160px
      canvasH = 1350 * DPI_SCALE; // 1350px × 2 = 2700px
      pdfW = 210; pdfH = 297;
      orientation = 'portrait';
    }

    // Temporäres Canvas in hoher Auflösung
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = canvasW;
    tmpCanvas.height = canvasH;
    tmpCanvas.id = 'vp-pdf-canvas';
    tmpCanvas.style.display = 'none';
    document.body.appendChild(tmpCanvas);

    // Poster in hoher Auflösung zeichnen
    const posterFormat = format === 'a3' ? 'querformat' : 'hochformat';
    await zeichneVeranstaltungsPoster('vp-pdf-canvas', m, wb, datum, ort, posterFormat);

    // Canvas → PNG → PDF
    const imgData = tmpCanvas.toDataURL('image/png', 1.0);
    tmpCanvas.remove();

    const pdf = new JsPDF({
      orientation,
      unit: 'mm',
      format: format === 'a3' ? 'a3' : 'a4',
      compress: true,
    });

    // Bild auf volle Seite (randlos)
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH, '', 'FAST');

    // Metadaten
    pdf.setProperties({
      title: `SLZB – ${wb}`,
      subject: 'Veranstaltungs-Ergebnisse',
      author: 'Schul- und Leistungssportzentrum Berlin',
      creator: 'SLZB-Erfolge v3',
    });

    const dateiname = `SLZB_${wb.replace(/[^a-zA-Z0-9]/g,'-')}_${format.toUpperCase()}.pdf`;
    pdf.save(dateiname);
    toast(`✅ PDF "${dateiname}" heruntergeladen!`, 'success');

  } catch(err) {
    toast('PDF-Fehler: ' + err.message, 'danger');
    console.error(err);
  }
}

// Allgemeine PDF-Export-Funktion für beliebige Canvas-Elemente
async function exportCanvasAlsPDF(canvasId, dateiname='SLZB_Poster', format='a4', orientation='portrait') {
  toast('PDF wird erstellt...', 'info');
  try {
    const JsPDF = await ladejsPDF();
    const canvas = document.getElementById(canvasId);
    if (!canvas) { toast('Canvas nicht gefunden', 'danger'); return; }

    // Hochauflösende Kopie erstellen
    const DPI_SCALE = 2;
    const tmpCanvas = document.createElement('canvas');
    tmpCanvas.width = canvas.width * DPI_SCALE;
    tmpCanvas.height = canvas.height * DPI_SCALE;
    const tmpCtx = tmpCanvas.getContext('2d');
    tmpCtx.scale(DPI_SCALE, DPI_SCALE);
    tmpCtx.drawImage(canvas, 0, 0);

    const imgData = tmpCanvas.toDataURL('image/png', 1.0);

    // Seitenmaße
    const formatMap = {
      'a4': [210, 297], 'a3': [297, 420],
      'a4-quer': [297, 210], 'a3-quer': [420, 297],
    };
    const [pdfW, pdfH] = formatMap[format] || [210, 297];

    const pdf = new JsPDF({ orientation, unit: 'mm', format, compress: true });
    pdf.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH, '', 'FAST');
    pdf.setProperties({ title: dateiname, author: 'SLZB Berlin', creator: 'SLZB-Erfolge v3' });
    pdf.save(`${dateiname}.pdf`);
    toast(`✅ PDF heruntergeladen!`, 'success');

  } catch(err) {
    toast('PDF-Fehler: ' + err.message, 'danger');
  }
}

// ══════════════════════════════════════════════════════════════
// MELDUNG LÖSCHEN
