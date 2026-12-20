import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const root = path.resolve('.');
const screenshots = path.join(os.tmpdir(), 'slzb-selected-event-output-flow');

test('synthetic selected-event workflow previews and downloads compact scenes in all monitor formats', async () => {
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
          : file.endsWith('.css') ? 'text/css' : 'application/octet-stream');
      response.end(body);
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
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`http://127.0.0.1:${server.address().port}/slzb-v3/fixture.html`);
    await page.addStyleTag({ path: path.join(root, 'slzb-v3/style.css') });
    for (const script of [
      'slzb-v3/app.js',
      'slzb-v3/features/events/competition-result-view-model.js',
      'slzb-v3/features/events/competition-management.js',
      'slzb-v3/features/events/workspace.js',
      'slzb-v3/features/media/image-crop.js',
      'slzb-v3/poster.js',
      'slzb-v3/features/athletes/athlete-renderers.js',
      'slzb-v3/features/output/podium-output.js',
      'slzb-v3/features/output/sports-story-output.js',
      'slzb-v3/features/output/dynamic-result-presentation.js',
      'slzb-v3/features/output/broadcast-studio.js'
    ]) {
      await page.addScriptTag({ path: path.join(root, script) });
    }
    await page.evaluate(async () => {
      const profiles = [
        { id: 'profile-helena', name: 'Helena Unterdörfel', sportart: 'Eisschnelllauf', klasse: 'Senioren' },
        { id: 'profile-alexandra', name: 'Alexandra Sauer', sportart: 'Eisschnelllauf', klasse: 'Senioren' }
      ];
      const canvas = document.createElement('canvas');
      canvas.width = 120;
      canvas.height = 180;
      const context = canvas.getContext('2d');
      context.fillStyle = '#226699';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#ffffff';
      context.fillRect(40, 20, 40, 120);
      const photo = canvas.toDataURL('image/png');
      for (const profile of profiles) profile.bild_url = photo;
      const competition = {
        id: 'event-selected-fixture',
        name: '2. Deutschland-Cup 2026/2027',
        location: 'Berlin',
        participants: profiles,
        results: [
          {
            id: 'helena-1000m',
            competition_id: 'event-selected-fixture',
            athlete_profile_id: profiles[0].id,
            result_type: 'individual',
            discipline: '1000 m',
            round: 'Finale',
            placement: 1,
            result_text: '1:26,18 min',
            status: 'bestaetigt',
            source_data: { _import: { category: 'Senioren', result_status: 'OK' } },
            participants: [{
              athlete_profile_id: profiles[0].id,
              participant_role: 'athlete',
              position: 1,
              profile: profiles[0]
            }]
          },
          {
            id: 'helena-mehrkampf',
            competition_id: 'event-selected-fixture',
            athlete_profile_id: profiles[0].id,
            result_type: 'ranking',
            discipline: 'Mehrkampf 500m/1500m/1000m/3000m',
            round: 'Finale',
            placement: 1,
            result_text: '170,228',
            status: 'bestaetigt',
            source_data: { _import: { category: 'Senioren', result_status: 'OK', family: 'combined' } },
            participants: [{
              athlete_profile_id: profiles[0].id,
              participant_role: 'athlete',
              position: 1,
              profile: profiles[0]
            }]
          },
          {
            id: 'alexandra-500m',
            competition_id: 'event-selected-fixture',
            athlete_profile_id: profiles[1].id,
            result_type: 'individual',
            discipline: '500 m',
            round: 'Finale',
            placement: 2,
            result_text: '45,12 s',
            status: 'bestaetigt',
            source_data: { _import: { category: 'Senioren', result_status: 'OK' } },
            participants: [{
              athlete_profile_id: profiles[1].id,
              participant_role: 'athlete',
              position: 1,
              profile: profiles[1]
            }]
          }
        ]
      };
      window._competitionsVerwaltung = [competition];
      window.ladeCompetitionVerwaltung = async () => {};
      window.pruefeDatenschutzKanal = async names => ({
        allowed: true,
        decisions: names.map(name => ({
          name,
          nameBlocked: false,
          photoBlocked: false,
          entry: { foto_events: false }
        }))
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
        competition,
        quality: {
          participants: { total: 2, missing: 0, matched: 2, status: 'ready' },
          starts: { total: 3, withoutTime: 0, status: 'ready' },
          results: { total: 3, status: 'ready' },
          achievements: { total: 0, status: 'blocked' },
          outputs: Object.fromEntries(
            ['team', 'starts', 'schedule', 'results', 'review'].map(key =>
              [key, { status: 'ready', reason: 'Bereit' }]
            )
          ),
          actions: []
        }
      });
      document.querySelector('#main-page').innerHTML = competitionCard(competition);
    });

    await page.locator('.competition-list-card').getByRole('button', { name: 'Öffnen' }).click();
    await page.getByRole('heading', { name: 'Veranstaltungsübersicht' }).waitFor();
    await page.getByRole('button', { name: 'Ausgaben öffnen' }).click();
    await page.locator('#broadcast-source').selectOption('results');
    await page.getByRole('button', { name: 'Ausgewählte Event-Ergebnisse' }).click();
    for (const id of ['helena-1000m', 'helena-mehrkampf', 'alexandra-500m']) {
      await page.locator(`#sports-story-results input[value="${id}"]`).check();
    }
    await page.locator('#sports-story-media').selectOption('auto');
    await page.locator('#sports-story-motion').evaluate(node => {
      node.checked = false;
      node.dispatchEvent(new Event('change', { bubbles: true }));
    });

    for (const [format, broadcastFormat, width, height] of [
      ['screen-16x9', 'events', 1920, 1080],
      ['screen-split', 'split', 1080, 1215],
      ['reel-9x16', 'reel', 1080, 1920]
    ]) {
      await page.locator('#sports-story-format').selectOption(format);
      await page.locator('#sports-story-preview-button').click();
      await page.locator('#sports-story-create-button:not([disabled])').waitFor();
      const previewElement = page.getByTitle('Vorschau der dynamischen ausgewählten Event-Ergebnisse');
      const preview = await previewElement.elementHandle().then(handle => handle.contentFrame());
      assert.equal(await preview.locator('body').getAttribute('data-broadcast-format'), broadcastFormat);
      assert.deepEqual(await preview.evaluate(() => teamScenes.map(scene => scene.type)),
        ['athlete', 'summary', 'summary', 'athlete', 'summary']);
      assert.deepEqual(await preview.evaluate(() => teamScenes.map(scene =>
        scene.presentation?.resultId || scene.athlete.presentation.resultId
      )), [
        'helena-1000m',
        'helena-1000m',
        'helena-mehrkampf',
        'alexandra-500m',
        'alexandra-500m'
      ]);
      assert.deepEqual(await preview.evaluate(() => teamScenes.map(scene =>
        scene.type === 'athlete' ? scene.athlete.id : scene.presentation.profileId
      )), [
        'profile-helena',
        'profile-helena',
        'profile-helena',
        'profile-alexandra',
        'profile-alexandra'
      ]);
      assert.equal(await preview.evaluate(() => teamScenes[0].presentation.athlete.bild_url
        .startsWith('data:image/png;base64,')), true);
      assert.equal(await preview.evaluate(() => teamScenes[3].presentation.athlete.bild_url
        .startsWith('data:image/png;base64,')), true);
      assert.deepEqual(await preview.evaluate(() => teamScenes.map(broadcastTeamSceneDuration)),
        [7000, 4500, 4500, 7000, 4500]);
      assert.equal(await preview.locator('.athlete-photo').count(), 1);
      await previewElement.screenshot({
        path: path.join(screenshots, `${broadcastFormat}-athlete-helena.png`)
      });
      await preview.locator('#native-scene-controls button').nth(1).click();
      await preview.waitForFunction(() => teamSceneIndex === 1);
      assert.equal(await preview.evaluate(() => teamScenes[teamSceneIndex].presentation.resultId),
        'helena-1000m');
      await previewElement.screenshot({
        path: path.join(screenshots, `${broadcastFormat}-result-1000m.png`)
      });
      await preview.locator('#native-scene-controls button').nth(1).click();
      await preview.waitForFunction(() => teamSceneIndex === 2);
      assert.equal(await preview.evaluate(() => teamScenes[teamSceneIndex].presentation.resultId),
        'helena-mehrkampf');
      await previewElement.screenshot({
        path: path.join(screenshots, `${broadcastFormat}-result-mehrkampf.png`)
      });

      const downloadPromise = page.waitForEvent('download');
      await page.locator('#sports-story-create-button').click();
      const standaloneHtml = await readFile(await (await downloadPromise).path(), 'utf8');
      assert.doesNotMatch(standaloneHtml, /<script[^>]+src=/i);
      assert.doesNotMatch(standaloneHtml, /<img[^>]+src=["']https?:/i);
      const offline = await context.newPage();
      const externalRequests = [];
      await offline.route('**/*', route => {
        externalRequests.push(route.request().url());
        return route.abort();
      });
      await offline.setViewportSize({ width, height });
      await offline.emulateMedia({ reducedMotion: 'reduce' });
      await offline.setContent(standaloneHtml);
      assert.equal(await offline.locator('.result-standalone-scene').count(), 5);
      assert.deepEqual(await offline.evaluate(() =>
        JSON.parse(document.querySelector('#scene-data').textContent).durations
      ), [7000, 4500, 4500, 7000, 4500]);
      for (let index = 0; index < 5; index++) {
        if (index) await offline.locator('#next').click();
        const activeScene = offline.locator('.result-standalone-scene.active');
        if (index === 0 || index === 3) {
          await activeScene.getByText(index === 0 ? 'Helena Unterdörfel' : 'Alexandra Sauer').waitFor();
        } else {
          await activeScene.getByText([
            '',
            '1000 m',
            'Mehrkampf 500m/1500m/1000m/3000m',
            '',
            '500 m'
          ][index]).waitFor();
        }
      }
      assert.deepEqual(externalRequests, []);
      assert.equal(await offline.locator('body').getAttribute('data-broadcast-format'), broadcastFormat);
      await offline.close();
    }
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
