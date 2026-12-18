function outputBildCropNormalisieren(crop = {}) {
  if (!crop || typeof crop !== 'object' || Array.isArray(crop)) {
    crop = {};
  }
  const normalize = (value, fallback) => {
    const number = Number(value);
    return Number.isFinite(number) ? Math.min(1, Math.max(0, number)) : fallback;
  };
  const zoom = Number(crop.zoom);
  return {
    x: normalize(crop.x, 0.5),
    y: normalize(crop.y, 0.5),
    zoom: Number.isFinite(zoom) ? Math.min(3, Math.max(0.3, zoom)) : 1
  };
}

function outputBildCropGeometrie(image, width, height, crop = {}) {
  const { x, y, zoom } = outputBildCropNormalisieren(crop);
  const coverScale = Math.max(width / image.width, height / image.height);
  const scale = coverScale * Math.max(1, zoom);
  return {
    x,
    y,
    width: image.width * scale,
    height: image.height * scale
  };
}

const OUTPUT_BILD_CROP_FORMATS = Object.freeze([
  'screen-split',
  'screen-16x9',
  'reel-9x16',
  'feed-4x5',
  'print-a3-landscape'
]);

function outputBildCropEinstellungValidieren(crop) {
  if (!crop || typeof crop !== 'object' || Array.isArray(crop)) return null;
  const { zoom, x, y } = crop;
  if (
    typeof zoom !== 'number' || !Number.isFinite(zoom) || zoom < 0.3 || zoom > 3 ||
    typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1 ||
    typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > 1
  ) return null;
  return { zoom, x, y };
}

function outputBildCropEinstellungenNormalisieren(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return {};
  const normalized = {};
  for (const format of ['default', ...OUTPUT_BILD_CROP_FORMATS]) {
    if (!Object.hasOwn(settings, format)) continue;
    const crop = outputBildCropEinstellungValidieren(settings[format]);
    if (crop) normalized[format] = crop;
  }
  return normalized;
}

function outputBildCropFormatLaden(settings, format) {
  const normalized = outputBildCropEinstellungenNormalisieren(settings);
  return normalized[format] || normalized.default || { x: 0.5, y: 0.5, zoom: 1 };
}

function outputBildCropFormatSpeichern(settings, format, crop) {
  if (!OUTPUT_BILD_CROP_FORMATS.includes(format)) {
    throw new Error('Das Ausgabeformat kann nicht dauerhaft gespeichert werden.');
  }
  const validated = outputBildCropEinstellungValidieren(crop);
  if (!validated) throw new Error('Der Bildausschnitt enthält ungültige Werte.');
  return {
    ...outputBildCropEinstellungenNormalisieren(settings),
    [format]: validated
  };
}

function outputBildCropMedienIdGueltig(media) {
  return media?.source === 'event-result' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
      .test(String(media.mediaId || ''));
}

if (typeof window !== 'undefined') {
  window.outputBildCropNormalisieren = outputBildCropNormalisieren;
  window.outputBildCropGeometrie = outputBildCropGeometrie;
  window.OUTPUT_BILD_CROP_FORMATS = OUTPUT_BILD_CROP_FORMATS;
  window.outputBildCropEinstellungenNormalisieren = outputBildCropEinstellungenNormalisieren;
  window.outputBildCropFormatLaden = outputBildCropFormatLaden;
  window.outputBildCropFormatSpeichern = outputBildCropFormatSpeichern;
  window.outputBildCropMedienIdGueltig = outputBildCropMedienIdGueltig;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    OUTPUT_BILD_CROP_FORMATS,
    outputBildCropEinstellungValidieren,
    outputBildCropEinstellungenNormalisieren,
    outputBildCropFormatLaden,
    outputBildCropFormatSpeichern,
    outputBildCropMedienIdGueltig,
    outputBildCropNormalisieren,
    outputBildCropGeometrie
  };
}
