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

        ${actions.map(action => `
          <button
            type="button"
            class="btn btn-outline"
            disabled
            title="Wird im n?chsten Schritt freigeschaltet">
            ${action}
          </button>
        `).join('')}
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
            'Athlet vorstellen',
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
