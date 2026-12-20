import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

const root = path.resolve('.');

test('event output dialog renders and exports the original A3 and social canvases', async () => {
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname;
    if (pathname === '/slzb-v3/fixture.html') {
      return response.end('<!doctype html><html lang="de"><body><main id="main-page"></main></body></html>');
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
  let browser;
  try {
    browser = await chromium.launch({ args: ['--no-sandbox'] });
    const context = await browser.newContext({ viewport: { width: 1600, height: 1100 }, acceptDownloads: true });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${server.address().port}/slzb-v3/fixture.html`);
    await page.addStyleTag({ path: path.join(root, 'slzb-v3/style.css') });
    for (const script of [
      'slzb-v3/app.js', 'slzb-v3/features/events/competition-result-view-model.js',
      'slzb-v3/features/events/competition-management.js', 'slzb-v3/features/events/workspace.js',
      'slzb-v3/features/media/image-crop.js', 'slzb-v3/poster.js',
      'slzb-v3/features/output/a3-print-renderer.js', 'slzb-v3/features/output/a3-layout-renderers.js',
      'slzb-v3/features/output/social-poster-renderer.js', 'slzb-v3/features/athletes/athlete-renderers.js',
      'slzb-v3/features/output/podium-output.js', 'slzb-v3/features/output/sports-story-output.js',
      'slzb-v3/features/output/broadcast-studio.js'
    ]) await page.addScriptTag({ path: path.join(root, script) });
    await page.evaluate(() => {
      const photoCanvas = document.createElement('canvas');
      photoCanvas.width = 640;
      photoCanvas.height = 480;
      const photoContext = photoCanvas.getContext('2d');
      const photoGradient = photoContext.createLinearGradient(0, 0, 640, 480);
      photoGradient.addColorStop(0, '#1b4d7a');
      photoGradient.addColorStop(0.55, '#d6a94a');
      photoGradient.addColorStop(1, '#7a1b29');
      photoContext.fillStyle = photoGradient;
      photoContext.fillRect(0, 0, 640, 480);
      const profile = {
        id: 'p1',
        name: 'Alexandra Beispielathletin',
        sportart: 'Eisschnelllauf',
        bild_url: photoCanvas.toDataURL('image/png')
      };
      const competition = {
        id: 'event-1', name: 'Berliner Meisterschaft', location: 'Berlin', participants: [profile],
        results: ['1000 m', 'Mehrkampf 500m/1500m/1000m/3000m'].map((discipline, index) => ({
          id: `result-${index + 1}`, competition_id: 'event-1', athlete_profile_id: 'p1',
          result_type: 'individual', discipline, placement: index + 1,
          result_text: index ? '170,228' : '15:42,18 min', status: 'bestaetigt',
          source_data: { _import: { category: 'U18', result_status: 'OK' } },
          participants: [{ athlete_profile_id: 'p1', position: 1, profile }]
        }))
      };
      window._competitionsVerwaltung = [competition];
      window.ladeCompetitionVerwaltung = async () => {};
      window.Auth = { rolle: () => 'trainer', id: () => 'fixture', canDo: () => true };
      window.SLZB_DB = { erfolge: [], getSportart: () => null };
      window.pruefeDatenschutzKanal = async names => ({
        allowed: true, decisions: names.map(name => ({
          name,
          nameBlocked: false,
          photoBlocked: false,
          entry: { foto_events: false, foto_print: false, foto_social: false }
        }))
      });
      window.zeigeDatenschutzAusgabeSperre = async () => true;
      window.ladeMontserrat = async () => {};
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
          results: { total: 2, status: 'ready' }, achievements: { total: 0, status: 'blocked' },
          outputs: Object.fromEntries(['team', 'starts', 'schedule', 'results', 'review'].map(key => [key, { status: 'ready', reason: 'Bereit' }])),
          actions: []
        }
      });
      window.originalCalls = [];
      window.originalRenderers = {};
      for (const name of ['zeichneA3Vollbild', 'zeichneSocialFormat']) {
        const original = window[name];
        window.originalRenderers[name] = original;
        window[name] = async (...args) => {
          window.originalCalls.push({ name, connected: document.getElementById(args[0])?.isConnected, entity: args[1] });
          return original(...args);
        };
      }
      document.querySelector('#main-page').innerHTML = competitionCard(competition);
    });
    await page.locator('.competition-list-card').getByRole('button', { name: 'Öffnen' }).click();
    await page.getByRole('heading', { name: 'Veranstaltungsübersicht' }).waitFor();
    await page.getByRole('button', { name: 'Ausgaben öffnen' }).click();
    await page.locator('#broadcast-source').selectOption('results');
    const screenshotDir = path.resolve('test-results/output-006b3-5a');
    await mkdir(screenshotDir, { recursive: true });
    for (const [story, button] of [['single', 'Einzelergebnis'], ['athlete', 'Athleten-Ergebnisse']]) {
      for (const [format, label] of [['print-a3-landscape', 'a3'], ['feed-4x5', 'social']]) {
        await page.getByRole('button', { name: button, exact: true }).click();
        await page.locator('#sports-story-format').selectOption(format);
        await page.locator('#sports-story-media').selectOption('auto');
        await page.locator('#sports-story-results input[value="result-1"]').check();
        if (story === 'athlete') await page.locator('#sports-story-results input[value="result-2"]').check();
        await page.locator('#sports-story-preview-button').click();
        await page.locator('#sports-story-preview-button:not([disabled])').waitFor();
        assert.equal(await page.locator('#sports-story-error').evaluate(node => node.hidden), true,
          await page.locator('#sports-story-error').textContent());
        assert.equal(await page.locator('#sports-story-create-button').isEnabled(), true);
        const canvas = page.locator('#sports-story-preview canvas');
        const info = await canvas.evaluate(node => ({
          width: node.width, height: node.height,
          pixel: [...node.getContext('2d').getImageData(0, 0, 1, 1).data],
          data: node.toDataURL('image/png')
        }));
        assert.deepEqual([info.width, info.height], label === 'a3' ? [1587, 1123] : [1080, 1350]);
        assert.equal(info.pixel[3], 255);
        const call = await page.evaluate(() => window.originalCalls.at(-1));
        assert.equal(call.name, label === 'a3' ? 'zeichneA3Vollbild' : 'zeichneSocialFormat');
        assert.equal(call.connected, true);
        assert.equal(call.entity.sportartText, 'Eisschnelllauf');
        assert.equal(
          call.entity.disziplin,
          story === 'athlete'
            ? '1000 m · Mehrkampf 500m/1500m/1000m/3000m'
            : '1000 m'
        );
        assert.equal(
          call.entity.ergebnisText,
          story === 'athlete'
            ? '1000 m · 1. Platz · 15:42,18 min | Mehrkampf 500m/1500m/1000m/3000m · 2. Platz · 170,228'
            : '1. Platz: 15:42,18 min'
        );
        await canvas.screenshot({ path: path.join(screenshotDir, `${label}-${story}-photo.png`) });
        assert.ok(call.entity.bilder?.[0]?.signedUrl);
        await page.locator('#sports-story-media').selectOption('none');
        await page.locator('#sports-story-preview-button').click();
        await page.locator('#sports-story-preview-button:not([disabled])').waitFor();
        await canvas.screenshot({ path: path.join(screenshotDir, `${label}-${story}-none.png`) });
        const noPhotoCall = await page.evaluate(() => window.originalCalls.at(-1));
        assert.deepEqual(noPhotoCall.entity.bilder, []);
        const noPhotoInfo = await canvas.evaluate(node => ({
          width: node.width,
          height: node.height,
          pixel: [...node.getContext('2d').getImageData(0, 0, 1, 1).data],
          data: node.toDataURL('image/png')
        }));
        const reference = await page.evaluate(async ({ call, label }) => {
          const node = document.createElement('canvas');
          node.id = 'original-reference';
          node.style.cssText = 'width:432px;height:auto;position:fixed;top:0;left:0;z-index:99999';
          document.body.append(node);
          await window.originalRenderers[call.name](node.id, call.entity, label === 'social' ? 'beitrag' : undefined);
          return node.toDataURL('image/png');
        }, { call, label });
        assert.equal(reference, info.data);
        if (story === 'single') {
          await page.locator('#original-reference').screenshot({ path: path.join(screenshotDir, `${label}-original.png`) });
          for (const [variant, sportartText] of [
            ['long-sport', 'Eisschnelllauf und Mehrkampf über mehrere Distanzen'],
            ['no-sport', '']
          ]) {
            const canvasId = `original-${label}-${variant}`;
            const drawnText = await page.evaluate(async ({ call, label, sportartText, canvasId }) => {
              const canvas = document.createElement('canvas');
              canvas.id = canvasId;
              canvas.style.cssText = 'width:432px;height:auto;position:fixed;top:0;left:0;z-index:99999';
              document.body.append(canvas);
              const entity = { ...call.entity, sportartText };
              const contextPrototype = CanvasRenderingContext2D.prototype;
              const originalFillText = contextPrototype.fillText;
              const drawnText = [];
              contextPrototype.fillText = function (text, ...args) {
                if (this.canvas === canvas) drawnText.push(String(text));
                return originalFillText.call(this, text, ...args);
              };
              try {
                if (label === 'a3') {
                  await window.originalRenderers.zeichneA3Vollbild(canvasId, entity);
                } else {
                  await window.originalRenderers.zeichneSocialFormat(canvasId, entity, 'beitrag');
                }
              } finally {
                contextPrototype.fillText = originalFillText;
              }
              return drawnText;
            }, { call, label, sportartText, canvasId });
            const renderedLabel = drawnText.join(' ');
            assert.match(renderedLabel, /1000 M/);
            if (sportartText) assert.match(renderedLabel, /EISSCHNELLLAUF/);
            await page.locator(`#${canvasId}`).screenshot({
              path: path.join(screenshotDir, `${label}-${variant}.png`)
            });
            await page.locator(`#${canvasId}`).evaluate(node => node.remove());
          }
        }
        await page.locator('#original-reference').evaluate(node => node.remove());
        if (label === 'social') {
          const downloadPromise = page.waitForEvent('download');
          await page.locator('#sports-story-create-button').click();
          const download = await downloadPromise;
          assert.equal((await readFile(await download.path())).toString('base64'), noPhotoInfo.data.split(',')[1]);
        } else {
          const popupPromise = page.waitForEvent('popup');
          await page.locator('#sports-story-create-button').click();
          const popup = await popupPromise;
          await popup.locator('img').waitFor();
          assert.equal(await popup.locator('img').count(), 1);
          assert.equal(await popup.locator('img').getAttribute('src'), noPhotoInfo.data);
          const pdf = await popup.pdf({ preferCSSPageSize: true });
          assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1);
          await popup.close();
        }
        if (story === 'athlete') {
          if (label === 'social') {
            const downloadPromise = page.waitForEvent('download');
            await page.locator('#sports-story-create-button').click();
            const download = await downloadPromise;
            assert.equal((await readFile(await download.path())).toString('base64'), noPhotoInfo.data.split(',')[1]);
          } else {
            const popupPromise = page.waitForEvent('popup');
            await page.locator('#sports-story-create-button').click();
            const popup = await popupPromise;
            await popup.locator('img').waitFor();
            assert.equal(await popup.locator('img').count(), 1);
            assert.equal(await popup.locator('img').getAttribute('src'), noPhotoInfo.data);
            const pdf = await popup.pdf({ preferCSSPageSize: true });
            assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page\b/g) || []).length, 1);
            await popup.close();
          }
        }
        await page.locator('[data-story-close]').click();
      }
    }
    await page.getByRole('button', { name: 'Einzelergebnis', exact: true }).click();
    await page.locator('#sports-story-media').selectOption('none');
    await page.locator('#sports-story-results input[value="result-1"]').check();
    await page.evaluate(() => { window.zeigeDatenschutzAusgabeSperre = async () => false; });
    await page.locator('#sports-story-preview-button').click();
    await page.locator('#sports-story-error:not([hidden])').waitFor();
    assert.match(await page.locator('#sports-story-error').textContent(), /Social-Vorschau konnte nicht erstellt/);
    assert.equal(await page.locator('#sports-story-create-button').isDisabled(), true);
    assert.equal(await page.locator('#sports-story-preview canvas').count(), 0);
    await page.locator('[data-story-close]').click();
    await page.getByRole('button', { name: 'Einzelergebnis', exact: true }).click();
    await page.locator('#sports-story-format').selectOption('print-a3-landscape');
    await page.locator('#sports-story-media').selectOption('none');
    await page.locator('#sports-story-results input[value="result-1"]').check();
    await page.evaluate(() => { window.zeichneA3Vollbild = async () => { throw new Error('test failure'); }; });
    await page.locator('#sports-story-preview-button').click();
    await page.locator('#sports-story-error:not([hidden])').waitFor();
    assert.match(await page.locator('#sports-story-error').textContent(), /A3-Vorschau konnte nicht erstellt/);
    assert.equal(await page.locator('#sports-story-create-button').isDisabled(), true);
    assert.equal(await page.locator('#sports-story-preview canvas').count(), 0);
    await context.close();
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
