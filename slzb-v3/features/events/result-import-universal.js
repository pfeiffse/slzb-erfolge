const RESULT_IMPORT_FIELDS = {
  result_type: {
    label: 'Ergebnistyp',
    aliases: ['result type', 'ergebnistyp', 'typ']
  },
  family: {
    label: 'Ergebnisfamilie',
    aliases: ['family', 'familie', 'ergebnisfamilie', 'wertungsart']
  },
  discipline: {
    label: 'Disziplin / Ereignis',
    aliases: ['discipline', 'disziplin', 'event', 'strecke', 'wettbewerb']
  },
  round: {
    label: 'Runde / Lauf / Heat',
    aliases: ['round', 'runde', 'lauf', 'heat', 'durchgang']
  },
  event_date: {
    label: 'Wettkampftag',
    aliases: ['date', 'datum', 'event date', 'wettkampftag']
  },
  event_time: {
    label: 'Wettkampfzeit (Provenienz)',
    aliases: ['event time', 'wettkampfzeit']
  },
  time_zone: {
    label: 'Zeitzone (Provenienz)',
    aliases: ['timezone', 'time zone', 'zeitzone']
  },
  placement: {
    label: 'Rang / Platz',
    aliases: ['placement', 'platz', 'platzierung', 'rank', 'rang']
  },
  medal: {
    label: 'Medaille',
    aliases: ['medal', 'medaille']
  },
  result_value: {
    label: 'Normalisierter Zahlenwert',
    aliases: ['result value', 'wert numerisch', 'numerischer wert', 'punktezahl']
  },
  result_unit: {
    label: 'Einheit',
    aliases: ['unit', 'einheit', 'result unit']
  },
  value_kind: {
    label: 'Wertart',
    aliases: ['value kind', 'wertart', 'kennzahl']
  },
  result_text: {
    label: 'Ergebnis-Rohtext',
    aliases: ['result', 'result text', 'ergebnis', 'ergebnis rohtext', 'zeit', 'resultat', 'time']
  },
  status: {
    label: 'Sportlicher Status',
    aliases: ['status', 'result status', 'ergebnisstatus']
  },
  source_classification: {
    label: 'Quellklassifikation / Geschlechtskategorie',
    aliases: [
      'source classification',
      'quellklassifikation',
      'classification',
      'gender category',
      'geschlechtskategorie',
      'geschlecht',
      'wertung',
      'wertungsklasse',
      'division'
    ]
  },
  participant_names: {
    label: 'Beteiligte Namen (; oder | getrennt)',
    aliases: ['name', 'athlete', 'athlet', 'athletin', 'teilnehmer', 'person', 'team members', 'beteiligte namen']
  },
  participant_first_names: {
    label: 'Vornamen (; oder | getrennt)',
    aliases: ['first name', 'first names', 'vorname', 'vornamen', 'given name']
  },
  participant_last_names: {
    label: 'Nachnamen (; oder | getrennt)',
    aliases: ['last name', 'last names', 'nachname', 'nachnamen', 'surname', 'family name']
  },
  participant_profile_ids: {
    label: 'Profil-IDs (; oder | getrennt)',
    aliases: ['athlete profile id', 'profile id', 'profil id', 'profil-id', 'profile ids']
  },
  participant_external_ids: {
    label: 'Externe Beteiligten-IDs (; oder | getrennt, nur Vorschau)',
    aliases: ['athlete id', 'participant id', 'athleten id', 'externe athleten id']
  },
  participant_roles: {
    label: 'Beteiligtenrollen (; oder | getrennt)',
    aliases: ['participant role', 'rolle', 'rollen', 'beteiligtenrollen']
  },
  participant_positions: {
    label: 'Reihenfolge / Positionen',
    aliases: ['position', 'positions', 'reihenfolge', 'participant positions', 'reihenfolge positionen']
  },
  participant_reserves: {
    label: 'Reservekennzeichen',
    aliases: ['reserve', 'is reserve', 'ersatz', 'reservekennzeichen']
  },
  title: {
    label: 'Team- / Ergebnisname',
    aliases: ['title', 'team', 'team name', 'mannschaft', 'teamname']
  },
  source_system: {
    label: 'Quell-Namespace',
    aliases: ['source system', 'quelle', 'quellsystem', 'anbieter']
  },
  source_event_id: {
    label: 'Externe Ereignis-ID',
    aliases: ['source event id', 'event id', 'ereignis id', 'wettkampf id']
  },
  source_result_id: {
    label: 'Externe Ergebnis-ID',
    aliases: ['source result id', 'result id', 'ergebnis id', 'datensatz id']
  },
  entry_id: {
    label: 'Externe Meldungs-/Entry-ID (Provenienz)',
    aliases: ['entry id', 'entry_id', 'meldungs id', 'start id', 'meldung id']
  },
  category: {
    label: 'Kategorie / Gruppe',
    aliases: ['category', 'kategorie', 'gruppe', 'age group', 'altersklasse']
  },
  achievement: {
    label: 'Zusatz / Auszeichnung (z. B. NJR Jun B)',
    aliases: [
      'achievement',
      'award',
      'zusatz',
      'auszeichnung',
      'zusatz auszeichnung',
      'leistungszusatz',
      'rekordzusatz'
    ]
  },
  achievement_type: {
    label: 'Auszeichnungstyp (PB / SB / NR / NJR / SR / CR / OTHER)',
    aliases: ['achievement type', 'award type', 'auszeichnungstyp', 'zusatztyp']
  },
  achievement_label: {
    label: 'Freies Auszeichnungslabel',
    aliases: ['achievement label', 'award label', 'auszeichnungslabel', 'zusatzlabel']
  },
  source_competition: {
    label: 'Quell-Veranstaltung (nur Abgleich)',
    aliases: ['competition', 'veranstaltung', 'meet', 'event name']
  },
  source_location: {
    label: 'Quell-Ort',
    aliases: ['location', 'ort', 'venue']
  },
  source_sport: {
    label: 'Quell-Sportart',
    aliases: ['sport', 'sportart']
  },
  source_season: {
    label: 'Saison',
    aliases: ['season', 'saison']
  },
  source_team_id: {
    label: 'Externe Team-ID',
    aliases: ['team id', 'source team id', 'mannschafts id']
  },
  components: {
    label: 'Teilwerte / Komponenten',
    aliases: ['components', 'komponenten', 'splits', 'zwischenzeiten', 'teilwertungen', 'teilwerte komponenten']
  },
  source_url: {
    label: 'Quell-URL',
    aliases: ['source url', 'url', 'quelle url']
  }
};

const RESULT_IMPORT_FAMILIES = [
  ['time-speed', 'Zeit / Geschwindigkeit'],
  ['measurement', 'Messweite / Höhe / Distanz'],
  ['points', 'Punkte / Wertung'],
  ['ranking', 'Platzierung / Rangliste'],
  ['match', 'Match / direkter Vergleich'],
  ['team-relay', 'Team / Staffel / Paar'],
  ['combined', 'Mehrkampf / zusammengesetzt'],
  ['participation', 'Teilnahme / kein gültiges Resultat']
];

const RESULT_IMPORT_TYPES = [
  'individual',
  'relay',
  'team',
  'match',
  'ranking',
  'summary'
];

const RESULT_IMPORT_ACHIEVEMENT_TYPES = [
  'PB',
  'SB',
  'NR',
  'NJR',
  'SR',
  'CR',
  'OTHER'
];

const RESULT_IMPORT_STATUS_MAP = {
  OK: 'OK',
  VALID: 'OK',
  CONFIRMED: 'OK',
  BESTAETIGT: 'OK',
  BESTÄTIGT: 'OK',
  GEWERTET: 'OK',
  DNS: 'DNS',
  'NICHT GESTARTET': 'DNS',
  'NICHT ANGETRETEN': 'DNS',
  DNF: 'DNF',
  AUSGESCHIEDEN: 'DNF',
  DSQ: 'DSQ',
  DQ: 'DSQ',
  DISQUALIFIED: 'DSQ',
  DISQUALIFIZIERT: 'DSQ',
  WDR: 'WDR',
  WD: 'WDR',
  WITHDRAWN: 'WDR',
  'ZURÜCKGEZOGEN': 'WDR',
  ZURUECKGEZOGEN: 'WDR',
  ABGEMELDET: 'WDR',
  ABORTED: 'ABORTED',
  ABGEBROCHEN: 'ABORTED',
  DNF_ABORTED: 'ABORTED',
  PROVISIONAL: 'PROVISIONAL',
  VORLAEUFIG: 'PROVISIONAL',
  'VORLÄUFIG': 'PROVISIONAL'
};

function resultImportUniversalNormalize(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('de-DE')
    .replace(/\s+/g, ' ');
}

