// ============================================================
// SLZB-Erfolge v4 - LENEX-3.0-Parser
// Stufe 2: fachliche Vorschau, keine Speicherung
// ============================================================

function lenexAttr(node, name) {
  return node?.getAttribute(name) || '';
}


function lenexNodes(parent, selector) {
  return parent
    ? [...parent.querySelectorAll(selector)]
    : [];
}


function lenexFormatCourse(course) {
  const values = {
    SCM: '25-m-Bahn',
    LCM: '50-m-Bahn',
    SCY: '25-Yards-Bahn'
  };

  return values[course] || course || '';
}


function lenexRoundLabel(round) {
  const values = {
    PRE: 'Vorlauf',
    FIN: 'Finale',
    TIM: 'Zeitlauf',
    SEM: 'Halbfinale'
  };

  return values[round] || round || '';
}


function lenexStrokeLabel(stroke) {
  const values = {
    FREE: 'Freistil',
    BACK: 'R\u00fccken',
    BREAST: 'Brust',
    FLY: 'Schmetterling',
    MEDLEY: 'Lagen'
  };

  return values[stroke] || stroke || '';
}


function lenexResultStatus(status) {
  return String(status || '').trim() || 'OK';
}


function lenexBuildMap(nodes, attributeName) {
  return new Map(
    nodes
      .map(node => [
        lenexAttr(node, attributeName),
        node
      ])
      .filter(item => item[0])
  );
}


