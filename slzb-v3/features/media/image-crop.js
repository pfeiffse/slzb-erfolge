function outputBildCropNormalisieren(crop = {}) {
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
  const scale = Math.max(width / image.width, height / image.height) * zoom;
  return {
    x,
    y,
    width: image.width * scale,
    height: image.height * scale
  };
}

if (typeof window !== 'undefined') {
  window.outputBildCropNormalisieren = outputBildCropNormalisieren;
  window.outputBildCropGeometrie = outputBildCropGeometrie;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { outputBildCropNormalisieren, outputBildCropGeometrie };
}
