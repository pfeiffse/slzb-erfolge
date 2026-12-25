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
  ).kind, 'none');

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
  ).kind, 'none');
});

test('compound surnames do not become CLEAR', () => {
  assert.notEqual(matching.datenschutzVergleicheNamen(
    'Anna van der Meer',
    entry('Anna', 'van der Meer')
  ).kind, 'exact');
  assert.equal(matching.datenschutzVergleicheNamen(
    'Anna van der Meer',
    entry('Anna', 'van der Meer')
  ).kind, 'none');
});

test('missing matching implementation cannot become CLEAR', async () => {
  const privacySource = await readFile(
    new URL('../../slzb-v3/features/privacy/privacy.js', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(
    privacySource,
    /typeof window\?\.DSMatching[\s\S]*\?\s*[^:]*:\s*\[\]/,
    'missing matcher must not be converted to an empty match list'
  );
  assert.match(
    privacySource,
    /typeof window\?\.DSMatching[^;]*:\s*\[\]/,
    'reproduces the missing-matcher fallback'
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
    { status: 'BLOCKED', technicalBlock: true, allowed: false, reason: 'Timeout' }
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
    /sourceHash:\s*datenschutzQuellHash\(\{([\s\S]*?)\}\)/m
  );
  assert.ok(sourceHashCall, 'source hash construction must be present');
  assert.match(
    sourceHashCall[1],
    /channel/,
    'source hash should include the output channel'
  );
});

test('broadcast manifests require a fresh privacy decision after list changes', async () => {
  const broadcastSource = await readFile(
    new URL('../../slzb-v3/sports-broadcast.html', import.meta.url),
    'utf8'
  );
  assert.match(
    broadcastSource,
    /localStorage\.removeItem\(\s*manifestId\s*\)/,
    'monitor consumes localStorage manifest directly'
  );
  assert.doesNotMatch(
    broadcastSource,
    /pruefeDatenschutzKanal/,
    'monitor must not trust a manifest without fresh privacy revalidation'
  );
});

test('participant names are not safely isolated in HTML attributes', async () => {
  const detailSource = await readFile(
    new URL('../../slzb-v3/features/editorial/achievement-detail.js', import.meta.url),
    'utf8'
  );
  assert.match(
    detailSource,
    /onclick="zeigeDatenschutzRedaktionsklaerung[^"]*JSON\.stringify\(/,
    'free-text participant data is embedded in a double-quoted onclick attribute'
  );
});

test('status publication can be changed without browser privacy gate', async () => {
  const backendSource = await readFile(
    new URL('../../slzb-v3/backend.js', import.meta.url),
    'utf8'
  );
  const remoteSchema = await readFile(
    new URL('../../supabase/migrations/20261130154835_remote_schema.sql', import.meta.url),
    'utf8'
  );
  assert.match(
    backendSource,
    /async statusWechsel\([\s\S]*?Backend\.client[\s\S]*?\.update\(\{ status: statusNeu \}\)/,
    'status updates are implemented in browser DB calls'
  );
  assert.match(
    remoteSchema,
    /CREATE POLICY "achievements_update"/,
    'database permits direct achievement status updates'
  );
});

test('cached lists and unvalidated manifests remain stale risk surfaces', async () => {
  const privacySource = await readFile(
    new URL('../../slzb-v3/features/privacy/privacy.js', import.meta.url),
    'utf8'
  );
  assert.match(
    privacySource,
    /\(jetzt - _dsCacheTime\) < 5 \* 60 \* 1000/,
    'five-minute in-memory cache can outlive a list change'
  );
});
