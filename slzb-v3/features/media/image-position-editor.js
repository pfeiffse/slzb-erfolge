// ============================================================
// SLZB-Erfolge v3 - Bildpositionierungseditor
// ============================================================
function zeigeBildPositionEditor() {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  overlay.style.zIndex = '10001';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.cssText = 'max-width:520px;width:95vw';

  const zoomPct = Math.round((window._bildZoom ?? 1.0) * 100);
  const oxPct   = Math.round((window._bildOffset?.x ?? 0.5) * 100);
  const oyPct   = Math.round((window._bildOffset?.y ?? 0.5) * 100);

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🖼️ Bildausschnitt anpassen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body" style="padding-bottom:8px">

      <!-- Live-Vorschau -->
      <div style="margin-bottom:16px;text-align:center">
        <div style="font-weight:600;font-size:.8rem;color:#888;margin-bottom:6px;text-transform:uppercase;letter-spacing:.05em">Live-Vorschau</div>
        <div style="position:relative;display:inline-block;border:2px solid #E2001A;border-radius:8px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,.25)">
          <canvas id="bild-vorschau-canvas"
            style="display:block;max-width:100%;height:auto;background:#1B1C1F"
            width="360" height="270"></canvas>
          <div id="bild-vorschau-spinner"
            style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5);font-size:1.5rem">
            ⏳
          </div>
        </div>
        <div style="font-size:.7rem;color:#888;margin-top:4px">Aktualisiert sich beim Verschieben der Regler</div>
      </div>

      <!-- Zoom -->
      <div style="margin-bottom:14px">
        <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:6px">
          <span>🔍 Zoom</span>
          <span id="bild-zoom-label" style="color:#E2001A;font-size:.85rem">${zoomPct}%</span>
        </label>
        <input type="range" id="bild-zoom" min="30" max="300" step="5" value="${zoomPct}"
          style="width:100%;accent-color:#E2001A" oninput="aktualisiereBildOffset()">
        <div style="display:flex;justify-content:space-between;font-size:.72rem;color:#888">
          <span>Normal (100%)</span><span>Mittel (200%)</span><span>Max (300%)</span>
        </div>
      </div>

      <!-- Horizontal -->
      <div style="margin-bottom:14px">
        <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:6px">
          <span>↔ Horizontal</span>
          <span id="bild-ox-label" style="color:#888;font-size:.85rem">${oxPct}%</span>
        </label>
        <input type="range" id="bild-offset-x" min="0" max="100" value="${oxPct}"
          style="width:100%;accent-color:#003366" oninput="aktualisiereBildOffset()">
        <div style="display:flex;justify-content:space-between;font-size:.72rem;color:#888">
          <span>Links</span><span>Mitte</span><span>Rechts</span>
        </div>
      </div>

      <!-- Vertikal -->
      <div style="margin-bottom:14px">
        <label style="font-weight:600;display:flex;justify-content:space-between;margin-bottom:6px">
          <span>↕ Vertikal</span>
          <span id="bild-oy-label" style="color:#888;font-size:.85rem">${oyPct}%</span>
        </label>
        <input type="range" id="bild-offset-y" min="0" max="100" value="${oyPct}"
          style="width:100%;accent-color:#003366" oninput="aktualisiereBildOffset()">
        <div style="display:flex;justify-content:space-between;font-size:.72rem;color:#888">
          <span>Oben</span><span>Mitte</span><span>Unten</span>
        </div>
      </div>

      <!-- Schnellauswahl -->
      <div style="margin-bottom:8px">
        <div style="font-size:.75rem;color:#888;margin-bottom:6px;font-weight:600">Schnellauswahl:</div>
        <div class="flex gap-2" style="flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="_bildEditorReset()">⊙ Zurücksetzen</button>
          <button class="btn btn-ghost btn-sm" onclick="_bildEditorPreset(50,20,100)">↑ Gesicht oben</button>
          <button class="btn btn-ghost btn-sm" onclick="_bildEditorPreset(50,35,100)">↑ Oberes Drittel</button>
          <button class="btn btn-ghost btn-sm" onclick="_bildEditorPreset(50,50,150)">🔍 Zoom Mitte</button>
          <button class="btn btn-ghost btn-sm" onclick="_bildEditorPreset(50,25,175)">🔍 Gesicht nah</button>
        </div>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-primary" onclick="this.closest('.modal-overlay').remove();posterEditorAktualisieren()">✅ Auf Poster anwenden</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  // Vorschau sofort laden
  setTimeout(() => _bildVorschauAktualisieren(), 100);
}

