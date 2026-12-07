// ============================================================
// SLZB-Erfolge v3 - Broadcast-Studio
// ============================================================

function broadcastCompetitionOption(c) {
  const datum = [
    c.starts_on,
    c.ends_on &&
    c.ends_on !== c.starts_on
      ? c.ends_on
      : null
  ]
    .filter(Boolean)
    .join(' - ');

  return `
    <option value="${esc(c.id)}">
      ${esc(c.name)}
      ${datum ? ' ? ' + esc(datum) : ''}
    </option>
  `;
}


function broadcastAktuelleCompetition() {
  const select =
    document.getElementById(
      'broadcast-competition'
    );

  if (!select?.value) {
    return null;
  }

  return (
    window._competitionsVerwaltung || []
  ).find(item =>
    String(item.id) ===
    String(select.value)
  ) || null;
}


function broadcastPhaseCard(
  title,
  description,
  actions
) {
  return `
    <div
      class="card"
      style="padding:18px;height:100%">

      <h3 style="margin:0 0 6px">
        ${title}
      </h3>

      <p
        class="text-sm text-muted"
        style="margin-top:0">
        ${description}
      </p>

      <div
        style="display:grid;gap:8px;margin-top:14px">

        ${actions.map(action => {
          const value =
            typeof action === 'string'
              ? {
                  label: action,
                  enabled: false,
                  onclick: ''
                }
              : action;

          return `
            <button
              type="button"
              class="btn btn-outline"
              ${value.enabled
                ? ''
                : 'disabled'
              }
              ${value.onclick
                ? `onclick="${value.onclick}"`
                : ''
              }
              ${value.enabled
                ? ''
                : 'title="Wird schrittweise freigeschaltet"'
              }>
              ${value.label}
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}


function broadcastStudioAktualisieren() {
  const c =
    broadcastAktuelleCompetition();

  const summary =
    document.getElementById(
      'broadcast-summary'
    );

  if (!summary) {
    return;
  }

  if (!c) {
    summary.innerHTML = `
      <div class="alert alert-info">
        Bitte zuerst eine Veranstaltung ausw?hlen.
      </div>
    `;

    return;
  }

  const participants =
    c.participants || [];

  const results =
    c.results || [];

  const relays =
    results.filter(result =>
      result.result_type === 'relay'
    );

  const medals =
    results.filter(result =>
      ['Gold', 'Silber', 'Bronze']
        .includes(result.medal) ||
      [1, 2, 3]
        .includes(
          Number(result.placement)
        )
    );

  summary.innerHTML = `
    <div
      style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px">

      <div class="card" style="padding:12px">
        <div class="text-xs text-muted">
          Athleten
        </div>
        <strong>
          ${participants.length}
        </strong>
      </div>

      <div class="card" style="padding:12px">
        <div class="text-xs text-muted">
          Ergebnisse
        </div>
        <strong>
          ${results.length}
        </strong>
      </div>

      <div class="card" style="padding:12px">
        <div class="text-xs text-muted">
          Medaillen / Top 3
        </div>
        <strong>
          ${medals.length}
        </strong>
      </div>

      <div class="card" style="padding:12px">
        <div class="text-xs text-muted">
          Staffeln
        </div>
        <strong>
          ${relays.length}
        </strong>
      </div>
    </div>
  `;
}


function broadcastProfilNachId(
  competition,
  profileId
) {
  return (
    competition?.participants || []
  ).find(profile =>
    String(profile.id) ===
    String(profileId)
  ) || null;
}


function broadcastProfilErgebnisse(
  competition,
  profileId
) {
  return (
    competition?.results || []
  ).filter(result => {
    if (
      String(result.athlete_profile_id || '') ===
      String(profileId)
    ) {
      return true;
    }

    return (
      result.participants || []
    ).some(participant =>
      String(
        participant.athlete_profile_id ||
        participant.profile?.id ||
        ''
      ) === String(profileId)
    );
  });
}


function broadcastProfilOption(profile) {
  return `
    <option value="${esc(profile.id)}">
      ${esc(profile.name)}
      ${profile.sportart
        ? ' ? ' + esc(profile.sportart)
        : ''
      }
    </option>
  `;
}


