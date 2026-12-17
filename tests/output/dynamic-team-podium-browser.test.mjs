import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const root = path.resolve('slzb-v3');
const screenshotDir = path.join(os.tmpdir(), 'slzb-output-006b2e');
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const competition = {
  id: 'event-1',
  name: 'Berliner Meisterschaften',
  location: 'Berlin'
};

function teamResult(id, resultType = 'team') {
  return {
    id,
    resultType,
    teamName: resultType === 'relay' ? 'SLZB 4 × 100 m Staffel' : 'SLZB Mannschaft',
    discipline: resultType === 'relay' ? '4 × 100 m Freistil' : 'Teamwertung',
    category: 'U18',
    round: 'Finale',
    placement: 1,
    resultText: '3:42,18 min',
    participants: [
      { profileId: 'p-2', name: 'Zoe Zweite', position: 1, role: 'Start', profileMedia: pixel },
      { profileId: 'p-1', name: 'Alex Erste', position: 2, role: 'Schluss', profileMedia: pixel }
    ],
    selectedMedia: { url: pixel }
  };
}

function podiumResult(id, placement, isTeam = false) {
  return {
    id,
    resultType: isTeam ? 'team' : 'individual',
    teamName: isTeam ? `SLZB Team Platz ${placement}` : '',
    discipline: '100 m Freistil',
    category: 'U18',
    round: 'Finale',
    placement,
    medal: ['Bronze', 'Silber', 'Gold'][placement - 1],
    resultText: `${58 + placement},42 s`,
    isTeam,
    participants: isTeam
      ? [
          { profileId: `p-${placement}-2`, name: `Teammitglied B${placement}`, profileMedia: pixel },
          { profileId: `p-${placement}-1`, name: `Teammitglied A${placement}`, profileMedia: pixel }
        ]
      : [{ profileId: `p-${placement}`, name: `Athlet Platz ${placement}`, profileMedia: pixel }],
    selectedMedia: { url: pixel }
  };
}