function resultImportUniversalHeaderKey(value) {
  return resultImportUniversalNormalize(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function resultImportUniversalSplitValues(value) {
  const text = String(value ?? '').trim();
  return text
    ? text.split(/[;|]/).map(item => item.trim()).filter(Boolean)
    : [];
}

function resultImportUniversalParseDelimited(text, delimiter = null) {
  const input = String(text ?? '').replace(/^\uFEFF/, '');
  if (!input.trim()) return [];
  if (new TextEncoder().encode(input).byteLength > 15 * 1024 * 1024) {
    throw new Error('Tabellen über 15 MB werden im MVP nicht verarbeitet.');
  }

  const sampleLines = input
    .split(/\r\n|\n|\r/)
    .filter(line => line.trim())
    .slice(0, 20);
  const candidates = delimiter
    ? [delimiter]
    : ['\t', ';', ','];
  const countOutsideQuotes = (line, candidate) => {
    let count = 0;
    let quoted = false;
    for (let index = 0; index < line.length; index++) {
      if (line[index] === '"') {
        if (quoted && line[index + 1] === '"') index++;
        else quoted = !quoted;
      } else if (!quoted && line[index] === candidate) {
        count++;
      }
    }
    return count;
  };
  const separator = candidates
    .map(candidate => {
      const counts = sampleLines.map(line => countOutsideQuotes(line, candidate));
      return [
        candidate,
        counts.filter(count => count > 0).length,
        counts.reduce((total, count) => total + count, 0)
      ];
    })
    .sort((a, b) => b[1] - a[1] || b[2] - a[2])[0];

  if (!separator || separator[2] === 0) {
    const rows = input
      .split(/\r\n|\n|\r/)
      .filter(line => line.trim())
      .map(line => [line]);
    if (rows.length > 1001) {
      throw new Error('Der Import ist auf 1000 Datenzeilen begrenzt.');
    }
    return rows;
  }

  const actualDelimiter = separator[0];
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;

  for (let index = 0; index < input.length; index++) {
    const character = input[index];
    if (character === '"') {
      if (quoted && input[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (quoted || cell.length === 0) {
        quoted = !quoted;
      } else {
        cell += character;
      }
    } else if (!quoted && character === actualDelimiter) {
      row.push(cell);
      cell = '';
    } else if (!quoted && (character === '\n' || character === '\r')) {
      if (character === '\r' && input[index + 1] === '\n') index++;
      row.push(cell);
      if (row.some(value => String(value).trim() !== '')) {
        rows.push(row);
        if (rows.length > 1001) {
          throw new Error('Der Import ist auf 1000 Datenzeilen begrenzt.');
        }
      }
      row = [];
      cell = '';
    } else {
      cell += character;
    }
  }

  if (quoted) {
    throw new Error('Die Tabelle enthält ein nicht geschlossenes Anführungszeichen.');
  }

  row.push(cell);
  if (row.some(value => String(value).trim() !== '')) {
    rows.push(row);
    if (rows.length > 1001) {
      throw new Error('Der Import ist auf 1000 Datenzeilen begrenzt.');
    }
  }
  return rows;
}

function resultImportUniversalFindHeader(rows) {
  const limit = Math.min(rows.length, 20);
  let best = { index: -1, score: 0 };
  const aliasKeys = new Map();
  for (const [field, config] of Object.entries(RESULT_IMPORT_FIELDS)) {
    for (const alias of [field, ...config.aliases]) {
      aliasKeys.set(resultImportUniversalHeaderKey(alias), field);
    }
  }

  for (let index = 0; index < limit; index++) {
    const row = rows[index] || [];
    const found = new Set(
      row.map(value =>
        aliasKeys.get(resultImportUniversalHeaderKey(value))
      ).filter(Boolean)
    );
    const score =
      found.size +
      (found.has('discipline') ? 3 : 0) +
      (found.has('result_text') || found.has('result_value') ||
        found.has('status') || found.has('placement') ? 2 : 0) +
      (found.has('participant_names') ||
        found.has('participant_profile_ids') ? 2 : 0);

    if (score > best.score) best = { index, score };
  }

  if (best.index < 0 || best.score < 4) {
    const firstRow = rows[0] || [];
    if (!firstRow.some(value => String(value ?? '').trim())) {
      throw new Error('Die Tabelle benötigt eine Kopfzeile für das manuelle Mapping.');
    }
    return { index: 0, score: 0, needsMapping: true };
  }

  return best;
}

function resultImportUniversalSuggestedMapping(headers) {
  const aliases = new Map();
  for (const [field, config] of Object.entries(RESULT_IMPORT_FIELDS)) {
    for (const alias of [field, ...config.aliases]) {
      const key = resultImportUniversalHeaderKey(alias);
      if (!aliases.has(key)) aliases.set(key, field);
    }
  }

  const mapping = {};
  headers.forEach((header, index) => {
    const field = aliases.get(resultImportUniversalHeaderKey(header));
    if (field && mapping[field] === undefined) mapping[field] = index;
  });
  return mapping;
}

function resultImportUniversalDate(value) {
  const text = String(value ?? '').trim();
  if (!text) return null;

  if (/^\d{1,5}(?:\.0+)?$/.test(text)) {
    const serial = Number(text);
    if (serial > 1 && serial < 100000) {
      const excelDate = new Date(Date.UTC(1899, 11, 30) + serial * 86400000);
      return excelDate.toISOString().slice(0, 10);
    }
  }

  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    const [, year, month, day] = match;
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
    if (
      date.getUTCFullYear() === Number(year) &&
      date.getUTCMonth() === Number(month) - 1 &&
      date.getUTCDate() === Number(day)
    ) return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }

  match = text.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (match) {
    const [, day, month, year] = match;
    return resultImportUniversalDate(
      `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    );
  }

  return null;
}

function resultImportUniversalNumber(value) {
  const text = String(value ?? '').trim().replace(/\s/g, '');
  if (!text) return { value: null, error: null };
  if (!/^[+-]?\d[\d.,]*$/.test(text)) {
    return { value: null, error: 'Der Zahlenwert enthält nicht unterstützte Zeichen.' };
  }

  let normalized = text;
  if (text.includes(',') && text.includes('.')) {
    const decimalSeparator =
      text.lastIndexOf(',') > text.lastIndexOf('.') ? ',' : '.';
    const thousandsSeparator = decimalSeparator === ',' ? /\./g : /,/g;
    normalized = text.replace(thousandsSeparator, '');
    if (decimalSeparator === ',') normalized = normalized.replace(',', '.');
  } else if (text.includes(',')) {
    if ((text.match(/,/g) || []).length > 1) {
      return { value: null, error: 'Mehrere Dezimaltrennzeichen sind mehrdeutig.' };
    }
    normalized = text.replace(',', '.');
  } else if ((text.match(/\./g) || []).length > 1) {
    return { value: null, error: 'Mehrere Dezimaltrennzeichen sind mehrdeutig.' };
  }

  const number = Number(normalized);
  return Number.isFinite(number)
    ? { value: number, error: null }
    : { value: null, error: 'Der Zahlenwert ist ungültig.' };
}

function resultImportUniversalParseStatus(value) {
  const key = String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toUpperCase()
    .replace(/ß/g, 'SS');
  if (!key) return { value: 'OK', error: null };
  const status = RESULT_IMPORT_STATUS_MAP[key];
  return status
    ? { value: status, error: null }
    : { value: null, error: `Unbekannter Ergebnisstatus „${key}“.` };
}

function resultImportUniversalFamily(value) {
  const normalized = resultImportUniversalHeaderKey(value);
  const aliases = {
    time: 'time-speed',
    timespeed: 'time-speed',
    zeit: 'time-speed',
    speed: 'time-speed',
    zeitgeschwindigkeit: 'time-speed',
    'zeit geschwindigkeit': 'time-speed',
    measurement: 'measurement',
    messwert: 'measurement',
    messweite: 'measurement',
    hoehe: 'measurement',
    distanz: 'measurement',
    'messweite hoehe distanz': 'measurement',
    distance: 'measurement',
    weite: 'measurement',
    points: 'points',
    punkte: 'points',
    wertung: 'points',
    ranking: 'ranking',
    rangliste: 'ranking',
    placement: 'ranking',
    match: 'match',
    spiel: 'match',
    duel: 'match',
    team: 'team-relay',
    relay: 'team-relay',
    staffel: 'team-relay',
    paar: 'team-relay',
    combined: 'combined',
    mehrkampf: 'combined',
    'mehrkampf zusammengesetzt': 'combined',
    zusammengesetzt: 'combined',
    participation: 'participation',
    teilnahme: 'participation'
  };
  const key = normalized.replace(/\s/g, '');
  const match = RESULT_IMPORT_FAMILIES.find(([family]) => family === value);
  if (match) return match[0];
  if (key.includes('zeit') || key.includes('geschwindigkeit')) return 'time-speed';
  if (
    key.includes('mess') ||
    key.includes('hohe') ||
    key.includes('distanz') ||
    key.includes('weite')
  ) return 'measurement';
  if (key.includes('punkt') || key.includes('wertung')) return 'points';
  if (key.includes('rang') || key.includes('platz')) return 'ranking';
  if (key.includes('team') || key.includes('staffel') || key.includes('paar')) return 'team-relay';
  if (key.includes('mehrkampf') || key.includes('zusammengesetzt')) return 'combined';
  if (key.includes('teilnahme') || key.includes('dns') || key.includes('dnf')) return 'participation';
  return aliases[key] || null;
}

function resultImportUniversalType(value, participantCount, family, title) {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (RESULT_IMPORT_TYPES.includes(normalized)) return normalized;
  if (normalized) return null;
  if (participantCount === 1) return 'individual';
  if (participantCount > 1) {
    return family === 'team-relay' ? 'relay' : 'team';
  }
  return title ? 'team' : 'summary';
}

function resultImportUniversalStableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(resultImportUniversalStableStringify).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key =>
      `${JSON.stringify(key)}:${resultImportUniversalStableStringify(value[key])}`
    ).join(',')}}`;
  }
  return JSON.stringify(value);
}

async function resultImportUniversalSha256(value) {
  const cryptoApi = window.crypto || globalThis.crypto;
  if (!cryptoApi?.subtle) {
    throw new Error('Sichere lokale Fingerabdrücke sind in diesem Browser nicht verfügbar.');
  }
  const bytes = new TextEncoder().encode(String(value));
  const digest = await cryptoApi.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)]
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

function resultImportUniversalUuid() {
  const cryptoApi = window.crypto || globalThis.crypto;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  if (!cryptoApi?.getRandomValues) {
    throw new Error('Sichere Batch-IDs sind in diesem Browser nicht verfügbar.');
  }
  const bytes = cryptoApi.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function resultImportUniversalState() {
  return window._resultImportUniversalState;
}

function resultImportUniversalFieldValue(row, mapping, field) {
  const index = mapping[field];
  return index === undefined
    ? ''
    : String(row[index] ?? '').trim();
}

function resultImportUniversalProfileNameKey(name) {
  return String(name ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase('de-DE')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function resultImportUniversalProfileNameKeys(profile) {
  return new Set([
    profile?.name,
    [profile?.vorname, profile?.nachname].filter(Boolean).join(' '),
    [profile?.nachname, profile?.vorname].filter(Boolean).join(' ')
  ].map(resultImportUniversalProfileNameKey).filter(Boolean));
}

function resultImportUniversalProfileAliasKeys(profile) {
  return new Set(
    (Array.isArray(profile?.name_aliases) ? profile.name_aliases : [])
      .map(resultImportUniversalProfileNameKey)
      .filter(Boolean)
  );
}

function resultImportUniversalExternalIdsForNamespace(profile, namespace) {
  const externalIds = profile?.external_ids;
  if (!externalIds || typeof externalIds !== 'object' || Array.isArray(externalIds)) {
    return [];
  }
  const normalizedNamespace = String(namespace ?? '').trim().toLowerCase();
  const values = [
    externalIds[normalizedNamespace],
    externalIds[`${normalizedNamespace}_athlete_id`],
    externalIds[`${normalizedNamespace}_participant_id`],
    externalIds[`${normalizedNamespace}_id`]
  ];
  if (normalizedNamespace === 'lenex') {
    values.push(
      externalIds.lenex_athlete_id,
      externalIds.lenexAthleteId,
      externalIds.lenex
    );
  }
  return values.flatMap(value => {
    if (typeof value === 'string' || typeof value === 'number') {
      return String(value).trim() ? [String(value).trim()] : [];
    }
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return [
        value.athlete_id,
        value.athleteId,
        value.participant_id,
        value.id
      ].filter(item => typeof item === 'string' || typeof item === 'number')
        .map(String)
        .filter(item => item.trim());
    }
    return [];
  });
}

function resultImportUniversalProfileContextMatches(profile, context) {
  const expected = [
    {
      source: context.category || context.sourceClassification,
      profile: profile.klasse
    },
    {
      source: context.sport,
      profile: profile.sportart
    }
  ].filter(item => item.source && item.profile);
  return expected.length > 0 && expected.every(item =>
    resultImportUniversalProfileNameKey(item.source) ===
    resultImportUniversalProfileNameKey(item.profile)
  );
}

function resultImportUniversalProfileMatch(name, profiles = [], context = {}, identity = {}) {
  const key = resultImportUniversalProfileNameKey(name);
  const activeProfiles = profiles.filter(profile => profile?.aktiv !== false);
  const sourceIdCandidates = new Set(
    (identity.sourceCandidates || []).map(String)
  );
  const externalIdCandidates = new Set(
    identity.externalId
      ? activeProfiles
          .filter(profile =>
            resultImportUniversalExternalIdsForNamespace(
              profile,
              identity.sourceNamespace
            ).includes(String(identity.externalId))
          )
          .map(profile => String(profile.id))
      : []
  );
  const identityCandidates = new Set([
    ...sourceIdCandidates,
    ...externalIdCandidates
  ]);
  if (identityCandidates.size) {
    const candidates = activeProfiles.filter(profile =>
      identityCandidates.has(String(profile.id))
    );
    if (candidates.length > 1 || candidates.length !== identityCandidates.size) {
      return { status: 'AMBIGUOUS', candidates };
    }
    return {
      status: externalIdCandidates.size
        ? 'EXTERNAL_ID'
        : identity.sourceKind === 'SOURCE_ALIAS'
          ? 'SOURCE_ALIAS'
          : 'SOURCE_ID',
      candidates
    };
  }
  if (!key) return { status: 'UNMATCHED', candidates: [] };

  const exactNames = activeProfiles.filter(profile =>
    resultImportUniversalProfileNameKeys(profile).has(key)
  );
  const aliases = activeProfiles.filter(profile =>
    resultImportUniversalProfileAliasKeys(profile).has(key)
  );
  if (aliases.length === 1) {
    return { status: 'ALIAS', candidates: aliases };
  }
  if (aliases.length > 1) {
    const contextualAliases = aliases.filter(profile =>
      resultImportUniversalProfileContextMatches(profile, context)
    );
    if (contextualAliases.length === 1) {
      return { status: 'CONTEXT', candidates: contextualAliases };
    }
    if (contextualAliases.length > 1) {
      return { status: 'AMBIGUOUS', candidates: contextualAliases };
    }
    return { status: 'AMBIGUOUS', candidates: aliases };
  }
  if (exactNames.length === 1) {
    return { status: 'EXACT', candidates: exactNames };
  }
  if (exactNames.length > 1) {
    const contextual = exactNames.filter(profile =>
      resultImportUniversalProfileContextMatches(profile, context)
    );
    if (contextual.length === 1) {
      return { status: 'CONTEXT', candidates: contextual };
    }
    if (contextual.length > 1) {
      return { status: 'AMBIGUOUS', candidates: contextual };
    }
    return { status: 'AMBIGUOUS', candidates: exactNames };
  }

  const oneEditAway = (left, right) => {
    if (Math.abs(left.length - right.length) > 1) return false;
    let leftIndex = 0;
    let rightIndex = 0;
    let edits = 0;
    while (leftIndex < left.length && rightIndex < right.length) {
      if (left[leftIndex] === right[rightIndex]) {
        leftIndex++;
        rightIndex++;
        continue;
      }
      if (++edits > 1) return false;
      if (left.length > right.length) leftIndex++;
      else if (right.length > left.length) rightIndex++;
      else {
        leftIndex++;
        rightIndex++;
      }
    }
    return edits + (leftIndex < left.length || rightIndex < right.length ? 1 : 0) === 1;
  };
  const suggestions = activeProfiles.filter(profile => {
    const candidates = new Set([
      ...resultImportUniversalProfileNameKeys(profile),
      ...resultImportUniversalProfileAliasKeys(profile)
    ]);
    return [...candidates].some(candidate =>
      key.length >= 5 && candidate.length >= 5 &&
      oneEditAway(key, candidate)
    );
  });
  if (suggestions.length === 1) {
    return { status: 'SUGGESTED', candidates: suggestions };
  }
  if (suggestions.length > 1) {
    return { status: 'AMBIGUOUS', candidates: suggestions };
  }
  return { status: 'UNMATCHED', candidates: [] };
}

function resultImportUniversalProfileById(id, profiles) {
  return profiles.find(profile => String(profile.id) === String(id)) || null;
}

function resultImportUniversalSourceNamespace(value) {
  const namespace = String(value ?? '');
  if (!namespace) return 'generic_csv';
  return /^[a-z0-9][a-z0-9_-]{0,49}$/.test(namespace)
    ? namespace
    : '';
}

function resultImportUniversalIdentityContextKey(row, mapping) {
  const values = ['category', 'source_classification', 'source_sport']
    .map(field => resultImportUniversalProfileNameKey(
      resultImportUniversalFieldValue(row, mapping, field)
    ));
  return `v1:${JSON.stringify(values)}`;
}

function resultImportUniversalNameSelectionKey(
  sourceName,
  namespace,
  identityContextKey,
  normalizedSourceName,
  state,
  rowNumber,
  participantIndex
) {
  const match = resultImportUniversalProfileMatch(
    sourceName,
    state.profiles || []
  );
  if (match.status === 'AMBIGUOUS') {
    return `row:${rowNumber}:${participantIndex}:${encodeURIComponent(identityContextKey)}:${encodeURIComponent(normalizedSourceName)}`;
  }
  return normalizedSourceName
    ? `source-name:${encodeURIComponent(namespace)}:${encodeURIComponent(identityContextKey)}:${encodeURIComponent(normalizedSourceName)}`
    : `row:${rowNumber}:${participantIndex}:${encodeURIComponent(identityContextKey)}`;
}

function resultImportUniversalParticipantSourceInputs(row, state, rowNumber) {
  const values = field =>
    resultImportUniversalSplitValues(
      resultImportUniversalFieldValue(row, state.mapping, field)
    );
  const names = values('participant_names');
  const firstNames = values('participant_first_names');
  const lastNames = values('participant_last_names');
  const externalIds = values('participant_external_ids');
  const rawProfileIds = resultImportUniversalFieldValue(
    row,
    state.mapping,
    'participant_profile_ids'
  );
  const profileIds = rawProfileIds
    ? rawProfileIds.split(/[;|]/).map(item => item.trim())
    : [];
  const sourceNames = names.length
    ? names
    : firstNames.length === lastNames.length
      ? firstNames.map((firstName, index) =>
          `${firstName} ${lastNames[index]}`.trim()
        )
      : [];
  const count = Math.max(
    sourceNames.length,
    externalIds.length,
    profileIds.length
  );
  const sourceSystemIndex = state.mapping.source_system;
  const namespace = resultImportUniversalSourceNamespace(
    sourceSystemIndex === undefined
      ? ''
      : String(row?.[sourceSystemIndex] ?? '')
  );
  const identityContextKey = resultImportUniversalIdentityContextKey(
    row,
    state.mapping
  );
  const repeatedNames = new Map();
  sourceNames.forEach((sourceName, index) => {
    if (!sourceName || profileIds[index]) return;
    const key = resultImportUniversalProfileNameKey(sourceName);
    if (key) repeatedNames.set(key, (repeatedNames.get(key) || 0) + 1);
  });

  return Array.from({ length: count }, (_unused, index) => {
    const sourceName = sourceNames[index] || '';
    const externalId = externalIds[index] || '';
    const profileId = profileIds[index] || '';
    const normalizedSourceName = sourceName
      ? resultImportUniversalProfileNameKey(sourceName)
      : '';
    const duplicateNameInRow = Boolean(
      normalizedSourceName &&
      !externalId &&
      !profileId &&
      repeatedNames.get(normalizedSourceName) > 1
    );
    const crossContextSelectionKey = normalizedSourceName
      ? `source-name-global:${encodeURIComponent(namespace)}:${encodeURIComponent(normalizedSourceName)}`
      : '';
    const contextSelectionKey = externalId && namespace && namespace !== 'generic_csv'
      ? `source-id:${encodeURIComponent(namespace)}:${encodeURIComponent(externalId)}`
      : resultImportUniversalNameSelectionKey(
          sourceName,
          namespace,
          identityContextKey,
          normalizedSourceName,
          state,
          rowNumber,
          index
        );
    const crossContextConfirmed =
      !externalId &&
      !duplicateNameInRow &&
      state.activeCrossContextIdentityKeys?.has(crossContextSelectionKey);
    return {
      participantIndex: index,
      sourceName: sourceName || (externalId ? `Quell-ID ${externalId}` : ''),
      sourceNamespace: namespace,
      externalId,
      normalizedSourceName,
      identityContextKey,
      profileId,
      duplicateNameInRow,
      contextSelectionKey,
      crossContextSelectionKey,
      crossContextConfirmed,
      selectionKey: duplicateNameInRow
        ? `row:${rowNumber}:${index}:${encodeURIComponent(identityContextKey)}:${encodeURIComponent(normalizedSourceName)}`
        : crossContextConfirmed
          ? crossContextSelectionKey
          : contextSelectionKey,
      lookupKey: `${rowNumber}:${index}`
    };
  });
}

function resultImportUniversalCrossContextIdentityGroups(state) {
  const groups = new Map();
  for (let offset = state.headerIndex + 1; offset < state.rows.length; offset++) {
    const rowNumber = offset + 1;
    const row = state.rows[offset] || [];
    for (const identity of resultImportUniversalParticipantSourceInputs(
      row,
      state,
      rowNumber
    )) {
      if (
        !identity.normalizedSourceName ||
        identity.externalId ||
        identity.profileId
      ) continue;
      const group = groups.get(identity.crossContextSelectionKey) || {
        contexts: new Map(),
        selectionKeys: new Set(),
        occurrences: [],
        candidateProfileIds: new Set(),
        ambiguousServerMatches: false,
        duplicateNameInRow: false
      };
      group.contexts.set(identity.identityContextKey, row);
      group.selectionKeys.add(identity.contextSelectionKey);
      group.occurrences.push({
        rowNumber,
        participantIndex: identity.participantIndex,
        identity
      });
      group.duplicateNameInRow ||= identity.duplicateNameInRow;
      const serverMatch = state.sourceIdentityMatches?.[identity.lookupKey];
      group.ambiguousServerMatches ||= Boolean(serverMatch?.ambiguous);
      for (const profileId of serverMatch?.candidate_profile_ids || []) {
        group.candidateProfileIds.add(String(profileId));
      }
      groups.set(identity.crossContextSelectionKey, group);
    }
  }
  for (const group of groups.values()) {
    group.signature = resultImportUniversalStableStringify(
      group.occurrences
        .map(({ rowNumber, participantIndex, identity }) => [
          rowNumber,
          participantIndex,
          identity.sourceNamespace,
          identity.normalizedSourceName,
          identity.identityContextKey
        ])
        .sort((left, right) =>
          left[0] - right[0] || left[1] - right[1]
        )
    );
  }
  return groups;
}

function resultImportUniversalRefreshCrossContextSelections(state) {
  const active = new Set();
  const groups = resultImportUniversalCrossContextIdentityGroups(state);
  for (const [identityKey, confirmation] of
    state.crossContextIdentitySelections || []) {
    const group = groups.get(identityKey);
    if (
      group &&
      group.signature === confirmation.signature &&
      group.contexts.size > 1 &&
      !group.duplicateNameInRow &&
      !group.ambiguousServerMatches &&
      group.candidateProfileIds.size <= 1
    ) {
      active.add(identityKey);
    } else {
      delete state.profileSelections[identityKey];
      state.crossContextIdentitySelections.delete(identityKey);
    }
  }
  state.activeCrossContextIdentityKeys = active;
}

function resultImportUniversalInvalidateCrossContextSelections(state) {
  for (const identityKey of state.crossContextIdentitySelections?.keys?.() || []) {
    delete state.profileSelections[identityKey];
  }
  state.crossContextIdentitySelections = new Map();
  state.activeCrossContextIdentityKeys = new Set();
}

function resultImportUniversalMappedParticipants(
  row,
  state,
  rowNumber,
  errors,
  matchContext = {}
) {
  const values = field =>
    resultImportUniversalSplitValues(
      resultImportUniversalFieldValue(row, state.mapping, field)
    );

  const rawProfileIds = resultImportUniversalFieldValue(
    row,
    state.mapping,
    'participant_profile_ids'
  );
  const profileIds = rawProfileIds
    ? rawProfileIds.split(/[;|]/).map(item => item.trim())
    : [];
  const names = values('participant_names');
  const firstNames = values('participant_first_names');
  const lastNames = values('participant_last_names');
  const externalIds = values('participant_external_ids');
  const sourceNames = names.length
    ? names
    : firstNames.length === lastNames.length
      ? firstNames.map((firstName, index) =>
          `${firstName} ${lastNames[index]}`.trim()
        )
      : [];
  const positions = values('participant_positions');
  const roles = values('participant_roles');
  const reserves = values('participant_reserves');
  const sourceInputs = resultImportUniversalParticipantSourceInputs(
    row,
    state,
    rowNumber
  );

  let identities = names;
  if (!identities.length && (firstNames.length || lastNames.length)) {
    if (
      firstNames.length !== lastNames.length ||
      firstNames.some((value, index) => !value || !lastNames[index])
    ) {
      errors.push('Vor- und Nachnamen müssen pro Beteiligtem vollständig zugeordnet sein.');
      return [];
    }
    identities = firstNames.map((firstName, index) =>
      `${firstName} ${lastNames[index]}`.trim()
    );
  }
  if (!identities.length) {
    identities = externalIds.map(value => `Quell-ID ${value}`);
  }
  if (
    (profileIds.length && identities.length && profileIds.length !== identities.length) ||
    (externalIds.length && identities.length && identities.length !== externalIds.length) ||
    ((firstNames.length || lastNames.length) &&
      names.length &&
      (firstNames.length !== identities.length || lastNames.length !== identities.length))
  ) {
    errors.push('Anzahl der Profil-IDs, Beteiligtennamen und externen IDs stimmt nicht überein.');
    return [];
  }

  const count = profileIds.length || identities.length;
  const participants = [];
  state.profileMatches ||= {};
  state.profileMatches[rowNumber] = [];
  state.participantSourceIdentities ||= {};
  state.participantSourceIdentities[rowNumber] = [];

  for (let index = 0; index < count; index++) {
    let profile = null;
    const sourceInput = sourceInputs[index] || {};
    const sourceName = identities[index] || sourceInput.sourceName || '';
    const identityLookup = state.sourceIdentityMatches?.[sourceInput.lookupKey];
    const profileNameMatch = sourceName
      ? resultImportUniversalProfileMatch(
          sourceName,
          state.profiles,
          matchContext,
          {
            sourceNamespace: sourceInput.sourceNamespace,
            externalId: sourceInput.externalId,
            sourceKind: identityLookup?.match_kind,
            sourceCandidates: identityLookup?.candidate_profile_ids || []
          }
        )
      : { status: 'UNMATCHED', candidates: [] };
    const nameMatch = sourceInput.duplicateNameInRow
      ? { status: 'DUPLICATE_IN_TEAM', candidates: profileNameMatch.candidates }
      : profileNameMatch;
    state.profileMatches[rowNumber][index] = nameMatch;
    const knownIdentityCandidates = new Set([
      ...(identityLookup?.candidate_profile_ids || []).map(String),
      ...(sourceInput.externalId
        ? state.profiles
            .filter(profile =>
              resultImportUniversalExternalIdsForNamespace(
                profile,
                sourceInput.sourceNamespace
              ).includes(sourceInput.externalId)
            )
            .map(profile => String(profile.id))
        : [])
    ]);
    const candidateIsUnavailable = [...knownIdentityCandidates].some(id =>
      !state.profiles.some(profile => String(profile.id) === id)
    );
    if (
      identityLookup?.ambiguous ||
      candidateIsUnavailable ||
      knownIdentityCandidates.size > 1 ||
      (!sourceInput.externalId &&
        identityLookup?.match_kind === 'SOURCE_ALIAS' &&
        knownIdentityCandidates.size > 1)
    ) {
      errors.push(
        sourceInput.externalId
          ? `Quell-ID „${sourceInput.externalId}“ ist mehrdeutig; Zuordnung blockiert.`
          : `Bestätigter Quellalias „${sourceName}“ ist mehrdeutig; Zuordnung blockiert.`
      );
      continue;
    }
    if (profileIds[index]) {
      profile = resultImportUniversalProfileById(profileIds[index], state.profiles);
      if (!profile) {
        errors.push(`Profil-ID „${profileIds[index]}“ ist kein verfügbares Profil.`);
        continue;
      }
    } else {
      const manualProfileId = state.profileSelections[sourceInput.selectionKey];
      const trustedMatchProfileId =
        identityLookup?.candidate_profile_ids?.length === 1
          ? identityLookup.candidate_profile_ids[0]
          : nameMatch.status === 'EXTERNAL_ID'
            ? nameMatch.candidates[0]?.id
            : null;
      profile = resultImportUniversalProfileById(
        manualProfileId ||
          (sourceInput.duplicateNameInRow ? null : trustedMatchProfileId),
        state.profiles
      );
      if (!profile) {
        errors.push(
          sourceInput.duplicateNameInRow
            ? `Derselbe Quellname „${sourceName}“ erscheint mehrfach im Team/Staffeleintrag; jede Position muss manuell zugeordnet werden.`
            : sourceName
            ? `Beteiligte Person „${sourceName}“ muss manuell zugeordnet werden.`
            : 'Eine Beteiligtenzuordnung fehlt.'
        );
        continue;
      }
    }

    let position = index + 1;
    if (positions[index]) {
      if (!/^[1-9]\d*$/.test(positions[index])) {
        errors.push(`Ungültige Beteiligtenposition „${positions[index]}“.`);
        continue;
      }
      position = Number(positions[index]);
    }

    const reserveValue = String(reserves[index] || '').trim().toLowerCase();
    if (
      reserveValue &&
      !['true', 'false', 'ja', 'nein', '1', '0', 'yes', 'no'].includes(reserveValue)
    ) {
      errors.push(`Ungültiges Reservekennzeichen „${reserves[index]}“.`);
      continue;
    }

    participants.push({
      athlete_profile_id: String(profile.id),
      participant_role: roles[index] || 'athlete',
      position,
      is_reserve: ['true', 'ja', '1', 'yes'].includes(reserveValue),
      sourceIdentity: {
        source_namespace: sourceInput.sourceNamespace,
        source_external_id: sourceInput.externalId || null,
        source_name_normalized: sourceInput.normalizedSourceName || null,
        identity_context_key: sourceInput.identityContextKey,
        identity_confirmed: Boolean(
          !sourceInput.duplicateNameInRow && (
            state.profileSelections[sourceInput.selectionKey] &&
            String(state.profileSelections[sourceInput.selectionKey]) ===
              String(profile.id)
          ) ||
          !sourceInput.duplicateNameInRow && (
            identityLookup?.candidate_profile_ids?.length === 1 &&
            String(identityLookup.candidate_profile_ids[0]) === String(profile.id)
          ) ||
          !sourceInput.duplicateNameInRow && (
            nameMatch.status === 'EXTERNAL_ID' &&
            String(nameMatch.candidates[0]?.id) === String(profile.id)
          )
        )
      }
    });
  }

  const unique = new Set(participants.map(participant => participant.athlete_profile_id));
  if (unique.size !== participants.length) {
    errors.push('Ein Profil ist in derselben Ergebniszeile mehrfach zugeordnet.');
  }

  const sorted = participants.sort((a, b) =>
    Number(a.position || Number.MAX_SAFE_INTEGER) -
      Number(b.position || Number.MAX_SAFE_INTEGER) ||
    a.athlete_profile_id.localeCompare(b.athlete_profile_id)
  );
  state.participantSourceIdentities[rowNumber] = sorted.map(
    participant => participant.sourceIdentity
  );
  return sorted.map(({ sourceIdentity, ...participant }) => participant);
}

function resultImportUniversalAchievement(rawValue, explicitType, explicitLabel) {
  const raw = String(rawValue ?? '').trim();
  const typeValue = String(explicitType ?? '').trim().toUpperCase();
  const labelValue = String(explicitLabel ?? '').trim();
  const match = raw.match(/^(NJR|PB|SB|NR|SR|CR|OTHER)(?:\s*[:\-–]\s*|\s+)?(.*)$/i);
  const parsedType = match ? match[1].toUpperCase() : (raw ? 'OTHER' : '');
  const type = typeValue || parsedType || (labelValue ? 'OTHER' : '');
  const label = labelValue || (match ? match[2].trim() : raw || null);
  if (type && !RESULT_IMPORT_ACHIEVEMENT_TYPES.includes(type)) {
    return {
      value: null,
      error: `Unbekannter Auszeichnungstyp „${type}“.`
    };
  }
  if (label && label.length > 160) {
    return { value: null, error: 'Das Auszeichnungslabel darf höchstens 160 Zeichen haben.' };
  }
  if (!type && !label) return { value: null, error: null };
  return {
    value: {
      type: type || 'OTHER',
      label: label || null
    },
    error: null
  };
}

function resultImportUniversalSourceResultKey(sourceEventId, sourceResultId) {
  return `v1:${JSON.stringify([
    String(sourceEventId ?? ''),
    String(sourceResultId ?? '')
  ])}`;
}

function resultImportUniversalComponents(value) {
  const text = String(value ?? '').trim();
  if (!text) return [];
  try {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      throw new Error('Die Komponentenangabe muss ein JSON-Array sein.');
    }
    return parsed;
  } catch (error) {
    if (text.startsWith('[') || text.startsWith('{')) throw error;
    return text.split('|').map(component => component.trim()).filter(Boolean);
  }
}

async function resultImportUniversalPrepareRows() {
  const state = resultImportUniversalState();
  if (!state?.rows?.length || state.headerIndex < 0) return [];

  resultImportUniversalRefreshCrossContextSelections(state);
  state.participantSourceIdentities = {};
  const dataRows = state.rows.slice(state.headerIndex + 1);
  const prepared = [];
  for (let offset = 0; offset < dataRows.length; offset++) {
    const row = dataRows[offset] || [];
    const rowNumber = state.headerIndex + offset + 2;
    const errors = [];
    const get = field =>
      resultImportUniversalFieldValue(row, state.mapping, field);

    const date = resultImportUniversalDate(get('event_date'));
    if (!date) errors.push('Wettkampftag fehlt oder ist ungültig.');

    const discipline = get('discipline');
    if (!discipline) errors.push('Disziplin / Ereignis fehlt.');

    const familyRaw = get('family') || state.familyDefault;
    const family = resultImportUniversalFamily(familyRaw);
    if (!family) errors.push('Ergebnisfamilie muss zugeordnet oder ausgewählt werden.');

    const rawPlacement = get('placement');
    let placement = null;
    if (rawPlacement) {
      if (!/^[1-9]\d*$/.test(rawPlacement)) {
        errors.push(`Ungültiger Rang „${rawPlacement}“.`);
      } else {
        placement = Number(rawPlacement);
      }
    }

    const parsedNumber = resultImportUniversalNumber(get('result_value'));
    if (parsedNumber.error) errors.push(parsedNumber.error);
    const resultValue = parsedNumber.value;
    const resultText = get('result_text') || get('result_value');

    const mappedStatus = resultImportUniversalParseStatus(get('status'));
    if (mappedStatus.error) errors.push(mappedStatus.error);
    const sportingStatus = mappedStatus.value;
    if (
      sportingStatus === 'OK' &&
      !resultText &&
      resultValue === null &&
      placement === null
    ) {
      errors.push('Ergebniswert, Platzierung oder ein aussagekräftiger Status fehlt.');
    }

    const medalRaw = get('medal');
    const medal = medalRaw
      ? ({
          gold: 'Gold',
          silber: 'Silber',
          silver: 'Silber',
          bronze: 'Bronze',
          keine: 'keine',
          none: 'keine'
        })[resultImportUniversalHeaderKey(medalRaw)]
      : null;
    if (medalRaw && !medal) errors.push(`Unbekannte Medaille „${medalRaw}“.`);

    const category = get('category') || null;
    if (category && category.length > 100) {
      errors.push('Die Kategorie darf höchstens 100 Zeichen haben.');
    }
    const sourceClassification = get('source_classification') || null;
    if (sourceClassification && sourceClassification.length > 100) {
      errors.push('Die Quellklassifikation darf höchstens 100 Zeichen haben.');
    }
    const sourceSport = get('source_sport') || null;
    const participants = resultImportUniversalMappedParticipants(
      row,
      state,
      rowNumber,
      errors,
      {
        category,
        sourceClassification,
        sport: sourceSport
      }
    );
    const title = get('title');
    const resultType = resultImportUniversalType(
      get('result_type'),
      participants.length,
      family,
      title
    );
    if (!resultType) errors.push('Ergebnistyp ist unbekannt.');
    if (resultType === 'individual' && participants.length !== 1) {
      errors.push('Einzelergebnisse benötigen genau ein bestätigtes Profil.');
    }
    if (!participants.length && !get('result_type')) {
      errors.push(
        'Beteiligte fehlen. Personenlose Ergebnisse müssen ausdrücklich als Gesamtergebnis/summary zugeordnet werden.'
      );
    }
    if (resultType === 'summary' && !state.competitionId) {
      errors.push('Gesamtergebnisse benötigen eine Zielveranstaltung.');
    }

    const sourceSystemIndex = state.mapping.source_system;
    const sourceSystemRaw = sourceSystemIndex === undefined
      ? ''
      : String(row?.[sourceSystemIndex] ?? '');
    const normalizedSourceType =
      resultImportUniversalSourceNamespace(sourceSystemRaw);
    const sourceType = normalizedSourceType || 'generic_csv';
    if (!normalizedSourceType) {
      errors.push(
        'Der Quell-Namespace muss exakt kleingeschrieben sein und darf höchstens 50 Zeichen aus a–z, 0–9, _ oder - enthalten.'
      );
    }
    const sourceEventId = get('source_event_id');
    const sourceResultId = get('source_result_id');
    const sourceExternalId = sourceResultId
      ? resultImportUniversalSourceResultKey(sourceEventId, sourceResultId)
      : '';
    const hasExternalParticipantIds =
      resultImportUniversalSplitValues(get('participant_external_ids'))
        .some(value => Boolean(value));
    if (
      sourceType === 'generic_csv' &&
      (sourceEventId || sourceResultId || hasExternalParticipantIds)
    ) {
      errors.push(
        'Externe Ergebnis- oder Beteiligten-IDs benötigen ein ausdrücklich befülltes Quell-Namespace-Feld; generic_csv ist dafür gesperrt.'
      );
    }
    if (sourceExternalId.length > 300) {
      errors.push('Der kodierte Quellschlüssel ist länger als 300 Zeichen.');
    }

    const parsedAchievement = resultImportUniversalAchievement(
      get('achievement'),
      get('achievement_type'),
      get('achievement_label')
    );
    if (parsedAchievement.error) errors.push(parsedAchievement.error);

    let components = [];
    if (get('components')) {
      try {
        components = resultImportUniversalComponents(get('components'));
      } catch {
        errors.push('Teilwerte müssen als JSON-Array oder mit | getrennt angegeben werden.');
      }
    }

    const result = {
      result_type: resultType,
      athlete_profile_id:
        resultType === 'individual'
          ? participants[0]?.athlete_profile_id || null
          : null,
      event_date: date,
      discipline: discipline || null,
      round: get('round') || null,
      placement,
      medal,
      result_value: resultValue,
      result_unit: get('result_unit') || null,
      result_text: resultText || null,
      title: title || null,
      short_info: null,
      source_url: get('source_url') || null,
      status: 'vorlaeufig'
    };

    const sourceData = {
      _import: {
        family,
        result_status: sportingStatus,
        value_kind: get('value_kind') || null,
        components,
        entry_id: get('entry_id') || null,
        category,
        source_classification: sourceClassification,
        achievement: parsedAchievement.value,
        source_event_id: sourceEventId || null,
        source_result_id: sourceResultId || null,
        source_row: rowNumber,
        source_team_id: get('source_team_id') || null
      },
      source_context: {
        competition: get('source_competition') || null,
        location: get('source_location') || null,
        sport: get('source_sport') || null,
        season: get('source_season') || null,
        event_time: get('event_time') || null,
        time_zone: get('time_zone') || null
      }
    };

    if (resultType === 'individual' && participants.length !== 1) {
      errors.push('Einzelergebnisse benötigen genau ein bestätigtes Profil.');
    }

    const fingerprint = {
      competition_id: state.competitionId,
      source_event_id: sourceEventId || null,
      source_result_id: sourceResultId || null,
      result_type: resultType,
      family,
      entry_id: get('entry_id') || null,
      category,
      source_classification: sourceClassification,
      achievement: parsedAchievement.value,
      discipline,
      round: result.round,
      event_date: date,
      placement,
      medal,
      participants: participants.map((participant, index) => ({
        profile_id: participant.athlete_profile_id,
        source_identity:
          state.participantSourceIdentities[rowNumber]?.[index] || null,
        role: participant.participant_role,
        position: participant.position,
        is_reserve: participant.is_reserve
      })),
      value: resultValue,
      result_text: resultText,
      result_unit: result.result_unit,
      source_url: result.source_url,
      status: sportingStatus,
      title,
      value_kind: sourceData._import.value_kind,
      components: sourceData._import.components,
      source_team_id: sourceData._import.source_team_id,
      source_context: sourceData.source_context
    };

    prepared.push({
      rowNumber,
      sourceType,
      sourceExternalId,
      sourceEventId,
      sourceResultId,
      result,
      participants,
      sourceData,
      fingerprint,
      errors: [...new Set(errors)],
      state: errors.length ? 'invalid' : 'ready'
    });
  }

  state.prepared = prepared;
  state.serverPreview = null;
  state.confirmedSelection = null;
  return prepared;
}

function resultImportUniversalMappingOptions(selectedIndex) {
  const state = resultImportUniversalState();
  const options = ['<option value="">— nicht zugeordnet —</option>'];
  state.headers.forEach((header, index) => {
    const selected = Number(selectedIndex) === index ? ' selected' : '';
    options.push(
      `<option value="${index}"${selected}>${esc(String(header || `Spalte ${index + 1}`))}</option>`
    );
  });
  return options.join('');
}

function resultImportUniversalMappingHtml() {
  const state = resultImportUniversalState();
  const mappedColumns = new Map();
  for (const [field, index] of Object.entries(state.mapping)) {
    if (!mappedColumns.has(index)) mappedColumns.set(index, []);
    mappedColumns.get(index).push(field);
  }
  const ambiguousRequiredMapping = [...mappedColumns.values()].some(fields =>
    fields.length > 1 && fields.some(field => [
      'family',
      'discipline',
      'event_date',
      'participant_names',
      'participant_first_names',
      'participant_last_names',
      'participant_profile_ids'
    ].includes(field))
  );
  const participantIdentityDataPresent = state.prepared.some(row => {
    const sourceRow = state.rows[row.rowNumber - 1] || [];
    return resultImportUniversalParticipantSourceInputs(
      sourceRow,
      state,
      row.rowNumber
    ).length > 0;
  });
  const requiredMappingMissing =
    state.mapping.discipline === undefined ||
    state.mapping.event_date === undefined ||
    (state.mapping.family === undefined && !state.familyDefault) ||
    (
      state.prepared.some(row =>
        row.errors.some(error =>
          error.includes('Beteiligte fehlen') ||
          error.includes('Beteiligtennamen') ||
          error.includes('Beteiligtenzuordnung fehlt')
        )
      ) &&
      !participantIdentityDataPresent
    );
  const mappingNeedsAttention =
    state.headerNeedsMapping ||
    requiredMappingMissing ||
    ambiguousRequiredMapping ||
    state.prepared.some(row =>
      row.errors.some(error =>
        error.includes('Wettkampftag fehlt') ||
        error.includes('Disziplin / Ereignis fehlt') ||
        error.includes('Ergebnisfamilie muss zugeordnet')
      )
    );
  const existingMappingPanel = document
    .getElementById('result-import-universal-preview')
    ?.querySelector('[data-result-import-advanced-mapping]');
  if (state.mappingExpanded === undefined || state.mappingExpanded === null) {
    state.mappingExpanded = existingMappingPanel
      ? existingMappingPanel.open
      : null;
  }
  const mappingExpanded =
    mappingNeedsAttention || state.mappingExpanded === true;
  return `
    <details class="card" style="padding:14px;margin-top:12px"
      data-result-import-advanced-mapping
      ontoggle="resultImportUniversalMappingToggled(this.open)"${mappingExpanded ? ' open' : ''}>
      <summary style="cursor:pointer;font-weight:700">
        Erweiterte Spaltenzuordnung${mappingNeedsAttention ? ' — bitte prüfen' : ''}
      </summary>
      <p class="text-sm text-muted" style="margin-top:8px">
        Vorschläge sind nicht verbindlich. Zielveranstaltung und jede Datenzuordnung vor dem Import prüfen.
      </p>
      <label class="text-sm" style="display:block;margin-bottom:10px">
        Kopfzeile
        <select class="form-control" data-result-import-header
          onchange="resultImportUniversalHeaderChanged(this.value)">
          ${state.rows.slice(0, 20).map((row, index) => {
            const preview = row.map(value => String(value ?? '').trim())
              .filter(Boolean)
              .slice(0, 5)
              .map(value => value.slice(0, 48))
              .join(' · ');
            return `<option value="${index}"${state.headerIndex === index ? ' selected' : ''}>
              Zeile ${index + 1}${preview ? ` — ${esc(preview)}` : ''}
            </option>`;
          }).join('')}
        </select>
      </label>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px">
        ${Object.entries(RESULT_IMPORT_FIELDS).map(([field, config]) => `
          <label class="text-sm">
            ${esc(config.label)}
            <select class="form-control" data-result-import-map="${esc(field)}"
              onchange="resultImportUniversalMappingChanged()">
              ${resultImportUniversalMappingOptions(state.mapping[field])}
            </select>
          </label>
        `).join('')}
      </div>
      <label class="text-sm" style="display:block;margin-top:12px">
        Fallback-Familie für Zeilen ohne Familien-Spalte
        <select class="form-control" id="result-import-family-default"
          onchange="resultImportUniversalMappingChanged()">
          <option value="">Keine — Familie muss pro Zeile gemappt sein</option>
          ${RESULT_IMPORT_FAMILIES.map(([value, label]) => `
            <option value="${value}"${state.familyDefault === value ? ' selected' : ''}>
              ${label}
            </option>
          `).join('')}
        </select>
      </label>
      <div class="text-xs text-muted" style="margin-top:8px">
        Namenszuordnungen werden immer manuell bestätigt. Externe IDs und bestätigte Quellaliase
        werden schreibgeschützt im eigenen Namespace abgeglichen; Profilstammdaten bleiben unverändert.
      </div>
    </details>
  `;
}

function resultImportUniversalParticipantSelectors(prepared) {
  const state = resultImportUniversalState();
  const row = state.rows[prepared.rowNumber - 1] || [];
  const identities = resultImportUniversalParticipantSourceInputs(
    row,
    state,
    prepared.rowNumber
  );
  const profileIds = identities.map(identity => identity.profileId);
  const profileIdsResolveEveryPerson =
    profileIds.length === identities.length &&
    profileIds.every(id =>
      resultImportUniversalProfileById(id, state.profiles)
    );
  if (!identities.length || profileIdsResolveEveryPerson) return '';

  const matchLabels = {
    EXTERNAL_ID: 'Bekannte externe ID',
    SOURCE_ID: 'Bestätigte Quell-ID',
    SOURCE_ALIAS: 'Bestätigter Quellalias',
    DUPLICATE_IN_TEAM: 'Wiederholter Name – je Team-/Staffelposition getrennt zuordnen',
    ALIAS: 'Exakter Profilalias',
    EXACT: 'Exakter Namensabgleich',
    CONTEXT: 'Exakter Name plus Kategorie/Sportart',
    SUGGESTED: 'Namensvorschlag – manuell bestätigen',
    AMBIGUOUS: 'Mehrdeutiger Namensabgleich – manuell auswählen',
    UNMATCHED: 'Kein Namensabgleich – manuell auswählen'
  };
  return `
    <div style="display:grid;gap:6px;margin-top:8px">
      ${identities.map((identity, index) => {
        const name = identity.sourceName;
        const explicitProfile = identity.profileId
          ? resultImportUniversalProfileById(identity.profileId, state.profiles)
          : null;
        const match = state.profileMatches?.[prepared.rowNumber]?.[index] ||
          resultImportUniversalProfileMatch(name, state.profiles, {}, {
            sourceNamespace: identity.sourceNamespace,
            externalId: identity.externalId,
            sourceKind:
              state.sourceIdentityMatches?.[identity.lookupKey]?.match_kind,
            sourceCandidates:
              state.sourceIdentityMatches?.[identity.lookupKey]?.candidate_profile_ids || []
          });
        if (explicitProfile) {
          return `
            <div class="text-xs">
              ${esc(name)} — Profil-ID bestätigt: ${esc(explicitProfile.name || 'Profil ohne Namen')}
            </div>
          `;
        }
        const trustedIdentityMatch = !identity.duplicateNameInRow && [
          'EXTERNAL_ID',
          'SOURCE_ID',
          'SOURCE_ALIAS'
        ].includes(match.status) && match.candidates.length === 1
          ? match.candidates[0].id
          : '';
        const selectedId =
          state.profileSelections[identity.selectionKey] ||
          identity.profileId ||
          trustedIdentityMatch ||
          '';
        const identityConfirmed = Boolean(
          state.profileSelections[identity.selectionKey] ||
          identity.profileId ||
          trustedIdentityMatch
        );
        const candidates = match.candidates
          .map(profile => esc(profile.name || 'Profil ohne Namen'))
          .join(', ');
        return `
          <label class="text-xs">
            ${esc(name || 'Unbekannte Person')}${identity.externalId
              ? ` · ${esc(identity.sourceNamespace)}-ID ${esc(identity.externalId)}`
              : ''} — ${identityConfirmed ? 'bestätigte Zuordnung (änderbar)' : 'manuelle Profilbestätigung'}
            <span class="text-muted">(${esc(matchLabels[match.status] || match.status)}${candidates ? `: ${candidates}` : ''})</span>
            <select class="form-control" data-result-import-name="${esc(identity.selectionKey)}"
              onchange="resultImportUniversalSetProfile(this.dataset.resultImportName,this.value)">
              <option value="">Nicht zugeordnet</option>
              ${state.profiles.map(profile => `
                <option value="${esc(profile.id)}"${String(profile.id) === String(selectedId) ? ' selected' : ''}>
                  ${esc(profile.name || 'Profil ohne Namen')}
                  ${profile.sportart ? ` · ${esc(profile.sportart)}` : ''}
                </option>
              `).join('')}
            </select>
          </label>
          ${resultImportUniversalCrossContextIdentityControl(
            prepared.rowNumber,
            identity
          )}
        `;
      }).join('')}
    </div>
  `;
}

function resultImportUniversalCrossContextIdentityControl(rowNumber, identity) {
  const state = resultImportUniversalState();
  if (
    identity.externalId ||
    identity.profileId ||
    identity.duplicateNameInRow
  ) return '';
  const group = resultImportUniversalCrossContextIdentityGroups(state)
    .get(identity.crossContextSelectionKey);
  if (
    !group ||
    group.duplicateNameInRow ||
    group.contexts.size < 2 ||
    group.occurrences[0]?.rowNumber !== rowNumber ||
    group.occurrences[0]?.participantIndex !== identity.participantIndex
  ) return '';

  const contextLabels = [...group.contexts.values()].map(row => {
    const category = resultImportUniversalFieldValue(row, state.mapping, 'category');
    const classification = resultImportUniversalFieldValue(
      row,
      state.mapping,
      'source_classification'
    );
    const sport = resultImportUniversalFieldValue(row, state.mapping, 'source_sport');
    return [category, classification, sport].filter(Boolean).join(' · ') ||
      'ohne Kategorie-/Sportkontext';
  });
  const contexts = [...new Set(contextLabels)].map(esc).join('; ');
  const label = `Ich bestätige, dass alle Vorkommen von „${identity.sourceName}“ in ${contextLabels.join('; ')} dieselbe Person sind.`;
  const confirmation = state.crossContextIdentitySelections?.get(
    identity.crossContextSelectionKey
  );
  const checked = confirmation?.signature === group.signature;
  return `
    <label class="text-xs" style="display:block;margin:4px 0 8px">
      <input type="checkbox"
        data-result-import-cross-context="${esc(identity.crossContextSelectionKey)}"
        aria-label="${esc(label)}"${checked ? ' checked' : ''}
        onchange="resultImportUniversalSetCrossContextIdentity(this.dataset.resultImportCrossContext,this.checked)">
      ${esc(label)} Alle Kontexte (${group.occurrences.length} Vorkommen): ${contexts}
    </label>
  `;
}

function resultImportUniversalRowHtml(prepared, index) {
  const state = resultImportUniversalState();
  const serverStatus = state.serverPreview?.get(prepared.rowNumber);
  const statuses = {
    invalid: ['Fehler', '#b91c1c'],
    ready: ['Prüfung erforderlich', '#b45309'],
    new: ['Neu', '#15803d'],
    inserted: ['Importiert', '#15803d'],
    unchanged: ['Unverändert / Dublette', '#475569'],
    conflict: ['Konflikt — nicht überschreibbar', '#b91c1c'],
    skipped: ['Übersprungen', '#475569']
  };
  const previewState = serverStatus?.status || prepared.state;
  const [label, color] = statuses[previewState] || statuses.ready;
  const selected = state.selectedRows.has(prepared.rowNumber);
  let participantNames = resultImportUniversalSplitValues(
    resultImportUniversalFieldValue(
      state.rows[prepared.rowNumber - 1] || [],
      state.mapping,
      'participant_names'
    )
  );
  if (!participantNames.length) {
    const firstNames = resultImportUniversalSplitValues(
      resultImportUniversalFieldValue(
        state.rows[prepared.rowNumber - 1] || [],
        state.mapping,
        'participant_first_names'
      )
    );
    const lastNames = resultImportUniversalSplitValues(
      resultImportUniversalFieldValue(
        state.rows[prepared.rowNumber - 1] || [],
        state.mapping,
        'participant_last_names'
      )
    );
    if (firstNames.length && firstNames.length === lastNames.length) {
      participantNames = firstNames.map((firstName, index) =>
        `${firstName} ${lastNames[index]}`.trim()
      );
    }
  }
  const participantExternalIds = resultImportUniversalSplitValues(
    resultImportUniversalFieldValue(
      state.rows[prepared.rowNumber - 1] || [],
      state.mapping,
      'participant_external_ids'
    )
  );
  const participantSummary = prepared.participants
    .map((participant, participantIndex) => {
      const profile = resultImportUniversalProfileById(
        participant.athlete_profile_id,
        state.profiles
      );
      return `${participant.position || participantIndex + 1}. ${profile?.name || 'Profil'}${participant.is_reserve ? ' (Reserve)' : ''}`;
    })
    .join(' · ');
  const rowDisabled = [
    'invalid',
    'unchanged',
    'conflict'
  ].includes(previewState);

  return `
    <article class="card" style="padding:12px;border-left:4px solid ${color}">
      <div style="display:flex;align-items:flex-start;gap:10px">
        <input type="checkbox" aria-label="Zeile ${prepared.rowNumber} importieren"
          ${selected ? 'checked' : ''}
          ${rowDisabled ? 'disabled' : ''}
          onchange="resultImportUniversalToggleRow(${prepared.rowNumber},this.checked)">
        <div style="flex:1;min-width:0">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
            <strong>Zeile ${prepared.rowNumber}: ${esc(prepared.result.discipline || 'Ohne Disziplin')}</strong>
            <span style="font-weight:700;color:${color}">${esc(label)}</span>
          </div>
          <div class="text-sm">
            ${esc(prepared.result.event_date || '—')}
            ${prepared.result.round ? ` · ${esc(prepared.result.round)}` : ''}
            ${prepared.result.placement ? ` · Rang ${prepared.result.placement}` : ''}
            ${prepared.result.result_text ? ` · ${esc(prepared.result.result_text)}` : ''}
            ${prepared.result.result_value !== null ? ` · ${prepared.result.result_value} ${esc(prepared.result.result_unit || '')}` : ''}
            ${prepared.sourceData._import.result_status !== 'OK' ? ` · ${esc(prepared.sourceData._import.result_status)}` : ''}
          </div>
          <div class="text-xs text-muted" style="margin-top:4px">
            Familie: ${esc(prepared.sourceData._import.family || '—')}
            · Typ: ${esc(prepared.result.result_type || '—')}
            ${participantSummary ? ` · ${esc(participantSummary)}` : ''}
            ${!participantSummary && participantNames.length ? ` · ${esc(participantNames.join(' · '))}` : ''}
            ${!participantSummary && !participantNames.length && participantExternalIds.length ? ` · Quell-IDs ${esc(participantExternalIds.join(' · '))} (nicht gespeichert)` : ''}
            ${prepared.result.title ? ` · ${esc(prepared.result.title)}` : ''}
          </div>
          ${resultImportUniversalParticipantSelectors(prepared)}
          ${prepared.errors.length ? `
            <ul class="text-sm" style="color:#b91c1c;margin-bottom:0">
              ${prepared.errors.map(error => `<li>${esc(error)}</li>`).join('')}
            </ul>
          ` : ''}
          ${serverStatus?.message ? `<div class="text-sm" style="color:${color}">${esc(serverStatus.message)}</div>` : ''}
          ${previewState === 'inserted' &&
            resultImportUniversalCanonicalResultId(serverStatus?.resultId) &&
            typeof broadcastResultMediaOeffnenFuerResult === 'function'
              ? `<button type="button" class="btn btn-outline btn-sm" style="margin-top:8px"
                  onclick="broadcastResultMediaOeffnenFuerResult('${esc(serverStatus.resultId)}')">
                  📷 Foto hinzufügen
                </button>`
              : ''}
        </div>
      </div>
    </article>
  `;
}

function resultImportUniversalCanonicalResultId(value) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
    .test(String(value || ''));
}

function resultImportUniversalRender() {
  const state = resultImportUniversalState();
  const host = document.getElementById('result-import-universal-preview');
  if (!host) return;

  const prepared = state.prepared || [];
  const counts = {
    invalid: prepared.filter(item => item.errors.length).length,
    duplicate: [...(state.serverPreview?.values() || [])]
      .filter(item => item.status === 'unchanged').length,
    conflict: [...(state.serverPreview?.values() || [])]
      .filter(item => item.status === 'conflict').length,
    ready: prepared.filter(item => !item.errors.length).length,
    unassigned: prepared.filter(item =>
      item.errors.some(error =>
        error.includes('muss manuell zugeordnet') ||
        error.includes('manuell auswählen') ||
        error.includes('Zuordnung fehlt')
      )
    ).length,
    selected: prepared.filter(item =>
      !item.errors.length && state.selectedRows.has(item.rowNumber)
    ).length
  };

  host.innerHTML = `
    ${state.headers.length ? resultImportUniversalMappingHtml() : ''}
    ${prepared.length ? `
      <section style="margin-top:14px">
        <div class="alert alert-info">
          ${prepared.length} Zeilen · ${counts.ready} bereit ·
          ${counts.unassigned} mit offener Personenzuordnung ·
          ${counts.invalid} mit Problemen · ${counts.duplicate} unverändert ·
          ${counts.conflict} Konflikte · ${counts.selected} ausgewählt
        </div>
        ${state.serverPreview === null && counts.selected > 0
          ? `<button type="button" class="btn btn-outline" onclick="resultImportUniversalCheck()">
               Vorschau für ${counts.selected} gültige Zeilen prüfen
             </button>`
          : ''
        }
        <div style="display:grid;gap:8px;margin-top:10px">
          ${prepared.map(resultImportUniversalRowHtml).join('')}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
          <button type="button" class="btn btn-primary"
            ${state.serverPreview === null || !counts.selected ? 'disabled' : ''}
            onclick="resultImportUniversalCommit()">
            ${counts.selected} bestätigte Ergebnisse importieren
          </button>
          <button type="button" class="btn btn-ghost"
            onclick="resultImportUniversalSelectNew()">
            Neue Zeilen auswählen
          </button>
        </div>
      </section>
    ` : ''}
  `;
}

function resultImportUniversalMappingToggled(open) {
  const state = resultImportUniversalState();
  if (state) state.mappingExpanded = Boolean(open);
}

function resultImportUniversalStatus(message, type = 'info') {
  const element = document.getElementById('result-import-universal-status');
  if (!element) return;
  element.className = `alert alert-${type === 'error' ? 'danger' : type === 'success' ? 'success' : 'info'}`;
  element.textContent = message || '';
  element.style.display = message ? 'block' : 'none';
}

async function resultImportUniversalProfileLoad() {
  const { data, error } = await Backend.client
    .from('athleten_profile')
    .select('id,name,vorname,nachname,sportart,klasse,aktiv')
    .eq('aktiv', true)
    .order('name')
    .limit(2000);
  if (error) throw new Error('Profile konnten nicht sicher geladen werden: ' + error.message);
  const profiles = data || [];
  const { data: metadata, error: metadataError } = await Backend.client.rpc(
    'result_import_profile_identity_metadata',
    { p_profile_ids: profiles.map(profile => profile.id) }
  );
  if (metadataError) {
    throw new Error(
      'Externe IDs und bestätigte Profilaliase konnten nicht sicher geprüft werden: ' +
      metadataError.message
    );
  }
  const metadataById = new Map(
    (metadata?.profiles || []).map(profile => [String(profile.id), profile])
  );
  const state = resultImportUniversalState();
  if (state) state.profileIdentitySchema = metadata?.schema || {};
  return profiles.map(profile => {
    const identity = metadataById.get(String(profile.id));
    return {
      ...profile,
      external_ids: identity?.external_ids || {},
      name_aliases: Array.isArray(identity?.name_aliases)
        ? identity.name_aliases
        : [],
      birth_year: identity?.birth_year ?? null,
      club: identity?.club ?? null
    };
  });
}

async function resultImportUniversalResolveSourceIdentities() {
  const state = resultImportUniversalState();
  const identities = [];
  for (let offset = state.headerIndex + 1; offset < state.rows.length; offset++) {
    const rowNumber = offset + 1;
    const row = state.rows[offset] || [];
    for (const identity of resultImportUniversalParticipantSourceInputs(
      row,
      state,
      rowNumber
    )) {
      if (
        !identity.sourceNamespace ||
        (identity.externalId && identity.sourceNamespace === 'generic_csv') ||
        (!identity.externalId && !identity.normalizedSourceName)
      ) continue;
      identities.push({
        row_number: rowNumber,
        participant_index: identity.participantIndex,
        source_namespace: identity.sourceNamespace,
        external_id: identity.externalId || null,
        normalized_source_name: identity.normalizedSourceName || null,
        identity_context_key: identity.identityContextKey
      });
    }
  }
  if (identities.length > 2000) {
    throw new Error('Der Identitätsabgleich ist auf 2.000 Beteiligte begrenzt.');
  }
  state.sourceIdentityMatches = {};
  if (!identities.length) return;

  const { data, error } = await Backend.client.rpc(
    'result_import_lookup_participant_identities',
    { p_identities: identities }
  );
  if (error) {
    throw new Error(
      'Bestätigte Quellidentitäten konnten nicht sicher abgeglichen werden: ' +
      error.message
    );
  }
  for (const match of Array.isArray(data) ? data : []) {
    state.sourceIdentityMatches[
      `${match.row_number}:${match.participant_index}`
    ] = match;
  }

  const identityGroups = new Map();
  for (let offset = state.headerIndex + 1; offset < state.rows.length; offset++) {
    const rowNumber = offset + 1;
    for (const identity of resultImportUniversalParticipantSourceInputs(
      state.rows[offset] || [],
      state,
      rowNumber
    )) {
      const match = state.sourceIdentityMatches[identity.lookupKey];
      if (!match) continue;
      const record = identityGroups.get(identity.selectionKey) || {
        candidateProfileIds: new Set(),
        rows: []
      };
      for (const profileId of match.candidate_profile_ids || []) {
        record.candidateProfileIds.add(String(profileId));
      }
      record.rows.push(identity.lookupKey);
      identityGroups.set(identity.selectionKey, record);
    }
  }
  for (const record of identityGroups.values()) {
    if (record.candidateProfileIds.size > 1) {
      for (const lookupKey of record.rows) {
        state.sourceIdentityMatches[lookupKey] = {
          ...(state.sourceIdentityMatches[lookupKey] || {}),
          ambiguous: true
        };
      }
    }
  }
}

async function resultImportUniversalSetRows(rows, sourceName, sheetName = '') {
  const state = resultImportUniversalState();
  const header = resultImportUniversalFindHeader(rows);
  state.rows = rows;
  state.headerIndex = header.index;
  state.headerNeedsMapping = Boolean(header.needsMapping);
  state.headers = (rows[header.index] || []).map(value => String(value ?? '').trim());
  state.mapping = resultImportUniversalSuggestedMapping(state.headers);
  state.familyDefault = '';
  state.mappingExpanded = null;
  state.profileSelections = {};
  state.crossContextIdentitySelections = new Map();
  state.activeCrossContextIdentityKeys = new Set();
  state.sourceName = sourceName || 'Zwischenablage';
  state.sheetName = sheetName;
  state.prepared = [];
  state.serverPreview = null;
  state.confirmedSelection = null;
  state.selectedRows = new Set();
  state.deselectedRows = new Set();
  state.profileMatches = {};
  state.sourceIdentityMatches = {};
  await resultImportUniversalResolveSourceIdentities();
  await resultImportUniversalPrepareRows();
  state.selectedRows = new Set(
    state.prepared
      .filter(row =>
        row.errors.length === 0 &&
        !state.deselectedRows.has(row.rowNumber)
      )
      .map(row => row.rowNumber)
  );
  resultImportUniversalRender();
  resultImportUniversalStatus(
    `${state.sourceName}${sheetName ? ` · Tabellenblatt ${sheetName}` : ''}: ${state.prepared.length} Datenzeilen lokal analysiert. Noch nichts gespeichert.`
  );
}

function resultImportUniversalClearRows() {
  const state = resultImportUniversalState();
  state.rows = [];
  state.headers = [];
  state.headerIndex = -1;
  state.headerNeedsMapping = false;
  state.mapping = {};
  state.familyDefault = '';
  state.mappingExpanded = null;
  state.profileSelections = {};
  state.crossContextIdentitySelections = new Map();
  state.activeCrossContextIdentityKeys = new Set();
  state.prepared = [];
  state.selectedRows = new Set();
  state.deselectedRows = new Set();
  state.serverPreview = null;
  state.confirmedSelection = null;
  state.profileMatches = {};
  state.sourceIdentityMatches = {};
  state.sourceName = '';
  state.sheetName = '';
  resultImportUniversalRender();
}

async function resultImportUniversalReadXlsx(file) {
  if (!window.JSZip || typeof startImportTabularSharedStrings !== 'function') {
    throw new Error('XLSX-Unterstützung ist nicht geladen.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Excel-Dateien über 15 MB werden im MVP nicht verarbeitet.');
  }
  const zip = await window.JSZip.loadAsync(await file.arrayBuffer());
  const sharedStrings = await startImportTabularSharedStrings(zip);
  const sheets = await startImportTabularWorkbookSheets(zip);
  if (!sheets.length) throw new Error('Die Arbeitsmappe enthält kein lesbares Tabellenblatt.');
  const sheet = sheets[0];
  const rows = await startImportTabularReadSheet(zip, sheet, sharedStrings);
  if (sheets.length > 1) {
    resultImportUniversalStatus(
      `Es wurde das erste Tabellenblatt „${sheet.name}“ gewählt. Weitere Blätter werden nicht importiert.`
    );
  }
  return { rows, sheet: sheet.name };
}

async function resultImportUniversalFileChosen(file) {
  if (!file) return;
  const state = resultImportUniversalState();
  try {
    resultImportUniversalStatus('Datei wird lokal analysiert …');
    const extension = String(file.name || '').split('.').pop().toLowerCase();
    if (file.size > 15 * 1024 * 1024) {
      throw new Error('Dateien über 15 MB werden im MVP nicht verarbeitet.');
    }
    if (extension === 'xlsx') {
      const workbook = await resultImportUniversalReadXlsx(file);
      await resultImportUniversalSetRows(workbook.rows, file.name, workbook.sheet);
    } else if (['csv', 'tsv', 'txt'].includes(extension)) {
      await resultImportUniversalSetRows(
        resultImportUniversalParseDelimited(await file.text()),
        file.name
      );
    } else if (extension === 'xls') {
      throw new Error('Das alte XLS-Format wird nicht direkt unterstützt. Bitte als XLSX oder CSV speichern.');
    } else {
      throw new Error('Unterstützt werden CSV, TSV, Excel XLSX und Tabellen-Paste.');
    }
  } catch (error) {
    console.error('[Universeller Ergebnisimport]', error);
    resultImportUniversalClearRows();
    resultImportUniversalStatus(error.message || 'Die Tabelle konnte nicht gelesen werden.', 'error');
  }
}

async function resultImportUniversalPaste() {
  const input = document.getElementById('result-import-universal-paste');
  try {
    await resultImportUniversalSetRows(
      resultImportUniversalParseDelimited(input?.value || ''),
      'Zwischenablage'
    );
  } catch (error) {
    resultImportUniversalClearRows();
    resultImportUniversalStatus(error.message || 'Die eingefügte Tabelle konnte nicht gelesen werden.', 'error');
  }
}

async function resultImportUniversalMappingChanged() {
  const state = resultImportUniversalState();
  const previouslySelected = new Set(state.selectedRows);
  const previouslyInvalid = new Set(
    state.prepared.filter(row => row.errors.length).map(row => row.rowNumber)
  );
  resultImportUniversalInvalidateCrossContextSelections(state);
  document.querySelectorAll('[data-result-import-map]').forEach(select => {
    const value = select.value;
    if (value === '') delete state.mapping[select.dataset.resultImportMap];
    else state.mapping[select.dataset.resultImportMap] = Number(value);
  });
  state.familyDefault =
    document.getElementById('result-import-family-default')?.value || '';
  try {
    await resultImportUniversalResolveSourceIdentities();
    await resultImportUniversalPrepareRows();
  } catch (error) {
    state.prepared = [];
    state.selectedRows.clear();
    resultImportUniversalRender();
    resultImportUniversalStatus(error.message || 'Quellidentitäten konnten nicht geprüft werden.', 'error');
    return;
  }
  state.selectedRows = new Set(
    state.prepared
      .filter(row =>
        !row.errors.length &&
        !state.deselectedRows?.has(row.rowNumber) &&
        (
          previouslySelected.has(row.rowNumber) ||
          previouslyInvalid.has(row.rowNumber)
        )
      )
      .map(row => row.rowNumber)
  );
  resultImportUniversalRender();
}

async function resultImportUniversalHeaderChanged(value) {
  const state = resultImportUniversalState();
  const headerIndex = Number(value);
  if (
    !Number.isInteger(headerIndex) ||
    headerIndex < 0 ||
    headerIndex >= Math.min(state.rows.length, 20)
  ) return;

  const previouslySelected = new Set(state.selectedRows);
  const previouslyInvalid = new Set(
    state.prepared.filter(row => row.errors.length).map(row => row.rowNumber)
  );
  resultImportUniversalInvalidateCrossContextSelections(state);
  state.headerIndex = headerIndex;
  state.headers = (state.rows[headerIndex] || [])
    .map(value => String(value ?? '').trim());
  state.headerNeedsMapping = false;
  state.mapping = resultImportUniversalSuggestedMapping(state.headers);
  try {
    await resultImportUniversalResolveSourceIdentities();
    await resultImportUniversalPrepareRows();
  } catch (error) {
    state.prepared = [];
    state.selectedRows.clear();
    resultImportUniversalRender();
    resultImportUniversalStatus(error.message || 'Quellidentitäten konnten nicht geprüft werden.', 'error');
    return;
  }
  state.selectedRows = new Set(
    state.prepared
      .filter(row =>
        !row.errors.length &&
        !state.deselectedRows?.has(row.rowNumber) &&
        (
          previouslySelected.has(row.rowNumber) ||
          previouslyInvalid.has(row.rowNumber)
        )
      )
      .map(row => row.rowNumber)
  );
  resultImportUniversalRender();
}

async function resultImportUniversalSetProfile(nameKey, profileId) {
  const state = resultImportUniversalState();
  const previouslySelected = new Set(state.selectedRows);
  const previouslyInvalid = new Set(
    state.prepared.filter(row => row.errors.length).map(row => row.rowNumber)
  );
  if (profileId) state.profileSelections[nameKey] = profileId;
  else delete state.profileSelections[nameKey];
  await resultImportUniversalPrepareRows();
  state.selectedRows = new Set(
    state.prepared
      .filter(row =>
        !row.errors.length &&
        !state.deselectedRows?.has(row.rowNumber) &&
        (
          previouslySelected.has(row.rowNumber) ||
          previouslyInvalid.has(row.rowNumber)
        )
      )
      .map(row => row.rowNumber)
  );
  resultImportUniversalRender();
}

async function resultImportUniversalSetCrossContextIdentity(identityKey, confirmed) {
  const state = resultImportUniversalState();
  const group = resultImportUniversalCrossContextIdentityGroups(state).get(identityKey);
  if (!group || group.contexts.size < 2 || group.duplicateNameInRow) {
    resultImportUniversalStatus(
      'Diese Quellidentität kann nicht sicher über Kontexte hinweg verbunden werden.',
      'error'
    );
    resultImportUniversalRender();
    return;
  }
  if (
    confirmed &&
    (
      group.ambiguousServerMatches ||
      group.candidateProfileIds.size > 1
    )
  ) {
    resultImportUniversalStatus(
      'Für diese Quellidentität liegen widersprüchliche bestätigte Profilverknüpfungen vor. Die Kontexte bleiben getrennt.',
      'error'
    );
    resultImportUniversalRender();
    return;
  }

  const previousSelection = new Set(state.selectedRows);
  const previouslyInvalid = new Set(
    state.prepared.filter(row => row.errors.length).map(row => row.rowNumber)
  );
  state.crossContextIdentitySelections ||= new Map();
  const localSelectionKeys = [...group.selectionKeys];
  if (confirmed) {
    const assignedProfileIds = new Set(
      localSelectionKeys
        .map(key => state.profileSelections[key])
        .filter(Boolean)
        .map(String)
    );
    if (assignedProfileIds.size > 1) {
      resultImportUniversalStatus(
        'Die Kontexte haben bereits unterschiedliche manuelle Profilzuordnungen. Bitte hebe diese zuerst auf oder gleiche sie einzeln ab.',
        'error'
      );
      resultImportUniversalRender();
      return;
    }
    state.crossContextIdentitySelections.set(identityKey, {
      signature: group.signature
    });
    const assignedProfileId = [...assignedProfileIds][0];
    if (assignedProfileId) state.profileSelections[identityKey] = assignedProfileId;
  } else {
    state.crossContextIdentitySelections.delete(identityKey);
    delete state.profileSelections[identityKey];
  }

  state.serverPreview = null;
  state.confirmedSelection = null;
  await resultImportUniversalPrepareRows();
  state.selectedRows = new Set(
    state.prepared
      .filter(row =>
        !row.errors.length &&
        !state.deselectedRows?.has(row.rowNumber) &&
        (
          previousSelection.has(row.rowNumber) ||
          previouslyInvalid.has(row.rowNumber)
        )
      )
      .map(row => row.rowNumber)
  );
  resultImportUniversalRender();
  resultImportUniversalStatus(
    confirmed
      ? 'Die Quellvorkommen sind jetzt ausdrücklich als dieselbe Person bestätigt.'
      : 'Die Quellvorkommen werden wieder getrennt zugeordnet.',
    'success'
  );
}

function resultImportUniversalToggleRow(rowNumber, checked) {
  const state = resultImportUniversalState();
  state.deselectedRows ||= new Set();
  if (checked) {
    state.selectedRows.add(rowNumber);
    state.deselectedRows.delete(rowNumber);
  } else {
    state.selectedRows.delete(rowNumber);
    state.deselectedRows.add(rowNumber);
  }
  state.serverPreview = null;
  state.confirmedSelection = null;
  resultImportUniversalRender();
}

function resultImportUniversalSelectNew() {
  const state = resultImportUniversalState();
  state.selectedRows = new Set(
    state.prepared
      .filter(row =>
        !row.errors.length &&
        (
          state.serverPreview === null ||
          state.serverPreview?.get(row.rowNumber)?.status === 'new'
        )
      )
      .map(row => row.rowNumber)
  );
  state.deselectedRows ||= new Set();
  for (const rowNumber of state.selectedRows) {
    state.deselectedRows.delete(rowNumber);
  }
  state.serverPreview = null;
  state.confirmedSelection = null;
  resultImportUniversalRender();
}

async function resultImportUniversalBuildItems(rowNumbers = null) {
  const state = resultImportUniversalState();
  const selectedRows = rowNumbers || state.selectedRows;
  for (const row of state.prepared) {
    if (
      selectedRows.has(row.rowNumber) &&
      !row.errors.length &&
      !row.sourceExternalId
    ) {
      row.sourceExternalId =
        `fingerprint-v1-${await resultImportUniversalSha256(
          resultImportUniversalStableStringify(row.fingerprint)
        )}`;
    }
  }

  const seen = new Map();
  const uniqueRows = [];
  for (const row of state.prepared.filter(item =>
    !item.errors.length && selectedRows.has(item.rowNumber)
  )) {
    const key = `${row.sourceType}:${row.sourceExternalId}`;
    const previous = seen.get(key);
    if (!previous) {
      seen.set(key, row);
      uniqueRows.push(row);
      continue;
    }

    const samePayload =
      resultImportUniversalStableStringify(previous.fingerprint) ===
      resultImportUniversalStableStringify(row.fingerprint);
    if (samePayload) {
      row.state = 'unchanged';
      row.duplicateOf = previous.rowNumber;
      state.selectedRows.delete(row.rowNumber);
      continue;
    }

    for (const conflictRow of [previous, row]) {
      conflictRow.errors.push(
        'Derselbe Quellschlüssel kommt mit abweichenden Daten mehrfach vor.'
      );
      conflictRow.state = 'conflict';
      state.selectedRows.delete(conflictRow.rowNumber);
    }
  }

  return uniqueRows
    .filter(row => !row.errors.length)
    .map(row => {
      const sourceIdentities =
        state.participantSourceIdentities[row.rowNumber] || [];
      return {
        row_number: row.rowNumber,
        selected: true,
        source_type: row.sourceType,
        source_external_id: row.sourceExternalId,
        result: row.result,
        participants: row.participants.map((participant, index) => ({
          ...participant,
          ...(sourceIdentities[index] || {})
        })),
        source_data: row.sourceData
      };
    });
}

function resultImportUniversalRpcItems(result) {
  const data = result?.data;
  const items = Array.isArray(data?.items) ? data.items : [];
  return new Map(items.map(item => [
    Number(item.row_number),
    {
      status: item.status,
      message: item.message || '',
      resultId: item.result_id || null
    }
  ]));
}

async function resultImportUniversalRpc(items, dryRun) {
  const state = resultImportUniversalState();
  if (!Auth.id()) {
    throw new Error('Anmeldung erforderlich. Bitte anmelden und erneut prüfen.');
  }
  const { data, error } = await Backend.client.rpc(
    'import_competition_results_batch_with_identities',
    {
      p_competition_id: state.competitionId,
      p_batch_id: state.batchId,
      p_items: items,
      p_mapping_version: 'universal-v1',
      p_parser_version: 'tabular-v1',
      p_dry_run: dryRun
    }
  );
  if (error) throw new Error(error.message || 'Der Ergebnisimport wurde abgelehnt.');
  return data || {};
}

async function resultImportUniversalCheck() {
  const state = resultImportUniversalState();
  try {
    const selectedValid = state.prepared.filter(row =>
      state.selectedRows.has(row.rowNumber) &&
      !row.errors.length
    );
    const invalid = state.prepared.filter(row => row.errors.length);
    if (!selectedValid.length) {
      resultImportUniversalStatus(
        'Wähle mindestens eine gültige Ergebniszeile für die Vorschau aus.',
        'error'
      );
      resultImportUniversalRender();
      return;
    }
    resultImportUniversalStatus(
      `${invalid.length} fehlerhafte/nicht zugeordnete Zeilen werden ausgeschlossen. Gültige ausgewählte Zeilen werden serverseitig geprüft …`
    );
    state.serverPreview = null;
    state.confirmedSelection = null;
    const items = await resultImportUniversalBuildItems();
    if (!items.length) throw new Error('Es gibt keine gültigen Ergebniszeilen.');
    const result = await resultImportUniversalRpc(items, true);
    state.serverPreview = resultImportUniversalRpcItems({ data: result });
    state.confirmedSelection = new Set(items.map(item => item.row_number));
    state.selectedRows = new Set(state.confirmedSelection);
    const statuses = [...state.serverPreview.values()];
    const newCount = statuses.filter(item => item.status === 'new').length;
    const unchanged = statuses.filter(item => item.status === 'unchanged').length;
    const conflicts = statuses.filter(item => item.status === 'conflict').length;
    resultImportUniversalStatus(
      `Vorschau abgeschlossen: ${newCount} neu, ${unchanged} unverändert, ${conflicts} Konflikte. Noch wurde nichts gespeichert.`,
      conflicts ? 'error' : 'success'
    );
    resultImportUniversalRender();
  } catch (error) {
    console.error('[Ergebnisimport Vorschau]', error);
    resultImportUniversalStatus(
      error.message || 'Die serverseitige Vorschau ist fehlgeschlagen.',
      'error'
    );
  }
}

async function resultImportUniversalCommit() {
  const state = resultImportUniversalState();
  if (!state.confirmedSelection || state.serverPreview === null) {
    resultImportUniversalStatus('Die Auswahl hat sich geändert. Bitte die Servervorschau erneut prüfen.', 'error');
    return;
  }
  const selectedNew = [...state.confirmedSelection].filter(rowNumber =>
    state.serverPreview?.get(rowNumber)?.status === 'new'
  );
  if (!selectedNew.length) {
    resultImportUniversalStatus('Es sind keine neuen Ergebnisse zum Import ausgewählt.', 'error');
    return;
  }
  if (!window.confirm(
    `${selectedNew.length} neue Ergebnisse atomar in der Veranstaltung speichern? Bestehende Ergebnisse werden nicht überschrieben.`
  )) return;

  try {
    resultImportUniversalStatus('Ergebnisse und Beteiligte werden atomar gespeichert …');
    const items = await resultImportUniversalBuildItems(state.confirmedSelection);
    const confirmedRows = [...state.confirmedSelection].sort((a, b) => a - b);
    const submittedRows = items.map(item => item.row_number).sort((a, b) => a - b);
    if (JSON.stringify(confirmedRows) !== JSON.stringify(submittedRows)) {
      state.serverPreview = null;
      state.confirmedSelection = null;
      resultImportUniversalStatus('Die bestätigte Auswahl stimmt nicht mehr überein. Bitte erneut prüfen.', 'error');
      return;
    }
    const result = await resultImportUniversalRpc(items, false);
    const outcomes = resultImportUniversalRpcItems({ data: result });
    state.serverPreview = outcomes;
    state.confirmedSelection = null;
    const statuses = [...outcomes.values()];
    const inserted = statuses.filter(item => item.status === 'inserted').length;
    const unchanged = statuses.filter(item => item.status === 'unchanged').length;
    const conflicts = statuses.filter(item => item.status === 'conflict').length;
    const skipped = statuses.filter(item => item.status === 'skipped').length;
    resultImportUniversalStatus(
      `Import abgeschlossen: ${inserted} neu, ${unchanged} unverändert, ${conflicts} Konflikte, ${skipped} übersprungen. Batch ${result.batch_id || state.batchId}.`,
      conflicts ? 'error' : 'success'
    );
    state.selectedRows.clear();
    resultImportUniversalRender();
  } catch (error) {
    console.error('[Ergebnisimport speichern]', error);
    resultImportUniversalStatus(
      `Import fehlgeschlagen; der Server hat die Transaktion zurückgerollt. ${error.message || ''}`,
      'error'
    );
    return;
  }

  if (typeof ladeCompetitionVerwaltung === 'function') {
    try {
      await ladeCompetitionVerwaltung();
      resultImportUniversalRender();
    } catch (error) {
      console.error('[Ergebnisse nach Import neu laden]', error);
      resultImportUniversalStatus(
        `Import wurde gespeichert, aber die Ergebnisliste konnte nicht neu geladen werden. Bitte aktualisieren. ${error.message || ''}`,
        'error'
      );
    }
  }
}

function resultImportUniversalOpenLegacy() {
  const competitionId = resultImportUniversalState()?.competitionId;
  document.querySelector('.modal-overlay')?.remove();
  if (typeof window.resultImportUniversalLegacy === 'function') {
    window.resultImportUniversalLegacy(competitionId);
  } else {
    toast('Der LENEX-Import ist in dieser Anwendungsversion nicht verfügbar.', 'warning');
  }
}

function resultImportUniversalOpen(competitionId) {
  const competition = (window._competitionsVerwaltung || [])
    .find(item => String(item.id) === String(competitionId));
  if (!competition) {
    toast('Veranstaltung nicht gefunden.', 'warning');
    return;
  }

  window._resultImportUniversalState = {
    competitionId: String(competition.id),
    competition,
    batchId: resultImportUniversalUuid(),
    rows: [],
    headers: [],
    headerIndex: -1,
    headerNeedsMapping: false,
    mapping: {},
    familyDefault: '',
    mappingExpanded: null,
    profiles: [],
    profileSelections: {},
    crossContextIdentitySelections: new Map(),
    activeCrossContextIdentityKeys: new Set(),
    profileMatches: {},
    sourceIdentityMatches: {},
    profileIdentitySchema: {},
    prepared: [],
    selectedRows: new Set(),
    deselectedRows: new Set(),
    serverPreview: null,
    sourceName: ''
  };

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '1120px';
  modal.style.maxHeight = '94vh';
  modal.style.overflow = 'auto';
  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <h3 style="margin:0">Universeller Ergebnisimport</h3>
        <div class="text-sm text-muted">${esc(competition.name)}</div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm"
        onclick="this.closest('.modal-overlay').remove()">Schließen</button>
    </div>
    <div class="modal-body">
      <div class="alert alert-info">
        CSV, TSV, XLSX oder aus Excel eingefügte Tabellen werden lokal analysiert.
        Erst nach Zuordnung, Vorschau und Bestätigung schreibt der geschützte Server-RPC.
        Status wie DNS/DNF/DSQ werden als sportlicher Status gespeichert; die Veröffentlichung bleibt „vorläufig“.
      </div>
      <label for="result-import-universal-file" class="text-sm">
        Tabellen-Datei auswählen (CSV / TSV / XLSX, maximal 15 MB)
      </label>
      <input id="result-import-universal-file" class="form-control" type="file"
        accept=".csv,.tsv,.txt,.xlsx"
        onchange="resultImportUniversalFileChosen(this.files[0])">
      <label for="result-import-universal-paste" class="text-sm" style="display:block;margin-top:14px">
        Tabelle aus Excel / LibreOffice einfügen
      </label>
      <textarea id="result-import-universal-paste" class="form-control" rows="5"
        placeholder="Kopfzeile und Datenzeilen aus einer Tabelle hier einfügen"></textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
        <button type="button" class="btn btn-outline" onclick="resultImportUniversalPaste()">
          Eingefügte Tabelle analysieren
        </button>
        <button type="button" class="btn btn-ghost" onclick="resultImportUniversalOpenLegacy()">
          Zum bestehenden LENEX-Import
        </button>
      </div>
      <div id="result-import-universal-status" class="alert alert-info" style="display:none;margin-top:12px"></div>
      <div id="result-import-universal-preview"></div>
    </div>
  `;
  overlay.appendChild(modal);
  if (typeof schutzeModalVorAussenklick === 'function') {
    schutzeModalVorAussenklick(overlay, modal);
  }
  document.body.appendChild(overlay);

  const openedState = resultImportUniversalState();
  resultImportUniversalProfileLoad()
    .then(profiles => {
      if (resultImportUniversalState() !== openedState) return;
      openedState.profiles = profiles;
      if (openedState.rows.length) {
        const previouslySelected = new Set(openedState.selectedRows);
        resultImportUniversalPrepareRows().then(() => {
          if (resultImportUniversalState() !== openedState) return;
          openedState.selectedRows = new Set(
            openedState.prepared
              .filter(row =>
                !row.errors.length &&
                previouslySelected.has(row.rowNumber)
              )
              .map(row => row.rowNumber)
          );
          resultImportUniversalRender();
        });
      }
    })
    .catch(error => resultImportUniversalStatus(error.message, 'error'));
}

window.resultImportUniversalLegacy =
  typeof window.zeigeErgebnisImport === 'function'
    ? window.zeigeErgebnisImport
    : null;
window.zeigeErgebnisImport = resultImportUniversalOpen;
