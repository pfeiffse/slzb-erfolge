// ============================================================
// SLZB-Erfolge v3 - Fehlertolerantes Datenschutz-Namensmatching
// ============================================================

(function (root) {
  'use strict';

  function datenschutzNormalisiereName(value) {
    return String(value || '')
      .replace(/Ä/g, 'Ae')
      .replace(/Ö/g, 'Oe')
      .replace(/Ü/g, 'Ue')
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLocaleLowerCase('de-DE')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  function datenschutzNameTeile(value) {
    const raw = String(value || '').trim();
    if (!raw) return { candidates: [], parts: [] };

    const normalized = datenschutzNormalisiereName(raw);
    const parts = normalized.split(' ').filter(Boolean);
    if (raw.length > 300 || parts.length > 16) {
      return { candidates: [], parts };
    }
    if (raw.includes(',')) {
      const [last, first] = raw.split(',', 2);
      return {
        candidates: [{
          firstname: datenschutzNormalisiereName(first),
          lastname: datenschutzNormalisiereName(last),
          reversed: false
        }],
        parts
      };
    }

    const candidates = [];
    for (let split = 1; split < parts.length; split++) {
      candidates.push({
        firstname: parts.slice(0, split).join(' '),
        lastname: parts.slice(split).join(' '),
        reversed: false
      });
      candidates.push({
        firstname: parts.slice(split).join(' '),
        lastname: parts.slice(0, split).join(' '),
        reversed: true
      });
    }
    return { candidates, parts };
  }

  function datenschutzLevenshtein(a, b) {
    const left = String(a || '');
    const right = String(b || '');
    if (left === right) return 0;
    if (!left.length) return right.length;
    if (!right.length) return left.length;
    let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let i = 1; i <= left.length; i++) {
      const current = [i];
      for (let j = 1; j <= right.length; j++) {
        current[j] = Math.min(
          current[j - 1] + 1,
          previous[j] + 1,
          previous[j - 1] + (left[i - 1] === right[j - 1] ? 0 : 1)
        );
      }
      previous = current;
    }
    return previous[right.length];
  }

  function datenschutzFuzzyToken(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length === 1 && b.startsWith(a)) return true;
    if (b.length === 1 && a.startsWith(b)) return true;
    const threshold = Math.max(a.length, b.length) >= 6 ? 2 : 1;
    return datenschutzLevenshtein(a, b) <= threshold;
  }

  function datenschutzVornameVergleich(athleteFirst, entryFirst) {
    const athlete = datenschutzNormalisiereName(athleteFirst).split(' ').filter(Boolean);
    const entry = datenschutzNormalisiereName(entryFirst).split(' ').filter(Boolean);
    if (!athlete.length || !entry.length) return { kind: 'none', reasons: ['Vorname fehlt'] };

    const exactTokens = athlete.length === entry.length &&
      athlete.every((token, index) => token === entry[index]);
    if (exactTokens) return { kind: 'exact', reasons: [] };

    const athleteFirstToken = athlete[0];
    const entryFirstToken = entry[0];
    if (!datenschutzFuzzyToken(athleteFirstToken, entryFirstToken)) {
      return { kind: 'none', reasons: ['Erster Vorname unterscheidet sich'] };
    }

    if (athlete.length === 1 && entry.length === 1 &&
        athleteFirstToken !== entryFirstToken) {
      return { kind: 'uncertain', reasons: ['Möglicher Tippfehler im Vornamen'] };
    }

    const shorter = athlete.length <= entry.length ? athlete : entry;
    const longer = athlete.length > entry.length ? athlete : entry;
    const shorterExtras = shorter.slice(1);
    const longerExtras = longer.slice(1);
    if (!shorterExtras.length || !longerExtras.length) {
      return { kind: 'possible', reasons: ['Fehlende oder abgekürzte zusätzliche Vornamen'] };
    }

    const overlap = shorterExtras.some(shortToken =>
      longerExtras.some(longToken => datenschutzFuzzyToken(shortToken, longToken))
    );
    return overlap
      ? { kind: 'possible', reasons: ['Abgekürzte oder fehlende zusätzliche Vornamen'] }
      : { kind: 'uncertain', reasons: ['Zusätzliche Vornamen sind nicht eindeutig zugeordnet'] };
  }

  function datenschutzNachnameVergleich(athleteLast, entryLast) {
    const athlete = datenschutzNormalisiereName(athleteLast).split(' ').filter(Boolean);
    const entry = datenschutzNormalisiereName(entryLast).split(' ').filter(Boolean);
    if (!athlete.length || !entry.length) return { kind: 'none', reasons: ['Nachname fehlt'] };
    if (athlete.join(' ') === entry.join(' ')) return { kind: 'exact', reasons: [] };
    if (athlete.join('') === entry.join('')) {
      return { kind: 'exact', reasons: [] };
    }

    const a = athlete.join('');
    const b = entry.join('');
    const threshold = Math.max(a.length, b.length) >= 7 ? 2 : 1;
    return datenschutzLevenshtein(a, b) <= threshold
      ? { kind: 'uncertain', reasons: ['Möglicher Tippfehler oder Namensvariante im Nachnamen'] }
      : { kind: 'none', reasons: ['Nachname unterscheidet sich'] };
  }

  function datenschutzVergleicheNamen(athleteName, privacyEntry) {
    const athlete = datenschutzNameTeile(athleteName);
    const entryFirst = datenschutzNormalisiereName(privacyEntry?.vorname);
    const entryLast = datenschutzNormalisiereName(privacyEntry?.nachname);
    if (!athlete.candidates.length || !entryFirst || !entryLast) {
      return { kind: 'none', reasons: ['Unvollständige Namensangabe'] };
    }

    const comparisons = athlete.candidates.map(candidate => {
      const first = datenschutzVornameVergleich(candidate.firstname, entryFirst);
      const last = datenschutzNachnameVergleich(candidate.lastname, entryLast);
      if (first.kind === 'none' || last.kind === 'none') {
        return { kind: 'none', reasons: [...first.reasons, ...last.reasons] };
      }
      if (first.kind === 'exact' && last.kind === 'exact') {
        return {
          kind: candidate.reversed ? 'possible' : 'exact',
          reasons: candidate.reversed ? ['Namensreihenfolge ist mehrdeutig'] : []
        };
      }
      return {
        kind: first.kind === 'uncertain' || last.kind === 'uncertain' ? 'uncertain' : 'possible',
        reasons: [...first.reasons, ...last.reasons].filter(Boolean)
      };
    });

    const rank = { exact: 0, possible: 1, uncertain: 2, none: 3 };
    comparisons.sort((a, b) => rank[a.kind] - rank[b.kind]);
    const best = comparisons[0];
    return best || { kind: 'none', reasons: ['Unvollständige Namensangabe'] };
  }

  function datenschutzFindeTreffer(athleteName, privacyList) {
    if (!Array.isArray(privacyList)) {
      throw new TypeError('Negativliste ist ungültig.');
    }
    return privacyList.map(entry => ({
      entry,
      match: datenschutzVergleicheNamen(athleteName, entry)
    })).filter(item => item.match.kind !== 'none');
  }

  function datenschutzBewerteTreffer(matches, channelFields, requiresPhoto) {
    if (!Array.isArray(matches) || !matches.length) {
      return { status: 'CLEAR', entry: null, nameBlocked: false, photoBlocked: false, reasons: [] };
    }

    const exact = matches.filter(item => item.match.kind === 'exact');
    const uncertain = matches.filter(item => item.match.kind !== 'exact');
    if (uncertain.length || !exact.length) {
      return {
        status: 'REVIEW_REQUIRED',
        entry: uncertain[0]?.entry || exact[0]?.entry || null,
        nameBlocked: true,
        photoBlocked: Boolean(requiresPhoto),
        reasons: [...new Set(
          uncertain.flatMap(item => item.match.reasons)
            .concat(['Mögliche Übereinstimmung erfordert redaktionelle Identitätsprüfung'])
        )]
      };
    }

    const blockedEntries = exact.filter(item =>
      item.entry[channelFields.name] === true ||
      (requiresPhoto && item.entry[channelFields.photo] === true)
    );
    const nameBlocked = blockedEntries.some(item => item.entry[channelFields.name] === true);
    const photoBlocked = Boolean(requiresPhoto) &&
      blockedEntries.some(item => item.entry[channelFields.photo] === true);
    const reasons = [];
    if (nameBlocked) reasons.push('Name gesperrt');
    if (photoBlocked) reasons.push('Foto gesperrt');
    return {
      status: nameBlocked || photoBlocked ? 'BLOCKED' : 'CLEAR',
      entry: blockedEntries[0]?.entry || exact[0].entry,
      nameBlocked,
      photoBlocked,
      reasons
    };
  }

  function datenschutzEntscheidungGilt(decision, listVersion, sourceHash, channel) {
    return Boolean(
      decision &&
      decision.list_version &&
      listVersion &&
      decision.list_version === listVersion &&
      decision.source_hash &&
      sourceHash &&
      decision.source_hash === sourceHash &&
      decision.channel &&
      channel &&
      decision.channel === channel &&
      ['identical', 'different', 'unresolved'].includes(decision.decision_type)
    );
  }

  function datenschutzIstRedaktionsberechtigt(role) {
    return ['redaktion', 'oea', 'datenschutz', 'admin'].includes(
      String(role || '').trim().toLowerCase()
    );
  }

  function datenschutzTechnischeSperre(listStatus) {
    if (listStatus?.available !== false) return null;
    return {
      status: 'BLOCKED',
      technicalBlock: true,
      allowed: false,
      reason: 'Negativliste nicht verfügbar'
    };
  }

  const api = {
    datenschutzNormalisiereName,
    datenschutzNameTeile,
    datenschutzLevenshtein,
    datenschutzVergleicheNamen,
    datenschutzFindeTreffer,
    datenschutzBewerteTreffer,
    datenschutzEntscheidungGilt,
    datenschutzIstRedaktionsberechtigt,
    datenschutzTechnischeSperre
  };

  root.DSMatching = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.DSMatching = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
