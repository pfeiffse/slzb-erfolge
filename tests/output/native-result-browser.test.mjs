import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.ausgabeSzenenSteuerung = require('../../slzb-v3/features/athletes/athlete-renderers.js').ausgabeSzenenSteuerung;
require('../../slzb-v3/features/events/competition-result-view-model.js');
require('../../slzb-v3/features/output/podium-output.js');
const { createSportsStoryViewModel, createSportsStoryScreenHtml } =
  require('../../slzb-v3/features/output/sports-story-output.js');

const image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const competition = { id: 'event', name: 'Meisterschaft', location: 'Berlin' };
const rows = ['one', 'two', 'three'].map((id, index) => ({
  id, competition_id: 'event', result_type: index === 1 ? 'relay' : 'individual',
  discipline: index === 1 ? '4 × 100 m' : '100 m', round: 'Finale',
  result_text: '12,34 s', placement: index + 1, status: 'bestaetigt',
  participants: (index === 1 ? ['Alex', 'Sam'] : ['Alex']).map((name, position) => ({
    athlete_profile_id: `p${position}`, participant_role: position ? 'Reserve' : 'athlete',
    position: position + 1, is_reserve: Boolean(position),
    profile: { id: `p${position}`, name }
  }))
}));

function model(format, motion = false) {
  const story = createSportsStoryViewModel({
    storyType: 'selected-event-results', resultIds: ['one', 'two', 'three'],
    format, motion: { enabled: motion }
  }, rows, competition);
  for (const result of story.results) {
    result.selectedMedia = { url: image };
    result.crop = { x: 0.3, y: 0.7, zoom: 1.5 };
  }
  return story;
}

