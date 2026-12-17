import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const root = path.resolve('slzb-v3');
const screenshotDir = path.resolve('test-results/output-006b2c');
const fixtureId = 'result-preview-fixture';
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const competition = { id: 'event-1', name: 'Berliner Meisterschaften', location: 'Berlin' };
const athlete = {
  id: 'profile-1',
  name: 'Alexandra Wilhelmine Maximiliane von Hohenstein-Beispiel-Athletin',
  sportart: 'Schwimmen',
  klasse: 'U18',
  kader: 'Landeskader'
};
const result = {
  id: 'result-1',
  competition: { id: competition.id },
  resultType: 'individual',
  discipline: '100 m Freistil',
  category: 'U18',
  round: 'Finale',
  placement: 1,
  medal: 'Gold',
  value: { text: '58,42 s', number: 58.42, unit: 's' },
  sportingStatus: 'OK',
  participants: [{
    profileId: athlete.id,
    name: athlete.name,
    role: 'athlete',
    isReserve: false
  }]
};
const initialManifest = {
  mode: 'result',
  format: 'events',
  presentation: {
    resultId: result.id,
    competitionId: competition.id,
    profileId: athlete.id,
    competition,
    athlete,
    result: {
      id: result.id,
      resultType: 'individual',
      discipline: result.discipline,
      category: result.category,
      round: result.round,
      placement: result.placement,
      medal: result.medal,
      performance: result.value.text,
      sportingStatus: result.sportingStatus
    },
    athleteOutput: { width: 1920, height: 1080, dataUrl: pixel },
    motionEnabled: true
  }
};