// Schnellauswahl-Preset setzen
function _bildEditorPreset(ox, oy, zoom) {
  const xEl = document.getElementById('bild-offset-x');
  const yEl = document.getElementById('bild-offset-y');
  const zEl = document.getElementById('bild-zoom');
  if (xEl) xEl.value = ox;
  if (yEl) yEl.value = oy;
  if (zEl) zEl.value = zoom;
  aktualisiereBildOffset();
}

// Alles zurücksetzen
function _bildEditorReset() {
  _bildEditorPreset(50, 50, 100);
}

// Live-Vorschau im Editor-Canvas zeichnen
async function _bildVorschauAktualisieren() {
  const canvas = document.getElementById('bild-vorschau-canvas');
  const spinner = document.getElementById('bild-vorschau-spinner');
  if (!canvas) return;

  // Bild aus aktuellem Erfolg holen
  const e = window._a3Erfolg || window._bsErfolg || window._smErfolg;
  if (!e) { if (spinner) spinner.style.display = 'none'; return; }

  const bildUrl = (e.bilder && e.bilder.length > 0) ? e.bilder[0].signedUrl : null;
  if (!bildUrl) {
    if (spinner) spinner.style.display = 'none';
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1B1C1F';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#555';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Kein Bild vorhanden', canvas.width/2, canvas.height/2);
    return;
  }

  try {
    const img = await new Promise((res, rej) => {
      const i = new Image(); i.crossOrigin = 'anonymous';
      i.onload = () => res(i); i.onerror = rej;
      i.src = bildUrl;
    });

    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Bild mit aktuellen Offset/Zoom-Werten zeichnen
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    ctx.clip();
    drawCover(ctx, img, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    // Rahmen-Overlay: zeigt den "sicheren" Textbereich unten
    const safeH = Math.round(canvas.height * 0.38);
    const grad = ctx.createLinearGradient(0, canvas.height - safeH, 0, canvas.height);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.75)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, canvas.height - safeH, canvas.width, safeH);

    // Hinweis-Text
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▼ Textbereich', canvas.width/2, canvas.height - 8);

    if (spinner) spinner.style.display = 'none';
  } catch(err) {
    if (spinner) spinner.style.display = 'none';
    console.warn('Vorschau-Fehler:', err);
  }
}

function aktualisiereBildOffset() {
  const x    = parseInt(document.getElementById('bild-offset-x')?.value ?? 50) / 100;
  const y    = parseInt(document.getElementById('bild-offset-y')?.value ?? 50) / 100;
  const zoom = parseInt(document.getElementById('bild-zoom')?.value ?? 100) / 100;

  window._bildOffset = { x, y };
  window._bildZoom   = zoom;

  // Labels aktualisieren
  const zoomLbl = document.getElementById('bild-zoom-label');
  const oxLbl   = document.getElementById('bild-ox-label');
  const oyLbl   = document.getElementById('bild-oy-label');
  if (zoomLbl) zoomLbl.textContent = Math.round(zoom * 100) + '%';
  if (oxLbl)   oxLbl.textContent   = Math.round(x * 100) + '%';
  if (oyLbl)   oyLbl.textContent   = Math.round(y * 100) + '%';

  // Live-Vorschau im Editor aktualisieren (leichtgewichtig, kein volles Poster)
  _bildVorschauAktualisieren();
}

