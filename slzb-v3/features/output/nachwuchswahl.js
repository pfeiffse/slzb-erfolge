// ============================================================
// SLZB-Erfolge v3 - Nachwuchswahl
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ══════════════════════════════════════════════════════════════
// FEATURE 2: NACHWUCHSSPORTLER-WAHL MODAL
// ══════════════════════════════════════════════════════════════
function zeigeNachwuchswahlModal() {
  const monatNamen = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
  const jetzt = new Date();
  const aktMonat = monatNamen[jetzt.getMonth()];
  const aktJahr = jetzt.getFullYear();

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.innerHTML = `
    <div class="modal-header">
      <h3>🏆 Nachwuchssportler-Wahl</h3>
      <button class="btn btn-ghost btn-sm close-x">✕</button>
    </div>
    <div class="modal-body" style="background:#111;padding:16px">

      <!-- Modus-Auswahl -->
      <div class="tabs mb-3" style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="tab-btn active" id="nw-tab-monat" onclick="nwModusWechsel('monat')">📅 Monat</button>
        <button class="tab-btn" id="nw-tab-jahr" onclick="nwModusWechsel('jahr')">🏆 Jahr</button>
        <button class="tab-btn" id="nw-tab-sieger" onclick="nwModusWechsel('sieger')">🥇 Sieger melden</button>
      </div>

      <!-- Monat/Jahr-Felder -->
      <div id="nw-felder-wahl" class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="color:#fff" id="nw-zeitraum-label">Monat</label>
          <input type="text" id="nw-monat" value="${esc(aktMonat)}" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group" id="nw-link-gruppe">
          <label style="color:#fff">Abstimmungslink (optional)</label>
          <input type="text" id="nw-link" placeholder="z.B. slzb.de/wahl" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
      </div>

      <!-- Sieger-Felder (nur bei Modus sieger) -->
      <div id="nw-felder-sieger" style="display:none" class="form-row cols-2 mb-3">
        <div class="form-group">
          <label style="color:#fff">Sieger/in Name <span class="required">*</span></label>
          <input type="text" id="nw-sieger-name" placeholder="Vorname Nachname" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Sportart</label>
          <input type="text" id="nw-sieger-sport" placeholder="z.B. Leichtathletik" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
        </div>
        <div class="form-group">
          <label style="color:#fff">Zeitraum (Monat/Jahr)</label>
          <input type="text" id="nw-sieger-zeitraum" placeholder="z.B. Oktober 2026" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px" value="${esc(aktMonat+' '+aktJahr)}">
        </div>
        ${posterBildInputHTML('nw-sieger-bild','Foto')}
        <div class="form-group" style="grid-column:1/-1">
          <label style="color:#fff">Erfolge (eine pro Zeile)</label>
          <textarea id="nw-sieger-erfolge" rows="4" placeholder="z.B.&#10;🥇 Berliner Meister 100m Sprint&#10;🥈 Deutsche Meisterschaft Staffel&#10;🏆 Schulrekord 200m" style="background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px;width:100%"></textarea>
        </div>
      </div>

      <!-- Kandidaten (Wahl-Modus) -->
      <div id="nw-kandidaten-bereich">
        <div id="nw-kandidaten">
          <div class="alert alert-info mb-2"><span class="alert-icon">ℹ️</span><span>Bis zu 3 Kandidaten. Fotos optional per URL.</span></div>
        </div>
        <button class="btn btn-ghost btn-sm mb-3" onclick="nwKandidatHinzu()">+ Kandidat/in hinzufügen</button>
      </div>

      <div style="text-align:center;background:#0a0a1e;padding:16px;border-radius:8px">
        <canvas id="nw-canvas" width="1080" height="1350"
          style="max-width:100%;max-height:60vh;display:block;margin:0 auto;border-radius:8px"></canvas>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost close-btn">Schließen</button>
      <button class="btn btn-outline" onclick="nwVorschau()">👁️ Vorschau</button>
      <button class="btn btn-primary" onclick="nwHerunterladen()">🖼️ PNG herunterladen</button>
    </div>`;

  modal.querySelector('.close-x').onclick = ()=>overlay.remove();
  modal.querySelector('.close-btn').onclick = ()=>overlay.remove();
  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
  window._nwModus = 'monat';
  window._nwKandidaten = [];
  nwKandidatHinzu();
}

function nwModusWechsel(modus) {
  window._nwModus = modus;
  ['monat','jahr','sieger'].forEach(m=>{
    const btn = document.getElementById(`nw-tab-${m}`);
    if (btn) btn.classList.toggle('active', m===modus);
  });
  const felder = document.getElementById('nw-felder-wahl');
  const sieger = document.getElementById('nw-felder-sieger');
  const kandidaten = document.getElementById('nw-kandidaten-bereich');
  const label = document.getElementById('nw-zeitraum-label');
  const linkGruppe = document.getElementById('nw-link-gruppe');
  const monatInput = document.getElementById('nw-monat');

  if (modus === 'sieger') {
    if (felder) felder.style.display = 'none';
    if (sieger) sieger.style.display = '';
    if (kandidaten) kandidaten.style.display = 'none';
  } else {
    if (felder) felder.style.display = '';
    if (sieger) sieger.style.display = 'none';
    if (kandidaten) kandidaten.style.display = '';
    if (modus === 'jahr') {
      if (label) label.textContent = 'Jahr';
      if (monatInput) monatInput.placeholder = 'z.B. 2026';
      if (linkGruppe) linkGruppe.style.display = '';
    } else {
      if (label) label.textContent = 'Monat';
      if (monatInput) monatInput.placeholder = '';
      if (linkGruppe) linkGruppe.style.display = '';
    }
  }
}

