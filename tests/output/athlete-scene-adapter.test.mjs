import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(
  new URL("../../slzb-v3/features/athletes/athlete-renderers.js", import.meta.url),
  "utf8"
);
const context = {};
vm.createContext(context);
vm.runInContext(source, context);

const output = {
  width: 1080,
  height: 1350,
  dataUrl: "data:image/png;base64,fixture"
};

test("scene adapter proportionally fits the original output into all target formats", () => {
  const expected = [
    ["events", 1920, 1080, 864, 1080, 528, 0],
    ["split", 1080, 1215, 972, 1215, 54, 0],
    ["story", 1080, 1920, 1080, 1350, 0, 285]
  ];

  for (const [format, targetWidth, targetHeight, imageWidth, imageHeight, imageX, imageY] of expected) {
    const layout = context.athletAusgabeSzenenLayout(output, format);
    assert.deepEqual(
      JSON.parse(JSON.stringify(layout)),
      {
        targetWidth,
        targetHeight,
        stageX: 0,
        stageY: 0,
        stageWidth: targetWidth,
        stageHeight: targetHeight,
        imageX,
        imageY,
        imageWidth,
        imageHeight,
        scale: imageWidth / output.width
      }
    );
    assert.equal(imageWidth / imageHeight, output.width / output.height);
    assert.ok(imageX >= 0 && imageY >= 0);
    assert.ok(imageX + imageWidth <= targetWidth);
    assert.ok(imageY + imageHeight <= targetHeight);
  }
});

test("scene adapter centers the target stage in a smaller available viewport", () => {
  const layout = context.athletAusgabeSzenenLayout(output, "events", 960, 540);
  assert.deepEqual(
    JSON.parse(JSON.stringify(layout)),
    {
      targetWidth: 1920,
      targetHeight: 1080,
      stageX: 0,
      stageY: 0,
      stageWidth: 960,
      stageHeight: 540,
      imageX: 264,
      imageY: 0,
      imageWidth: 432,
      imageHeight: 540,
      scale: 0.4
    }
  );
});

test("standalone embeds the shared adapter and finished image without external layout assets", () => {
  const html = context.athletAusgabeStandaloneHtml([output], 5000, "split");
  assert.ok(html.includes('data:image/png;base64,fixture'));
  assert.ok(html.includes("function athletAusgabeSzenenLayout"));
  assert.ok(html.includes("const format=\"split\""));
  assert.ok(html.includes("layout.targetWidth"));
  assert.ok(html.includes("background:#000"));
  assert.ok(!/https?:\/\//.test(html));
  assert.ok(!/wipe|header|overlay/i.test(html));
  assert.throws(
    () => context.athletAusgabeStandaloneHtml([output], 5000, "unknown"),
    /Ungültiges Format/
  );
});