async function outputBildCropAnwenden(element, url, crop = {}) {
  if (!element || !url || typeof podiumCropBerechnen !== 'function') return;
  const image = typeof ladeBild === 'function' ? await ladeBild(url) : null;
  if (!image) return;
  const position = outputBildCropNormalisieren(crop);
  const update = () => {
    if (!element.clientWidth || !element.clientHeight) return;
    const geometry = podiumCropBerechnen(
      image,
      element.clientWidth,
      element.clientHeight,
      position
    );
    const safeUrl = String(url).replace(/["\\\n\r]/g, '\\$&');
    element.style.backgroundImage = `url("${safeUrl}")`;
    element.style.backgroundSize = `${geometry.width}px ${geometry.height}px`;
    element.style.backgroundPosition = `${geometry.x * 100}% ${geometry.y * 100}%`;
  };
  update();
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(update).observe(element);
  }
}

async function outputBildCropControls(container, results, format, onChange) {
  if (!container) return;
  if (typeof format === 'function') {
    onChange = format;
    format = null;
  }
  container.replaceChildren();
  const photoResults = (results || []).filter(result =>
    result?.mediaChoices?.length || result?.selectedMedia?.url
  );
  if (!photoResults.length) return;

  const section = document.createElement('section');
  section.className = 'card';
  section.style.cssText = 'margin-top:14px;padding:14px';
  const title = document.createElement('h3');
  title.textContent = 'Bildausschnitt anpassen';
  section.append(title);

  for (const result of photoResults) {
    const fieldset = document.createElement('fieldset');
    fieldset.style.cssText = 'border:1px solid #d5dbe2;border-radius:8px;margin:10px 0;padding:10px';
    const legend = document.createElement('legend');
    legend.textContent = result.participants?.map(person => person.name).filter(Boolean).join(', ') ||
      `Ergebnis ${result.placement || ''}`.trim();
    fieldset.append(legend);

    if (result.mediaChoices?.length) {
      const sourceLabel = document.createElement('label');
      sourceLabel.style.cssText = 'display:block;margin:8px 0;font-weight:600';
      sourceLabel.textContent = 'Fotoauswahl';
      const sourceSelect = document.createElement('select');
      sourceSelect.style.cssText = 'display:block;width:100%;margin-top:5px';
      const automatic = document.createElement('option');
      automatic.value = 'auto';
      automatic.textContent = 'Automatisch ausgewähltes Foto';
      sourceSelect.append(automatic);
      for (const choice of result.mediaChoices) {
        const option = document.createElement('option');
        option.value = choice.source;
        option.textContent = choice.source === 'event-result'
          ? 'Freigegebenes Foto zu diesem Ergebnis'
          : 'Freigegebenes Profilfoto';
        sourceSelect.append(option);
      }
      const withoutPhoto = document.createElement('option');
      withoutPhoto.value = 'none';
      withoutPhoto.textContent = 'Ohne Foto';
      sourceSelect.append(withoutPhoto);
      sourceSelect.value = result.mediaSelection || 'auto';
      sourceSelect.addEventListener('change', () => {
        result.mediaSelection = sourceSelect.value;
        result.selectedMedia = sourceSelect.value === 'auto'
          ? result.mediaChoices[0] || null
          : result.mediaChoices.find(choice => choice.source === sourceSelect.value) || null;
        result.crop = outputBildCropNormalisieren(
          typeof outputBildCropFormatLaden === 'function'
            ? outputBildCropFormatLaden(
              result.selectedMedia?.cropSettings || result.selectedMedia?.crop_settings,
              format
            )
            : null
        );
        onChange?.(result, result.crop, { mediaChanged: true });
        outputBildCropControls(container, results, format, onChange);
      });
      sourceLabel.append(sourceSelect);
      fieldset.append(sourceLabel);
    }

    if (!result.selectedMedia?.url) {
      fieldset.append(document.createTextNode('Für dieses Ergebnis ist kein freigegebenes Foto ausgewählt.'));
      section.append(fieldset);
      continue;
    }
    const savedCrop = typeof outputBildCropFormatLaden === 'function'
      ? outputBildCropFormatLaden(
        result.selectedMedia.cropSettings || result.selectedMedia.crop_settings,
        format
      )
      : null;
    const crop = outputBildCropNormalisieren(result.crop || savedCrop);
    result.crop = crop;
    const canvas = document.createElement('canvas');
    const canvasSizes = {
      'screen-16x9': [240, 135],
      'screen-split': [240, 270],
      'reel-9x16': [135, 240],
      'feed-4x5': [192, 240],
      'print-a3-landscape': [240, 170]
    };
    const [canvasWidth, canvasHeight] = canvasSizes[format] || [240, 140];
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    canvas.style.cssText = 'display:block;width:min(100%,360px);height:auto;margin:0 auto 10px;background:#1b1c1f';
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'application');
    canvas.setAttribute(
      'aria-label',
      `Bildposition für ${legend.textContent}. Mit Pfeiltasten verschieben.`
    );
    fieldset.append(canvas);

    const draw = async () => {
      const ctx = canvas.getContext('2d');
      if (!ctx || typeof ladeBild !== 'function' || typeof drawCover !== 'function') return;
      const image = await ladeBild(result.selectedMedia.url);
      if (!image) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawCover(ctx, image, 0, 0, canvas.width, canvas.height, result.crop.x, result.crop.y, result.crop.zoom);
    };
    draw();

    let dragging = false;
    const updatePositionFromPointer = event => {
      const bounds = canvas.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const x = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width));
      const y = Math.min(1, Math.max(0, (event.clientY - bounds.top) / bounds.height));
      result.crop = outputBildCropNormalisieren({
        ...result.crop,
        x,
        y
      });
      draw();
      onChange?.(result, result.crop);
    };
    canvas.addEventListener('pointerdown', event => {
      dragging = true;
      canvas.setPointerCapture?.(event.pointerId);
      updatePositionFromPointer(event);
    });
    canvas.addEventListener('pointermove', event => {
      if (dragging) updatePositionFromPointer(event);
    });
    const stopDragging = event => {
      dragging = false;
      canvas.releasePointerCapture?.(event.pointerId);
    };
    canvas.addEventListener('pointerup', stopDragging);
    canvas.addEventListener('pointercancel', stopDragging);
    canvas.addEventListener('keydown', event => {
      const step = event.shiftKey ? 0.05 : 0.01;
      let x = result.crop.x;
      let y = result.crop.y;
      if (event.key === 'ArrowLeft') x -= step;
      else if (event.key === 'ArrowRight') x += step;
      else if (event.key === 'ArrowUp') y -= step;
      else if (event.key === 'ArrowDown') y += step;
      else return;
      event.preventDefault();
      result.crop = outputBildCropNormalisieren({ ...result.crop, x, y });
      draw();
      onChange?.(result, result.crop);
    });

    for (const [key, labelText, min, max, step] of [
      ['zoom', 'Zoom', 30, 300, 5],
      ['x', 'Horizontal', 0, 100, 1],
      ['y', 'Vertikal', 0, 100, 1]
    ]) {
      const label = document.createElement('label');
      label.style.cssText = 'display:block;margin:8px 0;font-weight:600';
      const text = document.createElement('span');
      text.textContent = `${labelText}: ${key === 'zoom' ? Math.round(crop.zoom * 100) : Math.round(crop[key] * 100)}%`;
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = String(step);
      input.value = String(Math.round((key === 'zoom' ? crop.zoom : crop[key]) * 100));
      input.style.cssText = 'display:block;width:100%';
      input.setAttribute('aria-label', `${labelText} für ${legend.textContent}`);
      input.addEventListener('input', () => {
        const value = Number(input.value) / 100;
        result.crop = outputBildCropNormalisieren({
          ...result.crop,
          [key]: value
        });
        text.textContent = `${labelText}: ${key === 'zoom' ? Math.round(result.crop.zoom * 100) : Math.round(result.crop[key] * 100)}%`;
        draw();
        onChange?.(result, result.crop);
      });
      label.append(text, input);
      fieldset.append(label);
    }

    const presets = document.createElement('div');
    presets.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap';
    for (const [label, preset] of [
      ['Zurücksetzen', { x: 0.5, y: 0.5, zoom: 1 }],
      ['Gesicht oben', { x: 0.5, y: 0.2, zoom: 1 }],
      ['Oberes Drittel', { x: 0.5, y: 0.35, zoom: 1 }],
      ['Zoom Mitte', { x: 0.5, y: 0.5, zoom: 1.5 }],
      ['Gesicht nah', { x: 0.5, y: 0.25, zoom: 1.75 }]
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn btn-ghost btn-sm';
      button.textContent = label;
      button.addEventListener('click', () => {
        result.crop = outputBildCropNormalisieren(preset);
        fieldset.querySelectorAll('input[type="range"]').forEach((input, index) => {
          const key = ['zoom', 'x', 'y'][index];
          input.value = String(Math.round((key === 'zoom' ? result.crop.zoom : result.crop[key]) * 100));
          input.previousElementSibling.textContent =
            `${['Zoom', 'Horizontal', 'Vertikal'][index]}: ${Math.round((key === 'zoom' ? result.crop.zoom : result.crop[key]) * 100)}%`;
        });
        draw();
        onChange?.(result, result.crop);
      });
      presets.append(button);
    }
    fieldset.append(presets);
    const persistentMedia = typeof outputBildCropMedienIdGueltig === 'function' &&
      outputBildCropMedienIdGueltig(result.selectedMedia);
    const canSaveFormat = typeof OUTPUT_BILD_CROP_FORMATS !== 'undefined' &&
      OUTPUT_BILD_CROP_FORMATS.includes(format);
    if (persistentMedia && canSaveFormat) {
      const saveStatus = document.createElement('div');
      saveStatus.className = 'text-xs text-muted';
      saveStatus.setAttribute('role', 'status');
      saveStatus.style.cssText = 'margin-top:8px';
      const saveButton = document.createElement('button');
      saveButton.type = 'button';
      saveButton.className = 'btn btn-primary btn-sm';
      saveButton.style.cssText = 'margin-top:8px';
      const formatLabel = {
        'screen-split': 'Monitor Split 8:9',
        'screen-16x9': 'Monitor Full 16:9',
        'reel-9x16': 'Reel / Story 9:16',
        'feed-4x5': 'Social 4:5',
        'print-a3-landscape': 'A3 quer'
      }[format];
      saveButton.textContent = `Ausschnitt für ${formatLabel} speichern`;
      saveButton.addEventListener('click', async () => {
        const selectedMedia = result.selectedMedia;
        const mediaId = selectedMedia?.mediaId;
        const cropToSave = { ...result.crop };
        saveButton.disabled = true;
        saveStatus.textContent = 'Ausschnitt wird gespeichert ...';
        try {
          if (
            selectedMedia !== result.selectedMedia ||
            !outputBildCropMedienIdGueltig(selectedMedia)
          ) throw new Error('Das ausgewählte Foto hat keine sichere Ergebnismedien-ID.');
          if (typeof competitionResultMediaSchemaPruefen !== 'function') {
            throw new Error('Die Medienmigration konnte nicht geprüft werden.');
          }
          const schema = await competitionResultMediaSchemaPruefen(Backend.client);
          if (!schema.available) {
            throw new Error(
              `Dauerhafte Ausschnitte sind noch nicht verfügbar: ${schema.error || 'Migration fehlt.'}`
            );
          }
          if (selectedMedia !== result.selectedMedia) {
            throw new Error('Das Foto wurde gewechselt. Bitte den Ausschnitt erneut speichern.');
          }
          const cropSettings = outputBildCropFormatSpeichern(
            selectedMedia.cropSettings || selectedMedia.crop_settings,
            format,
            cropToSave
          );
          const { error } = await Backend.client
            .from('competition_result_media')
            .update({ crop_settings: cropSettings })
            .eq('id', mediaId);
          if (error) throw new Error(`Ausschnitt konnte nicht gespeichert werden: ${error.message}`);
          selectedMedia.cropSettings = cropSettings;
          selectedMedia.crop_settings = cropSettings;
          saveStatus.textContent = 'Ausschnitt für dieses Foto und Ausgabeformat gespeichert.';
        } catch (error) {
          saveStatus.textContent = error.message || 'Ausschnitt konnte nicht gespeichert werden.';
        } finally {
          saveButton.disabled = false;
        }
      });
      fieldset.append(saveButton, saveStatus);
    } else {
      const saveNote = document.createElement('div');
      saveNote.className = 'text-xs text-muted';
      saveNote.style.cssText = 'margin-top:8px';
      saveNote.textContent = persistentMedia
        ? 'Für dieses Ausgabeformat ist keine dauerhafte Speicherung vorgesehen.'
        : 'Ausschnitt bleibt temporär: Das Foto hat keine eindeutige Ergebnismedien-ID.';
      fieldset.append(saveNote);
    }
    section.append(fieldset);
  }
  container.append(section);
}