function lenexParse(xml) {
  const root = xml?.documentElement;

  if (
    !root ||
    String(root.tagName || '').toUpperCase() !== 'LENEX'
  ) {
    throw new Error(
      'Das Dokument ist keine LENEX-Datei.'
    );
  }

  const meet =
    xml.querySelector('MEET');

  if (!meet) {
    throw new Error(
      'In der LENEX-Datei wurde kein MEET gefunden.'
    );
  }

  const sessions =
    [...xml.querySelectorAll('SESSION')];

  const events =
    [...xml.querySelectorAll('EVENT')];

  const athletes =
    [...xml.querySelectorAll('ATHLETE')];

  const clubs =
    [...xml.querySelectorAll('CLUB')];

  const results =
    [...xml.querySelectorAll('RESULT')];

  const rankings =
    [...xml.querySelectorAll('RANKING')];

  const relayPositions =
    [...xml.querySelectorAll('RELAYPOSITION')];

  const splits =
    [...xml.querySelectorAll('SPLIT')];

  const eventById =
    lenexBuildMap(events, 'eventid');

  const athleteById =
    lenexBuildMap(athletes, 'athleteid');

  const rankingByResultId =
    lenexBuildMap(rankings, 'resultid');

  const sessionByEventId = new Map();

  for (const session of sessions) {
    for (
      const event of
      session.querySelectorAll(':scope > EVENTS > EVENT')
    ) {
      const eventId =
        lenexAttr(event, 'eventid');

      if (eventId) {
        sessionByEventId.set(
          eventId,
          session
        );
      }
    }
  }

  const clubByAthleteId = new Map();

  for (const club of clubs) {
    for (
      const athlete of
      club.querySelectorAll(
        ':scope > ATHLETES > ATHLETE'
      )
    ) {
      const athleteId =
        lenexAttr(athlete, 'athleteid');

      if (athleteId) {
        clubByAthleteId.set(
          athleteId,
          club
        );
      }
    }
  }

  const statusCounts = new Map();

  for (const result of results) {
    const status =
      lenexResultStatus(
        lenexAttr(result, 'status')
      );

    statusCounts.set(
      status,
      (statusCounts.get(status) || 0) + 1
    );
  }

  const individualResults = [];
  const relayResults = [];

  for (const result of results) {
    const eventId =
      lenexAttr(result, 'eventid');

    const event =
      eventById.get(eventId) || null;

    const style =
      event?.querySelector(
        ':scope > SWIMSTYLE'
      ) || null;

    const session =
      sessionByEventId.get(eventId) || null;

    const ranking =
      rankingByResultId.get(
        lenexAttr(result, 'resultid')
      ) || null;

    const athlete =
      result.closest('ATHLETE');

    const relay =
      result.closest('RELAY');

    const base = {
      resultId:
        lenexAttr(result, 'resultid'),

      eventId,

      eventNumber:
        lenexAttr(event, 'number'),

      eventDate:
        lenexAttr(session, 'date'),

      round:
        lenexAttr(event, 'round'),

      roundLabel:
        lenexRoundLabel(
          lenexAttr(event, 'round')
        ),

      gender:
        lenexAttr(event, 'gender'),

      distance:
        lenexAttr(style, 'distance'),

      stroke:
        lenexAttr(style, 'stroke'),

      strokeLabel:
        lenexStrokeLabel(
          lenexAttr(style, 'stroke')
        ),

      relayCount:
        Number(
          lenexAttr(style, 'relaycount') || 1
        ),

      discipline:
        lenexAttr(style, 'name') ||
        [
          lenexAttr(style, 'distance'),
          lenexStrokeLabel(
            lenexAttr(style, 'stroke')
          )
        ]
          .filter(Boolean)
          .join(' m '),

      swimTime:
        lenexAttr(result, 'swimtime'),

      status:
        lenexResultStatus(
          lenexAttr(result, 'status')
        ),

      place:
        Number(
          lenexAttr(ranking, 'place') || 0
        ) || null,

      points:
        Number(
          lenexAttr(result, 'points') || 0
        ) || null,

      splits:
        [...result.querySelectorAll(
          ':scope > SPLITS > SPLIT'
        )].map(split => ({
          distance:
            Number(
              lenexAttr(split, 'distance') || 0
            ) || null,

          swimTime:
            lenexAttr(split, 'swimtime')
        }))
    };

    if (athlete) {
      const athleteId =
        lenexAttr(athlete, 'athleteid');

      const club =
        clubByAthleteId.get(athleteId) || null;

      individualResults.push({
        ...base,

        resultType: 'individual',

        athlete: {
          athleteId,

          firstname:
            lenexAttr(athlete, 'firstname'),

          lastname:
            lenexAttr(athlete, 'lastname'),

          birthdate:
            lenexAttr(athlete, 'birthdate'),

          license:
            lenexAttr(athlete, 'license'),

          gender:
            lenexAttr(athlete, 'gender'),

          nation:
            lenexAttr(athlete, 'nation'),

          clubName:
            lenexAttr(club, 'name'),

          clubCode:
            lenexAttr(club, 'code')
        }
      });

      continue;
    }

    if (relay) {
      const positions =
        [...result.querySelectorAll(
          ':scope > RELAYPOSITIONS > RELAYPOSITION'
        )]
          .sort((a, b) =>
            Number(lenexAttr(a, 'number')) -
            Number(lenexAttr(b, 'number'))
          )
          .map(position => {
            const athleteId =
              lenexAttr(position, 'athleteid');

            const relayAthlete =
              athleteById.get(athleteId) || null;

            return {
              position:
                Number(
                  lenexAttr(position, 'number') || 0
                ) || null,

              athleteId,

              firstname:
                lenexAttr(
                  relayAthlete,
                  'firstname'
                ),

              lastname:
                lenexAttr(
                  relayAthlete,
                  'lastname'
                ),

              birthdate:
                lenexAttr(
                  relayAthlete,
                  'birthdate'
                )
            };
          });

      relayResults.push({
        ...base,

        resultType: 'relay',

        relay: {
          name:
            lenexAttr(relay, 'name'),

          number:
            lenexAttr(relay, 'number'),

          gender:
            lenexAttr(relay, 'gender'),

          participants: positions
        }
      });
    }
  }

  return {
    version:
      lenexAttr(root, 'version'),

    meet: {
      name:
        lenexAttr(meet, 'name'),

      city:
        lenexAttr(meet, 'city'),

      course:
        lenexAttr(meet, 'course'),

      courseLabel:
        lenexFormatCourse(
          lenexAttr(meet, 'course')
        ),

      nation:
        lenexAttr(meet, 'nation'),

      organizer:
        lenexAttr(meet, 'organizer'),

      hostclub:
        lenexAttr(meet, 'hostclub'),

      timing:
        lenexAttr(meet, 'timing'),

      startsOn:
        sessions
          .map(session =>
            lenexAttr(session, 'date')
          )
          .filter(Boolean)
          .sort()[0] || '',

      endsOn:
        sessions
          .map(session =>
            lenexAttr(session, 'date')
          )
          .filter(Boolean)
          .sort()
          .slice(-1)[0] || ''
    },

    statistics: {
      clubs: clubs.length,
      athletes: athletes.length,
      events: events.length,
      results: results.length,
      individualResults:
        individualResults.length,
      relayResults:
        relayResults.length,
      relayPositions:
        relayPositions.length,
      rankings: rankings.length,
      splits: splits.length,
      statuses:
        [...statusCounts.entries()]
          .map(([status, count]) => ({
            status,
            count
          }))
          .sort((a, b) =>
            b.count - a.count
          )
    },

    individualResults,
    relayResults
  };
}
