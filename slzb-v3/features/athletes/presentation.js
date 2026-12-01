// ============================================================
// SLZB-Erfolge v3 - Athletenvorstellung
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
function avResetBildCache() {
  // Alle gespeicherten Bild-Objekte löschen
  for (let i = 1; i <= _avCounter + 10; i++) {
    delete window[`_avBildObj_${i}`];
  }
}
function avAthletHinzu() {
  const liste = document.getElementById('av-athleten-liste');
  if (!liste) return;
  const id = ++_avCounter;
  const div = document.createElement('div');
  div.id = `av-athlet-${id}`;
  div.style.cssText = 'border:1px solid var(--slzb-border);border-radius:8px;padding:12px;margin-bottom:10px';
  div.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div style="font-weight:600;color:var(--slzb-primary)">Athlet ${id}</div>
      <button onclick="document.getElementById('av-athlet-${id}').remove()" style="background:none;border:none;color:#E2001A;cursor:pointer;font-size:1rem">✕</button>
    </div>
    <div class="form-row cols-2">
      <div class="form-group">
        <label style="font-size:.8rem">Vorname</label>
        <input type="text" id="av-vorname-${id}" placeholder="Max" style="width:100%;font-size:.85rem">
      </div>
      <div class="form-group">
        <label style="font-size:.8rem">Nachname</label>
        <input type="text" id="av-nachname-${id}" placeholder="Mustermann" style="width:100%;font-size:.85rem">
      </div>
      <div class="form-group">
        <label style="font-size:.8rem">Kader / Klasse</label>
        <input type="text" id="av-kader-${id}" placeholder="z.B. Nationalkader U20" style="width:100%;font-size:.85rem">
      </div>
      <div class="form-group">
        <label style="font-size:.8rem">Ziel / Motto</label>
        <input type="text" id="av-ziel-${id}" placeholder="z.B. Top 5 beim Weltcup" style="width:100%;font-size:.85rem">
      </div>
      <div class="form-group" style="grid-column:1/-1">
        <label style="font-size:.8rem">Bisherige Erfolge (kommagetrennt)</label>
        <input type="text" id="av-erfolge-${id}" placeholder="z.B. 1. Platz DM 2025, 3. Platz EM 2024" style="width:100%;font-size:.85rem">
      </div>
      <div class="form-group" style="grid-column:1/-1">
        <label style="font-size:.8rem">🏁 Anstehende Starts / Rennen (ein Eintrag pro Zeile)</label>
        <textarea id="av-starts-${id}" rows="3"
          placeholder="z.B. 15.12.2026 – Junioren-Weltcup Innsbruck&#10;22.01.2027 – Deutsche Meisterschaft Berlin"
          style="width:100%;font-size:.85rem;resize:vertical;padding:6px 8px;border:1px solid var(--slzb-border);border-radius:6px;background:var(--slzb-bg-secondary);color:var(--slzb-text)"></textarea>
        <div class="form-hint">Format: Datum – Veranstaltung (optional)</div>
      </div>
      <div class="form-group" style="grid-column:1/-1">
        <label style=\"font-size:.8rem;display:flex;justify-content:space-between;align-items:center\">Bild hochladen<button type=\"button\" class=\"btn btn-ghost btn-sm\" style=\"font-size:.72rem;padding:2px 8px\" onclick=\"zeigeAthletenBildarchiv(${id})\">📂 Aus Archiv</button></label>
        <input type="file" id="av-bild-${id}" accept="image/jpeg,image/png,image/webp"
          style="width:100%;font-size:.8rem"
          onchange="avBildVorschau(${id}, this)">
        <img id="av-bild-preview-${id}" src="" alt="Vorschau"
          style="display:none;max-height:80px;max-width:100%;margin-top:6px;border-radius:6px;object-fit:cover">
      </div>
    </div>`;
  liste.appendChild(div);
}

function zeigeAthletenVorstellung() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '680px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🏅 Athleten-Vorstellung erstellen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
        <span>Erstellt pro Athlet 2 Poster im SLZB-Stil: Porträt + Erfolge. Ideal für Weltcup-Vorschauen.</span>
      </div>
      <div class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="font-weight:600">Veranstaltung <span class="required">*</span></label>
          <input type="text" id="av-veranstaltung" placeholder="z.B. Junioren-Weltcup Eisschnelllauf" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Ort / Stadt</label>
          <input type="text" id="av-ort" placeholder="z.B. Innsbruck, Österreich" style="width:100%">
        </div>
        <div class="form-group">
          <label style="font-weight:600">Sportart</label>
          <input type="text" id="av-sportart" list="av-sportarten-list" placeholder="z.B. Eisschnelllauf" style="width:100%">
          <datalist id="av-sportarten-list">${SLZB_DB.sportarten.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist>
        </div>
      </div>

      <div style="font-weight:600;margin-bottom:8px">Athleten:</div>
      <div id="av-athleten-liste"></div>
      <button class="btn btn-ghost btn-sm mt-2" onclick="avAthletHinzu()">+ Athlet hinzufügen</button>

      <div style=\"margin-top:16px;border-top:1px solid var(--slzb-border);padding-top:12px\">
        <div style=\"font-weight:600;margin-bottom:8px\">📸 Teamfoto (optional – für Deck- und Abschlussfolie):</div>
        <input type=\"file\" id=\"av-teamfoto\" accept=\"image/jpeg,image/png,image/webp\"
          style=\"width:100%;font-size:.85rem;margin-bottom:6px\"
          onchange=\"avTeamfotoVorschau(this)\">
        <img id=\"av-teamfoto-preview\" src=\"\" alt=\"Teamfoto-Vorschau\"
          style=\"display:none;max-height:100px;max-width:100%;margin-top:6px;border-radius:6px;object-fit:cover\">
        <div style=\"font-size:.75rem;color:#888\">Erscheint als Hintergrundbild auf Deckblatt und Abschluss-Slide.</div>
      </div>
    </div>
    <div class="modal-footer">
      <div class="form-group" style="flex:1;min-width:180px;margin:0">
        <select id="av-format" style="width:100%;background:var(--slzb-bg-secondary);color:var(--slzb-text);border:1px solid var(--slzb-border);border-radius:6px;padding:7px 10px">
          <option value="carousel">📱 Carousel (Story-Format + Deckblatt)</option>
          <option value="quadrat">⬛ Quadrat 1080×1080 (Instagram-Post)</option>
          <option value="story">📱 Story 1080×1920</option>
          <option value="twitter">🐦 Twitter/X-Banner 1500×500</option>
        </select>
      </div>
      <button class=\"btn btn-ghost btn-sm\" onclick=\"zeigeVeranstaltungsWorkspace()\" title=\"Gespeicherte Veranstaltungen laden\">📋 Gespeicherte</button>\n      <button class=\"btn btn-ghost btn-sm\" onclick=\"zeigeAthletenProfileVerwaltung()\" title=\"Athleten-Profile verwalten\">👤 Profile</button>\n      <button class=\"btn btn-ghost\" onclick=\"this.closest(\\'.modal-overlay\\').remove()\">Abbrechen</button>\n      <button class=\"btn btn-primary\" onclick=\"erstelleAthletenVorstellung()\">🖼️ Erstellen & herunterladen</button>\n    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Bild-Cache leeren (außer wenn Zurück-Navigation)
  if (!window._avGespeicherteDaten) avResetBildCache();
  // Ersten Athleten direkt hinzufügen
  avAthletHinzu();
}


// Bild-Vorschau im Athleten-Formular

// Teamfoto-Vorschau

// ── Athleten-Bildarchiv ───────────────────────────────────────
// Lädt alle Bilder eines Athleten aus bestehenden Meldungen
async function ladeAthletenBilder(athletenName) {
  if (!athletenName || athletenName.length < 2) return [];
  try {
    // Suche Meldungen mit diesem Athleten
    const teile = athletenName.trim().split(/\s+/);
    const suchbegriff = teile[0]; // Nachname oder erster Name
    const { data: teilnahmen } = await Backend.client
      .from('achievement_participants')
      .select('achievement_id, participant_role')
      .ilike('participant_role', `%${suchbegriff}%`)
      .limit(20);
    if (!teilnahmen?.length) return [];

    const erfolgIds = [...new Set(teilnahmen.map(t => t.achievement_id))];

    // Bilder zu diesen Meldungen laden
    const { data: bilder } = await Backend.client
      .from('achievement_media')
      .select('id, achievement_id, storage_path, original_name, caption, alt_text')
      .in('achievement_id', erfolgIds)
      .limit(30);
    if (!bilder?.length) return [];

    // Public URLs generieren
    return bilder.map(b => {
      const { data } = Backend.client.storage
        .from('achievement-media')
        .getPublicUrl(b.storage_path);
      return {
        id: b.id,
        url: data?.publicUrl || null,
        storagePath: b.storage_path,
        caption: b.caption || b.alt_text || '',
        erfolgId: b.achievement_id,
      };
    }).filter(b => b.url);
  } catch(e) {
    console.warn('[Athleten-Archiv]', e.message);
    return [];
  }
}

// Zeigt Bildarchiv-Picker für einen Athleten
async function zeigeAthletenBildarchiv(athletenId) {
  const nameEl = document.getElementById(`av-vorname-${athletenId}`);
  const nachnameEl = document.getElementById(`av-nachname-${athletenId}`);
  const vorname = nameEl?.value.trim() || '';
  const nachname = nachnameEl?.value.trim() || '';
  const name = `${vorname} ${nachname}`.trim();

  if (!name) { toast('Bitte zuerst den Athletennamen eingeben', 'warning'); return; }

  toast('⏳ Suche Bilder...', 'info');
  const bilder = await ladeAthletenBilder(name);

  if (!bilder.length) {
    toast(`Keine Bilder für "${name}" in Meldungen gefunden`, 'info');
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '700px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>📸 Bildarchiv: ${esc(name)}</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <p class="text-muted mb-3" style="font-size:.85rem">${bilder.length} Bild(er) aus bestehenden Meldungen gefunden. Klicke auf ein Bild um es zu verwenden.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px">
        ${bilder.map((b,i) => `
          <div style="cursor:pointer;border-radius:8px;overflow:hidden;border:2px solid transparent;transition:border-color .2s"
            onclick="avBildAusArchivWaehlen(${athletenId}, '${esc(b.url)}', this)">
            <img src="${esc(b.url)}" alt="${esc(b.caption)}"
              style="width:100%;height:120px;object-fit:cover;display:block"
              onerror="this.parentNode.style.display='none'">
            ${b.caption ? `<div style="font-size:.7rem;padding:4px 6px;color:#888;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(b.caption)}</div>` : ''}
          </div>`).join('')}
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

async function avBildAusArchivWaehlen(athletenId, url, el) {
  // Bild als DataURL laden und cachen
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const dataUrl = await new Promise(res => {
      const reader = new FileReader();
      reader.onload = ev => res(ev.target.result);
      reader.readAsDataURL(blob);
    });
    const img = new Image();
    img.onload = () => {
      window[`_avBildObj_${athletenId}`] = img;
      // Vorschau aktualisieren
      const preview = document.getElementById(`av-bild-preview-${athletenId}`);
      if (preview) { preview.src = dataUrl; preview.style.display = 'block'; }
      toast('✅ Bild aus Archiv übernommen', 'success');
      document.querySelector('.modal-overlay')?.remove();
    };
    img.src = dataUrl;
  } catch(e) {
    toast('Fehler beim Laden: ' + e.message, 'danger');
  }
}

function avTeamfotoVorschau(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const preview = document.getElementById('av-teamfoto-preview');
    if (preview) {
      preview.src = ev.target.result;
      preview.style.display = 'block';
    }
    // DataURL für spätere Verwendung cachen
    window._avTeamfotoDataUrl = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function avBildVorschau(id, input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const preview = document.getElementById(`av-bild-preview-${id}`);
    if (preview) {
      preview.src = ev.target.result;
      preview.style.display = 'block';
    }
    // Bild-Objekt sofort laden und cachen
    const img = new Image();
    img.onload = () => { window[`_avBildObj_${id}`] = img; };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}



function avBildVorschau(id, input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    const preview = document.getElementById(`av-bild-preview-${id}`);
    if (preview) {
      preview.src = ev.target.result;
      preview.style.display = 'block';
    }
    // Bild-Objekt sofort laden und cachen
    const img = new Image();
    img.onload = () => { window[`_avBildObj_${id}`] = img; };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}




// ── Athletenvorstellung mit gespeicherten Daten wiederherstellen ──

// ── Veranstaltungs-Workspace ──────────────────────────────────
// Gespeicherte Veranstaltungen für Athletenvorstellung


// ══════════════════════════════════════════════════════════════
// ATHLETEN-PROFILE (Supabase)
// ══════════════════════════════════════════════════════════════