function broadcastAthletVorstellenOeffnen() {
  const competition =
    broadcastAktuelleCompetition();

  if (!competition) {
    toast(
      'Bitte zuerst eine Veranstaltung ausw?hlen.',
      'warning'
    );
    return;
  }

  const participants =
    competition.participants || [];

  if (!participants.length) {
    toast(
      'F?r diese Veranstaltung sind keine Athletenprofile verkn?pft.',
      'warning'
    );
    return;
  }

  const overlay =
    document.createElement('div');

  overlay.className =
    'modal-overlay';

  const modal =
    document.createElement('div');

  modal.className =
    'modal modal-xl';

  modal.style.maxWidth =
    '920px';

  modal.style.maxHeight =
    '92vh';

  modal.style.display =
    'flex';

  modal.style.flexDirection =
    'column';

  modal.style.overflow =
    'hidden';

  modal.innerHTML = `
    <div class="modal-header">
      <div>
        <h3 style="margin:0">
          Athlet vorstellen
        </h3>

        <div class="text-sm text-muted">
          ${esc(competition.name)}
        </div>
      </div>

      <button
        type="button"
        class="btn btn-ghost btn-sm"
        onclick="this.closest('.modal-overlay').remove()">
        Schlie?en
      </button>
    </div>

    <div
      class="modal-body"
      style="overflow-y:auto;overscroll-behavior:contain;flex:1;min-height:0">

      <div
        style="display:grid;grid-template-columns:minmax(230px,320px) 1fr;gap:18px">

        <div>
          <label
            for="broadcast-athlete-select"
            style="font-weight:700">
            Athlet
          </label>

          <select
            id="broadcast-athlete-select"
            class="form-control"
            onchange="broadcastAthletVorschauAktualisieren()"
            style="margin-top:7px">

            ${participants
              .map(broadcastProfilOption)
              .join('')
            }
          </select>

          <label
            for="broadcast-athlete-format"
            style="display:block;font-weight:700;margin-top:16px">
            Ausgabeformat
          </label>

          <select
            id="broadcast-athlete-format"
            class="form-control"
            onchange="broadcastAthletVorschauAktualisieren()"
            style="margin-top:7px">

            <option value="events">
              SLZB-Bildschirm
            </option>

            <option value="social">
              Instagram 4:5
            </option>

            <option value="story">
              Story / Reel 9:16
            </option>
          </select>

          <div
            class="alert alert-info"
            style="margin-top:16px">

            Vor der tats?chlichen Ausgabe wird der aktuelle
            Datenschutzstatus f?r das gew?hlte Medium gepr?ft.

          </div>
        </div>

        <div
          id="broadcast-athlete-preview">
        </div>
      </div>
    </div>

    <div class="modal-footer">
      <button
        type="button"
        class="btn btn-ghost"
        onclick="this.closest('.modal-overlay').remove()">
        Abbrechen
      </button>

      <button
        type="button"
        class="btn btn-primary"
        onclick="broadcastAthletAusgabeErzeugen()">
        Ausgabe vorbereiten
      </button>
    </div>
  `;

  overlay.appendChild(modal);

  if (
    typeof schutzeModalVorAussenklick ===
    'function'
  ) {
    schutzeModalVorAussenklick(
      overlay,
      modal
    );
  }

  document.body.appendChild(overlay);

  const previousOverflow =
    document.body.style.overflow;

  document.body.style.overflow =
    'hidden';

  const observer =
    new MutationObserver(() => {
      if (
        !document.body.contains(overlay)
      ) {
        document.body.style.overflow =
          previousOverflow;

        observer.disconnect();
      }
    });

  observer.observe(
    document.body,
    {
      childList: true,
      subtree: true
    }
  );

  broadcastAthletVorschauAktualisieren();
}


function broadcastAthletAuswahl() {
  const competition =
    broadcastAktuelleCompetition();

  const profileId =
    document.getElementById(
      'broadcast-athlete-select'
    )?.value;

  if (
    !competition ||
    !profileId
  ) {
    return null;
  }

  const profile =
    broadcastProfilNachId(
      competition,
      profileId
    );

  if (!profile) {
    return null;
  }

  return {
    competition,
    profile,
    results:
      broadcastProfilErgebnisse(
        competition,
        profileId
      )
  };
}


function broadcastAthletVorschauAktualisieren() {
  const selection =
    broadcastAthletAuswahl();

  const target =
    document.getElementById(
      'broadcast-athlete-preview'
    );

  if (
    !selection ||
    !target
  ) {
    return;
  }

  const {
    competition,
    profile,
    results
  } = selection;

  const disciplines = [
    ...new Set(
      results
        .map(result =>
          result.discipline
        )
        .filter(Boolean)
    )
  ];

  const imageHtml =
    profile.bild_url
      ? `
          <img
            src="${esc(profile.bild_url)}"
            alt=""
            style="width:100%;height:100%;object-fit:cover;object-position:center 20%">
        `
      : `
          <div
            style="height:100%;display:flex;align-items:center;justify-content:center;font-size:4rem;background:#0b2442">
            \u{1F3C3}
          </div>
        `;

  target.innerHTML = `
    <div
      style="position:relative;min-height:460px;border-radius:14px;overflow:hidden;background:#020b18;color:#fff">

      <div
        style="position:absolute;inset:0">
        ${imageHtml}
      </div>

      <div
        style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(2,11,24,.97) 0%,rgba(2,11,24,.72) 42%,rgba(2,11,24,.08) 78%)">
      </div>

      <div
        style="position:absolute;left:28px;right:28px;bottom:28px">

        <div
          style="display:inline-block;background:#dfb84d;color:#03152d;padding:6px 12px;font-weight:900;text-transform:uppercase;letter-spacing:.08em">
          Athlet im Fokus
        </div>

        <h2
          style="font-size:clamp(2rem,4vw,3.8rem);line-height:.95;text-transform:uppercase;margin:15px 0 10px;color:#fff">
          ${esc(profile.name)}
        </h2>

        <div
          style="font-weight:700;color:#d9edf9">
          ${esc(
            [
              profile.sportart,
              profile.klasse,
              profile.kader
            ]
              .filter(Boolean)
              .join(' ? ')
          )}
        </div>

        <div
          style="margin-top:14px;color:#fff">
          <strong>
            ${esc(competition.name)}
          </strong>
        </div>

        ${disciplines.length
          ? `
            <div style="margin-top:14px">
              ${disciplines
                .slice(0, 6)
                .map(item => `
                  <span
                    style="display:inline-block;background:#063a72cc;border-left:3px solid #78d5ff;padding:5px 9px;margin:3px;font-size:.85rem">
                    ${esc(item)}
                  </span>
                `)
                .join('')
              }
            </div>
          `
          : `
            <div
              style="margin-top:14px;color:#bad5e7">
              Noch keine Disziplinen oder Ergebnisse hinterlegt.
            </div>
          `
        }
      </div>
    </div>
  `;
}


