import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const matching = require('../../slzb-v3/features/privacy/privacy-matching.js');

const entry = (vorname, nachname, overrides = {}) => ({
  id: 'synthetic-entry',
  vorname,
  nachname,
  name_print: false,
  name_presse: false,
  name_homepage: false,
  name_events: false,
  name_social: false,
  foto_print: false,
  foto_presse: false,
  foto_homepage: false,
  foto_events: false,
  foto_social: false,
  ...overrides
});

test('required synthetic name cases remain fail-safe', () => {
  assert.equal(matching.datenschutzVergleicheNamen(
    'Anna Müller',
    entry('Müller', 'Anna')
  ).kind, 'possible');

  assert.equal(matching.datenschutzVergleicheNamen(
    'Anna Maria Müller',
    entry('Anna', 'Müller')
  ).kind, 'possible');

  assert.equal(matching.datenschutzVergleicheNamen(
    'Max Paul Schneider',
    entry('Max', 'Schneider')
  ).kind, 'possible');

  assert.equal(matching.datenschutzVergleicheNamen(
    'Sophie Neumann',
    entry('Sofie', 'Neumann')
  ).kind, 'uncertain');

  assert.equal(matching.datenschutzVergleicheNamen(
    'Leon Schmidt',
    entry('Leon', 'Schmitt')
  ).kind, 'uncertain');

  assert.equal(matching.datenschutzVergleicheNamen(
    'Marie-Luise Weber',
    entry('Marie Luise', 'Weber')
  ).kind, 'exact');

  assert.equal(matching.datenschutzVergleicheNamen(
    'Max Müller',
    entry('Max', 'Meier')
  ).kind, 'none');
});

test('unicode, initials, swapped order and uncommon spacing are normalized', () => {
  assert.equal(matching.datenschutzVergleicheNamen(
    '  Müller,\tAnna  ',
    entry('Anna', 'Mueller')
  ).kind, 'exact');
  assert.equal(matching.datenschutzVergleicheNamen(
    'José   Álvarez',
    entry('Jose', 'Alvarez')
  ).kind, 'exact');
  assert.equal(matching.datenschutzVergleicheNamen(
    'Anna M. Müller',
    entry('Anna Maria', 'Müller')
  ).kind, 'possible');
  assert.equal(matching.datenschutzVergleicheNamen(
    'Müller Anna',
    entry('Anna', 'Müller')
  ).kind, 'possible');
});

test('compound surnames are recognized without uncertain identity resolution', () => {
  assert.equal(matching.datenschutzVergleicheNamen(
    'Anna van der Meer',
    entry('Anna', 'van der Meer')
  ).kind, 'exact');
});

test('missing matching implementation cannot become CLEAR', async () => {
  const privacySource = await readFile(
    new URL('../../slzb-v3/features/privacy/privacy.js', import.meta.url),
    'utf8'
  );
  assert.match(
    privacySource,
    /if \(typeof matcher\?\.datenschutzFindeTreffer !== 'function'\)[\s\S]*?status: 'BLOCKED'/,
    'missing matcher must be a technical block'
  );
  assert.doesNotMatch(
    privacySource,
    /DSMatching[\s\S]{0,100}\?\s*[^:;]*:\s*\[\]/,
    'a missing matcher must never be represented as an empty match list'
  );
});

test('empty, malformed and excessively long inputs do not produce exact matches', () => {
  assert.equal(matching.datenschutzVergleicheNamen('', entry('Anna', 'Müller')).kind, 'none');
  assert.equal(matching.datenschutzVergleicheNamen('???', entry('Anna', 'Müller')).kind, 'none');
  assert.equal(matching.datenschutzVergleicheNamen(
    `${'Anna'.repeat(100)} Maria Müller`,
    entry('Anna', 'Müller')
  ).kind, 'none');
});

