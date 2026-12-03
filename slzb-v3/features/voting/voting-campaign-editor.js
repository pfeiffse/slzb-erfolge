// ============================================================
// SLZB-Erfolge v3 - Voting-Kampagnen-Editor
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Abstimmung bearbeiten ─────────────────────────────────────
async function bearbeiteVotingKampagne(kampagneId) {
  // Cache-Buster: Supabase-Client neu initialisieren um gecachte Daten zu vermeiden
  const { data: k } = await Backend.client.from('voting_campaigns').select('*').eq('id', kampagneId).single();
  const { data: kandidatenRaw } = await Backend.client.from('voting_candidates')
    .select('*').eq('campaign_id', kampagneId).order('reihenfolge');

  // Bilder: Signed URL für poster-exports, Public URL für achievement-media
  const kandidaten = await Promise.all((kandidatenRaw||[]).map(async k2 => {
    const bucket = k2.storage_bucket || 'achievement-media';
    const sp = k2.storage_path;
    if (sp) {
      if (bucket === 'poster-exports') {
        // poster-exports ist privat → Signed URL
        const { data: sd } = await Backend.client.storage.from(bucket).createSignedUrl(sp, 3600);
        if (sd?.signedUrl) return { ...k2, bild_url: sd.signedUrl };
      } else {
        // achievement-media ist öffentlich → Public URL
        const { data: pubData } = Backend.client.storage.from(bucket).getPublicUrl(sp);
        if (pubData?.publicUrl) return { ...k2, bild_url: pubData.publicUrl };
      }
    }
    if (!sp && k2.bild_url) {
      const parts = k2.bild_url.split('/object/');
      if (parts.length > 1) {
        const rest = parts[1].replace(/^(sign|public)\//, '');
        const bucketEnd = rest.indexOf('/');
        if (bucketEnd > 0) {
          const exBucket = rest.slice(0, bucketEnd);
          const exPath = rest.slice(bucketEnd+1).split('?')[0];
          if (exBucket === 'poster-exports') {
            const { data: sd } = await Backend.client.storage.from(exBucket).createSignedUrl(exPath, 3600);
            if (sd?.signedUrl) return { ...k2, bild_url: sd.signedUrl, storage_path: exPath, storage_bucket: exBucket };
          } else {
            const { data: pubData } = Backend.client.storage.from(exBucket).getPublicUrl(exPath);
            if (pubData?.publicUrl) return { ...k2, bild_url: pubData.publicUrl, storage_path: exPath, storage_bucket: exBucket };
          }
        }
      }
    }
    return k2;
  }));

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '700px';

  const startVal = k.start_at ? k.start_at.slice(0,16) : '';
  const endVal   = k.end_at   ? k.end_at.slice(0,16)   : '';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>✏️ Abstimmung bearbeiten</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="form-group mb-3">
        <label style="font-weight:600">Titel <span class="required">*</span></label>
        <input type="text" id="ve-titel" value="${esc(k.titel||'')}" style="width:100%">
      </div>
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="font-weight:600">Start</label>
          <input type="datetime-local" id="ve-start" value="${startVal}" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Ende</label>
          <input type="datetime-local" id="ve-end" value="${endVal}" style="width:100%">
        </div>
      </div>
      <div style="font-weight:600;margin-bottom:8px">Kandidaten:</div>
      ${kandidaten.map((k2,i) => `
        <div class="card mb-2" style="border:1px solid var(--slzb-border)">
          <div class="card-body" style="padding:10px">
            <div style="font-weight:700;color:var(--slzb-primary);margin-bottom:8px">Kandidat ${i+1}</div>
            <div class="form-row cols-2">
              <div class="form-group">
                <label style="font-size:.8rem">Name</label>
                <input type="text" id="ve-name-${k2.id}" value="${esc(k2.name||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group">
                <label style="font-size:.8rem">Sportart</label>
                <input type="text" id="ve-sport-${k2.id}" value="${esc(k2.sportart||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group" style="grid-column:1/-1">
                <label style="font-size:.8rem">Erfolg</label>
                <input type="text" id="ve-erfolg-${k2.id}" value="${esc(k2.erfolg||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group">
                <label style="font-size:.8rem">Klasse</label>
                <input type="text" id="ve-klasse-${k2.id}" value="${esc(k2.klasse||'')}" style="width:100%;font-size:.85rem">
              </div>
              <div class="form-group">
                <label style="font-size:.8rem">Bild</label>
                ${k2.bild_url ? `<div style="margin-bottom:6px"><img src="${esc(k2.bild_url)}" style="max-height:60px;border-radius:6px;object-fit:cover"></div>` : ''}
                <input type="file" id="ve-bild-${k2.id}" accept="image/jpeg,image/png,image/webp"
                  style="width:100%;font-size:.8rem">
                <div style="font-size:.7rem;color:#888;margin-top:2px">Neues Bild hochladen um bestehendes zu ersetzen</div>
              </div>
            </div>
          </div>
        </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class=\"btn btn-primary\" onclick=\"speichereVotingBearbeitung('${kampagneId}')\">💾 Speichern</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
  // IDs für speichereVotingBearbeitung merken
  window._veKandidatenIds = kandidaten.map(k2 => k2.id);
}

async function speichereVotingBearbeitung(kampagneId) {
  const ids = Array.isArray(window._veKandidatenIds) ? window._veKandidatenIds : [];
  const titelEl = document.getElementById('ve-titel');
  const titel = titelEl?.value?.trim();
  if (!titel) { toast('Titel darf nicht leer sein', 'warning'); return; }

  // Kampagne aktualisieren
  const { error: kErr } = await Backend.client.from('voting_campaigns').update({
    titel,
    start_at: document.getElementById('ve-start')?.value || null,
    end_at:   document.getElementById('ve-end')?.value   || null,
  }).eq('id', kampagneId);
  if (kErr) { toast('Fehler beim Speichern: ' + kErr.message, 'danger'); return; }

  // Kandidaten aktualisieren
  for (const kid of ids) {
    const name   = document.getElementById('ve-name-'+kid)?.value?.trim() || '';
    const sport  = document.getElementById('ve-sport-'+kid)?.value?.trim() || '';
    const erfolg = document.getElementById('ve-erfolg-'+kid)?.value?.trim() || '';
    const klasse = document.getElementById('ve-klasse-'+kid)?.value?.trim() || '';
    const bildInput = document.getElementById('ve-bild-'+kid);
    if (!name) continue;

    const updateData = { name, sportart: sport, erfolg, klasse };

    // Neues Bild hochladen wenn vorhanden
    if (bildInput?.files?.[0]) {
      const file = bildInput.files[0];
      const pfad = 'voting/'+kampagneId+'_'+kid+'_'+Date.now()+'.'+file.name.split('.').pop();
      const { error: upErr } = await Backend.client.storage
        .from('achievement-media').upload(pfad, file, { contentType: file.type, upsert: true });
      if (!upErr) {
        const { data: urlData } = Backend.client.storage.from('achievement-media').getPublicUrl(pfad);
        if (urlData?.publicUrl) {
          updateData.bild_url = urlData.publicUrl;
          updateData.storage_path = pfad;
          updateData.storage_bucket = 'achievement-media';
        }
      } else {
        toast('Bild-Upload Fehler: ' + upErr.message, 'warning');
      }
    }

      const { error: updErr } = await Backend.client
      .from('voting_candidates').update(updateData).eq('id', kid);
    if (updErr) {
          toast('Fehler bei Kandidat ' + name + ': ' + updErr.message, 'danger');
      return;
    }
    }

  document.querySelector('.modal-overlay')?.remove();
  toast('✅ Abstimmung gespeichert', 'success');
  navigateTo('sportler-des-monats');
}