async function broadcastAthletAusgabeErzeugen() {
  const selection =
    broadcastAthletAuswahl();

  if (!selection) {
    toast(
      'Athletenprofil konnte nicht geladen werden.',
      'warning'
    );
    return;
  }

  const format =
    document.getElementById(
      'broadcast-athlete-format'
    )?.value || 'events';

  const channel =
    format === 'events'
      ? 'events'
      : 'social';

  if (
    typeof zeigeDatenschutzAusgabeSperre !==
    'function'
  ) {
    toast(
      'Datenschutzpr?fung nicht verf?gbar. Ausgabe abgebrochen.',
      'danger'
    );
    return;
  }

  const allowed =
    await zeigeDatenschutzAusgabeSperre(
      [selection.profile.name],
      channel,
      {
        requiresPhoto:
          Boolean(
            selection.profile.bild_url
          )
      }
    );

  if (!allowed) {
    return;
  }

  const params =
    new URLSearchParams({
      mode: 'athlete',
      athleteId:
        selection.profile.id,
      competitionId:
        selection.competition.id,
      format
    });

  window.open(
    'sports-broadcast.html?' +
      params.toString(),
    '_blank',
    'noopener'
  );
}


async function renderBroadcastStudio() {
  /*
   * Wettbewerbsliste wiederverwenden.
   */
  if (
    typeof ladeCompetitionVerwaltung ===
    'function'
  ) {
    await ladeCompetitionVerwaltung();
  }

  const competitions =
    window._competitionsVerwaltung || [];

  const options =
    competitions
      .map(broadcastCompetitionOption)
      .join('');

  setTimeout(
    broadcastStudioAktualisieren,
    0
  );

  return `
    <div class="page">

      <div class="page-header">
        <div>
          <h1 style="margin-bottom:4px">
            Broadcast-Studio
          </h1>

          <p class="text-muted">
            Ausgaben rund um eine Veranstaltung
            vorbereiten, live darstellen und
            anschlie?end zusammenfassen.
          </p>
        </div>

        <a
          class="btn btn-outline"
          href="sports-broadcast.html"
          target="_blank"
          rel="noopener">
          Broadcast-Player ?ffnen
        </a>
      </div>

      <div
        class="card"
        style="padding:18px;margin-bottom:16px">

        <label
          for="broadcast-competition"
          style="font-weight:700">
          Veranstaltung
        </label>

        <select
          id="broadcast-competition"
          class="form-control"
          onchange="broadcastStudioAktualisieren()"
          style="margin-top:7px">

          <option value="">
            Veranstaltung ausw?hlen ...
          </option>

          ${options}
        </select>

        <div
          id="broadcast-summary"
          style="margin-top:14px">
        </div>
      </div>

      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px">

        ${broadcastPhaseCard(
          'Vor der Veranstaltung',
          'Teilnehmer, Starts und Veranstaltung ank?ndigen.',
          [
            'Veranstaltungsvorschau',
            'Team vorstellen',
            {
              label: 'Athlet vorstellen',
              enabled: true,
              onclick:
                'broadcastAthletVorstellenOeffnen()'
            },
            'Starts & Strecken',
            'Countdown'
          ]
        )}

        ${broadcastPhaseCard(
          'Live / w?hrenddessen',
          'Aktuelle Entwicklungen aus der Veranstaltung darstellen.',
          [
            'Tagesprogramm',
            'Aktuelle Ergebnisse',
            'Finals',
            'Medaillen',
            'Staffeln'
          ]
        )}

        ${broadcastPhaseCard(
          'Nach der Veranstaltung',
          'Ergebnisse und Teamleistung zusammenfassen.',
          [
            'Gesamt-R?ckblick',
            'Athleten-R?ckblick',
            'Team-Ergebnisse',
            'Medaillenspiegel',
            'Staffel-R?ckblick'
          ]
        )}
      </div>

      <div
        class="alert alert-info"
        style="margin-top:16px">

        In der n?chsten Ausbaustufe wird nach Auswahl
        eines Inhalts das Zielmedium bestimmt:
        Instagram, Story/Reel, SLZB-Bildschirm,
        Print oder Web.

      </div>
    </div>
  `;
}