let _nwKandidatId = 0;
function nwBildVorschau(id, input) {
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const preview = document.getElementById('nw-bild-preview-'+id);
    const img = document.getElementById('nw-bild-img-'+id);
    if (preview && img) { img.src = e.target.result; preview.style.display = 'block'; }
  };
  reader.readAsDataURL(file);
}

function nwKandidatHinzu() {
  const container = document.getElementById('nw-kandidaten');
  if (!container) return;
  const vorh = container.querySelectorAll('.nw-kandidat').length;
  if (vorh >= 3) { toast('Maximal 3 Kandidaten','warning'); return; }
  const id = ++_nwKandidatId;
  const div = document.createElement('div');
  div.className = 'nw-kandidat card mb-2';
  div.style.padding = '12px';
  div.innerHTML = `
    <div style="display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap">
      <div style="flex:1;min-width:140px">
        <label style="color:#aaa;font-size:.75rem">Name</label>
        <input type="text" id="nw-name-${id}" placeholder="Vorname Nachname" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
      </div>
      <div style="flex:1;min-width:120px">
        <label style="color:#aaa;font-size:.75rem">Sportart</label>
        <input type="text" id="nw-sport-${id}" placeholder="z.B. Judo" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px">
      </div>
      <div style="flex:2;min-width:180px">
        <label style=\"color:#aaa;font-size:.75rem\">Foto hochladen (optional)</label>
        <input type=\"file\" id=\"nw-bild-${id}\" accept=\"image/jpeg,image/png,image/webp\" onchange=\"nwBildVorschau(${id},this)\" style=\"width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:6px;font-size:.8rem\"><div id=\"nw-bild-preview-${id}\" style=\"margin-top:4px;display:none\"><img id=\"nw-bild-img-${id}\" style=\"max-height:60px;border-radius:6px;object-fit:cover\"></div>
      </div>
      <div style="flex:2;min-width:200px">
        <label style="color:#aaa;font-size:.75rem">Erfolge (eine pro Zeile)</label>
        <textarea id="nw-erfolge-${id}" rows="2" placeholder="🥇 Berliner Meister&#10;🥈 Deutsche Meisterschaft" style="width:100%;background:#222;color:#fff;border:1px solid #444;border-radius:6px;padding:8px"></textarea>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.nw-kandidat').remove()" style="color:#E2001A;margin-top:20px">✕</button>
    </div>`;
  container.appendChild(div);
}

async function nwVorschau() {
  const modus = window._nwModus || 'monat';

  if (modus === 'sieger') {
    // Sieger-Poster
    const name = document.getElementById('nw-sieger-name')?.value||'';
    const sport = document.getElementById('nw-sieger-sport')?.value||'';
    const zeitraum = document.getElementById('nw-sieger-zeitraum')?.value||'';
    const erfolgeText = document.getElementById('nw-sieger-erfolge')?.value||'';
    const erfolge = erfolgeText.split('\n').map(s=>s.trim()).filter(Boolean);
    if (!name) { toast('Name ist Pflichtfeld','warning'); return; }
    const bildUrl = await posterBildLaden('nw-sieger-bild','poster-nachwuchs');
    await zeichneNachwuchsSiegerPoster('nw-canvas', {name, sport, zeitraum, bildUrl, erfolge});
  } else {
    // Wahl-Poster
    const monat = document.getElementById('nw-monat')?.value||'';
    const link = document.getElementById('nw-link')?.value||'';
    const kandidaten = [];
    const kandidatenRaw = [];
    document.querySelectorAll('.nw-kandidat').forEach((div)=>{
      const id = div.querySelector('[id^="nw-name-"]')?.id?.replace('nw-name-','');
      if (!id) return;
      const erfolgeRaw = document.getElementById(`nw-erfolge-${id}`)?.value||'';
      const bildInput = document.getElementById(`nw-bild-${id}`);
      kandidatenRaw.push({
        name: document.getElementById(`nw-name-${id}`)?.value||'',
        sportart: document.getElementById(`nw-sport-${id}`)?.value||'',
        bildInput,
        erfolge: erfolgeRaw.split('\n').map(s=>s.trim()).filter(Boolean),
      });
    });
    // Bilder als DataURLs laden (dauerhaft gültig, kein Revoke-Problem)
    const kandidatenMitBild = await Promise.all(kandidatenRaw.map(async k => {
      let bild = null;
      if (k.bildInput?.files?.[0]) {
        // Neues Bild: als DataURL laden
        bild = await new Promise(res => {
          const reader = new FileReader();
          reader.onload = ev => res(ev.target.result);
          reader.onerror = () => res(null);
          reader.readAsDataURL(k.bildInput.files[0]);
        });
      } else if (k.bildInput?.dataset?.vorhandeneUrl) {
        // Vorhandene URL aus Supabase direkt verwenden
        bild = k.bildInput.dataset.vorhandeneUrl;
      }
      return { ...k, bild };
    }));
    const titel = modus==='jahr' ? `Nachwuchssportler/in des Jahres ${monat}` : null;
    await zeichneNachwuchswahlPoster('nw-canvas', {monat, kandidaten: kandidatenMitBild, abstimmungslink: link, titelOverride: titel});
  }
}

function nwHerunterladen() {
  const canvas = document.getElementById('nw-canvas');
  if (!canvas) return;
  const modus = window._nwModus||'monat';
  const zeitraum = modus==='sieger'
    ? (document.getElementById('nw-sieger-zeitraum')?.value||'sieger').replace(/\s/g,'-')
    : (document.getElementById('nw-monat')?.value||'wahl').replace(/\s/g,'-');
  const prefix = modus==='sieger' ? 'Sieger' : modus==='jahr' ? 'JahresSieger' : 'Wahl';
  const a = document.createElement('a');
  a.download = `SLZB_Nachwuchs${prefix}_${zeitraum}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}
