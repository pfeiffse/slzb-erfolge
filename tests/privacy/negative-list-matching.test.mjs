import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const matching = require('../../slzb-v3/features/privacy/privacy-matching.js');

const entry = (vorname, nachname, overrides = {}) => ({
  id: 'synthetic-entry',
  vorname,
  nachname,
  name_social: false,
  foto_social: false,
  name_homepage: false,
  foto_homepage: false,
  name_events: false,
  foto_events: false,
  ...overrides
});

test('exakte und normalisierte Treffer', () => {
  assert.equal(
    matching.datenschutzVergleicheNamen('Anna Müller', entry('Anna', 'Müller')).kind,
    'exact'
  );
  assert.equal(
    matching.datenschutzVergleicheNamen('Müller, Anna', entry('Anna', 'Mueller')).kind,
    'exact'
  );
});

test('fehlende zweite Vornamen werden als möglich erkannt', () => {
  assert.equal(
    matching.datenschutzVergleicheNamen('Anna Maria Müller', entry('Anna', 'Müller')).kind,
    'possible'
  );
  assert.equal(
    matching.datenschutzVergleicheNamen('Max Paul Schneider', entry('Max', 'Schneider')).kind,
    'possible'
  );
});

test('abgekürzte und zusammengesetzte Namen werden geprüft', () => {
  assert.equal(
    matching.datenschutzVergleicheNamen('Anna M. Müller', entry('Anna Maria', 'Müller')).kind,
    'possible'
  );
  assert.equal(
    matching.datenschutzVergleicheNamen('Marie Luise Weber', entry('Marie-Luise', 'Weber')).kind,
    'exact'
  );
});

test('mehrere Vornamen, Initialen und mehrteilige Nachnamen bleiben fail-closed', () => {
  assert.equal(
    matching.datenschutzVergleicheNamen(
      'Anna Maria Luise van der Meer',
      entry('Anna Maria Luise', 'van der Meer')
    ).kind,
    'exact'
  );
  assert.equal(
    matching.datenschutzVergleicheNamen(
      'Anna M. van der Meer',
      entry('Anna Maria', 'van der Meer')
    ).kind,
    'possible'
  );
  assert.equal(
    matching.datenschutzVergleicheNamen(
      'Meer Anna',
      entry('Anna', 'Meer')
    ).kind,
    'possible'
  );
  assert.equal(
    matching.datenschutzVergleicheNamen(
      'Anna-Maria Müller',
      entry('Anna Maria', 'Müller')
    ).kind,
    'exact'
  );
});

test('Tippfehler und Namensähnlichkeiten bleiben unsicher', () => {
  assert.equal(
    matching.datenschutzVergleicheNamen('Sophie Neumann', entry('Sofie', 'Neumann')).kind,
    'uncertain'
  );
  assert.equal(
    matching.datenschutzVergleicheNamen('Leon Schmidt', entry('Leon', 'Schmitt')).kind,
    'uncertain'
  );
});

test('verschiedene Personen mit ähnlichen Namen werden nicht zugeordnet', () => {
  assert.equal(
    matching.datenschutzVergleicheNamen('Jonas Müller', entry('Jonas', 'Schulze')).kind,
    'none'
  );
});

test('mehrere mögliche Treffer werden zusammengeführt', () => {
  const matches = matching.datenschutzFindeTreffer(
    'Anna Maria Müller',
    [entry('Anna', 'Müller'), entry('Anna Maria', 'Mueller')]
  );
  assert.equal(matches.length, 2);
});

test('kanalbezogene Auswertung trennt CLEAR, REVIEW_REQUIRED und BLOCKED', () => {
  const fields = { name: 'name_social', photo: 'foto_social' };
  const exactClear = matching.datenschutzBewerteTreffer(
    [{ entry: entry('Anna', 'Müller'), match: { kind: 'exact', reasons: [] } }],
    fields,
    true
  );
  assert.equal(exactClear.status, 'CLEAR');

  const possible = matching.datenschutzBewerteTreffer(
    [{
      entry: entry('Anna', 'Müller'),
      match: { kind: 'possible', reasons: ['Fehlende zusätzliche Vornamen'] }
    }],
    fields,
    true
  );
  assert.equal(possible.status, 'REVIEW_REQUIRED');

  const blocked = matching.datenschutzBewerteTreffer(
    [{
      entry: entry('Anna', 'Müller', { name_social: true }),
      match: { kind: 'exact', reasons: [] }
    }],
    fields,
    false
  );
  assert.equal(blocked.status, 'BLOCKED');
});

test('entscheidungen werden bei Listen- oder Datensatzänderung ungültig', () => {
  const decision = {
    decision_type: 'different',
    list_version: 'v1',
    source_hash: 'h1',
    channel: 'social'
  };
  assert.equal(matching.datenschutzEntscheidungGilt(
    decision,
    'v1',
    'h1',
    'social'
  ), true);
  assert.equal(matching.datenschutzEntscheidungGilt(
    decision,
    'v2',
    'h1',
    'social'
  ), false);
  assert.equal(matching.datenschutzEntscheidungGilt(
    decision,
    'v1',
    'h2',
    'social'
  ), false);
  assert.equal(matching.datenschutzEntscheidungGilt(
    decision,
    'v1',
    'h1',
    'homepage'
  ), false);
});

test('nur berechtigte Redaktionsrollen dürfen Entscheidungen speichern', () => {
  assert.equal(matching.datenschutzIstRedaktionsberechtigt('redaktion'), true);
  assert.equal(matching.datenschutzIstRedaktionsberechtigt('oea'), true);
  assert.equal(matching.datenschutzIstRedaktionsberechtigt('datenschutz'), true);
  assert.equal(matching.datenschutzIstRedaktionsberechtigt('admin'), true);
  assert.equal(matching.datenschutzIstRedaktionsberechtigt('trainer'), false);
  assert.equal(matching.datenschutzIstRedaktionsberechtigt(''), false);
});

test('nicht erreichbare oder fehlende Negativliste erzeugt technische Sperre', () => {
  assert.deepEqual(
    matching.datenschutzTechnischeSperre({ available: false, error: 'Timeout' }),
    { status: 'BLOCKED', technicalBlock: true, allowed: false, reason: 'Negativliste nicht verfügbar' }
  );
  assert.equal(matching.datenschutzTechnischeSperre({ available: true }), null);
});