test('dynamic result uses original scenes, full-frame output, timed playback and offline standalone', async () => {
  await mkdir(screenshotDir, { recursive: true });
  const server = createServer(async (request, response) => {
    const file = path.resolve(root, '.' + new URL(request.url, 'http://localhost').pathname);
    if (!file.startsWith(root + path.sep)) return response.writeHead(404).end();
    try {
      const content = await readFile(file);
      const type = file.endsWith('.js') ? 'text/javascript'
        : file.endsWith('.html') ? 'text/html'
          : file.endsWith('.png') ? 'image/png'
            : 'application/octet-stream';
      response.setHeader('content-type', type);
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
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    reducedMotion: 'reduce',
    acceptDownloads: true
  });
  try {
    const page = await context.newPage();
    const pageErrors=[];
    page.on('pageerror',error=>pageErrors.push(error.message));
    page.on('console',message=>{
      if(message.type()==='error')pageErrors.push(message.text());
    });
    await page.clock.install();
    await page.addInitScript(({ id, manifest }) => {
      localStorage.setItem(id, JSON.stringify(manifest));
    }, { id: fixtureId, manifest: initialManifest });
    await page.goto(`http://127.0.0.1:${server.address().port}/sports-broadcast.html?mode=manifest&manifestId=${fixtureId}`);
    await page.waitForFunction(() => document.body.dataset.broadcastMode === 'result')
      .catch(async error=>{
        console.error('Broadcast page did not initialize',pageErrors,
          await page.locator('body').innerText());
        throw error;
      });

    await page.evaluate(async ({ result, competition, athlete }) => {
      const output = await athletAusgabeAlsBild({
        veranstaltung: competition.name,
        ort: competition.location,
        sportart: athlete.sportart,
        akzent: 'blau',
        name: athlete.name,
        kader: athlete.kader,
        klasse: athlete.klasse,
        bild: null
      }, 1920, 1080, { x: 0.5, y: 0.22, zoom: 1 }, zeichneAthletPortrait);
      const model = {
        resultId: result.id,
        competitionId: competition.id,
        profileId: athlete.id,
        competition,
        athlete,
        result: {
          id: result.id,
          resultType: result.resultType,
          discipline: result.discipline,
          category: result.category,
          round: result.round,
          placement: result.placement,
          medal: result.medal,
          performance: result.value.text,
          sportingStatus: result.sportingStatus
        },
        athleteOutput: output,
        motionEnabled: true
      };
      window.__fixturePresentation = model;
      document.body.dataset.broadcastMode = 'result';
      document.body.dataset.broadcastFormat = 'events';
      renderOriginalAthleteOutput(output);
    }, { result, competition, athlete });
    await page.screenshot({ path: path.join(screenshotDir, 'a-original-athlete.png') });
    assert.ok(await page.evaluate(() => window.__fixturePresentation.athleteOutput.dataUrl.length) > 10000);

    await page.evaluate(({ id, result, competition, athlete }) => {
      localStorage.setItem(id, JSON.stringify({
        mode: 'result',
        format: 'events',
        presentation: window.__fixturePresentation
      }));
      loadBroadcastManifestMode();
    }, { id: fixtureId, result, competition, athlete });
    await page.waitForFunction(() => teamScenes.length === 3);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(scene => scene.type)),
      ['athlete', 'intro', 'summary']);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(broadcastTeamSceneDuration)),
      [7000, 4500, 4500]);
    assert.equal(await page.locator('#original-athlete-stage').getAttribute('data-target-width'), '1920');
    assert.equal(await page.locator('#original-athlete-stage').getAttribute('data-target-height'), '1080');
    await page.screenshot({ path: path.join(screenshotDir, 'b-dynamic-scene-1.png') });

    const transitionControls = page.locator('#native-scene-controls button');
    assert.equal(await page.evaluate(() => document.getElementById('native-scene-controls').hidden), false);
    assert.equal(await page.evaluate(() => window._sceneTimer), null);
    await transitionControls.nth(1).click();
    await page.getByText('100 m Freistil').waitFor();
    assert.equal(await page.locator('#root .scene').first().textContent().then(text => text.includes('Berliner Meisterschaften')), true);
    const eventBounds=await page.locator('#root .scene .content').evaluate(node=>{
      const rect=node.getBoundingClientRect();
      return {top:rect.top,bottom:rect.bottom,height:rect.height};
    });
    assert.ok(eventBounds.top>=0&&eventBounds.bottom<=1080);
    assert.ok(await page.locator('#root .detail.result').evaluate(node=>getComputedStyle(node).opacity)==='1');
    await page.screenshot({ path: path.join(screenshotDir, 'c-dynamic-scene-2.png') });
    await transitionControls.nth(1).click();
    await page.getByText('58,42 s').waitFor();
    await page.getByText('1. Platz').waitFor();
    assert.equal(await page.locator('#root .detail.result').evaluate(node=>getComputedStyle(node).fontSize),'70px');
    assert.equal(await page.locator('#wipe').evaluate(node => node.classList.contains('go')), false);
    await page.screenshot({ path: path.join(screenshotDir, 'd-dynamic-scene-3.png') });

    await page.evaluate(({ id, competition, athlete, result }) => {
      const second = {
        ...result,
        id: 'result-2',
        discipline: '200 m Freistil',
        placement: 2,
        medal: 'Silber',
        value: { text: '2:04,10 min', number: 124.1, unit: 'min' }
      };
      const third = {
        ...result,
        id: 'result-3',
        discipline: '400 m Freistil',
        placement: 3,
        medal: 'Bronze',
        value: { text: '4:21,55 min', number: 261.55, unit: 'min' }
      };
      const models = [result, second, third].map((item, index) => ({
        ...window.__fixturePresentation,
        resultId: item.id,
        result: {
          id: item.id,
          resultType: item.resultType,
          discipline: item.discipline,
          category: item.category,
          round: item.round,
          placement: item.placement,
          medal: item.medal,
          performance: item.value.text,
          sportingStatus: item.sportingStatus
        },
        athleteOutput: index === 0 ? window.__fixturePresentation.athleteOutput : undefined
      }));
      models.slice(1).forEach(model => { delete model.athleteOutput; });
      localStorage.setItem(id, JSON.stringify({
        mode: 'result',
        presentations: models
      }));
      loadBroadcastManifestMode();
    }, { id: fixtureId, competition, athlete, result });
    await page.waitForFunction(() => teamScenes.length === 7);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(scene => scene.type)),
      ['athlete', 'intro', 'summary', 'intro', 'summary', 'intro', 'summary']);
    assert.deepEqual(await page.evaluate(() => teamScenes.map(broadcastTeamSceneDuration)),
      [7000, 4500, 4500, 4500, 4500, 4500, 4500]);
    assert.deepEqual(await page.evaluate(() => teamScenes
      .filter(scene => scene.type !== 'athlete' && scene.presentation)
      .map(scene => scene.presentation.resultId)),
    ['result-1', 'result-1', 'result-2', 'result-2', 'result-3', 'result-3']);

    await page.evaluate(id => {
      localStorage.setItem(id, JSON.stringify({
        mode: 'result',
        presentation: { ...window.__fixturePresentation, motionEnabled: false }
      }));
      loadBroadcastManifestMode();
    }, fixtureId);
    assert.equal(await page.evaluate(() => window._sceneTimer), null);
    await page.clock.fastForward(12000);
    assert.equal(await page.evaluate(() => teamSceneIndex), 0);

    const presentation=await page.evaluate(() => window.__fixturePresentation);
    const autoContext=await browser.newContext({
      viewport:{width:1920,height:1080},
      reducedMotion:'no-preference'
    });
    try{
      const autoPage=await autoContext.newPage();
      await autoPage.clock.install();
      await autoPage.addInitScript(({id,presentation})=>{
        localStorage.setItem(id,JSON.stringify({mode:'result',presentation}));
      },{id:fixtureId,presentation});
      await autoPage.goto(`http://127.0.0.1:${server.address().port}/sports-broadcast.html?mode=manifest&manifestId=${fixtureId}`);
      await autoPage.waitForFunction(()=>teamScenes.length===3);
      assert.equal(await autoPage.evaluate(()=>teamSceneIndex),0);
      await autoPage.clock.runFor(7480);
      assert.equal(await autoPage.evaluate(()=>teamSceneIndex),1);
      await autoPage.clock.runFor(4500);
      assert.equal(await autoPage.evaluate(()=>teamSceneIndex),2);
      await autoPage.clock.runFor(4500);
      assert.equal(await autoPage.evaluate(()=>teamSceneIndex),0);
    }finally{
      await autoContext.close();
    }

    const downloadPage = await context.newPage();
    const downloadErrors=[];
    downloadPage.on('pageerror',error=>downloadErrors.push(error.message));
    downloadPage.on('console',message=>{
      if(message.type()==='error')downloadErrors.push(message.text());
    });
    await downloadPage.addInitScript(({ id, presentation }) => {
      localStorage.setItem(id, JSON.stringify({
        mode: 'result',
        presentation: { ...presentation, motionEnabled: true }
      }));
    }, { id: fixtureId, presentation });
    await downloadPage.goto(`http://127.0.0.1:${server.address().port}/sports-broadcast.html?mode=manifest&manifestId=${fixtureId}&download=standalone`);
    await downloadPage.waitForFunction(()=>document.body.dataset.broadcastMode==='result');
    assert.deepEqual(await downloadPage.evaluate(()=>teamScenes.map(scene=>scene.type)),
      ['athlete','intro','summary']);
    const downloadPromise=downloadPage.waitForEvent('download');
    await downloadPage.getByRole('button',{name:'Standalone-HTML herunterladen'}).click();
    const downloadStarted=await Promise.race([
      downloadPromise.then(()=>true),
      downloadPage.waitForTimeout(1000).then(()=>false)
    ]);
    assert.equal(downloadStarted,true,`Standalone export did not start: ${downloadErrors.join('; ')}`);
    const download=await downloadPromise;
    assert.deepEqual(downloadErrors,[]);
    const standalonePath = path.join(screenshotDir, 'dynamic-result-standalone.html');
    await download.saveAs(standalonePath);
    const standaloneHtml=await readFile(standalonePath,'utf8');
    assert.equal((standaloneHtml.match(/result-standalone-scene/g) || []).length >= 2, true);
    assert.doesNotMatch(standaloneHtml, /<script[^>]+src=/i);
    assert.doesNotMatch(standaloneHtml, /<img[^>]+src=["']https?:/i);

    const standalone = await context.newPage();
    const externalRequests = [];
    standalone.on('request', request => externalRequests.push(request.url()));
    await standalone.setContent(standaloneHtml);
    assert.equal(await standalone.locator('.result-standalone-scene').count(), 3);
    assert.equal(await standalone.locator('.result-standalone-scene.active .scene').count(), 1);
    assert.equal(await standalone.locator('#original-athlete-stage').getAttribute('data-target-width'), '1920');
    await standalone.screenshot({ path: path.join(screenshotDir, 'e-monitor-full-presentation.png') });
    await standalone.locator('#next').click();
    await standalone.locator('.result-standalone-scene.active')
      .getByText('100 m Freistil',{exact:true}).waitFor();
    await standalone.locator('#next').click();
    await standalone.locator('.result-standalone-scene.active')
      .getByText('58,42 s',{exact:true}).waitFor();
    assert.deepEqual(externalRequests, []);
  } finally {
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
