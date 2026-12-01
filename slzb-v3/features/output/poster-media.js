// ============================================================
// SLZB-Erfolge v3 - Gemeinsame Poster-Bild-Helfer
// ============================================================
//
// Gemeinsame Infrastruktur für Poster-/Ausgabe-Features:
// - Bild-Upload nach Supabase Storage
// - Datei-/URL-Eingabe
// - Bildvorschau
// - Bild laden
// - Ersatzbild-Modus
//
// Funktionen bleiben global verfügbar.
// ============================================================
// ══════════════════════════════════════════════════════════════
// GENERISCHER POSTER-BILD-UPLOAD (Variante 1: nur Storage)
// Kein achievement_media-Eintrag – nur Storage + Signed URL
// ══════════════════════════════════════════════════════════════
async function uploadPosterBild(dateiInput, kategorie='poster') {
  if (!dateiInput?.files?.length) return null;
  const datei = dateiInput.files[0];
  if (datei.size > 10*1024*1024) { toast('Datei zu groß (max. 10 MB)','warning'); return null; }
  const session = await Backend.session();
  if (!session) { toast('Nicht angemeldet','danger'); return null; }
  const userId = Auth.id();
  const dateiname = `${Date.now()}_${datei.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
  const pfad = `${userId}/${kategorie}/${dateiname}`;
  const { data: uploadData, error: uploadError } = await Backend.client.storage
    .from('achievement-media')
    .upload(pfad, datei, { cacheControl:'3600', upsert:false, contentType:datei.type });
  if (uploadError) { toast('Upload-Fehler: '+uploadError.message,'danger'); return null; }
  // Public URL (Bucket ist öffentlich)
  const { data: pubData } = Backend.client.storage
    .from('achievement-media').getPublicUrl(uploadData.path||pfad);
  return pubData?.publicUrl || null;
}

// Hilfsfunktion: Datei-Input mit Vorschau-Thumbnail
function posterBildInputHTML(inputId, labelText='Hintergrundbild') {
  return `<div class="form-group" style="grid-column:1/-1">
    <label style="color:#fff">${esc(labelText)} <span style="color:#888;font-size:.75rem">(Upload oder URL)</span></label>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <input type="file" id="${inputId}-file" accept="image/*"
        style="flex:1;min-width:180px;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:6px"
        onchange="posterBildVorschau('${inputId}')">
      <span style="color:#888;font-size:.8rem">oder</span>
      <input type="text" id="${inputId}-url" placeholder="https://..."
        style="flex:2;min-width:180px;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
    </div>
    <div id="${inputId}-thumb" style="margin-top:6px;display:none">
      <img id="${inputId}-thumb-img" style="height:60px;border-radius:6px;object-fit:cover" alt="Vorschau">
    </div>
  </div>`;
}

function posterBildVorschau(inputId) {
  const file = document.getElementById(`${inputId}-file`)?.files?.[0];
  if (!file) return;
  const thumb = document.getElementById(`${inputId}-thumb`);
  const img = document.getElementById(`${inputId}-thumb-img`);
  if (thumb && img) {
    // DataURL statt Blob-URL (kein Memory-Leak, dauerhaft gültig)
    const reader = new FileReader();
    reader.onload = ev => {
      img.src = ev.target.result;
      thumb.style.display = 'block';
    };
    reader.readAsDataURL(file);
  }
}

// Bild laden: erst File-Input, dann URL-Feld
async function posterBildLaden(inputId, kategorie='poster') {
  const fileInput = document.getElementById(`${inputId}-file`);
  const urlInput = document.getElementById(`${inputId}-url`);
  if (fileInput?.files?.length) {
    // Upload zu Supabase Storage
    const signedUrl = await uploadPosterBild(fileInput, kategorie);
    return signedUrl;
  }
  return urlInput?.value?.trim() || null;
}


// Ersatzbild-Modus umschalten (neutral / farbig)
function setErsatzbildModus(modus) {
  if (typeof SLZB_ERSATZBILD_MODUS !== 'undefined') {
    window.SLZB_ERSATZBILD_MODUS = modus;
    // Auch in poster.js setzen (globale Variable)
    if (typeof zeichneErsatzbild !== 'undefined') {
      // poster.js Variable direkt setzen
      eval('SLZB_ERSATZBILD_MODUS = "' + modus + '"');
    }
  }
}
