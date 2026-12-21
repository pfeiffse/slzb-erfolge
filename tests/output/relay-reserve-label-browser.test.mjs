import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const root = path.resolve('slzb-v3');
const screenshotDir = path.join(os.tmpdir(), 'slzb-relay-reserve-label');
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const competition = {
  id: 'synthetic-reserve-event',
  name: 'Synthetische Staffelmeisterschaft',
  location: 'Berlin'
};
const sizes = {
  events: { width: 1920, height: 1080 },
  split: { width: 1080, height: 1215 },
  reel: { width: 1080, height: 1920 }
};

function relayResult(id, participants) {
  return {
    id,
    resultType: 'relay',
    teamName: 'SLZB 4 × 100 m Staffel',
    discipline: '4 × 100 m',
    round: 'Finale',
    placement: 2,
    resultText: '48,32 s',
    participants
  };
}

function manifest(result, format) {
  return {
    mode: 'team-result',
    storyType: 'relay-result',
    competition,
    result,
    format,
    motion: { enabled: false }
  };
}

function regularMembers() {
  return [
    { profileId: 'active-1', name: 'Zoe Erste', position: 1, isReserve: false, profileMedia: pixel },
    { profileId: 'active-2', name: 'Alex Same', position: 2, isReserve: false, profileMedia: pixel },
    { profileId: 'active-3', name: 'Mia Dritte', position: 3, isReserve: false, profileMedia: pixel },
    { profileId: 'active-4', name: 'Ben Vierte', position: 4, isReserve: false, profileMedia: pixel },
    { profileId: 'reserve-5', name: 'Lena Fünfte', position: 5, isReserve: true, profileMedia: pixel }
  ];
}

