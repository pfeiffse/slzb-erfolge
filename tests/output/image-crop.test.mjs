import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(
  new URL("../../slzb-v3/features/media/image-crop.js", import.meta.url),
  "utf8"
);

function loadCropApi() {
  const context = { window: {} };
  vm.createContext(context);
  vm.runInContext(source, context);
  return context.window;
}

test("crop normalization safely handles null, empty, and non-finite values", () => {
  const api = loadCropApi();

  for (const crop of [
    null,
    {},
    {
    x: Infinity,
    y: -Infinity,
    zoom: Infinity
    }
  ]) {
    const normalized = api.outputBildCropNormalisieren(crop);
    assert.equal(normalized.x, 0.5);
    assert.equal(normalized.y, 0.5);
    assert.equal(normalized.zoom, 1);
  }
});

test("crop geometry never creates an empty image area", () => {
  const api = loadCropApi();
  const geometry = api.outputBildCropGeometrie(
    { width: 400, height: 600 },
    1080,
    1215,
    { x: 0.5, y: 0.5, zoom: 0.3 }
  );

  assert.ok(geometry.width >= 1080);
  assert.ok(geometry.height >= 1215);
});
