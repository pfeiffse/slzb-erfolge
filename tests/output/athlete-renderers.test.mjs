import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = fs.readFileSync(
  new URL("../../slzb-v3/features/athletes/athlete-renderers.js", import.meta.url),
  "utf8"
);

test("athlete image export invokes the original renderer and restores crop settings", async () => {
  const calls = [];
  const originalOffset = { x: 0.2, y: 0.7 };
  const context = {
    window: { _bildOffset: originalOffset, _bildZoom: 1.5 },
    document: {
      createElement(tag) {
        assert.equal(tag, "canvas");
        return {
          width: 0,
          height: 0,
          getContext(type) {
            assert.equal(type, "2d");
            return {};
          },
          toDataURL(type) {
            assert.equal(type, "image/png");
            return "data:image/png;base64,fixture";
          }
        };
      }
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  context.zeichneAthletQuadrat = async (ctx, width, height, options) => {
    calls.push({
      ctx,
      width,
      height,
      options,
      offset: { ...context.window._bildOffset },
      zoom: context.window._bildZoom
    });
  };

  const options = { name: "Test Athlete", sportart: "Schwimmen" };
  const output = await context.athletAusgabeAlsBild(options);

  assert.deepEqual(
    { width: output.width, height: output.height, dataUrl: output.dataUrl },
    {
      width: 1080,
      height: 1350,
      dataUrl: "data:image/png;base64,fixture"
    }
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].width, 1080);
  assert.equal(calls[0].height, 1350);
  assert.equal(calls[0].options, options);
  assert.deepEqual(calls[0].offset, { x: 0.5, y: 0.5 });
  assert.equal(calls[0].zoom, 1);
  assert.equal(context.window._bildOffset, originalOffset);
  assert.equal(context.window._bildZoom, 1.5);
});

test("athlete image export restores crop settings when rendering fails", async () => {
  const originalOffset = { x: 0.3, y: 0.6 };
  const context = {
    window: { _bildOffset: originalOffset, _bildZoom: 1.25 },
    document: {
      createElement: () => ({
        getContext: () => ({}),
        toDataURL: () => "data:image/png;base64,unused"
      })
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  context.zeichneAthletQuadrat = async () => {
    throw new Error("render failed");
  };

  await assert.rejects(
    context.athletAusgabeAlsBild({ name: "Test Athlete" }),
    /render failed/
  );
  assert.equal(context.window._bildOffset, originalOffset);
  assert.equal(context.window._bildZoom, 1.25);
});

test("athlete image export treats null and invalid crop values as the centered default", async () => {
  const cases = [null, undefined, {}, { x: null, y: Infinity, zoom: -2 }];
  for (const crop of cases) {
    let renderedCrop;
    const context = {
      window: {},
      document: {
        createElement: () => ({
          getContext: () => ({}),
          toDataURL: () => "data:image/png;base64:null-crop"
        })
      }
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    context.zeichneAthletPortrait = async () => {
      renderedCrop = {
        x: context.window._bildOffset?.x,
        y: context.window._bildOffset?.y,
        zoom: context.window._bildZoom
      };
    };

    await context.athletAusgabeAlsBild(
      { name: "Alexandra Sauer" },
      1080,
      1215,
      crop,
      context.zeichneAthletPortrait
    );

    assert.deepEqual(renderedCrop, { x: 0.5, y: 0.5, zoom: 1 });
  }
});

test("athlete image export can use the original portrait renderer in full monitor dimensions", async () => {
  const calls = [];
  const context = {
    window: {},
    document: {
      createElement: () => ({
        getContext: () => ({}),
        toDataURL: () => "data:image/png;base64,monitor"
      })
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  context.zeichneAthletPortrait = async (ctx, width, height, options) => {
    calls.push({
      ctx,
      width,
      height,
      options,
      offset: { ...context.window._bildOffset },
      zoom: context.window._bildZoom
    });
  };
  const options = { name: "Ada Beispiel", sportart: "Schwimmen" };
  const output = await context.athletAusgabeAlsBild(
    options,
    1920,
    1080,
    { x: 0.3, y: 0.7, zoom: 1.5 },
    context.zeichneAthletPortrait
  );

  assert.deepEqual(
    { width: output.width, height: output.height, dataUrl: output.dataUrl },
    { width: 1920, height: 1080, dataUrl: "data:image/png;base64,monitor" }
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0].width, 1920);
  assert.equal(calls[0].height, 1080);
  assert.equal(calls[0].options, options);
  assert.deepEqual(calls[0].offset, { x: 0.3, y: 0.7 });
  assert.equal(calls[0].zoom, 1.5);
  assert.equal(context.window._bildOffset, undefined);
  assert.equal(context.window._bildZoom, undefined);
  await assert.rejects(
    context.athletAusgabeAlsBild(options, 1920, 0),
    /Ungültige Abmessungen/
  );
});

test("standalone embeds finished renderer images without external dependencies", () => {
  const context = {};
  vm.createContext(context);
  vm.runInContext(source, context);

  const first = {
    width: 1080,
    height: 1350,
    dataUrl: "data:image/png;base64,first"
  };
  const second = {
    width: 1080,
    height: 1350,
    dataUrl: "data:image/png;base64,second"
  };
  const html = context.athletAusgabeStandaloneHtml([first, second], 5000);

  assert.ok(html.includes(first.dataUrl));
  assert.ok(html.includes(second.dataUrl));
  assert.ok(html.includes("athletAusgabeSzenenLayout"));
  assert.ok(html.includes("background:#000"));
  assert.ok(html.includes("ausgabeSzenenSteuerung"));
  assert.ok(!/https?:\/\//.test(html));
  assert.ok(!html.includes("wipe"));
  assert.throws(
    () => context.athletAusgabeStandaloneHtml([{ ...first, height: 1080 }]),
    /gültigen Originalausgaben/
  );
});
