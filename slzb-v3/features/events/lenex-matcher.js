// ============================================================
// SLZB-Erfolge v4 - LENEX-Profilmatching
// Nur Vorschau, keine Speicherung
// ============================================================

function lenexNormalizeName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\u00df/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}


function lenexProfileNames(profile) {
  const values = new Set();

  const add = value => {
    const normalized =
      lenexNormalizeName(value);

    if (normalized) {
      values.add(normalized);
    }
  };

  add(profile.name);

  add(
    [
      profile.vorname,
      profile.nachname
    ]
      .filter(Boolean)
      .join(' ')
  );

  add(
    [
      profile.nachname,
      profile.vorname
    ]
      .filter(Boolean)
      .join(' ')
  );

  for (
    const alias of
    Array.isArray(profile.name_aliases)
      ? profile.name_aliases
      : []
  ) {
    add(alias);
  }

  return values;
}


function lenexAthleteNames(athlete) {
  const values = new Set();

  const add = value => {
    const normalized =
      lenexNormalizeName(value);

    if (normalized) {
      values.add(normalized);
    }
  };

  add(
    [
      athlete.firstname,
      athlete.lastname
    ]
      .filter(Boolean)
      .join(' ')
  );

  add(
    [
      athlete.lastname,
      athlete.firstname
    ]
      .filter(Boolean)
      .join(' ')
  );

  return values;
}


function lenexBirthYear(birthdate) {
  const match =
    String(birthdate || '')
      .match(/^(\d{4})/);

  return match
    ? Number(match[1])
    : null;
}


function lenexExternalId(profile) {
  const ids =
    profile?.external_ids &&
    typeof profile.external_ids === 'object'
      ? profile.external_ids
      : {};

  return String(
    ids.lenex_athlete_id ||
    ids.lenexAthleteId ||
    ids.lenex ||
    ''
  );
}


function lenexPartialNameMatch(
  athlete,
  profile
) {
  const athleteFirst =
    lenexNormalizeName(
      athlete?.firstname
    )
      .split(' ')
      .filter(Boolean);

  const athleteLast =
    lenexNormalizeName(
      athlete?.lastname
    );

  const profileFirst =
    lenexNormalizeName(
      profile?.vorname
    )
      .split(' ')
      .filter(Boolean);

  const profileLast =
    lenexNormalizeName(
      profile?.nachname
    );

  if (
    !athleteFirst.length ||
    !profileFirst.length ||
    !athleteLast ||
    !profileLast
  ) {
    return false;
  }

  /*
   * Nachname muss vollst?ndig ?bereinstimmen.
   * Beim Vornamen muss der erste Vorname identisch sein.
   *
   * Beispiel:
   * Mia Junga <-> Mia Marie Junga
   */
  return (
    athleteLast === profileLast &&
    athleteFirst[0] === profileFirst[0]
  );
}


