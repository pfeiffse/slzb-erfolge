// ============================================================
// SLZB-Erfolge v3 - Bildverwaltung
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Bild-Upload Modal ────────────────────────────────────────
function zeigeBildUploadModal(erfolgId) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.innerHTML = `<div class="modal">
    <div class="modal-header"><h3>📷 Bild hochladen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button></div>
    <div class="modal-body">
      <div class="alert alert-warning mb-3"><span class="alert-icon">⚠️</span>
        <span>Nur Bilder hochladen für die Sie die Nutzungsrechte besitzen. Urheber und Quelle sind Pflichtfelder.</span></div>
      <div class="form-group"><label>Datei <span class="required">*</span></label>
        <input type="file" id="upload-datei" accept="image/jpeg,image/png,image/webp"></div>
      <div class="form-group">
        <label>Fotograf / Urheber <span class="required">*</span>${hilfeTooltip('Wer hat das Foto gemacht? Z.B. "Max Mustermann" oder "SLZB Berlin". Pflichtfeld für Datenschutz.')}</label>
        <input type="text" id="upload-urheber" placeholder="z.B. Max Mustermann oder SLZB-Archiv">
        <div class="form-hint">Name des Fotografen – wird auf dem Poster angezeigt</div>
      </div>
      <div class="form-group">
        <label>Bildunterschrift <span class="text-muted text-xs">(optional)</span></label>
        <input type="text" id="upload-caption" placeholder="z.B. Die Staffel beim Start">
      </div>
      <div id="upload-error"></div>
      <div id="upload-progress" style="display:none" class="alert alert-info mt-2">
        <span class="alert-icon">⏳</span><span>Wird hochgeladen...</span></div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-primary" id="upload-btn" onclick="fuehreBildUploadDurch('${erfolgId}')">📤 Hochladen</button>
    </div>
  </div>`;
  document.body.appendChild(overlay);
}

// ── Bild löschen ─────────────────────────────────────────────────────────────
async function loescheBild(bildId, storagePath, erfolgId) {
  if (!confirm('Bild wirklich löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) return;
  try {
    // 1. Metadaten aus DB löschen
    const { error: dbErr } = await Backend.client
      .from('achievement_media')
      .delete()
      .eq('id', bildId);
    if (dbErr) throw new Error('DB: ' + dbErr.message);

    // 2. Datei aus Storage löschen (optional – kein Fehler wenn nicht vorhanden)
    if (storagePath) {
      const { error: storErr } = await Backend.client.storage
        .from('achievement-media')
        .remove([storagePath]);
      if (storErr) console.warn('Storage-Löschung:', storErr.message);
    }

    toast('✅ Bild gelöscht', 'success');

    // 3. Detailansicht neu laden
    if (erfolgId) {
      APP._erfolgeCache = null; // Cache invalidieren
      navigateTo('erfolg-detail', { currentErfolgId: erfolgId });
    }
  } catch(e) {
    toast('❌ Fehler: ' + e.message, 'danger');
    console.error('Bild löschen:', e);
  }
}

async function fuehreBildUploadDurch(erfolgId) {
  const dateiInput = document.getElementById('upload-datei');
  const urheber    = document.getElementById('upload-urheber')?.value?.trim()||'';
  const quelle     = urheber; // Quelle = Urheber (ein Feld)
  const caption    = document.getElementById('upload-caption')?.value?.trim()||'';
  const altText    = document.getElementById('upload-alt')?.value?.trim()||'';
  const errEl      = document.getElementById('upload-error');
  const progEl     = document.getElementById('upload-progress');
  const btn        = document.getElementById('upload-btn');

  const zeigeErr = (msg) => {
    errEl.innerHTML = `<div class="alert alert-danger mt-2"><span class="alert-icon">❌</span><span>${esc(msg)}</span></div>`;
  };
  errEl.innerHTML = '';

  if (!dateiInput?.files?.length) { zeigeErr('Bitte Datei auswählen.'); return; }
  if (!urheber) { zeigeErr('Fotograf / Urheber / Quelle ist Pflichtfeld.'); return; }

  const datei = dateiInput.files[0];
  if (datei.size > 10 * 1024 * 1024) { zeigeErr('Datei zu groß (max. 10 MB).'); return; }

  btn.disabled = true;
  progEl.style.display = 'flex';

  try {
    // Session prüfen
    const session = await Backend.session();
    if (!session) throw new Error('Nicht angemeldet – bitte neu einloggen.');
    console.log('Session vorhanden:', session.user.id);

    // 1. Datei in Supabase Storage hochladen
    const userId    = Auth.id();
    const dateiname = `${Date.now()}_${datei.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
    const pfad      = `${userId}/${erfolgId}/${dateiname}`;

    const { data: uploadData, error: uploadError } = await Backend.client.storage
      .from('achievement-media')
      .upload(pfad, datei, {
        cacheControl: '3600',
        upsert: false,
        contentType: datei.type,
      });

    if (uploadError) {
      console.error('Storage Upload Fehler:', uploadError);
      throw new Error('Storage Upload: ' + uploadError.message);
    }
    console.log('Storage Upload OK:', uploadData);

    // 2. Metadaten in achievement_media speichern
    const metadaten = {
      achievement_id:   erfolgId,
      storage_path:     uploadData.path || pfad,
      original_name:    datei.name,
      mime_type:        datei.type,
      file_size:        datei.size || null,
      creator:          urheber,
      copyright_holder: urheber,
      source:           quelle,
      caption:          caption || null,
      alt_text:         altText || null,
      uploaded_by:      userId || null,
      created_at:       new Date().toISOString(),
    };
    console.log('Metadaten:', metadaten);

    const { error: metaError } = await Backend.client
      .from('achievement_media')
      .insert([metadaten]);

    if (metaError) {
      await Backend.client.storage.from('achievement-media').remove([pfad]);
      throw new Error('Metadaten-Fehler: ' + metaError.message);
    }

    // Erfolg
    document.querySelector('.modal-overlay')?.remove();
    toast('Bild erfolgreich hochgeladen! ✅', 'success');
    navigateTo('erfolg-detail', { currentErfolgId: erfolgId });

  } catch(e) {
    debug('Bild-Upload Fehler: ' + e.message);
    zeigeErr(e.message);
    btn.disabled = false;
    progEl.style.display = 'none';
  }
}
