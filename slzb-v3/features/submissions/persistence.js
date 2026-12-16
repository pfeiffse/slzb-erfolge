// ============================================================
// SLZB-Erfolge v3 - Meldungs-Persistenz
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// Bilder aus bilderBlock() nach dem Speichern hochladen
async function uploadBilderAusFormular(erfolgId) {
  const rows = document.querySelectorAll('[id^="bild-row-"]');
  let ok=0, fehler=0, uebersprungen=0;

  // Zähle Bilder mit Datei
  const mitDatei = [...rows].filter(row => {
    const fi = row.querySelector('input[type="file"]');
    return fi?.files?.length > 0;
  });
  if (!mitDatei.length) return; // Keine Bilder → still beenden

  // Ladeindikator anzeigen
  const ladeToast = document.createElement('div');
  ladeToast.id = 'bild-upload-toast';
  ladeToast.className = 'alert alert-info';
  ladeToast.style.cssText = 'position:fixed;bottom:24px;right:24px;z-index:9999;max-width:320px';
  ladeToast.innerHTML = `<span class="alert-icon">⏳</span><span>Bilder werden hochgeladen (0/${mitDatei.length})...</span>`;
  document.body.appendChild(ladeToast);

  for (const row of rows) {
    const id = row.id.replace('bild-row-','');
    const fileInput = row.querySelector('input[type="file"]');
    const urheber = row.querySelector(`#bild-urheber-${id}`)?.value?.trim()||'';
    const quelle = row.querySelector(`#bild-quelle-${id}`)?.value?.trim()||urheber||'SLZB-Archiv';
    const caption = row.querySelector(`#bild-caption-${id}`)?.value?.trim()||null;
    const altText = row.querySelector(`#bild-alt-${id}`)?.value?.trim()||null;

    if (!fileInput?.files?.length) { uebersprungen++; continue; }

    const datei = fileInput.files[0];

    // Validierungen
    const erlaubteTypen = ['image/jpeg','image/png','image/webp','image/gif'];
    if (!erlaubteTypen.includes(datei.type)) {
      toast(`Bild ${id}: Ungültiges Format (${datei.type||'unbekannt'}) – übersprungen`,'warning');
      fehler++; continue;
    }
    if (datei.size > 10*1024*1024) {
      toast(`Bild ${id}: Zu groß (${(datei.size/1024/1024).toFixed(1)} MB, max. 10 MB) – übersprungen`,'warning');
      fehler++; continue;
    }
    if (!urheber) {
      toast(`Bild ${id}: Urheber fehlt – übersprungen`,'warning');
      fehler++; continue;
    }

    // Ladeindikator aktualisieren
    const ladeSpan = ladeToast.querySelector('span:last-child');
    if (ladeSpan) ladeSpan.textContent = `Bilder werden hochgeladen (${ok+1}/${mitDatei.length})...`;

    try {
      const session = await Backend.session();
      if (!session) throw new Error('Nicht angemeldet – bitte neu einloggen');
      const userId = Auth.id();
      const dateiname = `${Date.now()}_${datei.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
      const pfad = `${userId}/${erfolgId}/${dateiname}`;

      const { data: uploadData, error: uploadError } = await Backend.client.storage
        .from('achievement-media').upload(pfad, datei, {
          cacheControl: '3600',
          upsert: false,
          contentType: datei.type
        });
      if (uploadError) throw new Error('Upload fehlgeschlagen: '+uploadError.message);

      const { error: metaError } = await Backend.client.from('achievement_media').insert([{
        achievement_id: erfolgId,
        storage_path: uploadData.path || pfad,
        original_name: datei.name,
        mime_type: datei.type,
        file_size: datei.size || null,
        creator: urheber,
        copyright_holder: urheber,
        source: quelle,
        caption: caption,
        alt_text: altText,
        uploaded_by: userId || null,
        created_at: new Date().toISOString(),
      }]);
      if (metaError) {
        // Rollback: Storage-Datei löschen
        await Backend.client.storage.from('achievement-media').remove([pfad]).catch(()=>{});
        throw new Error('Metadaten konnten nicht gespeichert werden: '+metaError.message);
      }
      ok++;
    } catch(err) {
      console.error(`[Upload] Bild ${id}:`, err);
      toast(`Bild ${id}: ${err.message}`,'danger');
      fehler++;
    }
  }

  // Ladeindikator entfernen
  ladeToast.remove();

  // Zusammenfassung
  if (ok > 0 && fehler === 0) {
    toast(`✅ ${ok} Bild${ok!==1?'er':''} hochgeladen`,'success');
  } else if (ok > 0 && fehler > 0) {
    toast(`⚠️ ${ok} Bild${ok!==1?'er':''} hochgeladen, ${fehler} fehlgeschlagen`,'warning');
  } else if (fehler > 0) {
    toast(`❌ ${fehler} Bild${fehler!==1?'er':''} konnten nicht hochgeladen werden. Bitte im Erfolg-Detail nachträglich hochladen.`,'danger');
  }
}

async function speichereErfolg(status, meldungsart) {
  if (!Auth.canDo('erfassen')) {
    toast('Du bist nicht berechtigt, Meldungen zu erstellen.', 'warning');
    return;
  }

  const daten = leseDatenAusFormular(meldungsart);
  const athletText = document.getElementById('f-schueler-text')?.value?.trim()||'';

  // Warnung wenn Athletenname fehlt und Meldung eingereicht wird
  if (!athletText && status === 'Eingereicht' && meldungsart === 'Einzelerfolg') {
    const ok = confirm('⚠️ Kein Athletenname eingetragen!\n\nOhne Namen erscheint auf dem Poster nur der Titel.\nTrotzdem einreichen?');
    if (!ok) {
      document.getElementById('f-schueler-text')?.focus();
      return;
    }
  }

  // Datenschutz-Prüfung
  if (athletText && status === 'Eingereicht' && typeof pruefeAthletDatenschutz === 'function') {
    const dsCheck = await pruefeAthletDatenschutz(athletText);
    if (dsCheck.gesperrt) {
      const hinweise = (dsCheck.einschraenkungen||[]).join('\n• ');
      const weiter = confirm(
        `⚠️ DATENSCHUTZ-HINWEIS\n\n` +
        `Für "${athletText}" bestehen folgende Einschränkungen:\n• ${hinweise}\n\n` +
        `Die Meldung kann trotzdem eingereicht werden, aber beachten Sie die Einschränkungen bei der Veröffentlichung.\n\n` +
        `Trotzdem einreichen?`
      );
      if (!weiter) return;
    }
  }

  // Auto-Titel für Minimalmeldung: aus Kurzinfo ableiten wenn leer
  if (meldungsart === 'Minimalmeldung' && !daten.titel && daten.kurzinfo) {
    // Ersten Satz der Kurzinfo als Titel verwenden (max. 80 Zeichen)
    const ersterSatz = daten.kurzinfo.split(/[.!?\n]/)[0].trim();
    daten.titel = ersterSatz.length > 80 ? ersterSatz.slice(0, 77) + '...' : ersterSatz;
  }

  const fehler = validiereFormular(daten, meldungsart);
  if (fehler.length) {
    const el=document.getElementById('form-errors');
    if(el) {
      el.innerHTML=`<div class="alert alert-danger"><span class="alert-icon">❌</span><ul>${fehler.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>`;
      el.scrollIntoView({behavior:'smooth', block:'center'});
    }
    // <details> öffnen wenn optionale Felder ausgefüllt sind (damit User sie sieht)
    const details = document.querySelector('details');
    if (details && (daten.wettbewerbText || daten.ort || daten.titel)) {
      details.open = true;
    }
    return;
  }
  const btn=document.querySelector('.card-footer .btn-primary,.card-footer .btn-warning');
  if(btn){btn.disabled=true;btn.textContent='Wird gespeichert...';}
  try {
    // Profil-ID ermitteln wenn Athlet aus Profil stammt
  const profilId = window._letzteProfilId || null;
  window._letzteProfilId = null; // Reset nach Verwendung

  const beteiligte = athletText ? [{
      schuelerId: null,
      anzeigename: athletText,
      rolle: 'Athlet',
      einwilligungsstatus: 'Nicht geprüft',
      profilId: profilId, // Verknüpfung zum Athleten-Profil
    }] : [];
    const result = await DB.erstelleErfolg({...daten,status}, beteiligte);
    if (!result.ok) throw new Error(result.fehler||'Unbekannter Fehler');
    // Bilder aus Formular hochladen
    await uploadBilderAusFormular(result.id);
    APP.selectedMeldungsart=null;
    toast(`Erfolg ${result.nr} ${status==='Entwurf'?'als Entwurf gespeichert':'eingereicht'}!`,'success');
    // Push an Redakteure/ÖA/Admin bei neuer Einreichung
    if (status === 'Eingereicht') {
      sendeRedaktionsPush(result.id, daten.titel||'Neue Meldung', { sportart: daten.sportartText, datum: daten.datum }).catch(()=>{});
    }
    // Auto-Profil: Wenn Athlet noch kein Profil hat, automatisch anlegen
    // athletText bereits oben deklariert
    if (athletText && status === 'Eingereicht') {
      erstelleProfilAusMeldungWennNoetig(athletText, daten.sportartText, result.id).catch(()=>{});
    }
    competitionMessageNachSpeichern();
  } catch(e) {
    toast('Fehler: '+e.message,'danger');
    if(btn){btn.disabled=false;btn.textContent='📤 Einreichen';}
  }
}

async function speichereTeamerfolg(status) {
  if (!Auth.canDo('erfassen')) {
    toast('Du bist nicht berechtigt, Meldungen zu erstellen.', 'warning');
    return;
  }

  const daten = leseDatenAusFormular('Teamerfolg');
  const teamText = document.getElementById('f-team-text')?.value?.trim()||'';
  const fehler = validiereFormular(daten,'Teamerfolg');
  if (fehler.length) {
    const el=document.getElementById('form-errors');
    if(el) el.innerHTML=`<div class="alert alert-danger"><span class="alert-icon">❌</span><ul>${fehler.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>`;
    return;
  }
  const btn=document.querySelector('.card-footer .btn-primary');
  if(btn){btn.disabled=true;btn.textContent='Wird gespeichert...';}
  try {
    const beteiligte = APP._teamBeteiligte.map(b=>({
      schuelerId:null, anzeigename:b.anzeigename,
      rolle:b.rolle, einwilligungsstatus:'Nicht geprüft'
    }));
    const titelFinal = daten.titel || teamText || 'Teamerfolg';
    const result = await DB.erstelleErfolg({...daten,titel:titelFinal,status}, beteiligte);
    if (!result.ok) throw new Error(result.fehler||'Unbekannter Fehler');
    // Bilder aus Formular hochladen
    await uploadBilderAusFormular(result.id);
    APP._teamBeteiligte=[]; APP.selectedMeldungsart=null;
    toast(`Teamerfolg ${result.nr} ${status==='Entwurf'?'gespeichert':'eingereicht'}!`,'success');
    competitionMessageNachSpeichern();
  } catch(e) {
    toast('Fehler: '+e.message,'danger');
    if(btn){btn.disabled=false;btn.textContent='📤 Einreichen';}
  }
}