test('dynamic team, relay and podium share broadcast scenes and standalone rendering', async () => {
  await mkdir(screenshotDir, { recursive: true });
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://localhost');
    const file = path.resolve(root, '.' + url.pathname);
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
  let context;
  try {
    browser = await chromium.launch({
      executablePath: process.env.CHROME_BIN || undefined,
      args: ['--no-sandbox']
    });
    context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      reducedMotion: 'reduce'
    });
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const load = async (manifestId, manifest, size) => {
      await page.setViewportSize(size);
      await page.goto(origin);
      await page.evaluate(({ id, value }) => localStorage.setItem(id, JSON.stringify(value)), {
        id: manifestId,
        value: manifest
      });
      await page.goto(`${origin}/sports-broadcast.html?mode=manifest&manifestId=${manifestId}`);
      await page.waitForFunction(() => document.body.dataset.broadcastMode === 'result');
      await page.locator('#root .scene, #root .athlete-scene').first().waitFor();
    };
    const sizes = {
      events: { width: 1920, height: 1080 },
      split: { width: 1080, height: 1215 },
      reel: { width: 1080, height: 1920 }
    };

    for (const [resultType, prefix] of [['team', 'team'], ['relay', 'relay']]) {
      for (const [format, size] of Object.entries(sizes)) {
        const result = teamResult(`${prefix}-${format}`, resultType);
        const id = `fixture-${prefix}-${format}`;
        await load(id, {
          mode: 'team-result',
          storyType: resultType === 'relay' ? 'relay-result' : 'team-result',
          competition,
          result,
          format,
          motion: { enabled: false }
        }, size);
        if (prefix === 'team' && format === 'events') {
          await page.evaluate(({ competition }) => {
            document.body.dataset.broadcastMode = 'team';
            document.body.dataset.broadcastFormat = 'events';
            renderTeamScene({
              type: 'intro',
              competition,
              athletes: [{ name: 'SLZB Athletinnen und Athleten' }],
              results: []
            });
          }, { competition });
          await page.screenshot({ path: path.join(screenshotDir, 'original-team-intro.png') });
          await load(id, {
            mode: 'team-result',
            storyType: 'team-result',
            competition,
            result,
            format,
            motion: { enabled: false }
          }, size);
        }
        assert.equal(await page.evaluate(() => teamScenes.length), 4);
        assert.deepEqual(await page.evaluate(() =>
          teamScenes.filter(scene => scene.athlete).map(scene => scene.athlete.name)
        ), ['Zoe Zweite', 'Alex Erste']);
        assert.equal(await page.locator('#root .reference-result').count(), 0);
        assert.equal(await page.locator('#root .content').first().evaluate(node =>
          node.scrollHeight <= node.clientHeight + 1
        ), true);
        await page.screenshot({ path: path.join(screenshotDir, `${prefix}-${format}.png`) });
        const controls = page.locator('#native-scene-controls button');
        await controls.nth(1).click();
        await page.getByText('Zoe Zweite').waitFor();
        assert.equal(await page.locator('#root .athlete-wins').first().evaluate(node =>
          getComputedStyle(node).opacity
        ), '1');
        await controls.nth(1).click();
        await page.getByText('Alex Erste').waitFor();
        await controls.nth(1).click();
        await page.getByText('3:42,18 min').waitFor();
        if (prefix === 'team' && format === 'events') {
          const html = await page.evaluate(() => broadcastDynamicStandaloneHtml());
          await page.setContent(html);
          await page.waitForFunction(() => document.querySelectorAll('.dynamic-standalone-scene').length === 4);
          assert.equal(await page.locator('img').evaluateAll(images =>
            images.every(image => image.complete && image.naturalWidth > 0)
          ), true);
        }
      }
    }

    const fullPodium = {
      mode: 'podium',
      competition,
      discipline: { name: '100 m Freistil', category: 'U18', round: 'Finale' },
      results: [podiumResult('place-1', 1), podiumResult('place-2', 2), podiumResult('place-3', 3, true)],
      format: 'events',
      motion: { enabled: false }
    };
    await load('fixture-podium-full', fullPodium, sizes.events);
    assert.deepEqual(await page.evaluate(() => teamScenes.slice(1).map(scene =>
      scene.presentation.result.placement
    )), [3, 2, 1]);
    await page.screenshot({ path: path.join(screenshotDir, 'podium-event.png') });
    for (const [index, place] of [3, 2, 1].entries()) {
      await page.locator('#native-scene-controls button').nth(1).click();
      await page.waitForFunction(expected => teamSceneIndex === expected, index + 1);
      if (place === 1) {
        assert.equal(await page.locator('#root .athlete-wins').first().evaluate(node =>
          getComputedStyle(node).opacity
        ), '1');
      }
      await page.screenshot({ path: path.join(screenshotDir, `podium-place-${place}.png`) });
    }

    const partial = {
      ...fullPodium,
      results: [podiumResult('place-1', 1), podiumResult('place-3', 3)],
      format: 'split'
    };
    await load('fixture-podium-partial', partial, sizes.split);
    assert.equal(await page.evaluate(() => teamScenes.length), 3);
    assert.deepEqual(await page.evaluate(() => teamScenes.slice(1).map(scene =>
      scene.presentation.result.placement
    )), [3, 1]);
    await page.locator('#native-scene-controls button').nth(1).click();
    await page.waitForFunction(() => teamSceneIndex === 1);
    await page.screenshot({ path: path.join(screenshotDir, 'podium-split-partial.png') });

    const reel = { ...fullPodium, format: 'reel' };
    await load('fixture-podium-reel', reel, sizes.reel);
    await page.locator('#native-scene-controls button').nth(1).click();
    await page.waitForFunction(() => teamSceneIndex === 1);
    await page.screenshot({ path: path.join(screenshotDir, 'podium-reel.png') });
    const standalone = await page.evaluate(() => broadcastDynamicStandaloneHtml());
    await page.setContent(standalone);
    await page.waitForFunction(() => document.querySelectorAll('.dynamic-standalone-scene').length === 4);

    await page.goto(origin);
    await page.setContent('<select id="broadcast-competition"><option value="event-1">Event</option></select>');
    for (const script of [
      'features/events/competition-result-view-model.js',
      'features/media/image-crop.js',
      'features/athletes/athlete-renderers.js',
      'features/output/podium-output.js',
      'features/output/sports-story-output.js',
      'features/output/broadcast-studio.js'
    ]) {
      await page.addScriptTag({ url: `${origin}/${script}` });
    }
    await page.evaluate(({ competition, team, relay, podium, image }) => {
      window.APP = {};
      window.esc = value => String(value ?? '');
      window._competitionsVerwaltung = [{
        ...competition,
        participants: [],
        results: [
          {
            ...team,
            competition_id: competition.id,
            result_type: 'team',
            participants: team.participants.map(person => ({
              athlete_profile_id: person.profileId,
              participant_role: person.role,
              position: person.position,
              is_reserve: false,
              profile: { id: person.profileId, name: person.name, bild_url: image }
            }))
          },
          {
            ...relay,
            competition_id: competition.id,
            result_type: 'relay',
            participants: relay.participants.map(person => ({
              athlete_profile_id: person.profileId,
              participant_role: person.role,
              position: person.position,
              is_reserve: false,
              profile: { id: person.profileId, name: person.name, bild_url: image }
            }))
          },
          ...podium
        ]
      }];
      window.pruefeDatenschutzKanal = async names => ({
        allowed: true,
        decisions: names.map(name => ({
          name,
          nameBlocked: false,
          photoBlocked: false,
          entry: { foto_events: false, foto_social: false }
        }))
      });
    }, {
      competition,
      team: teamResult('ui-team'),
      relay: teamResult('ui-relay', 'relay'),
      podium: [1, 2, 3].map(placement => ({
        id: `ui-podium-${placement}`,
        competition_id: competition.id,
        result_type: 'individual',
        discipline: '100 m Freistil',
        category: 'U18',
        round: 'Finale',
        placement,
        result_text: `${58 + placement},42 s`,
        participants: [{
          athlete_profile_id: `ui-podium-profile-${placement}`,
          participant_role: 'athlete',
          position: 1,
          is_reserve: false,
          profile: {
            id: `ui-podium-profile-${placement}`,
            name: `UI Athlet Platz ${placement}`,
            bild_url: pixel
          }
        }]
      })),
      image: pixel
    });
    for (const storyType of ['team-result', 'relay-result']) {
      await page.evaluate(type => broadcastSportsStoryOeffnen(type), storyType);
      await page.locator('input[name="sports-story-result"]').first().check();
      assert.equal(await page.locator('#sports-story-format').inputValue(), 'screen-16x9');
      await page.locator('#sports-story-preview-button').click();
      const frame = page.locator('#sports-story-preview iframe');
      await frame.waitFor();
      await frame.contentFrame().locator('#root .scene').first().waitFor();
      assert.equal(await page.locator('#sports-story-create-button').isEnabled(), true);
      await frame.contentFrame().locator('#native-scene-controls button').nth(1).click();
      await frame.contentFrame().getByText('Zoe Zweite').waitFor();
      await page.locator('.modal-overlay').first().evaluate(node => node.remove());
    }
    await page.evaluate(() => broadcastPodiumOeffnen());
    await page.locator('#podium-preview-button').click();
    const podiumFrame = page.locator('#podium-output-preview iframe');
    await podiumFrame.waitFor();
    const podiumPreview = podiumFrame.contentFrame();
    await podiumPreview.locator('#root .scene').first().waitFor();
    assert.deepEqual(await podiumPreview.locator('body').evaluate(() =>
      teamScenes.slice(1).map(scene => scene.presentation.result.placement)
    ), [3, 2, 1]);
    await podiumPreview.locator('#native-scene-controls button').nth(1).click();
    await podiumPreview.getByText('UI Athlet Platz 3').waitFor();
    assert.equal(await page.locator('#podium-create-button').isEnabled(), true);
    const [podiumDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#podium-create-button').click()
    ]);
    assert.equal(podiumDownload.suggestedFilename(), 'slzb-podium-schulmonitor.html');
    assert.deepEqual(pageErrors, []);

    const motionContext = await browser.newContext({
      viewport: sizes.events,
      reducedMotion: 'no-preference'
    });
    try {
      const motionPage = await motionContext.newPage();
      const wipeChecks = [
        ['team-result', 'events'],
        ['team-result', 'split'],
        ['team-result', 'reel'],
        ['podium', 'events'],
        ['podium', 'split'],
        ['podium', 'reel']
      ];
      for (const [mode, format] of wipeChecks) {
        await motionPage.setViewportSize(sizes[format]);
        await motionPage.goto(origin);
        const id = `wipe-${mode}-${format}`;
        const manifest = mode === 'podium'
          ? { ...fullPodium, format, motion: { enabled: true } }
          : {
              mode: 'team-result',
              storyType: 'team-result',
              competition,
              result: teamResult(id),
              format,
              motion: { enabled: true }
            };
        await motionPage.evaluate(({ manifestId, value }) =>
          localStorage.setItem(manifestId, JSON.stringify(value)), { manifestId: id, value: manifest });
        await motionPage.goto(`${origin}/sports-broadcast.html?mode=manifest&manifestId=${id}`);
        await motionPage.waitForFunction(() => document.body.dataset.broadcastMode === 'result');
        await motionPage.evaluate(() => window._nativeSceneController.next());
        assert.equal(await motionPage.locator('#wipe').evaluate(node => node.classList.contains('go')), true);
        if (mode === 'team-result' && format === 'events') {
          await motionPage.waitForTimeout(300);
          await motionPage.screenshot({ path: path.join(screenshotDir, 'wipe-team-result.png') });
        }
        await motionPage.waitForFunction(() => teamSceneIndex === 1);
        await motionPage.waitForTimeout(600);
      }
    } finally {
      await motionContext.close();
    }
  } finally {
    await context?.close();
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