test('ambiguous matches never return CLEAR', () => {
  const ambiguous = [
    {
      entry: entry('Anna', 'Müller'),
      match: { kind: 'exact', reasons: [] }
    },
    {
      entry: entry('Anna Maria', 'Müller'),
      match: { kind: 'possible', reasons: ['missing middle name'] }
    }
  ];
  assert.equal(matching.datenschutzBewerteTreffer(
    ambiguous,
    { name: 'name_social', photo: 'foto_social' },
    false
  ).status, 'REVIEW_REQUIRED');
});

test('multiple exact matches remain blocked if any channel restriction applies', () => {
  const matches = [
    {
      entry: entry('Anna', 'Müller'),
      match: { kind: 'exact', reasons: [] }
    },
    {
      entry: entry('Anna', 'Müller', { name_social: true }),
      match: { kind: 'exact', reasons: [] }
    }
  ];
  assert.equal(matching.datenschutzBewerteTreffer(
    matches,
    { name: 'name_social', photo: 'foto_social' },
    false
  ).status, 'BLOCKED');
});

test('failed technical list checks remain BLOCKED', () => {
  assert.deepEqual(
    matching.datenschutzTechnischeSperre({ available: false, error: 'Timeout' }),
    { status: 'BLOCKED', technicalBlock: true, allowed: false, reason: 'Negativliste nicht verfügbar' }
  );
  assert.equal(
    matching.datenschutzTechnischeSperre({ available: true }),
    null
  );
});

test('decisions require both list and source freshness data', () => {
  assert.equal(matching.datenschutzEntscheidungGilt(
    { decision_type: 'different', list_version: 'v1', source_hash: 'h1' },
    'v2',
    'h1'
  ), false);
  assert.equal(matching.datenschutzEntscheidungGilt(
    { decision_type: 'different', list_version: 'v1', source_hash: 'h1' },
    'v1',
    'h2'
  ), false);
  assert.equal(matching.datenschutzEntscheidungGilt(
    { decision_type: 'different', list_version: null, source_hash: null },
    'v1',
    'h1'
  ), false);
  assert.equal(matching.datenschutzEntscheidungGilt(
    { decision_type: 'different', list_version: 'v1', source_hash: null },
    'v1',
    'h1'
  ), false);
});

test('editorial decisions include channel-specific source identity', async () => {
  const privacySource = await readFile(
    new URL('../../slzb-v3/features/privacy/privacy.js', import.meta.url),
    'utf8'
  );
  const sourceHashCall = privacySource.match(
    /sourceHash:\s*(?:await\s*)?datenschutzQuellHash\(\{([\s\S]*?)\}\)/m
  );
  assert.ok(sourceHashCall, 'source hash construction must be present');
  assert.match(
    sourceHashCall[1],
    /channel/,
    'source hash should include the output channel'
  );
  assert.match(
    privacySource,
    /\.eq\('channel', options\.channel\)/,
    'decision lookup must be restricted to the same output channel'
  );
});

test('broadcast manifests are discarded instead of trusted without server validation', async () => {
  const broadcastSource = await readFile(
    new URL('../../slzb-v3/sports-broadcast.html', import.meta.url),
    'utf8'
  );
  const manifestLoader = broadcastSource.match(
    /function loadBroadcastManifestMode\(\)\{([\s\S]*?)\n\}/
  )?.[1] || '';
  assert.match(manifestLoader, /localStorage\.removeItem\(manifestId\)/);
  assert.match(manifestLoader, /serverseitigen Datenschutzprüfung deaktiviert/);
  assert.doesNotMatch(manifestLoader, /localStorage\.getItem|JSON\.parse|renderTeamScene|renderReferenceLayout/);
});