test('relay reserve label is canonical, prominent, ordered and consistent in preview and standalone', async () => {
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
    const page = await browser.newPage({
      viewport: sizes.events,
      reducedMotion: 'reduce'
    });
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    const origin = `http://127.0.0.1:${server.address().port}`;

    const load = async (id, value, format) => {
      await page.setViewportSize(sizes[format]);
      await page.goto(`${origin}/sports-broadcast.html`);
      await page.evaluate(({ key, storedManifest }) => {
        localStorage.setItem(key, JSON.stringify(storedManifest));
      }, { key: id, storedManifest: value });
      await page.goto(`${origin}/sports-broadcast.html?mode=manifest&manifestId=${id}`);
      await page.waitForFunction(() => document.body.dataset.broadcastMode === 'result');
      await page.waitForFunction(() => teamScenes.length > 0);
    };

    const first = regularMembers();
    for (const [format, size] of Object.entries(sizes)) {
      await load(`reserve-${format}`, manifest(relayResult(`relay-${format}`, first), format), format);
      assert.deepEqual(await page.evaluate(() =>
        teamScenes.filter(scene => scene.athlete).map(scene => scene.athlete.name)
      ), first.map(person => person.name));
      assert.deepEqual(await page.evaluate(() =>
        teamScenes.filter(scene => scene.athlete).map(scene => scene.athlete.isReserve)
      ), [false, false, false, false, true]);
      assert.deepEqual(await page.evaluate(() => {
        const summary = teamScenes.at(-1).presentation.result;
        return [summary.placement, summary.resultText];
      }), [2, '48,32 s']);

      const reserveIndex = first.findIndex(person => person.isReserve) + 1;
      await page.evaluate(index => {
        teamSceneIndex = index;
        renderTeamScene(teamScenes[index]);
      }, reserveIndex);
      const reserveScene = page.locator('#root .athlete-scene');
      const label = reserveScene.locator('.athlete-reserve-label');
      assert.equal(await label.textContent(), 'RESERVE');
      assert.equal(await reserveScene.locator('img.athlete-photo').count(), 1);
      assert.match(await reserveScene.locator('.athlete-wins').first().textContent(), /Reserve/);
      const geometry = await page.evaluate(() => {
        const badge = document.querySelector('.athlete-reserve-label');
        const name = document.querySelector('.athlete-name');
        const badgeRect = badge.getBoundingClientRect();
        const nameRect = name.getBoundingClientRect();
        return {
          fontSize: parseFloat(getComputedStyle(badge).fontSize),
          gap: nameRect.top - badgeRect.bottom,
          top: badgeRect.top,
          bottom: nameRect.bottom,
          height: innerHeight
        };
      });
      assert.ok(geometry.fontSize >= 30, `${format}: reserve label too small`);
      assert.ok(geometry.gap >= 0, `${format}: label overlaps the member name`);
      assert.ok(geometry.top >= 0 && geometry.bottom <= geometry.height,
        `${format}: reserve label or name is clipped`);
      await page.screenshot({
        path: path.join(screenshotDir, `reserve-${format}.png`)
      });

      await page.evaluate(index => {
        teamSceneIndex = index;
        renderTeamScene(teamScenes[index]);
      }, 1);
      assert.equal(await page.locator('#root .athlete-reserve-label').count(), 0);
      if (format === 'split' || format === 'reel') {
        await page.screenshot({ path: path.join(screenshotDir, `active-${format}.png`) });
      }

      const standaloneHtml = await page.evaluate(() => broadcastDynamicStandaloneHtml());
      await page.setContent(standaloneHtml);
      await page.waitForFunction(() =>
        document.querySelectorAll('.dynamic-standalone-scene').length === 7
      );
      for (let index = 0; index < reserveIndex; index += 1) {
        await page.locator('#next').click({ force: true });
      }
      assert.equal(await page.locator('.dynamic-standalone-scene.active .athlete-reserve-label').textContent(),
        'RESERVE');
      assert.equal(
        (await page.locator('.dynamic-standalone-scene.active .athlete-name').textContent()).trim(),
        'Lena Fünfte'
      );
    }

    const alternatePosition = [
      { profileId: 'same-name-active', name: 'Alex Same', position: 1, isReserve: false, profileMedia: pixel },
      { profileId: 'same-name-reserve', name: 'Alex Same', position: 2, isReserve: true, profileMedia: null },
      { profileId: null, name: 'Mia Dritte', position: 3, isReserve: false, profileMedia: null },
      { profileId: 'active-4', name: 'Ben Vierte', position: 4, isReserve: false, profileMedia: pixel },
      { profileId: 'active-5', name: 'Zoe Fünfte', position: 5, isReserve: false, profileMedia: pixel }
    ];
    await load('reserve-alternate-position', manifest(
      relayResult('relay-alternate-position', alternatePosition), 'split'
    ), 'split');
    assert.deepEqual(await page.evaluate(() =>
      teamScenes.filter(scene => scene.athlete).map(scene => scene.athlete.id)
    ), ['same-name-active', 'same-name-reserve', '', 'active-4', 'active-5']);
    await page.evaluate(() => {
      teamSceneIndex = 1;
      renderTeamScene(teamScenes[1]);
    });
    assert.equal(await page.locator('#root .athlete-reserve-label').count(), 0);
    await page.evaluate(() => {
      teamSceneIndex = 2;
      renderTeamScene(teamScenes[2]);
    });
    assert.equal(await page.locator('#root .athlete-reserve-label').textContent(), 'RESERVE');
    assert.equal(await page.locator('#root .athlete-scene img').count(), 0);
    await page.screenshot({ path: path.join(screenshotDir, 'reserve-alternate-position-split.png') });

    await load('selected-event-reserve', {
      mode: 'sports-story-selected',
      competition,
      blocks: [{ type: 'team', result: relayResult('selected-event-relay', first) }],
      format: 'reel',
      motion: { enabled: false }
    }, 'reel');
    await page.evaluate(() => {
      teamSceneIndex = 5;
      renderTeamScene(teamScenes[5]);
    });
    assert.equal(await page.locator('#root .athlete-reserve-label').textContent(), 'RESERVE');

    const relayWithoutReserve = [
      { profileId: 'relay-active-1', name: 'Läufer Eins', position: 1, isReserve: false },
      { profileId: 'relay-active-2', name: 'Läufer Zwei', position: 2, isReserve: false },
      { profileId: 'relay-active-3', name: 'Läufer Drei', position: 3, isReserve: false },
      { profileId: 'relay-active-4', name: 'Läufer Vier', position: 4, role: 'reserve' }
    ];
    await load('relay-without-reserve', manifest(
      relayResult('relay-without-reserve-result', relayWithoutReserve), 'split'
    ), 'split');
    assert.equal(await page.evaluate(() =>
      teamScenes.filter(scene => scene.athlete).length
    ), 4);
    for (let index = 1; index <= relayWithoutReserve.length; index += 1) {
      await page.evaluate(sceneIndex => {
        teamSceneIndex = sceneIndex;
        renderTeamScene(teamScenes[sceneIndex]);
      }, index);
      assert.equal(await page.locator('#root .athlete-reserve-label').count(), 0);
    }

    const noReserve = [
      { profileId: 'team-1', name: 'Mannschaft Eins', position: 1, isReserve: false },
      { profileId: 'team-2', name: 'Mannschaft Zwei', position: 2, role: 'reserve' },
      { profileId: 'team-3', name: 'Mannschaft Drei', position: 3, isReserve: false },
      { profileId: 'team-4', name: 'Mannschaft Vier', position: 4, isReserve: false }
    ];
    await load('team-without-reserve', {
      ...manifest({
        ...relayResult('team-without-reserve-result', noReserve),
        resultType: 'team'
      }, 'split'),
      storyType: 'team-result'
    }, 'split');
    await page.evaluate(() => {
      teamSceneIndex = 1;
      renderTeamScene(teamScenes[1]);
    });
    assert.equal(await page.locator('#root .athlete-reserve-label').count(), 0);
    await page.screenshot({ path: path.join(screenshotDir, 'team-no-reserve-split.png') });

    const teamWithReserveMarker = noReserve.map((person, index) =>
      index === 1 ? { ...person, isReserve: true } : person
    );
    await load('team-reserve-marker', {
      ...manifest({
        ...relayResult('team-reserve-marker-result', teamWithReserveMarker),
        resultType: 'team'
      }, 'split'),
      storyType: 'team-result'
    }, 'split');
    await page.evaluate(() => {
      teamSceneIndex = 2;
      renderTeamScene(teamScenes[2]);
    });
    assert.equal(await page.locator('#root .athlete-reserve-label').count(), 0);
    assert.deepEqual(pageErrors, []);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
