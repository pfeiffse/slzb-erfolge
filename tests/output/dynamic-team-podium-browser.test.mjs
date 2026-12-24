import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';

// All fixtures are synthetic, local-only, and never written to Supabase.
const root = path.resolve('slzb-v3');
const screenshotDir = path.join(os.tmpdir(), 'slzb-output-006b2e');
const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADUlEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
const competition = {
  id: 'event-1',
  name: 'Berliner Meisterschaften',
  location: 'Berlin'
};

function teamResult(id, resultType = 'team', format = 'events') {
  const isRelay = resultType === 'relay';
  const memberNames = ['Zoe Zweite', 'Alex Erste', 'Mia Dritte', 'Ben Vierte', 'Lena Fünfte'];
  const activeCount = isRelay ? 4 : format === 'split' ? 5 : 3;
  const reserveCount = isRelay && format === 'split' ? 1 : 0;
  return {
    id,
    resultType,
    teamName: isRelay
      ? 'SLZB 4 × 100 m Freistil Staffel'
      : format === 'split'
        ? 'SLZB Langstrecken-Team der Berliner Nachwuchsleistungsgruppe'
        : 'SLZB U18 Team',
    sportartText: 'Schwimmen',
    discipline: isRelay ? '4 × 100 m Freistil' : 'Teamwertung',
    category: 'U18',
    round: 'Finale',
    placement: 1,
    resultText: '3:42,18 min',
    participants: Array.from({ length: activeCount + reserveCount }, (_, index) => {
      const isReserve = index >= activeCount;
      return {
        profileId: `${id}-profile-${index + 1}`,
        name: memberNames[index],
        position: index + 1,
        role: isReserve ? 'reserve' : `Position ${index + 1}`,
        isReserve,
        sportart: 'Schwimmen',
        profileMedia: index === 2 ? null : pixel
      };
    }),
    selectedMedia: null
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
    if (url.pathname === '/slzb-v3/fixture.html') {
      return response.end('<!doctype html><html lang="de"><body></body></html>');
    }
    const appPath = url.pathname.startsWith('/slzb-v3/')
      ? url.pathname.slice('/slzb-v3'.length)
      : url.pathname;
    const file = path.resolve(root, '.' + appPath);
    if (!file.startsWith(root + path.sep)) return response.writeHead(404).end();
    try {
      const content = await readFile(file);
      response.setHeader('content-type', file.endsWith('.js')
        ? 'text/javascript; charset=utf-8'
        : 'text/html; charset=utf-8');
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
      await page.goto(`${origin}/slzb-v3/fixture.html`);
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
        const result = teamResult(`${prefix}-${format}`, resultType, format);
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
        assert.equal(await page.evaluate(() => teamScenes.length), result.participants.length + 2);
        assert.equal(await page.evaluate(() => document.body.dataset.broadcastMotion), 'off');
        assert.deepEqual(await page.evaluate(() =>
          teamScenes.filter(scene => scene.athlete).map(scene => scene.athlete.name)
        ), result.participants.map(person => person.name));
        assert.deepEqual(await page.evaluate(() =>
          teamScenes.filter(scene => scene.athlete).map(scene => scene.athlete.id)
        ), result.participants.map(person => person.profileId));
        assert.equal(await page.locator('#root .sport').textContent(),
          resultType === 'relay' ? 'STAFFEL' : 'MANNSCHAFT');
        const introDetails = await page.locator('#root .details .detail').allTextContents();
        assert.ok(introDetails.includes('Schwimmen'));
        assert.ok(introDetails.includes(result.discipline));
        assert.equal(await page.locator('#root .desc').textContent(), competition.name);
        if (result.participants.some(person => person.isReserve)) {
          assert.match(await page.evaluate(() => teamScenes.at(-2).athlete.wettkaempfe[0].round), /Reserve/);
        }
        assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight]),
          [size.width, size.height]);
        assert.equal(await page.evaluate(() => document.body.dataset.broadcastMode), 'result');
        assert.equal(await page.evaluate(() =>
          teamScenes.every(scene => broadcastTeamSceneDuration(scene) > 0)
        ), true);
        assert.deepEqual(await page.evaluate(() =>
          teamScenes.map(broadcastTeamSceneDuration)
        ), [4500, ...result.participants.map(() => 7000), 4500]);
        assert.deepEqual(await page.evaluate(() => {
          const presentation = teamScenes[0].presentation;
          const summary = teamScenes.at(-1).presentation;
          return {
            teamName: presentation.teamName,
            resultId: summary.result.id,
            discipline: summary.result.discipline,
            placement: summary.result.placement,
            resultText: summary.result.resultText
          };
        }), {
          teamName: result.teamName,
          resultId: result.id,
          discipline: result.discipline,
          placement: result.placement,
          resultText: result.resultText
        });
        assert.equal(await page.locator('#root .reference-result').count(), 0);
        assert.equal(await page.locator('#root .content').first().evaluate(node =>
          node.scrollHeight <= node.clientHeight + 1
        ), true);
        assert.equal(await page.locator('#root .headline').evaluate(node => {
          const style = getComputedStyle(node);
          const longest = Array.from(node.textContent || '').join('').trim()
            .split(/\s+/)
            .filter(Boolean)
            .sort((left, right) => right.length - left.length)[0] || '';
          const range = document.createRange();
          const text = node.firstChild;
          const index = node.textContent.indexOf(longest);
          if (!text || index < 0) return false;
          range.setStart(text, index);
          range.setEnd(text, index + longest.length);
          const minimum = ['split', 'reel'].includes(document.body.dataset.broadcastFormat) ? 20 : 28;
          return node.scrollWidth <= node.clientWidth + 1 &&
            parseFloat(style.fontSize) >= minimum &&
            range.getClientRects().length === 1 &&
            node.classList.contains('single-word-fallback') === false;
        }), true);
        await page.screenshot({ path: path.join(screenshotDir, `${prefix}-${format}.png`) });
        const controls = page.locator('#native-scene-controls button');
        for (let sceneIndex = 1; sceneIndex < result.participants.length + 2; sceneIndex += 1) {
          await controls.nth(1).click();
          assert.equal(await page.locator('#wipe').evaluate(node => node.classList.contains('go')), false);
          await page.waitForFunction(expected => teamSceneIndex === expected, sceneIndex);
          if (sceneIndex <= result.participants.length) {
            const participant = result.participants[sceneIndex - 1];
            await page.getByText(participant.name).waitFor();
            const photoCount = await page.locator('#root .athlete-scene img').count();
            assert.equal(photoCount, participant.profileMedia ? 1 : 0);
            if (sceneIndex === 1 || !participant.profileMedia ||
                (participant.isReserve && sceneIndex === result.participants.length)) {
              await page.screenshot({
                path: path.join(screenshotDir, `${prefix}-${format}-member-${sceneIndex}.png`)
              });
            }
            if (participant.isReserve) {
              assert.match(await page.locator('#root .athlete-scene').textContent(), /Reserve/);
            }
          }
        }
        assert.equal(await page.locator('#root .headline').textContent(), '1. Platz');
        assert.equal(await page.locator('#root .detail.result').textContent(), result.resultText);
        assert.ok((await page.locator('#root .desc').textContent()).includes(result.teamName));
        await page.screenshot({ path: path.join(screenshotDir, `${prefix}-${format}-summary.png`) });
        const html = await page.evaluate(() => broadcastDynamicStandaloneHtml());
        assert.doesNotMatch(html, /https?:\/\/|supabase/i);
        await page.setContent(html);
        await page.waitForFunction(expected =>
          document.querySelectorAll('.dynamic-standalone-scene').length === expected,
        result.participants.length + 2);
        assert.equal(await page.locator('img').evaluateAll(images =>
          images.every(image => image.complete && image.naturalWidth > 0)
        ), true);
        assert.equal(await page.locator('.dynamic-standalone-scene').count(), result.participants.length + 2);
      }
    }

    const singleWord = teamResult('team-single-word-split', 'team', 'split');
    singleWord.teamName = 'Langstreckenleistungsnachwuchsleistungsgruppenmeisterschaftsvereinigungsberlinerlandesauswahlmannschaftsleistungsgruppe';
    await load('fixture-team-single-word-split', {
      mode: 'team-result',
      storyType: 'team-result',
      competition,
      result: singleWord,
      format: 'split',
      motion: { enabled: false }
    }, sizes.split);
    assert.equal(await page.locator('#root .headline').evaluate(node =>
      node.scrollWidth <= node.clientWidth + 1 &&
      node.classList.contains('single-word-fallback')
    ), true);
    await page.screenshot({ path: path.join(screenshotDir, 'team-split-long-single-word.png') });

    const fullPodium = {
      mode: 'podium',
      competition,
      discipline: { name: '100 m Freistil', category: 'U18', round: 'Finale' },
      results: [podiumResult('place-1', 1), podiumResult('place-2', 2), podiumResult('place-3', 3, true)],
      format: 'events',
      motion: { enabled: false }
    };
    await load('fixture-podium-full', fullPodium, sizes.events);
    assert.deepEqual(await page.evaluate(() => teamScenes
      .filter(scene => scene.type === 'podium-place')
      .map(scene => scene.presentation.result.placement
    )), [3, 2, 1]);
    await page.screenshot({ path: path.join(screenshotDir, 'podium-event.png') });
    for (const [index, place] of [3, 2, 1].entries()) {
      await page.locator('#native-scene-controls button').nth(1).click();
      await page.waitForFunction(expected => teamSceneIndex === expected, index + 1);
      assert.match(await page.locator('#root .sport').textContent(), new RegExp(`PLATZ ${place}`));
      assert.equal(await page.locator('#root > .scene').count(), 1);
      if (place === 1) {
        assert.equal(await page.locator('#root .scene.medal-gold').count(), 1);
      }
      await page.screenshot({ path: path.join(screenshotDir, `podium-place-${place}.png`) });
    }

    const partial = {
      ...fullPodium,
      results: [podiumResult('place-1', 1), podiumResult('place-3', 3)],
      format: 'split'
    };
    await load('fixture-podium-partial', partial, sizes.split);
    assert.equal(await page.evaluate(() => teamScenes.length), 4);
    assert.deepEqual(await page.evaluate(() => teamScenes
      .filter(scene => scene.type === 'podium-place')
      .map(scene => scene.presentation.result.placement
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
    const standaloneData = await page.evaluate(html => {
      const document = new DOMParser().parseFromString(html, 'text/html');
      return JSON.parse(document.querySelector('#scene-data').textContent);
    }, standalone);
    assert.deepEqual(standaloneData.phases, [
      'intro', 'place-3', 'place-2', 'place-1', 'podium', 'outro'
    ]);
    assert.deepEqual(standaloneData.durations, [2000, 3000, 3000, 4000, 4000, 2000]);
    await page.setContent(standalone);
    await page.waitForFunction(() => document.querySelectorAll('.dynamic-standalone-scene').length === 6);

    await page.goto(`${origin}/slzb-v3/fixture.html`);
    await page.setContent('<main id="main-page"></main>');
    await page.addStyleTag({ path: path.join(root, 'style.css') });
    for (const script of [
      'app.js',
      'features/events/competition-result-view-model.js',
      'features/events/competition-management.js',
      'features/events/workspace.js',
      'features/media/image-crop.js',
      'poster.js',
      'features/output/a3-print-renderer.js',
      'features/output/a3-layout-renderers.js',
      'features/output/social-poster-renderer.js',
      'features/athletes/athlete-renderers.js',
      'features/output/podium-output.js',
      'features/output/sports-story-output.js',
      'features/output/broadcast-studio.js'
    ]) {
      await page.addScriptTag({ url: `${origin}/${script}` });
    }
    const uiTeams = [
      teamResult('ui-team-full'),
      teamResult('ui-team-split', 'team', 'split'),
      teamResult('ui-team-duplicate'),
      teamResult('ui-team-unidentified'),
      teamResult('ui-team-no-facts'),
      teamResult('ui-team-channel-consent')
    ];
    const uiRelays = [
      teamResult('ui-relay-full', 'relay'),
      teamResult('ui-relay-split', 'relay', 'split')
    ];
    const savedCrops = {
      'screen-16x9': { x: 0.2, y: 0.75, zoom: 1.75 },
      'screen-split': { x: 0.7, y: 0.3, zoom: 1.4 },
      'reel-9x16': { x: 0.8, y: 0.6, zoom: 2 }
    };
    const addSyntheticEventPhoto = result => {
      result.media = [{
        id: `synthetic-media-${result.id}`,
        result_id: result.id,
        storage_bucket: 'synthetic-fixtures',
        storage_path: `${result.id}.png`,
        media_type: 'image',
        crop_settings: savedCrops
      }];
    };
    addSyntheticEventPhoto(uiTeams[0]);
    addSyntheticEventPhoto(uiTeams[1]);
    addSyntheticEventPhoto(uiTeams[5]);
    uiRelays.forEach(addSyntheticEventPhoto);
    uiTeams[2].participants[0].name = 'Doppelter Name';
    uiTeams[2].participants[1].name = 'Doppelter Name';
    uiTeams[5].participants[1].name = 'Kanalgesperrt';
    uiTeams[3].participants = [{
      profileId: null,
      name: 'Nicht zugeordnete Person',
      position: 1,
      role: 'athlete',
      isReserve: false,
      sportart: 'Schwimmen',
      profileMedia: null
    }];
    uiTeams[4].placement = null;
    uiTeams[4].resultText = '';
    await page.evaluate(({ competition, teams, relays, podium, image }) => {
      window.APP = {};
      window.esc = value => String(value ?? '');
      const photoColors = ['#a83232', '#287a46', '#315f9b', '#a16a22', '#754491'];
      window.syntheticProfilePhotos = photoColors.map(color => {
        const canvas = document.createElement('canvas');
        canvas.width = 32;
        canvas.height = 32;
        const context = canvas.getContext('2d');
        context.fillStyle = color;
        context.fillRect(0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png');
      });
      const eventCanvas = document.createElement('canvas');
      eventCanvas.width = 200;
      eventCanvas.height = 100;
      const eventContext = eventCanvas.getContext('2d');
      eventContext.fillStyle = '#e34b4b';
      eventContext.fillRect(0, 0, 100, 50);
      eventContext.fillStyle = '#3b9b66';
      eventContext.fillRect(100, 0, 100, 50);
      eventContext.fillStyle = '#3578c8';
      eventContext.fillRect(0, 50, 100, 50);
      eventContext.fillStyle = '#e3c447';
      eventContext.fillRect(100, 50, 100, 50);
      window.syntheticEventPhoto = eventCanvas.toDataURL('image/png');
      window.Backend = {
        client: {
          storage: {
            from: () => ({
              createSignedUrl: async () => ({ data: { signedUrl: window.syntheticEventPhoto } })
            })
          }
        }
      };
      const canonicalResult = (result, type) => ({
        id: result.id,
        competition_id: competition.id,
        result_type: type,
        discipline: result.discipline,
        placement: result.placement,
        result_text: result.resultText,
        media: result.media || [],
        source_data: {
          _import: { category: result.category },
          source_context: {
            [type === 'relay' ? 'relay_name' : 'team_name']: result.teamName
          }
        },
        participants: result.participants.map(person => ({
          athlete_profile_id: person.profileId,
          participant_role: person.role,
          position: person.position,
          is_reserve: person.isReserve,
          profile: {
            id: person.profileId,
            name: person.name,
            sportart: person.sportart,
            bild_url: person.profileMedia
              ? window.syntheticProfilePhotos[(person.position - 1) % window.syntheticProfilePhotos.length]
              : ''
          }
        }))
      });
      const fixtureCompetition = {
        ...competition,
        participants: [],
        results: [
          ...teams.map(result => canonicalResult(result, 'team')),
          ...relays.map(result => canonicalResult(result, 'relay')),
          ...podium
        ]
      };
      window._competitionsVerwaltung = [fixtureCompetition];
      window.ladeCompetitionVerwaltung = async () => {};
      window.Auth = { rolle: () => 'trainer', id: () => 'synthetic-fixture', canDo: () => true };
      window.SLZB_DB = { erfolge: [], getSportart: () => null };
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
        competition: fixtureCompetition,
        quality: {
          participants: { total: 0, missing: 0, matched: 0, status: 'ready' },
          starts: { total: 0, withoutTime: 0, status: 'ready' },
          results: { total: fixtureCompetition.results.length, status: 'ready' },
          achievements: { total: 0, status: 'blocked' },
          outputs: Object.fromEntries(['team', 'starts', 'schedule', 'results', 'review']
            .map(key => [key, { status: 'ready', reason: 'Bereit' }])),
          actions: []
        }
      });
      document.querySelector('#main-page').innerHTML = competitionCard(fixtureCompetition);
      window.pruefeDatenschutzKanal = async (names, channel, options = {}) => ({
        allowed: true,
        decisions: names.map(name => ({
          name,
          nameBlocked: false,
          photoBlocked: Boolean(options.requiresPhoto) &&
            channel === 'social' &&
            name === 'Zoe Zweite' &&
            names.includes('Kanalgesperrt'),
          entry: {
            foto_events: true,
            foto_print: true,
            foto_social: !(channel === 'social' && name === 'Zoe Zweite')
          }
        }))
      });
    }, {
      competition,
      teams: uiTeams,
      relays: uiRelays,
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
    await page.locator('.competition-list-card')
      .getByRole('button', { name: 'Öffnen' }).click();
    await page.getByRole('heading', { name: 'Veranstaltungsübersicht' }).waitFor();
    await page.getByRole('button', { name: 'Ausgaben öffnen' }).click();
    await page.locator('#broadcast-source').selectOption('results');
    const outputCases = [
    ['team-result', 'ui-team-full', 'screen-16x9'],
    ['team-result', 'ui-team-split', 'screen-split'],
    ['team-result', 'ui-team-full', 'reel-9x16'],
    ['relay-result', 'ui-relay-full', 'screen-16x9'],
    ['relay-result', 'ui-relay-split', 'screen-split'],
    ['relay-result', 'ui-relay-full', 'reel-9x16']
    ];
    for (const [storyType, resultId, expectedFormat] of outputCases) {
      await page.getByRole('button', {
        name: storyType === 'team-result' ? 'Mannschaftsergebnis' : 'Staffelergebnis',
        exact: true
      }).click();
      await page.locator(`input[name="sports-story-result"][value="${resultId}"]`).check();
      await page.locator('#sports-story-format').selectOption(expectedFormat);
      assert.equal(await page.locator('#sports-story-format option[value="print-a3-landscape"]').isDisabled(), true);
      assert.equal(await page.locator('#sports-story-format option[value="feed-4x5"]').isDisabled(), true);
      assert.match(await page.locator('#sports-story-format-support').textContent(), /A3 quer und Social 4:5 werden nicht unterstützt/);
      assert.equal(await page.locator('#sports-story-format-support').isVisible(), true);
      await page.locator('#sports-story-preview-button').click();
      const frame = page.locator('#sports-story-preview iframe');
      await frame.waitFor();
      await frame.contentFrame().locator('#root .scene').first().waitFor();
      assert.equal(await page.locator('#sports-story-create-button').isEnabled(), true);
      const expectedPeople = resultId.includes('split')
        ? storyType === 'team-result' ? 5 : 5
        : storyType === 'relay-result' ? 4 : 3;
      const expectedReserve = storyType === 'relay-result' && resultId.includes('split');
      const previewFrame = frame.contentFrame();
      const previewData = await previewFrame.locator('body').evaluate(() => ({
        sceneCount: teamScenes.length,
        format: document.body.dataset.broadcastFormat,
        participants: teamScenes.filter(scene => scene.type === 'athlete').map(scene => ({
          id: scene.athlete.id,
          name: scene.athlete.name,
          photo: scene.athlete.bild_url,
          round: scene.athlete.wettkaempfe[0]?.round || ''
        })),
        hasHeader: Boolean(document.querySelector('#root header, #root nav'))
      }));
      assert.equal(previewData.sceneCount, expectedPeople + 2);
      assert.equal(previewData.format,
        expectedFormat === 'screen-split' ? 'split' : expectedFormat === 'reel-9x16' ? 'reel' : 'events');
      assert.equal(previewData.participants.length, expectedPeople);
      assert.equal(previewData.hasHeader, false);
      assert.equal(previewData.participants[0].name, 'Zoe Zweite');
      assert.equal(previewData.participants[0].photo.startsWith('data:image/'), true);
      assert.equal(previewData.participants[2].photo, '');
      if (expectedReserve) {
        assert.match(previewData.participants.at(-1).round, /Reserve/);
      }
      assert.deepEqual(
        previewData.participants.map(person => person.photo),
        await page.evaluate(() => window.syntheticProfilePhotos)
          .then(photos => previewData.participants.map((person, index) =>
            index === 2
              ? ''
              : photos[index % photos.length]
          ))
      );
      const cropNode = previewFrame.locator('#root .photo.crop-photo');
      await cropNode.waitFor();
      const previewCrop = await cropNode.evaluate(node => new Promise(resolve => {
        const check = () => {
          if (node.style.backgroundPosition) {
            resolve({
              x: Number(node.dataset.cropX),
              y: Number(node.dataset.cropY),
              zoom: Number(node.dataset.cropZoom),
              backgroundPosition: node.style.backgroundPosition
            });
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      }));
      const expectedCrop = savedCrops[expectedFormat];
      assert.deepEqual(
        { x: previewCrop.x, y: previewCrop.y, zoom: previewCrop.zoom },
        expectedCrop
      );
      assert.equal(previewCrop.backgroundPosition, `${expectedCrop.x * 100}% ${expectedCrop.y * 100}%`);
      if (resultId === 'ui-team-full') {
        await page.waitForTimeout(1100);
        await previewFrame.locator('#root .scene').screenshot({
          path: path.join(screenshotDir, 'team-events-approved-photo.png')
        });
      }
      await previewFrame.locator('#native-scene-controls button').nth(1).click();
      await previewFrame.getByText('Zoe Zweite').waitFor();
      assert.equal(await previewFrame.locator('#root .athlete-reserve-label').count(), 0);
      if (expectedReserve) {
        for (let sceneIndex = 2; sceneIndex <= expectedPeople; sceneIndex += 1) {
          await previewFrame.locator('#native-scene-controls button').nth(1).click();
          await previewFrame.locator('body').evaluate((_, expected) => {
            if (teamSceneIndex !== expected) {
              throw new Error(`Expected scene ${expected}, got ${teamSceneIndex}`);
            }
          }, sceneIndex);
        }
        assert.equal(await previewFrame.locator('#root .athlete-reserve-label').textContent(),
          'RESERVE');
        while (await previewFrame.locator('body').evaluate(() => teamSceneIndex) > 1) {
          await previewFrame.locator('#native-scene-controls button').nth(0).click();
        }
      }
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('#sports-story-create-button').click()
      ]);
      assert.match(download.suggestedFilename(), expectedFormat === 'reel-9x16' ? /reel\.html$/ : /monitor\.html$/);
      const standaloneHtml = await readFile(await download.path(), 'utf8');
      assert.doesNotMatch(standaloneHtml, /https?:\/\/|supabase/i);
      const standalonePage = await context.newPage();
      const externalRequests = [];
      standalonePage.on('request', request => {
        if (/^https?:/.test(request.url())) externalRequests.push(request.url());
      });
      await standalonePage.setContent(standaloneHtml);
      await standalonePage.waitForFunction(expected =>
        document.querySelectorAll('.dynamic-standalone-scene').length === expected,
      expectedPeople + 2);
      assert.deepEqual(externalRequests, []);
      const standaloneCropNode = standalonePage.locator(
        '.dynamic-standalone-scene.active .photo.crop-photo'
      );
      await standaloneCropNode.waitFor();
      const standaloneCrop = await standaloneCropNode.evaluate(node => new Promise(resolve => {
        const check = () => {
          if (node.style.backgroundPosition) {
            resolve({
              x: Number(node.dataset.cropX),
              y: Number(node.dataset.cropY),
              zoom: Number(node.dataset.cropZoom),
              backgroundPosition: node.style.backgroundPosition
            });
          } else {
            requestAnimationFrame(check);
          }
        };
        check();
      }));
      assert.deepEqual(standaloneCrop, previewCrop);
      if (expectedReserve) {
        for (let index = 0; index < expectedPeople; index += 1) {
          await standalonePage.locator('#next').click({ force: true });
        }
        assert.equal(await standalonePage.locator(
          '.dynamic-standalone-scene.active .athlete-reserve-label'
        ).textContent(), 'RESERVE');
      }
      await standalonePage.close();
      await page.locator('.modal-overlay').first().evaluate(node => node.remove());
    }
    for (const [resultId, expectedPeople] of [
    ['ui-team-duplicate', 3],
    ['ui-team-unidentified', 1],
    ['ui-team-no-facts', 3]
    ]) {
    await page.getByRole('button', { name: 'Mannschaftsergebnis', exact: true }).click();
    await page.locator(`input[name="sports-story-result"][value="${resultId}"]`).check();
    await page.locator('#sports-story-preview-button').click();
    const frame = page.locator('#sports-story-preview iframe');
    await frame.waitFor();
    await frame.contentFrame().locator('#root .scene').first().waitFor();
    const previewFrame = frame.contentFrame();
    const previewData = await previewFrame.locator('body').evaluate(() => ({
      participants: teamScenes.filter(scene => scene.type === 'athlete').map(scene => ({
        id: scene.athlete.id,
        name: scene.athlete.name,
        photo: scene.athlete.bild_url
      })),
      summary: teamScenes.at(-1).presentation.result
    }));
    assert.equal(previewData.participants.length, expectedPeople);
    if (resultId === 'ui-team-duplicate') {
      assert.equal(previewData.participants[0].name, previewData.participants[1].name);
      assert.notEqual(previewData.participants[0].id, previewData.participants[1].id);
      assert.equal(previewData.participants[0].photo, '');
      assert.equal(previewData.participants[1].photo, '');
    } else if (resultId === 'ui-team-unidentified') {
      assert.equal(previewData.participants[0].name, 'Nicht zugeordnete Person');
      assert.equal(previewData.participants[0].id, '');
      assert.equal(previewData.participants[0].photo, '');
    } else {
      assert.equal(previewData.summary.placement, null);
      assert.equal(previewData.summary.resultText, '');
      for (let sceneIndex = 1; sceneIndex <= expectedPeople + 1; sceneIndex += 1) {
        await previewFrame.locator('#native-scene-controls button').nth(1).click();
        await previewFrame.locator('body').evaluate((_, expected) => {
          if (teamSceneIndex !== expected) {
            throw new Error(`Expected scene ${expected}, got ${teamSceneIndex}`);
          }
        }, sceneIndex);
      }
      assert.equal(await previewFrame.locator('#root .headline').textContent(), 'Ergebnis');
      assert.equal(await previewFrame.locator('#root .detail.result').count(), 0);
    }
    await page.locator('.modal-overlay').first().evaluate(node => node.remove());
    }
    await page.getByRole('button', { name: 'Mannschaftsergebnis', exact: true }).click();
    await page.locator('input[name="sports-story-result"][value="ui-team-channel-consent"]').check();
    await page.locator('#sports-story-format').selectOption('screen-16x9');
    await page.locator('#sports-story-preview-button').click();
    let consentFrame = page.locator('#sports-story-preview iframe');
    await consentFrame.waitFor();
    await consentFrame.contentFrame().locator('#root .scene').first().waitFor();
    let consentData = await consentFrame.contentFrame().locator('body').evaluate(() => ({
    personPhoto: teamScenes[1].athlete.bild_url,
    eventPhoto: teamScenes[0].presentation.result.selectedMedia?.url || ''
    }));
    assert.ok(consentData.personPhoto.startsWith('data:image/'));
    assert.ok(consentData.eventPhoto.startsWith('data:image/'));
    await page.locator('#sports-story-format').selectOption('reel-9x16');
    await page.locator('#sports-story-preview-button').click();
    consentFrame = page.locator('#sports-story-preview iframe');
    await consentFrame.waitFor();
    await consentFrame.contentFrame().locator('#root .scene').first().waitFor();
    consentData = await consentFrame.contentFrame().locator('body').evaluate(() => ({
    personPhoto: teamScenes[1].athlete.bild_url,
    otherPersonPhoto: teamScenes[2].athlete.bild_url,
    eventPhoto: teamScenes[0].presentation.result.selectedMedia?.url || ''
    }));
    assert.equal(consentData.personPhoto, '');
    assert.ok(consentData.otherPersonPhoto.startsWith('data:image/'));
    assert.equal(consentData.eventPhoto, '');
    await page.locator('.modal-overlay').first().evaluate(node => node.remove());
    await page.evaluate(() => broadcastPodiumOeffnen());
    await page.locator('#podium-preview-button').click();
    const podiumFrame = page.locator('#podium-output-preview iframe');
    await podiumFrame.waitFor();
    const podiumPreview = podiumFrame.contentFrame();
    await podiumPreview.locator('#root .scene').first().waitFor();
    assert.deepEqual(await podiumPreview.locator('body').evaluate(() =>
      teamScenes
        .filter(scene => scene.type === 'podium-place')
        .map(scene => scene.presentation.result.placement)
    ), [3, 2, 1]);
    await podiumPreview.locator('#native-scene-controls button').nth(1).click();
    await podiumPreview.locator('#root .headline', { hasText: 'UI Athlet Platz 3' }).waitFor();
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
        await motionPage.emulateMedia({ reducedMotion: 'no-preference' });
        await motionPage.setViewportSize(sizes[format]);
        await motionPage.goto(`${origin}/slzb-v3/fixture.html`);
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
        const wipe = await motionPage.locator('#wipe').evaluate(node => {
          const keyframes = [...document.styleSheets]
            .flatMap(stylesheet => [...stylesheet.cssRules])
            .find(rule => rule.name === 'wipe');
          return {
            animationName: getComputedStyle(node).animationName,
            animationDuration: getComputedStyle(node).animationDuration,
            keyframes: [...keyframes.cssRules].map(frame => [
              frame.keyText,
              frame.style.transform
            ])
          };
        });
        assert.deepEqual(wipe, {
          animationName: 'wipe',
          animationDuration: '1s',
          keyframes: [
            ['0%', 'translateX(-145%) skewX(-14deg)'],
            ['50%', 'translateX(0px) skewX(-14deg)'],
            ['100%', 'translateX(145%) skewX(-14deg)']
          ]
        });
        if (mode === 'team-result' && format === 'events') {
          await motionPage.waitForTimeout(300);
          await motionPage.screenshot({ path: path.join(screenshotDir, 'wipe-team-result.png') });
        }
        await motionPage.waitForFunction(() => teamSceneIndex === 1);
        await motionPage.waitForTimeout(600);
        if (mode === 'team-result' && format === 'events') {
          const standalone = await motionPage.evaluate(() => broadcastDynamicStandaloneHtml());
          await motionPage.setContent(standalone);
          await motionPage.waitForSelector('.dynamic-standalone-scene.active');
          await motionPage.evaluate(() => document.getElementById('next').click());
          assert.equal(await motionPage.locator('#wipe').evaluate(node =>
            node.classList.contains('go')
          ), true);
          const standaloneWipe = await motionPage.locator('#wipe').evaluate(node => ({
            animationName: getComputedStyle(node).animationName,
            animationDuration: getComputedStyle(node).animationDuration
          }));
          assert.deepEqual(standaloneWipe, {
            animationName: 'wipe',
            animationDuration: '1s'
          });
          await motionPage.waitForTimeout(1100);
          assert.equal(await motionPage.locator('#wipe').evaluate(node =>
            node.classList.contains('go')
          ), false);
          await motionPage.emulateMedia({ reducedMotion: 'reduce' });
          await motionPage.evaluate(() => document.getElementById('next').click());
          assert.equal(await motionPage.locator('#wipe').evaluate(node =>
            node.classList.contains('go')
          ), false);
          assert.match(await motionPage.locator('.dynamic-standalone-scene.active').innerText(),
            /ALEX ERSTE/);
        }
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