test('participant names are isolated from executable HTML attributes', async () => {
  const detailSource = await readFile(
    new URL('../../slzb-v3/features/editorial/achievement-detail.js', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(
    detailSource,
    /onclick="zeigeDatenschutzRedaktionsklaerung[^"]*JSON\.stringify\(/,
    'participant data must not be embedded into executable attributes'
  );
  assert.match(
    detailSource,
    /data-athlete-names=/,
    'participant data must be supplied through escaped data attributes'
  );
});

test('status publication uses fail-closed server controls', async () => {
  const backendSource = await readFile(
    new URL('../../slzb-v3/backend.js', import.meta.url),
    'utf8'
  );
  const securityMigration = await readFile(
    new URL('../../supabase/migrations/20261225211000_output_007b1_security_fixes.sql', import.meta.url),
    'utf8'
  );
  const statusFunction = backendSource.slice(
    backendSource.indexOf('async statusWechsel('),
    backendSource.indexOf('async protokolliere(', backendSource.indexOf('async statusWechsel('))
  );
  assert.match(statusFunction, /\.rpc\(\s*'datenschutz_gepruefter_statuswechsel'/);
  assert.match(securityMigration, /output_007b1_block_achievement_status_update/);
  assert.match(securityMigration, /REVOKE ALL ON FUNCTION public\.change_achievement_status/);
  assert.match(securityMigration, /REVOKE SELECT ON public\.achievements FROM anon/);
  assert.match(securityMigration, /RETURN false;/);
});

test('privacy checks do not reuse a stale in-memory list cache', async () => {
  const privacySource = await readFile(
    new URL('../../slzb-v3/features/privacy/privacy.js', import.meta.url),
    'utf8'
  );
  const matchingSource = await readFile(
    new URL('../../slzb-v3/features/privacy/privacy-matching.js', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(
    privacySource,
    /\(jetzt - _dsCacheTime\) < 5 \* 60 \* 1000/,
    'privacy decisions must reload the list rather than trust a stale cache'
  );
  assert.match(privacySource, /datenschutz_pruefe_ausgabe_multi/);
  assert.match(privacySource, /datenschutz_pruefe_ausgabe/);
  assert.match(matchingSource, /decision\.list_version === listVersion/);
  assert.match(matchingSource, /decision\.source_hash === sourceHash/);
});

test('published statuses and anonymous participant data remain blocked by the prepared migration', async () => {
  const migration = await readFile(
    new URL('../../supabase/migrations/20261225211000_output_007b1_security_fixes.sql', import.meta.url),
    'utf8'
  );
  assert.match(migration, /BEFORE INSERT ON public\.achievements/);
  assert.match(migration, /AS RESTRICTIVE FOR SELECT TO anon\s+USING \(false\)/);
  assert.match(migration, /datenschutz_abgleich_entscheidungen_channel_check/);
  assert.match(migration, /negative_entry_id SET NOT NULL/);
  assert.match(migration, /REVOKE UPDATE, DELETE, TRUNCATE[\s\S]*?FROM authenticated/);
  assert.match(migration, /profiles\.role IN \('redaktion', 'oea', 'datenschutz', 'admin'\)/);
});

test('technical errors and output gates do not disclose negative-list details', async () => {
  const privacySource = await readFile(
    new URL('../../slzb-v3/features/privacy/privacy.js', import.meta.url),
    'utf8'
  );
  const gateMessage = privacySource.match(
    /function datenschutzGateMeldung\(result\)\s*\{([\s\S]*?)\n\}/
  )?.[1] || '';
  assert.doesNotMatch(gateMessage, /result\.decisions|item\.name|item\.reasons/);
  assert.match(privacySource, /error: 'Negativliste nicht verfügbar'/);
});

test('public broadcast polling and sports-result auto-output remain disabled', async () => {
  const broadcastSource = await readFile(
    new URL('../../slzb-v3/sports-broadcast.html', import.meta.url),
    'utf8'
  );
  const bootstrap = broadcastSource.match(
    /async function broadcastBootstrap\(\)\s*\{([\s\S]*?)\n\}/
  )?.[1] || '';
  assert.match(bootstrap, /serverseitige Datenschutzprüfung verfügbar/);
  assert.doesNotMatch(bootstrap, /\bload\(\)|setInterval/);
  assert.doesNotMatch(broadcastSource, /console\.(?:log|info|warn|error)\([^)]*manifest/i);
});
