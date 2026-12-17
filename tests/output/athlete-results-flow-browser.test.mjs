import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const root = path.resolve('.');
const screenshots = path.resolve('test-results/output-006b2c1');

test('event workspace opens dynamic athlete results and exports the same offline sequence', async () => {
  await mkdir(screenshots, { recursive: true });
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/slzb-v3/fixture.html') {
      return response.end('<!doctype html><html lang="de"><head></head><body><main id="main-page"></main></body></html>');
    }
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep)) return response.writeHead(404).end();
    try {
      const body = await readFile(file);
      response.setHeader('content-type', file.endsWith('.js') ? 'text/javascript'
        : file.endsWith('.html') ? 'text/html'
          : file.endsWith('.css') ? 'text/css'
            : file.endsWith('.png') ? 'image/png' : 'application/octet-stream');
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN || undefined, args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'no-preference', acceptDownloads: true });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/slzb-v3/fixture.html`);
    await page.addStyleTag({ path: path.join(root, 'slzb-v3/style.css') });
    for (const script of [
      'slzb-v3/app.js', 'slzb-v3/features/events/competition-result-view-model.js',
      'slzb-v3/features/events/competition-management.js',
      'slzb-v3/features/events/workspace.js', 'slzb-v3/features/media/image-crop.js',
      'slzb-v3/poster.js', 'slzb-v3/features/athletes/athlete-renderers.js',
      'slzb-v3/features/output/podium-output.js', 'slzb-v3/features/output/sports-story-output.js',
      'slzb-v3/features/output/dynamic-result-presentation.js',
      'slzb-v3/features/output/broadcast-studio.js'
    ]) await page.addScriptTag({ path: path.join(root, script) });
    await page.evaluate(async () => {
      const profile = { id: 'profile-1', name: 'Alexandra Wilhelmine Maximiliane Beispielathletin', sportart: 'Schwimmen', klasse: 'U18' };
      const competition = {
        id: 'event-1', name: 'Berliner Meisterschaften', location: 'Berlin',
        participants: [profile],
        results: ['1000 m', 'Mehrkampf 500m/1500m/1000m/3000m'].map((discipline, index) => ({
          id: `result-${index + 1}`, competition_id: 'event-1', athlete_profile_id: index ? null : profile.id,
          result_type: index ? 'ranking' : 'individual', discipline, round: 'Finale', placement: index + 1,
          result_text: index ? '170,228' : '15:42,18 min', status: 'bestaetigt',
          source_data: { _import: { category: 'U18', result_status: 'OK', family: index ? 'combined' : 'time-speed' } },
          participants: [index
            ? { athlete_profile_id: profile.id, participant_role: 'athlete', position: 1, profile: { id: profile.id, name: profile.name } }
            : { athlete_profile_id: profile.id, participant_role: 'athlete', position: 1, profile }]
        }))
      };
      window._competitionsVerwaltung = [competition];
      window.ladeCompetitionVerwaltung = async () => {};
      window.pruefeDatenschutzKanal = async names => ({
        allowed: true, decisions: names.map(name => ({ name, nameBlocked: false, photoBlocked: false }))
      });
      window.Auth = { rolle: () => 'trainer', id: () => 'fixture', canDo: () => true };
      window.SLZB_DB = { erfolge: [] };
      for (const name of [
        'renderNeueMeldung', 'renderErgebnisErfassung', 'renderMeineMeldungen',
        'renderRueckfragen', 'renderRedaktion', 'renderErfolgDetail', 'renderEinwilligungen',
        'renderDatenschutzImport', 'renderAusgaben', 'renderHighlightsSeite',
        'renderNachwuchswahlSeite', 'renderCountdownSeite', 'renderKalender',
        'renderVeranstaltungen', 'zeigeAthletenProfileVerwaltung', 'renderJubilaeumSeite',
        'renderSchulnachrichtenSeite', 'renderArchiv', 'renderStammdaten', 'renderImport',
        'renderNutzerverwaltung', 'renderMeinProfil', 'renderVotingVerwaltung',
        'renderJahreschronik', 'renderDiagnose', 'renderPapierkorb'
      ]) window[name] = () => '';
      competitionWorkspaceQualityLoad = async () => ({
        competition, quality: {
          participants: { total: 1, missing: 0, matched: 1, status: 'ready' },
          starts: { total: 2, withoutTime: 0, status: 'ready' },
          results: { total: 2, status: 'ready' },
          achievements: { total: 0, status: 'blocked' },
          outputs: Object.fromEntries(['team', 'starts', 'schedule', 'results', 'review'].map(key => [key, { status: 'ready', reason: 'Bereit' }])),
          actions: []
        }
      });
      document.querySelector('#main-page').innerHTML = competitionCard(competition);
    });
    await page.locator('.competition-list-card').getByRole('button', { name: 'Öffnen' }).click();
    await page.getByRole('heading', { name: 'Veranstaltungsübersicht' }).waitFor();
    await page.getByRole('button', { name: 'Ausgaben öffnen' }).click();
    assert.equal(await page.locator('#broadcast-competition').inputValue(), 'event-1');
    await page.locator('#broadcast-source').selectOption('results');
    await page.getByRole('button', { name: 'Athleten-Ergebnisse', exact: true }).click();
    await page.locator('#sports-story-format').selectOption('screen-16x9');
    await page.locator('#sports-story-media').selectOption('none');
    await page.locator('#sports-story-results input[value="result-1"]').check();
    await page.locator('#sports-story-results input[value="result-2"]').check();
    await page.locator('#sports-story-motion').check();
    await page.screenshot({ path: path.join(screenshots, 'a-dialog.png') });
    await page.locator('#sports-story-preview-button').click();
    await page.locator('#sports-story-create-button:not([disabled])').waitFor();
    assert.equal(await page.locator('#sports-story-error').evaluate(node => node.hidden), true);
    assert.equal(await page.locator('#sports-story-error').isVisible(), false);
    const frameElement = page.getByTitle('Vorschau der dynamischen Athleten-Ergebnisse');
    const frame = await frameElement.elementHandle().then(handle => handle.contentFrame());
    assert.deepEqual(await frame.evaluate(() => teamScenes.map(scene => scene.type)), ['athlete', 'intro', 'summary', 'intro', 'summary']);
    assert.deepEqual(await frame.evaluate(() => teamScenes.slice(1).map(scene => scene.presentation.result.id)), ['result-1', 'result-1', 'result-2', 'result-2']);
    assert.equal(await frame.evaluate(() => teamScenes[4].presentation.result.placement), 2);
    assert.equal(await frame.locator('.athlete-scene').count(), 1);
    assert.equal(await frame.locator('.reference-result').count(), 0);
    await page.waitForTimeout(2200);
    const nameBounds = await frame.locator('.athlete-name').boundingBox();
    const frameBounds = await frameElement.boundingBox();
    assert.ok(nameBounds.x >= frameBounds.x && nameBounds.x + nameBounds.width <= frameBounds.x + frameBounds.width);
    assert.ok(nameBounds.y >= frameBounds.y && nameBounds.y + nameBounds.height <= frameBounds.y + frameBounds.height);
    await frameElement.screenshot({ path: path.join(screenshots, 'b-athlete.png') });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const next = frame.locator('#native-scene-controls button').nth(1);
    const previewStyles = [];
    for (const [text, filename] of [
      ['1000 m', 'c-event-1.png'], ['15:42,18 min', 'd-result-1.png'],
      ['Mehrkampf 500m/1500m/1000m/3000m', 'e-event-2.png'], ['170,228', 'f-result-2.png']
    ]) {
      await next.click();
      await frame.getByText(text, { exact: true }).waitFor();
      if (text === '170,228') await frame.getByText('2. Platz', { exact: true }).waitFor();
      previewStyles.push(await frame.locator('.headline').evaluate(node => {
        const style = getComputedStyle(node);
        return [node.textContent.trim(), style.fontFamily, style.fontSize, style.color, style.lineHeight];
      }));
      await frameElement.screenshot({ path: path.join(screenshots, filename) });
    }
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await frame.evaluate(() => window._nativeSceneController.next());
    assert.equal(await frame.locator('#wipe.go').count(), 1);
    await page.waitForTimeout(300);
    await frameElement.screenshot({ path: path.join(screenshots, 'h-restored-wipe.png'), animations: 'allow' });
    await frame.waitForFunction(() => teamSceneIndex === 0);

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#sports-story-create-button').click();
    const download = await downloadPromise;
    const html = await readFile(await download.path(), 'utf8');
    assert.doesNotMatch(html, /<script[^>]+src=/i);
    const offline = await context.newPage();
    await offline.setViewportSize({ width: Math.round(frameBounds.width), height: Math.round(frameBounds.height) });
    const requests = [];
    await offline.route('**/*', route => { requests.push(route.request().url()); return route.abort(); });
    await offline.emulateMedia({ reducedMotion: 'reduce' });
    await offline.setContent(html);
    assert.equal(await offline.locator('.athlete-scene').count(), 1);
    let index = 0;
    for (const text of ['1000 m', '15:42,18 min', 'Mehrkampf 500m/1500m/1000m/3000m', '170,228']) {
      await offline.locator('#next').click();
      await offline.getByText(text, { exact: true }).waitFor();
      if (text === '170,228') await offline.getByText('2. Platz', { exact: true }).waitFor();
      const standaloneStyle = await offline.locator('.headline').evaluate(node => {
        const style = getComputedStyle(node);
        return [node.textContent.trim(), style.fontFamily, style.fontSize, style.color, style.lineHeight];
      });
      assert.deepEqual(standaloneStyle, previewStyles[index++]);
    }
    assert.deepEqual(requests, []);
    await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#226699';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(40, 20, 40, 120);
      const photo = canvas.toDataURL('image/png');
      for (const row of window._competitionsVerwaltung[0].results) row.participants[0].profile.bild_url = photo;
      window.pruefeDatenschutzKanal = async names => ({
        allowed: true, decisions: names.map(name => ({
          name, nameBlocked: false, photoBlocked: false, entry: { foto_events: false }
        }))
      });
    });
    await page.locator('#sports-story-media').selectOption('auto');
    await page.locator('#sports-story-motion').uncheck();
    await page.locator('#sports-story-preview-button').click();
    await page.locator('#sports-story-create-button:not([disabled])').waitFor();
    const photoFrame = await page.getByTitle('Vorschau der dynamischen Athleten-Ergebnisse')
      .elementHandle().then(handle => handle.contentFrame());
    await photoFrame.waitForFunction(() => getComputedStyle(document.querySelector('.athlete-photo')).backgroundImage.startsWith('url('));
    assert.equal(await photoFrame.evaluate(() => window._sceneTimer), null);
    assert.equal(await photoFrame.locator('.athlete-photo').getAttribute('data-crop-y'), '0.22');
    await page.getByTitle('Vorschau der dynamischen Athleten-Ergebnisse').scrollIntoViewIfNeeded();
    await photoFrame.locator('#native-scene-controls button').nth(1).click();
    assert.equal(await photoFrame.locator('#wipe.go').count(), 0);
    await photoFrame.getByText('1000 m', { exact: true }).waitFor();
    const photoDownloadPromise = page.waitForEvent('download');
    await page.locator('#sports-story-create-button').click();
    const photoHtml = await readFile(await (await photoDownloadPromise).path(), 'utf8');
    const photoOffline = await context.newPage();
    const photoRequests = [];
    await photoOffline.route('**/*', route => { photoRequests.push(route.request().url()); return route.abort(); });
    await photoOffline.setContent(photoHtml);
    await photoOffline.waitForFunction(() => getComputedStyle(document.querySelector('.athlete-photo')).backgroundImage.startsWith('url('));
    assert.equal(await photoOffline.locator('.athlete-photo').getAttribute('data-crop-y'), '0.22');
    assert.deepEqual(photoRequests, []);
    const single = await page.evaluate(async () => {
      const competition = window._competitionsVerwaltung[0];
      const photo = competition.results[0].participants[0].profile.bild_url;
      return broadcastErgebnisPresentationBauen(
        { competition, result: competition.results[0] },
        { source: 'profile', profileId: 'profile-1', url: photo },
        { x: 0.7, y: 0.4, zoom: 1.5 }, false
      );
    });
    const singlePage = await context.newPage();
    await singlePage.addInitScript(presentation => localStorage.setItem('single-fixture', JSON.stringify({
      mode: 'result', dynamicAthlete: true, presentation
    })), single);
    await singlePage.goto(`http://127.0.0.1:${server.address().port}/slzb-v3/sports-broadcast.html?mode=manifest&manifestId=single-fixture`);
    await singlePage.waitForFunction(() => document.body.dataset.broadcastMode === 'result');
    assert.deepEqual(await singlePage.evaluate(() => teamScenes.map(scene => scene.type)), ['athlete', 'intro', 'summary']);
    assert.equal(await singlePage.locator('.athlete-photo').getAttribute('data-crop-x'), '0.7');
    assert.equal(await singlePage.locator('.athlete-photo').getAttribute('data-crop-zoom'), '1.5');
    const singleOfflineHtml = await singlePage.evaluate(() => broadcastResultStandaloneHtml());
    const singleOffline = await context.newPage();
    await singleOffline.route('**/*', route => route.abort());
    await singleOffline.setContent(singleOfflineHtml);
    assert.equal(await singleOffline.locator('.athlete-photo').getAttribute('data-crop-x'), '0.7');
    assert.equal(await singleOffline.locator('.athlete-photo').getAttribute('data-crop-zoom'), '1.5');
    const presentations = await photoFrame.evaluate(() => teamScenes
      .filter(scene => scene.type === 'intro')
      .map(scene => ({ ...scene.presentation, motionEnabled: true })));
    const automatic = await context.newPage();
    await automatic.clock.install();
    await automatic.addInitScript(presentations => localStorage.setItem('automatic-fixture', JSON.stringify({
      mode: 'result', dynamicAthlete: true, presentations
    })), presentations);
    await automatic.goto(`http://127.0.0.1:${server.address().port}/slzb-v3/sports-broadcast.html?mode=manifest&manifestId=automatic-fixture`);
    await automatic.waitForFunction(() => teamScenes.length === 5);
    const automaticHtml = await automatic.evaluate(() => broadcastResultStandaloneHtml());
    const automaticContext = await browser.newContext({ viewport: { width: 1920, height: 1080 }, reducedMotion: 'no-preference' });
    const automaticOffline = await automaticContext.newPage();
    await automaticOffline.clock.install();
    await automaticOffline.route('**/*', route => route.abort());
    await automaticOffline.setContent(automaticHtml);
    await automatic.clock.runFor(7000);
    await automaticOffline.clock.runFor(7000);
    assert.equal(await automatic.locator('#wipe.go').count(), 1);
    assert.equal(await automaticOffline.locator('#wipe.go').count(), 1);
    await automatic.clock.runFor(480);
    await automaticOffline.clock.runFor(480);
    assert.equal(await automatic.evaluate(() => teamSceneIndex), 1);
    assert.match(await automaticOffline.locator('#root').innerText(), /1000 m/);
    for (const [index, text] of [[2, '15:42,18 min'], [3, 'Mehrkampf 500m\/1500m\/1000m\/3000m'], [4, '170,228'], [0, 'ALEXANDRA']]) {
      await automatic.clock.runFor(4500);
      await automaticOffline.clock.runFor(4500);
      assert.equal(await automatic.evaluate(() => teamSceneIndex), index);
      assert.match(await automaticOffline.locator('#root').innerText(), new RegExp(text));
    }
    await automaticContext.close();
    await page.locator('#sports-story-results input[value="result-2"]').uncheck();
    await page.locator('#sports-story-preview-button').click();
    await page.locator('#sports-story-create-button:not([disabled])').waitFor();
    const oneResultFrame = await page.getByTitle('Vorschau der dynamischen Athleten-Ergebnisse')
      .elementHandle().then(handle => handle.contentFrame());
    assert.deepEqual(await oneResultFrame.evaluate(() => teamScenes.map(scene => scene.type)), ['athlete', 'intro', 'summary']);
    assert.equal(await oneResultFrame.evaluate(() => teamScenes[1].presentation.result.id), 'result-1');
    await page.locator('#sports-story-results input[value="result-1"]').uncheck();
    await page.locator('#sports-story-results input[value="result-2"]').check();
    await page.locator('#sports-story-results input[value="result-1"]').check();
    await page.locator('#sports-story-preview-button').click();
    await page.locator('#sports-story-create-button:not([disabled])').waitFor();
    const reverseFrame = await page.getByTitle('Vorschau der dynamischen Athleten-Ergebnisse')
      .elementHandle().then(handle => handle.contentFrame());
    assert.deepEqual(await reverseFrame.evaluate(() => teamScenes.slice(1).map(scene => scene.presentation.result.id)),
      ['result-2', 'result-2', 'result-1', 'result-1']);
    const mismatchError = await page.evaluate(async () => {
      const competition = window._competitionsVerwaltung[0];
      const row = competition.results[1];
      const viewModel = competitionResultToViewModel(row, competition);
      try {
        await broadcastErgebnisPresentationBauen(
          { competition, result: { ...row, viewModel: { ...viewModel, id: 'other-result' } } },
          null, {}, false
        );
        return '';
      } catch (error) {
        return error.message;
      }
    });
    assert.match(mismatchError, /nicht eindeutig zugeordnet/);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
