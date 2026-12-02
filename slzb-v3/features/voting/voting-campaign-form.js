// ============================================================
// SLZB-Erfolge v3 - Voting-Kampagnen-Formular
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function zeigeVotingErstellen() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  const heute = new Date().toISOString().slice(0,16);
  const inEinerWoche = new Date(Date.now()+7*24*60*60*1000).toISOString().slice(0,16);

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🏆 Neue Abstimmung erstellen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="form-group mb-3">
        <label>Titel <span class="required">*</span></label>
        <input type="text" id="v-titel" value="Sportler/in des Monats ${new Date().toLocaleDateString('de-DE',{month:'long',year:'numeric'})}"
          style="width:100%">
      </div>
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label>Start</label>
          <input type="datetime-local" id="v-start" value="${heute}" style="width:100%">
        </div>
        <div class="form-group">
          <label>Ende</label>
          <input type="datetime-local" id="v-end" value="${inEinerWoche}" style="width:100%">
        </div>
      </div>
      <div class="form-group mb-4">
        <label>Beschreibung (optional)</label>
        <textarea id="v-beschreibung" rows="2" style="width:100%" placeholder="z.B. Wähle deinen Favoriten für November 2026"></textarea>
      </div>

      <h3 style="margin-bottom:8px">👤 Kandidaten (max. 3)</h3>
      <div class="alert alert-info mb-3" style="display:flex;align-items:center;gap:12px">
        <span class="alert-icon">💡</span>
        <span>Kandidaten manuell eintragen oder aus freigegebenen Meldungen auswählen.</span>
        <button class="btn btn-outline btn-sm" style="white-space:nowrap;flex-shrink:0" onclick="zeigeVotingKandidatenAuswahl()">📋 Aus Meldungen wählen</button>
      </div>
      ${[1,2,3,4,5,6,7].map(i => `
        <div class="card mb-3" style="border:2px solid var(--slzb-border)">
          <div class="card-body">
            <div style="font-weight:700;margin-bottom:10px;color:var(--slzb-primary)">Kandidat ${i}</div>
            <div class="form-row cols-2">
              <div class="form-group">
                <label>Name ${i===1?'<span class="required">*</span>':''}</label>
                <input type="text" id="v-name-${i}" placeholder="z.B. Max Mustermann" style="width:100%">
              </div>
              <div class="form-group">
                <label>Sportart</label>
                <input type="text" id="v-sport-${i}" placeholder="z.B. Judo" style="width:100%">
              </div>
              <div class="form-group" style="grid-column:1/-1">
                <label>Erfolg <span class="text-muted text-xs">(kurz, max. 100 Zeichen)</span></label>
                <input type="text" id="v-erfolg-${i}" placeholder="z.B. 🥇 1. Platz Berliner Meisterschaft" style="width:100%" maxlength="100">
              </div>
              <div class="form-group">
                <label>Klasse</label>
                <input type="text" id="v-klasse-${i}" placeholder="z.B. 10a" style="width:100%">
              </div>
              <div class="form-group">
                <label>Foto <span class="text-muted text-xs">(optional)</span></label>
                <input type="file" id="v-bild-${i}" accept="image/jpeg,image/png,image/webp"
                  style="width:100%;background:#f8f9fa;border:1px solid var(--slzb-border);border-radius:6px;padding:6px">
                <div id="v-bild-preview-${i}" style="margin-top:6px;display:none">
                  <img id="v-bild-img-${i}" style="max-height:80px;border-radius:6px;object-fit:cover">
                </div>
              </div>
            </div>
          </div>
        </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-outline" onclick="speichereVoting('entwurf')">💾 Als Entwurf</button>
      <button class="btn btn-primary" onclick="speichereVoting('aktiv')">▶️ Sofort aktivieren</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Bild-Vorschau für alle 7 Kandidaten
  [1,2,3,4,5,6,7].forEach(i => {
    const input = document.getElementById(`v-bild-${i}`);
    if (!input) return;
    input.addEventListener('change', () => {
      const file = input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        const preview = document.getElementById(`v-bild-preview-${i}`);
        const img = document.getElementById(`v-bild-img-${i}`);
        if (preview && img) { img.src = e.target.result; preview.style.display = 'block'; }
      };
      reader.readAsDataURL(file);
    });
  });
}

async function speichereVoting(status) {
  const titel = document.getElementById('v-titel')?.value?.trim();
  const name1 = document.getElementById('v-name-1')?.value?.trim();
  if (!titel || !name1) { toast('Titel und mindestens Kandidat 1 sind Pflicht', 'warning'); return; }

  try {
    // Kampagne anlegen
    const { data: kampagne, error: kErr } = await Backend.client
      .from('voting_campaigns')
      .insert([{
        titel,
        monat: new Date().toISOString().slice(0,7),
        beschreibung: document.getElementById('v-beschreibung')?.value?.trim() || null,
        status,
        start_at: document.getElementById('v-start')?.value || null,
        end_at:   document.getElementById('v-end')?.value   || null,
        erstellt_von: Auth.id(),
      }])
      .select('id').single();
    if (kErr) throw new Error(kErr.message);

    // Kandidaten anlegen
    for (let i = 1; i <= 7; i++) {
      const name = document.getElementById(`v-name-${i}`)?.value?.trim();
      if (!name) continue;
      // Bild hochladen in öffentlichen Bucket (für vote.html ohne Login)
      let bildUrl = null;
      const bildInput = document.getElementById(`v-bild-${i}`);

      if (bildInput?.files?.[0]) {
        // Neues Bild hochgeladen
        try {
          const file = bildInput.files[0];
          const pfad = `voting/${kampagne.id}_${i}_${Date.now()}.${file.name.split('.').pop()}`;
          const { error: upErr } = await Backend.client.storage
            .from('achievement-media')
            .upload(pfad, file, { contentType: file.type, upsert: true });
          if (!upErr) {
            const { data: urlData } = Backend.client.storage.from('achievement-media').getPublicUrl(pfad);
            bildUrl = urlData?.publicUrl || null;
          } else { console.warn('Bild-Upload:', upErr.message); }
        } catch(imgErr) { console.warn('Bild-Upload:', imgErr.message); }
      } else if (bildInput?.dataset?.storagePath) {
        // Bild aus Meldung: Signed URL (achievement-media ist privat)
        const sp = bildInput.dataset.storagePath;
        const bucket = bildInput.dataset.storageBucket || 'achievement-media';
        if (bucket === 'achievement-media') {
          // Privater Bucket → Signed URL mit langer Gültigkeit (1 Jahr)
          const { data: signedData } = await Backend.client.storage
            .from(bucket).createSignedUrl(sp, 365 * 24 * 3600);
          bildUrl = signedData?.signedUrl || null;
        } else {
          // Öffentlicher Bucket (poster-exports) → Public URL
          const { data: pubData } = Backend.client.storage.from(bucket).getPublicUrl(sp);
          bildUrl = pubData?.publicUrl || null;
        }
      } else if (bildInput?.dataset?.vorhandeneUrl) {
        bildUrl = bildInput.dataset.vorhandeneUrl;
      }
      // storage_path für spätere Signed URL Generierung
      const storagePath = bildInput?.dataset?.storagePath || null;
      const storageBucket = bildInput?.dataset?.storageBucket || 'achievement-media';
      const { error: insErr } = await Backend.client.from('voting_candidates').insert([{
        campaign_id: kampagne.id,
        name,
        sportart: document.getElementById(`v-sport-${i}`)?.value?.trim() || null,
        erfolg:   document.getElementById(`v-erfolg-${i}`)?.value?.trim() || '',
        klasse:   document.getElementById(`v-klasse-${i}`)?.value?.trim() || null,
        bild_url: bildUrl,
        storage_path: storagePath,
        storage_bucket: storageBucket,
        reihenfolge: i,
      }]);
      if (insErr) throw new Error(`Kandidat ${i}: ${insErr.message}`);
    }

    document.querySelector('.modal-overlay')?.remove();
    toast(`✅ Abstimmung ${status==='aktiv'?'gestartet':'gespeichert'}!`, 'success');
    navigateTo('voting');
  } catch(e) {
    toast('Fehler: ' + e.message, 'danger');
  }
}
