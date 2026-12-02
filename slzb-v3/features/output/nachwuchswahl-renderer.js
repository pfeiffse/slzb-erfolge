// ============================================================
// SLZB-Erfolge v3 - Nachwuchswahl-Renderer
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// FEATURE 1: HIGHLIGHTS-KARUSSELL (Monatliche Social-Media-Serie)
// Einzelne Karte 1080×1080 mit Nummerierung (z.B. 1/5)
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
