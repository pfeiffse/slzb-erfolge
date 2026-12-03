// ============================================================
// SLZB-Erfolge v3 - Kerndaten
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
async function speichereKerndaten(erfolgId) {
  const aktuell=await DB.getErfolgById(erfolgId);
  if(!aktuell){toast('Meldung nicht gefunden.','danger');return;}
  if(!kannErfolgBearbeiten(aktuell)){toast('Diese Meldung darf nicht bearbeitet werden.','danger');return;}

  const titel=document.getElementById('edit-titel')?.value?.trim()||'';
  if(!titel){toast('Titel ist Pflichtfeld','warning');return;}

  const sportartText=document.getElementById('edit-sportart')?.value?.trim()||'';
  const wettbewerbText=document.getElementById('edit-wettbewerb')?.value?.trim()||'';
  const athlet=document.getElementById('edit-athlet')?.value?.trim()||'';
  const sp=SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportartText.toLowerCase());

  let wettbewerbId=aktuell.wettbewerbId||null;
  if(wettbewerbText && wettbewerbText!==aktuell.wettbewerbText){
    try{
      wettbewerbId=await DB.getOderErstelleWettbewerb(wettbewerbText,document.getElementById('edit-datum')?.value||null);
    }catch(err){console.warn('Wettbewerb konnte nicht aufgelöst werden:',err.message);}
  }

  const daten={
    meldungsart:aktuell.meldungsart,
    titel,
    sportartId:sp?.id||aktuell.sportartId||null,
    sportartText,
    disziplin:document.getElementById('edit-disziplin')?.value?.trim()||'',
    wettbewerbId,
    wettbewerbText,
    datum:document.getElementById('edit-datum')?.value||null,
    ort:document.getElementById('edit-ort')?.value?.trim()||'',
    ebene:document.getElementById('edit-ebene')?.value||'',
    platzierung:document.getElementById('edit-platzierung')?.value?Number(document.getElementById('edit-platzierung').value):null,
    medaille:document.getElementById('edit-medaille')?.value||'keine',
    ergebnisWert:document.getElementById('edit-ergebnis-wert')?.value?Number(document.getElementById('edit-ergebnis-wert').value):null,
    ergebnisEinheit:document.getElementById('edit-ergebnis-einheit')?.value?.trim()||'',
    ergebnisText:aktuell.ergebnisText||'',
    kurzinfo:document.getElementById('edit-kurzinfo')?.value?.trim()||'',
    quelleUrl:document.getElementById('edit-quelle')?.value?.trim()||'',
    textArtikel:document.getElementById('edit-artikel-text')?.value?.trim()||'',
    textKIEntwurf:aktuell.textKIEntwurf||'',
    videoUrl:aktuell.videoUrl||'',
    status:aktuell.status,
  };

  const btn=document.querySelector('#tab-bearbeiten .btn-primary');
  if(btn){btn.disabled=true;btn.textContent='Wird gespeichert...';}
  try{
    const update=await DB.aktualisiereErfolg(erfolgId,daten);
    if(!update.ok) throw new Error(update.fehler||'Kerndaten konnten nicht gespeichert werden.');

    // Das Sammelfeld im Bearbeiten-Tab bleibt kompatibel: kommaseparierte Namen
    // werden als Beteiligtenliste gespeichert. Die Detailtabelle erlaubt danach
    // einzelne Änderungen ohne die gesamte Liste zu löschen.
    const namen=athlet.split(',').map(n=>n.trim()).filter(Boolean);
    const bisher=(aktuell.beteiligte||[]).map(b=>b.anzeigename||'').filter(Boolean);
    if(JSON.stringify(namen)!==JSON.stringify(bisher)){
      const ersatz=await DB.ersetzeBeteiligte(erfolgId,namen.map(name=>({
        anzeigename:name,rolle:'Athlet',einwilligungsstatus:'Nicht geprüft',schuelerId:null,
      })));
      if(!ersatz.ok) throw new Error(ersatz.fehler||'Beteiligte konnten nicht gespeichert werden.');
    }

    await DB.protokolliere(erfolgId,aktuell.status,aktuell.status,`Kerndaten bearbeitet: Titel="${titel}"`);
    APP._erfolgeCache=null;
    toast('Änderungen gespeichert','success');
    navigateTo('erfolg-detail',{currentErfolgId:erfolgId});
  }catch(err){
    toast('Fehler beim Speichern: '+err.message,'danger');
    if(btn){btn.disabled=false;btn.textContent='💾 Änderungen speichern';}
  }
}

// ══════════════════════════════════════════════════════════════
// JAHRESCHRONIK POWERPOINT EXPORT (PptxGenJS)
