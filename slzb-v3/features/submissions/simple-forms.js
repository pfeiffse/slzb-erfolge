// ============================================================
// SLZB-Erfolge v3 - Minimalmeldung und Artikelformular
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function renderMinimalmeldungForm() {
  // Heutiges Datum als Standard
  const heute = new Date().toISOString().slice(0,10);
  return `<div class="page">
    ${formularKopf('Minimalmeldung','⚡')}
    <div class="alert alert-info" style="margin-bottom:16px">
      <span class="alert-icon">⚡</span>
      <span><strong>Schnellmeldung:</strong> Nur das Wichtigste – Details können später ergänzt werden. Status: <strong>Unvollständig</strong>.</span>
    </div>
    <div class="card mb-3">
      <div class="card-body">
        <div id="form-errors"></div>

        <!-- Pflichtfeld: Kurzinfo -->
        <div class="form-group mb-3">
          <label style="font-weight:700;font-size:.9rem">Was ist passiert? <span class="required">*</span></label>
          <textarea id="f-kurzinfo" rows="3"
            placeholder="z.B. Max Mustermann – 1. Platz beim Berliner Landesmeisterschaft im Judo"
            style="font-size:1rem;padding:12px;border-radius:8px;width:100%"></textarea>
        </div>

        <!-- Athlet (optional) -->\n        <div class=\"form-group mb-3\">\n          <label style=\"font-weight:700;font-size:.9rem\">Athlet / Team <span style=\"font-size:.75rem;color:var(--slzb-text-muted);font-weight:400\">(optional)</span></label>\n          <input type=\"text\" id=\"f-schueler-text\" placeholder=\"z.B. Max Mustermann\"\n            style=\"font-size:1rem;padding:10px 12px;border-radius:8px;width:100%\">\n        </div>\n\n
        <!-- Sportart (Pflicht) + Datum (Pflicht) – kompakt -->
        <div class="form-row cols-2" style="margin-bottom:12px">
          <div class="form-group">
            <label>Sportart <span class="required">*</span></label>
            <input type="text" id="f-sportart-text" placeholder="z.B. Judo" autocomplete="off">
          </div>
          <div class="form-group">
            <label>Datum <span class="required">*</span></label>
            <input type="date" id="f-datum" value="${heute}">
          </div>
        </div>

        <!-- Optionale Felder (eingeklappt) -->
        <details style="margin-top:8px">
          <summary style="cursor:pointer;font-size:.82rem;color:var(--slzb-text-muted);font-weight:600;padding:6px 0">
            ➕ Weitere Details (optional)
          </summary>
          <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
            <div class="form-row cols-2">
              <div class="form-group">
                <label>Wettbewerb</label>
                <input type="text" id="f-wettbewerb-text" placeholder="z.B. Berliner Landesmeisterschaften" autocomplete="off">
              </div>
              <div class="form-group">
                <label>Ort</label>
                <input type="text" id="f-ort" placeholder="z.B. Berlin">
              </div>
            </div>
            <div class="form-group">
              <label>Titel</label>
              <input type="text" id="f-titel" placeholder="Kurzer Titel (wird automatisch generiert wenn leer)">
            </div>
          </div>
        </details>
      </div>
    </div>

    <!-- Bild-Upload (optional, kompakt) -->
    <div class="card mb-3">
      <div class="card-header" style="padding:12px 16px">
        <h3 style="font-size:.9rem;margin:0">📷 Bild hochladen <span style="font-size:.75rem;color:var(--slzb-text-muted);font-weight:400">(optional)</span></h3>
      </div>
      <div class="card-body" style="padding:12px 16px">
        ${bilderBlockKompakt()}
      </div>
    </div>

    <div class="card">
      <div class="card-footer">
        <button class="btn btn-ghost" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung')">Abbrechen</button>
        <button class="btn btn-warning" onclick="speichereErfolg('Unvollständig','Minimalmeldung')">⚡ Schnell einreichen</button>
      </div>
    </div>
  </div>`;
}

function renderArtikelForm() {
  return `<div class="page">
    ${formularKopf('Fertiger Artikel','📰')}
    <div class="card mb-3">
      <div class="card-body">
        <div id="form-errors"></div>
        <div class="alert alert-info"><span class="alert-icon">🤖</span>
          <span>KI-Extraktion erzeugt nur einen <strong>Entwurf</strong>. Alle Daten müssen manuell bestätigt werden.</span></div>
        <div class="form-group"><label>Artikeltext <span class="required">*</span></label>
          <textarea id="f-artikel-text" rows="10" placeholder="Fügen Sie hier den vollständigen Artikeltext ein..."></textarea></div>
        <div class="form-row cols-2">
          <div class="form-group"><label>Sportart <span class="required">*</span></label>
            <input type="text" id="f-sportart-text" placeholder="z.B. Leichtathletik" autocomplete="off"></div>
          <div class="form-group"><label>Datum <span class="required">*</span></label><input type="date" id="f-datum"></div>
        </div>
      </div>
    </div>
    ${bilderBlock()}
    <div class="card">
      <div class="card-footer">
        <button class="btn btn-ghost" onclick="APP.selectedMeldungsart=null;navigateTo('neue-meldung')">Abbrechen</button>
        <button class="btn btn-primary" onclick="speichereArtikel()">📤 Einreichen</button>
      </div>
    </div>
  </div>`;
}

// ============================================================
// Aus app.js übernommene Funktion: speichereArtikel
// ============================================================

async function speichereArtikel() {
  const text=document.getElementById('f-artikel-text')?.value?.trim()||'';
  const sportartText=document.getElementById('f-sportart-text')?.value?.trim()||'';
  const datum=document.getElementById('f-datum')?.value||null;
  const fehler=[];
  if(!text) fehler.push('Artikeltext ist Pflichtfeld');
  if(!sportartText) fehler.push('Sportart ist Pflichtfeld');
  if(!datum) fehler.push('Datum ist Pflichtfeld');
  if(fehler.length){
    const el=document.getElementById('form-errors');
    if(el) el.innerHTML=`<div class="alert alert-danger"><span class="alert-icon">❌</span><ul>${fehler.map(f=>`<li>${esc(f)}</li>`).join('')}</ul></div>`;
    return;
  }
  const sp=SLZB_DB.sportarten.find(s=>s.name.toLowerCase()===sportartText.toLowerCase());
  try {
    const result=await DB.erstelleErfolg({
      meldungsart:'Fertiger Artikel',
      titel:'[Aus Artikel] '+text.slice(0,60)+'…',
      sportartId:sp?.id||null, sportartText,
      datum, status:'Eingereicht',
      quelleOriginal:text,
    },[]);
    if(!result.ok) throw new Error(result.fehler);
    // Bilder aus Formular hochladen
    await uploadBilderAusFormular(result.id);
    APP.selectedMeldungsart=null;
    toast(`Artikel ${result.nr} eingereicht!`,'success');
    navigateTo('meine-meldungen');
  } catch(e) {
    toast('Fehler: '+e.message,'danger');
  }
}