function lenexMatchOneAthlete(athlete, profiles) {
  const athleteId =
    String(athlete.athleteId || '');

  const athleteNames =
    lenexAthleteNames(athlete);

  const athleteYear =
    lenexBirthYear(athlete.birthdate);

  const candidates = [];

  for (const profile of profiles) {
    const profileNames =
      lenexProfileNames(profile);

    const exactName =
      [...athleteNames].some(name =>
        profileNames.has(name)
      );

    const externalMatch =
      athleteId &&
      lenexExternalId(profile) === athleteId;

    const partialName =
      !exactName &&
      lenexPartialNameMatch(
        athlete,
        profile
      );

    const yearMatch =
      athleteYear &&
      profile.birth_year &&
      Number(profile.birth_year) ===
        Number(athleteYear);

    let score = 0;
    const reasons = [];

    const nameMatch =
      exactName || partialName;

    const clubMatch =
      athlete.clubName &&
      profile.club &&
      lenexNormalizeName(athlete.clubName) ===
        lenexNormalizeName(profile.club);

    /*
     * Ein Kandidat darf nur durch eine bereits bekannte
     * LENEX-ID oder eine Namens?bereinstimmung entstehen.
     *
     * Geburtsjahr und Verein sind ausschlie?lich
     * Verst?rkungsmerkmale.
     */
    const isCandidate =
      externalMatch || nameMatch;

    if (!isCandidate) {
      continue;
    }

    if (externalMatch) {
      score += 100;
      reasons.push('LENEX-ID');
    }

    if (exactName) {
      score += 50;
      reasons.push('Name');
    }

    if (partialName) {
      score += 25;
      reasons.push('Vorname + Nachname');
    }

    if (yearMatch) {
      score += 30;
      reasons.push('Geburtsjahr');
    }

    if (clubMatch) {
      score += 10;
      reasons.push('Verein');
    }

    if (score > 0) {
      candidates.push({
        profile,
        score,
        reasons,
        externalMatch,
        exactName,
        partialName,
        yearMatch
      });
    }
  }

  candidates.sort((a, b) =>
    b.score - a.score
  );

  const best =
    candidates[0] || null;

  const second =
    candidates[1] || null;

  let status = 'none';

  if (
    best?.externalMatch
  ) {
    status = 'secure';

  } else if (
    best?.exactName &&
    best?.yearMatch &&
    (
      !second ||
      best.score > second.score
    )
  ) {
    status = 'secure';

  } else if (
    best?.exactName &&
    (
      !second ||
      best.score > second.score
    )
  ) {
    status = 'probable';

  } else if (
    best?.partialName &&
    (
      !second ||
      best.score > second.score
    )
  ) {
    status = 'possible';

  } else if (best) {
    status = 'possible';
  }

  return {
    athlete,
    status,
    best,
    candidates
  };
}


async function lenexLoadSwimmingProfiles() {
  const { data, error } =
    await Backend.client
      .from('athleten_profile')
      .select(
        'id,name,vorname,nachname,sportart,' +
        'birth_year,club,external_ids,' +
        'name_aliases,aktiv'
      )
      .eq('aktiv', true)
      .ilike('sportart', 'Schwimmen')
      .order('name');

  if (error) {
    throw new Error(
      'Schwimmprofile konnten nicht geladen werden: ' +
      error.message
    );
  }

  return data || [];
}


function lenexUniqueAthletes(lenex) {
  const byId = new Map();

  for (
    const result of
    lenex.individualResults || []
  ) {
    const athlete =
      result.athlete;

    if (
      athlete?.athleteId &&
      !byId.has(athlete.athleteId)
    ) {
      byId.set(
        athlete.athleteId,
        athlete
      );
    }
  }

  for (
    const result of
    lenex.relayResults || []
  ) {
    for (
      const participant of
      result.relay?.participants || []
    ) {
      if (
        participant?.athleteId &&
        !byId.has(participant.athleteId)
      ) {
        byId.set(
          participant.athleteId,
          participant
        );
      }
    }
  }

  return [...byId.values()];
}


async function lenexMatchProfiles(lenex) {
  const profiles =
    await lenexLoadSwimmingProfiles();

  const athletes =
    lenexUniqueAthletes(lenex);

  const matches =
    athletes.map(athlete =>
      lenexMatchOneAthlete(
        athlete,
        profiles
      )
    );

  const matchByAthleteId = new Map(
    matches.map(match => [
      match.athlete.athleteId,
      match
    ])
  );

  const relevantIndividualResults =
    (lenex.individualResults || [])
      .filter(result => {
        const match =
          matchByAthleteId.get(
            result.athlete?.athleteId
          );

        return [
          'secure',
          'probable'
        ].includes(match?.status);
      });

  const relevantRelayResults =
    (lenex.relayResults || [])
      .filter(result =>
        (result.relay?.participants || [])
          .some(participant => {
            const match =
              matchByAthleteId.get(
                participant.athleteId
              );

            return [
              'secure',
              'probable'
            ].includes(match?.status);
          })
      );

  const counts = {
    secure:
      matches.filter(
        item => item.status === 'secure'
      ).length,

    probable:
      matches.filter(
        item => item.status === 'probable'
      ).length,

    possible:
      matches.filter(
        item => item.status === 'possible'
      ).length,

    none:
      matches.filter(
        item => item.status === 'none'
      ).length
  };

  return {
    profiles,
    athletes,
    matches,
    matchByAthleteId,
    counts,
    relevantIndividualResults,
    relevantRelayResults
  };
}
