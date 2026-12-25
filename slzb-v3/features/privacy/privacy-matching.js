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
    if (!raw) return { firstname: '', lastname: '', parts: [] };

    let firstname = '';
    let lastname = '';
    if (raw.includes(',')) {
      const [last, first] = raw.split(',', 2);
      lastname = datenschutzNormalisiereName(last);
      firstname = datenschutzNormalisiereName(first);
    } else {
      const parts = datenschutzNormalisiereName(raw).split(' ').filter(Boolean);
      if (parts.length < 2) return { firstname: '', lastname: '', parts };
      lastname = parts.pop();
      firstname = parts.join(' ');
    }

    return {
      firstname,
      lastname,
      parts: datenschutzNormalisiereName(raw).split(' ').filter(Boolean)
    };
  }

  function datenschutzLevenshtein(a, b) {
    const left = String(a || '');
    const right = String(b || '');
    if (left === right) return 0;
    if (!left.length) return right.length;
    if (!right.length) return left.length;
    let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let i = 1; i <= left.length; i++) {
      let current = [i];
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

    if (JSON.stringify(athlete) === JSON.stringify(entry)) {
      return { kind: 'exact', reasons: [] };
    }

    const shorter = athlete.length <= entry.length ? athlete : entry;
    const longer = athlete.length > entry.length ? athlete : entry;
    const firstMatch = datenschutzFuzzyToken(shorter[0], longer[0]);
    if (!firstMatch) {
      return { kind: 'none', reasons: ['Erster Vorname unterscheidet sich'] };
    }

    if (shorter.length === 1 && longer.length === 1 &&
        shorter[0] !== longer[0]) {
      return { kind: 'uncertain', reasons: ['Möglicher Tippfehler im Vornamen'] };
    }

    const shorterExtras = shorter.slice(1);
    const longerExtras = longer.slice(1);
    if (shorterExtras.length === 0 || longerExtras.length === 0) {
      return { kind: 'possible', reasons: ['Fehlende oder abgekürzte zusätzliche Vornamen'] };
    }

    const overlap =
      shorterExtras.some(shortToken =>
        longerExtras.some(longToken =>
          datenschutzFuzzyToken(shortToken, longToken)
        )
      );
    if (overlap) {
      return { kind: 'possible', reasons: ['Abgekürzte oder fehlende zusätzliche Vornamen'] };
    }
    return { kind: 'uncertain', reasons: ['Zusätzliche Vornamen sind nicht eindeutig zugeordnet'] };
  }

  function datenschutzNachnameVergleich(athleteLast, entryLast) {
    const athlete = datenschutzNormalisiereName(athleteLast).split(' ').filter(Boolean);
    const entry = datenschutzNormalisiereName(entryLast).split(' ').filter(Boolean);
    if (!athlete.length || !entry.length) return { kind: 'none', reasons: ['Nachname fehlt'] };
    if (athlete.join(' ') === entry.join(' ')) return { kind: 'exact', reasons: [] };

    const athleteCompact = athlete.join('');
    const entryCompact = entry.join('');
    if (athleteCompact === entryCompact) return { kind: 'possible', reasons: ['Zusammengesetzter Nachname anders getrennt'] };

    const a = athlete.join('');
    const b = entry.join('');
    const threshold = Math.max(a.length, b.length) >= 7 ? 2 : 1;
    if (datenschutzLevenshtein(a, b) <= threshold) {
      return { kind: 'uncertain', reasons: ['Möglicher Tippfehler oder Namensvariante im Nachnamen'] };
    }
    return { kind: 'none', reasons: ['Nachname unterscheidet sich'] };
  }

  function datenschutzVergleicheNamen(athleteName, privacyEntry) {
    const athlete = datenschutzNameTeile(athleteName);
    const entryFirst = datenschutzNormalisiereName(privacyEntry?.vorname);
    const entryLast = datenschutzNormalisiereName(privacyEntry?.nachname);
    if (!athlete.firstname || !athlete.lastname || !entryFirst || !entryLast) {
      return { kind: 'none', reasons: ['Unvollständige Namensangabe'] };
    }

    const first = datenschutzVornameVergleich(athlete.firstname, entryFirst);
    if (first.kind === 'none') return first;

    const last = datenschutzNachnameVergleich(athlete.lastname, entryLast);
    if (last.kind === 'none') return last;

    if (first.kind === 'exact' && last.kind === 'exact') {
      return { kind: 'exact', reasons: [] };
    }
    if (first.kind === 'uncertain' || last.kind === 'uncertain') {
      return { kind: 'uncertain', reasons: [...first.reasons, ...last.reasons].filter(Boolean) };
    }
    return { kind: 'possible', reasons: [...first.reasons, ...last.reasons].filter(Boolean) };
  }

  function datenschutzFindeTreffer(athleteName, privacyList) {
    const matches = (Array.isArray(privacyList) ? privacyList : []).map(entry => ({
      entry,
      match: datenschutzVergleicheNamen(athleteName, entry)
    })).filter(item => item.match.kind !== 'none');
    return matches;
  }

  function datenschutzBewerteTreffer(matches, channelFields, requiresPhoto) {
    if (!Array.isArray(matches) || !matches.length) {
      return { status: 'CLEAR', entry: null, nameBlocked: false, photoBlocked: false, reasons: [] };
    }

    const exact =
      matches.filter(item => item.match.kind === 'exact');
    const uncertain =
      matches.filter(item => item.match.kind !== 'exact');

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

    const entry =
      exact.find(item =>
        item.entry[channelFields.name] === true ||
        (requiresPhoto && item.entry[channelFields.photo] === true)
      )?.entry || exact[0].entry;
    const nameBlocked = entry[channelFields.name] === true;
    const photoBlocked =
      Boolean(requiresPhoto) &&
      entry[channelFields.photo] === true;
    const reasons = [];
    if (nameBlocked) reasons.push(`Name gesperrt`);
    if (photoBlocked) reasons.push(`Foto gesperrt`);
    return {
      status: nameBlocked || photoBlocked ? 'BLOCKED' : 'CLEAR',
      entry,
      nameBlocked,
      photoBlocked,
      reasons
    };
  }

  function datenschutzEntscheidungGilt(decision, listVersion, sourceHash) {
    if (!decision) return false;
    if (decision.list_version && listVersion && decision.list_version !== listVersion) return false;
    if (decision.source_hash && sourceHash && decision.source_hash !== sourceHash) return false;
    return ['identical', 'different', 'unresolved'].includes(decision.decision_type);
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
      reason: listStatus.error || 'Negativliste nicht verfügbar'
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