test('native broadcast renderer and standalone scenes have identical pixels and ordered results', async () => {
  const root = path.resolve('slzb-v3');
  const server = createServer(async (request, response) => {
    const file = path.resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) return response.writeHead(404).end();
    try {
      const content = await readFile(file);
      response.setHeader('content-type', file.endsWith('.js') ? 'text/javascript' : 'text/html');
      response.end(content);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN || undefined,
    args: ['--no-sandbox']
  });
  try {
    for (const [format, width, height] of [
      ['screen-16x9', 1920, 1080],
      ['screen-split', 1080, 1215],
      ['reel-9x16', 1080, 1920]
    ]) {
      const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
      const original = await context.newPage();
      const standalone = await context.newPage();
      await standalone.clock.install();
      const requests = [];
      await standalone.route('**/*', route => {
        requests.push(route.request().url());
        return route.abort();
      });
      await original.addInitScript(() => localStorage.setItem('test-manifest', JSON.stringify({
        mode: 'result', format: 'events', competition: { name: 'Fixture' },
        presentation: {
          resultId: 'fixture-result',
          competitionId: 'fixture-event',
          profileId: 'fixture-profile',
          competition: { id: 'fixture-event', name: 'Fixture', location: '' },
          athlete: { id: 'fixture-profile', name: 'Fixture Athlete' },
          result: { id: 'fixture-result', resultType: 'individual' },
          athleteOutput: {
            width: 1920,
            height: 1080,
            dataUrl: image
          },
          motionEnabled: false,
          sceneDurations: [7000, 4500, 4500]
        }
      })));
      await original.goto(`http://127.0.0.1:${server.address().port}/sports-broadcast.html?mode=manifest&manifestId=test-manifest`);
      await original.addStyleTag({ content: '#broadcast-video-export{display:none!important}' });
      const story = model(format, true);
      await standalone.setContent(createSportsStoryScreenHtml(story));
      assert.deepEqual(await standalone.locator('.scene').evaluateAll(nodes =>
        nodes.map(node => node.querySelector('.reference-result').dataset.resultId)),
      ['one', 'two', 'three']);
      assert.equal(await standalone.locator('.scene.active .reference-result').getAttribute('data-result-id'), 'one');
      for (let index = 0; index < story.results.length; index++) {
        const result = story.results[index];
        await original.evaluate(({ result, competition, image }) => {
          renderReferenceLayout(sportsStoryReferenceResultHtml(result, competition, image, result.crop));
        }, { result, competition: story.competition, image });
        const reference = original.locator('.reference-result');
        const rendered = standalone.locator('.scene.active .reference-result');
        await reference.locator('.crop-photo').waitFor();
        await original.waitForFunction(() => getComputedStyle(document.querySelector('.crop-photo')).backgroundImage.startsWith('url('));
        await standalone.waitForFunction(() => getComputedStyle(document.querySelector('.scene.active .crop-photo')).backgroundImage.startsWith('url('));
        assert.equal(await reference.innerHTML(), await rendered.innerHTML(), `${format} HTML ${result.id}`);
        const styles = locator => locator.evaluate(node => {
          const style = getComputedStyle(node);
          return ['fontFamily', 'fontSize', 'color', 'backgroundImage', 'backgroundSize', 'backgroundPosition']
            .map(key => style[key]);
        });
        assert.deepEqual(await styles(reference), await styles(rendered));
        const referencePixels = await reference.screenshot();
        const renderedPixels = await rendered.screenshot();
        assert.ok(referencePixels.equals(renderedPixels), `${format} pixels ${result.id}`);
        if (index < story.results.length - 1) {
          await standalone.locator('#next').click({ force: true });
          await standalone.locator('#next').blur();
          await standalone.mouse.move(0, 0);
        }
      }
      assert.deepEqual(requests, []);
      if (format === 'screen-16x9') {
        await standalone.clock.fastForward(8000);
        assert.equal(await standalone.locator('.scene.active .reference-result').getAttribute('data-result-id'), 'three');
        await standalone.emulateMedia({ reducedMotion: 'no-preference' });
        await standalone.waitForFunction(() => document.querySelector('.scene-controls').hidden);
        await standalone.clock.fastForward(3600);
        assert.equal(await standalone.locator('.scene.active .reference-result').getAttribute('data-result-id'), 'one');
        await standalone.emulateMedia({ reducedMotion: 'reduce' });
        await standalone.waitForFunction(() => !document.querySelector('.scene-controls').hidden);
        await standalone.clock.fastForward(8000);
        assert.equal(await standalone.locator('.scene.active .reference-result').getAttribute('data-result-id'), 'one');

        const athleteHtml = await original.evaluate(image =>
          athletAusgabeStandaloneHtml([
            { width: 1080, height: 1350, dataUrl: image },
            { width: 1080, height: 1350, dataUrl: `${image}#second` }
          ], 1000, 'events'), image);
        const athlete = await context.newPage();
        await athlete.clock.install();
        await athlete.setContent(athleteHtml);
        await athlete.clock.fastForward(2000);
        assert.equal(await athlete.locator('#athlete-output').getAttribute('src'), image);
        await athlete.locator('#next').focus();
        await athlete.locator('#next').click();
        assert.equal(await athlete.locator('#athlete-output').getAttribute('src'), `${image}#second`);
        await athlete.emulateMedia({ reducedMotion: 'no-preference' });
        await athlete.waitForFunction(() => document.querySelector('.scene-controls').hidden);
        await athlete.clock.fastForward(1000);
        assert.equal(await athlete.locator('#athlete-output').getAttribute('src'), image);

        await original.clock.install();
        await original.evaluate(image => {
          localStorage.setItem('test-manifest', JSON.stringify({
            mode: 'team', format: 'events', competition: { name: 'Test' },
            athletes: [{ id: 'p1', name: 'Alex', renderer_output: {
              width: 1080, height: 1350, dataUrl: image
            } }], results: []
          }));
          loadBroadcastManifestMode();
        }, image);
        await original.clock.fastForward(8000);
        assert.equal(await original.evaluate(() => teamSceneIndex), 0);
        await original.locator('#native-scene-controls button').last().focus();
        await original.locator('#native-scene-controls button').last().click();
        assert.equal(await original.evaluate(() => teamSceneIndex), 1);
        await original.emulateMedia({ reducedMotion: 'no-preference' });
        await original.waitForFunction(() => document.querySelector('#native-scene-controls').hidden);
        await original.clock.fastForward(7000);
        assert.equal(await original.evaluate(() => teamSceneIndex), 2);
        await original.evaluate(() => broadcastTeamWiedergabeStoppen());
        await original.clock.fastForward(8000);
        assert.equal(await original.evaluate(() => teamSceneIndex), 2);
      }
      await context.close();
    }
    const invalid = model('screen-split');
    invalid.results[0].selectedMedia.url = 'https://example.invalid/photo.png';
    assert.throws(() => createSportsStoryScreenHtml(invalid), /eingebettet/);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
