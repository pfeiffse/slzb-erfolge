// ============================================================
// SLZB-Erfolge v3 - Chronik-CSV
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
async function exportiereChronikCSVAktuell() {
  const alle = await ladeErfolge();
  // Aktuelle Filter aus der Jahreschronik-Seite lesen
  const schuljahr = document.getElementById('chronik-schuljahr')?.value || '';
  const sportart = document.getElementById('chronik-sportart')?.value || '';
  const ebene = document.getElementById('chronik-ebene')?.value || '';

  let gefiltert = alle.filter(e => ['Freigegeben','Veröffentlicht','Archiviert'].includes(e.status));

  if (schuljahr) {
    const [von, bis] = schuljahr.split('/').map(Number);
    gefiltert = gefiltert.filter(e => {
      if (!e.datum) return false;
      const d = new Date(e.datum);
      const j = d.getFullYear(); const m = d.getMonth();
      return (j === 2000+von && m >= 7) || (j === 2000+bis && m < 7);
    });
  }
  if (sportart) gefiltert = gefiltert.filter(e => e.sportartId===sportart || e.sportartText===sportart);
  if (ebene) gefiltert = gefiltert.filter(e => e.ebene===ebene);

  if (!gefiltert.length) { toast('Keine Einträge zum Exportieren','warning'); return; }

  // CSV erstellen
  const header = ['Nr.','Datum','Titel','Meldungsart','Sportart','Disziplin','Wettbewerb','Ort','Ebene','Platzierung','Medaille','Ergebnis','Einheit','Athlet/Team','Status'];
  const zeilen = gefiltert.map(e => [
    e.erfolgNr||'',
    e.datum ? new Date(e.datum).toLocaleDateString('de-DE') : '',
    e.titel||'',
    e.meldungsart||'',
    e.sportartText||'',
    e.disziplin||'',
    e.wettbewerbText||'',
    e.ort||'',
    e.ebene||'',
    e.platzierung||'',
    e.medaille||'',
    e.ergebnisWert||'',
    e.ergebnisEinheit||'',
    (e.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean).join(', '),
    e.status||'',
  ].map(v => `"${String(v).replace(/"/g,'""')}"`));

  const csv = [header.join(';'), ...zeilen.map(z=>z.join(';'))].join('\n');
  const blob = new Blob(['\uFEFF'+csv], {type:'text/csv;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `SLZB_Jahreschronik${schuljahr?'_'+schuljahr:''}_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  toast(`${gefiltert.length} Einträge exportiert`, 'success');
}

// ══════════════════════════════════════════════════════════════
// QUICK-WIN 2: BILDVORSCHAU LIGHTBOX
