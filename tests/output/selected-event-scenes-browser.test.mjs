import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const root = path.resolve('slzb-v3');
const screenshotDir = path.join(os.tmpdir(), 'slzb-selected-event-scenes');
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const competition = {
  id: 'fixture-event',
  name: '2. Deutschland-Cup 2026/2027',
  location: 'Berlin'
};
const profiles = [
  { id: 'profile-helena', name: 'Helena Unterdörfel', sportart: 'Eisschnelllauf' },
  { id: 'profile-alexandra', name: 'Alexandra Sauer', sportart: 'Eisschnelllauf' },
  { id: 'profile-same-name-a', name: 'Alex Same', sportart: 'Eisschnelllauf' },
  { id: 'profile-same-name-b', name: 'Alex Same', sportart: 'Eisschnelllauf' }
];

function individualBlock(profile, resultId, discipline, placement, performance) {
  return {
    type: 'individual',
    presentation: {
      resultId,
      profileId: profile.id,
      competition,
      athlete: {
        id: profile.id,
        name: profile.name,
        sportart: profile.sportart,
        bild_url: pixel,
        image_crop: { x: 0.3, y: 0.7, zoom: 1.5 }
      },
      result: {
        id: resultId,
        resultType: 'individual',
        discipline,
        category: 'Senioren',
        round: 'Finale',
        placement,
        medal: '',
        performance,
        sportingStatus: 'OK'
      },
      athleteOutput: {
        width: 1920,
        height: 1080,
        dataUrl: pixel
      },
      motionEnabled: false
    }
  };
}

function teamBlock() {
  return {
    type: 'team',
    result: {
      id: 'team-result',
      resultType: 'relay',
      teamName: 'SLZB Staffel',
      discipline: '4 × 100 m',
      placement: 1,
      resultText: '3:42,18 min',
      participants: [
        { profileId: 'team-p1', name: 'Staffelperson 1', profileMedia: pixel },
        { profileId: 'team-p2', name: 'Staffelperson 2', profileMedia: pixel }
      ],
      selectedMedia: { url: pixel }
    }
  };
}

function manifest(blocks, format = 'events') {
  return {
    mode: 'sports-story-selected',
    competition,
    blocks,
    format,
    motion: { enabled: false }
  };
}

test('selected event scenes deduplicate athletes, retain result order and work in all monitor formats', async () => {
  await mkdir(screenshotDir, { recursive: true });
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
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROME_BIN || undefined,
      args: ['--no-sandbox']
    });
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      reducedMotion: 'reduce'
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    const origin = `http://127.0.0.1:${server.address().port}`;
    await page.goto(`${origin}/sports-broadcast.html`);
    const athleteOutputs = await page.evaluate(async ({ profiles, imageUrl }) => {
      const image = new Image();
      image.src = imageUrl;
      await image.decode();
      const outputs = {};
      for (const profile of profiles) {
        outputs[profile.id] = await athletAusgabeAlsBild({
          veranstaltung: '2. Deutschland-Cup 2026/2027',
          ort: 'Berlin',
          sportart: profile.sportart,
          akzent: 'blau',
          name: profile.name,
          bild: image
        }, 1920, 1080, { x: 0.3, y: 0.7, zoom: 1.5 }, zeichneAthletPortrait);
      }
      return outputs;
    }, { profiles, imageUrl: pixel });
    const load = async (id, value, size) => {
      await page.setViewportSize(size);
      for (const block of value.blocks) {
        if (block.type === 'individual') {
          block.presentation.athleteOutput = athleteOutputs[block.presentation.profileId];
        }
      }
      await page.goto(`${origin}/sports-broadcast.html`);
      await page.evaluate(({ key, storedManifest }) => {
        localStorage.setItem(key, JSON.stringify(storedManifest));
      }, { key: id, storedManifest: value });
      await page.goto(`${origin}/sports-broadcast.html?mode=manifest&manifestId=${id}`);
      await page.waitForFunction(() => document.body.dataset.broadcastMode === 'result');
      await page.waitForFunction(() => teamScenes.length > 0);
    };
    const dimensions = {
      events: { width: 1920, height: 1080 },
      split: { width: 1080, height: 1215 },
      reel: { width: 1080, height: 1920 }
    };
    const referenceBlocks = [
      individualBlock(profiles[0], 'helena-1000m', '1000 m', 1, '1:26,18 min'),
      individualBlock(
        profiles[0],
        'helena-mehrkampf',
        'Mehrkampf 500m/1500m/1000m/3000m',
        1,
        '170,228'
      ),
      individualBlock(profiles[1], 'alexandra-500m', '500 m', 2, '45,12 s')
    ];
    const expectedTypes = ['athlete', 'summary', 'summary', 'athlete', 'summary'];
    const expectedResultIds = [
      'helena-1000m',
      'helena-1000m',
      'helena-mehrkampf',
      'alexandra-500m',
      'alexandra-500m'
    ];

    await load('selected-one-result', manifest([
      individualBlock(profiles[0], 'one-result', '1000 m', 1, '1:26,18 min')
    ]), dimensions.events);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(scene => scene.type)),
      ['athlete', 'summary']);

    await load('selected-two-results', manifest([
      individualBlock(profiles[0], 'two-result-one', '1000 m', 1, '1:26,18 min'),
      individualBlock(profiles[0], 'two-result-two', '500 m', 2, '45,12 s')
    ]), dimensions.events);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(scene => scene.type)),
      ['athlete', 'summary', 'summary']);

    await load('selected-same-name', manifest([
      individualBlock(profiles[2], 'same-name-one', '1000 m', 1, '1:26,18 min'),
      individualBlock(profiles[3], 'same-name-two', '500 m', 2, '45,12 s')
    ]), dimensions.events);
    assert.deepEqual(await page.evaluate(() => teamScenes
      .filter(scene => scene.type === 'athlete')
      .map(scene => scene.presentation.profileId)), [
      'profile-same-name-a',
      'profile-same-name-b'
    ]);

    await load('selected-interleaved', manifest([
      individualBlock(profiles[0], 'interleaved-one', '1000 m', 1, '1:26,18 min'),
      individualBlock(profiles[1], 'interleaved-two', '500 m', 2, '45,12 s'),
      individualBlock(profiles[0], 'interleaved-three', 'Mehrkampf 500m/1500m/1000m/3000m', 1, '170,228')
    ]), dimensions.events);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(scene => scene.type)),
      ['athlete', 'summary', 'athlete', 'summary', 'summary']);
    assert.deepEqual(await page.evaluate(() => teamScenes
      .filter(scene => scene.type === 'summary')
      .map(scene => scene.presentation.resultId)), [
      'interleaved-one',
      'interleaved-two',
      'interleaved-three'
    ]);
    assert.equal(await page.evaluate(() => teamScenes.at(-1).presentation.result.discipline),
      'Mehrkampf 500m/1500m/1000m/3000m');

    await load('selected-mixed-team', manifest([
      individualBlock(profiles[0], 'before-team', '1000 m', 1, '1:26,18 min'),
      teamBlock(),
      individualBlock(profiles[0], 'after-team', '500 m', 2, '45,12 s')
    ]), dimensions.events);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(scene => scene.type)), [
      'athlete', 'summary', 'intro', 'athlete', 'athlete', 'summary', 'summary'
    ]);
    assert.deepEqual(await page.evaluate(() => teamScenes
      .filter(scene => scene.presentation?.family === 'sports-team-result')
      .map(scene => scene.type)), ['intro', 'summary']);

    const wipeManifest = manifest([
      individualBlock(profiles[0], 'wipe-result-one', '1000 m', 1, '1:26,18 min'),
      individualBlock(profiles[0], 'wipe-result-two', '500 m', 2, '45,12 s')
    ]);
    wipeManifest.motion.enabled = true;
    for (const block of wipeManifest.blocks) block.presentation.motionEnabled = true;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await load('selected-original-wipe', wipeManifest, dimensions.events);
    await page.evaluate(() => {
      window._nativeSceneController.next();
    });
    assert.equal(await page.locator('#wipe.go').count(), 1);
    await page.waitForTimeout(1100);
    assert.equal(await page.locator('#wipe.go').count(), 0);
    const wipeStandalone = await page.evaluate(() => broadcastDynamicStandaloneHtml());
    await page.setContent(wipeStandalone);
    await page.evaluate(() => document.getElementById('next').click());
    assert.equal(await page.locator('#wipe.go').count(), 1);
    await page.waitForTimeout(1100);
    assert.equal(await page.locator('#wipe.go').count(), 0);
    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const [format, size] of Object.entries(dimensions)) {
      await load(`selected-reference-${format}`, manifest(referenceBlocks, format), size);
      assert.deepEqual(await page.evaluate(() => teamScenes.map(scene => scene.type)), expectedTypes);
      assert.deepEqual(await page.evaluate(() => teamScenes.map(scene =>
        scene.presentation?.resultId || scene.athlete.presentation.resultId
      )), expectedResultIds);
      assert.deepEqual(await page.evaluate(() => teamScenes.map(broadcastTeamSceneDuration)),
        [7000, 4500, 4500, 7000, 4500]);
      assert.equal(await page.locator('#root').evaluate(node =>
        node.scrollHeight <= node.clientHeight + 1
      ), true);
      assert.equal(await page.evaluate(() => document.body.dataset.broadcastFormat), format);

      for (let index = 0; index < expectedTypes.length; index++) {
        if (index > 0) {
          await page.locator('#native-scene-controls button').nth(1).click();
          await page.waitForFunction(expected => teamSceneIndex === expected, index);
        }
        await page.screenshot({
          path: path.join(screenshotDir, `${format}-scene-${index + 1}.png`)
        });
        if (expectedTypes[index] === 'athlete') {
          assert.equal(await page.evaluate(() => teamScenes[teamSceneIndex]
            .athlete.renderer_output.dataUrl.startsWith('data:image/')), true);
          assert.equal(await page.evaluate(() => teamScenes[teamSceneIndex]
            .athlete.presentation.athlete.image_crop.zoom), 1.5);
        } else {
          assert.equal(await page.evaluate(() => teamScenes[teamSceneIndex]
            .presentation.resultId), expectedResultIds[index]);
        }
      }

      const standaloneHtml = await page.evaluate(() => broadcastDynamicStandaloneHtml());
      const approvedPhoto = await page.evaluate(() => teamScenes[0].athlete.bild_url);
      assert.ok(standaloneHtml.includes(approvedPhoto));
      assert.doesNotMatch(standaloneHtml, /<script[^>]+src=/i);
      assert.doesNotMatch(standaloneHtml, /<img[^>]+src=["']https?:/i);
      await page.setContent(standaloneHtml);
      assert.equal(await page.locator('.dynamic-standalone-scene').count(), 5);
      assert.ok((await page.locator('.dynamic-standalone-scene.active').innerHTML()).length > 0);
      assert.match(await page.locator('.dynamic-standalone-scene.active').innerHTML(),
        /data:image\//);
      assert.equal(await page.evaluate(() => document.body.dataset.broadcastFormat), format);
      for (let index = 1; index < expectedTypes.length; index++) {
        await page.locator('#next').click();
        await page.waitForFunction(expected => document.querySelectorAll(
          '.dynamic-standalone-scene.active'
        ).length === 1 && document.querySelectorAll('.dynamic-standalone-scene')[expected]
          .classList.contains('active'), index);
        const activeScene = page.locator('.dynamic-standalone-scene.active');
        if (expectedTypes[index] === 'athlete') {
          assert.match(await activeScene.innerHTML(), /data:image\//);
        } else {
          const text = await activeScene.innerText();
          assert.match(text, {
            1: /1000 m/,
            2: /Mehrkampf 500m\/1500m\/1000m\/3000m/,
            4: /500 m/
          }[index]);
        }
      }
    }
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
