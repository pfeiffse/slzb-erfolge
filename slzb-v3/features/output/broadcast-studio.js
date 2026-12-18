// ============================================================
// SLZB-Erfolge v3 - Broadcast-Studio
// ============================================================

function broadcastCompetitionOption(c, selectedId = '') {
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
    <option value="${esc(c.id)}" ${String(c.id) === String(selectedId) ? 'selected' : ''}>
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

function broadcastPodiumOeffnen() {
  const competition = broadcastAktuelleCompetition();
  if (!competition) {
    toast('Bitte zuerst eine Veranstaltung auswählen.', 'warning');
    return;
  }
  openPodiumOutput(competition.id);
}

function broadcastSportsStoryOeffnen(storyType) {
  const competition = broadcastAktuelleCompetition();
  if (!competition) {
    toast('Bitte zuerst eine Veranstaltung auswählen.', 'warning');
    return;
  }
  const context = {};
  if (APP.resultId && String(APP.resultPrefill?.id || '') === String(APP.resultId)) {
    context.resultId = APP.resultId;
  }
  if (APP.athleteProfileId) {
    context.profileId = APP.athleteProfileId;
  }
  openSportsStoryOutput(competition.id, storyType, context);
}

function broadcastMeldungsKonflikte(meldung) {
  if (meldung?.meldungsart === 'Sammelmeldung') return [];
  const result = meldung?.achievementResults?.[0];
  if (!result) return [];
  const conflicts = [];
  if (meldung.disziplin && result.discipline &&
      String(meldung.disziplin).trim() !== String(result.discipline).trim()) {
    conflicts.push('Disziplin');
  }
  if (meldung.platzierung && result.placement &&
      Number(meldung.platzierung) !== Number(result.placement)) {
    conflicts.push('Platzierung');
  }
  if (meldung.ergebnisText && result.result_text &&
      String(meldung.ergebnisText).trim() !== String(result.result_text).trim()) {
    conflicts.push('Leistung');
  }
  return conflicts;
}

function broadcastMeldungFormatAktualisieren() {
  const meldungId = document.getElementById('broadcast-achievement')?.value;
  const meldung = (window._broadcastMeldungen || [])
    .find(item => String(item.id) === String(meldungId));
  const status = document.getElementById('broadcast-achievement-status');
  const output = document.getElementById('broadcast-achievement-output');
  if (!status || !output) return;

  if (!meldung) {
    status.innerHTML = '<div class="alert alert-info">Bitte eine Meldung auswählen.</div>';
    output.querySelectorAll('button').forEach(button => { button.disabled = true; });
    return;
  }
  const approved = ['Freigegeben', 'Veröffentlicht'].includes(meldung.status);
  const conflicts = broadcastMeldungsKonflikte(meldung);
  const linkedResults = meldung.achievementResults || [];
  status.innerHTML = `
    <div class="alert ${approved ? 'alert-info' : 'alert-warning'}">
      <strong>${esc(meldung.status || 'Status unbekannt')}</strong>
      · ${linkedResults.length} verknüpftes Ergebnis${linkedResults.length === 1 ? '' : 'se'}
      ${linkedResults.length ? `<div class="text-sm" style="margin-top:5px">${linkedResults.map((result, index) =>
        `${index + 1}. ${esc([result.discipline, result.placement ? `${result.placement}. Platz` : '', result.result_text].filter(Boolean).join(' · ') || 'Ergebnis')}`
      ).join('<br>')}</div>` : ''}
      ${conflicts.length ? `<div style="margin-top:6px"><strong>Abweichung zu kanonischen Ergebnisdaten:</strong> ${conflicts.map(esc).join(', ')}. Bitte vor der Ausgabe redaktionell prüfen.</div>` : ''}
      ${!approved ? '<div style="margin-top:6px">Ausgaben sind erst nach redaktioneller Freigabe verfügbar.</div>' : ''}
    </div>
  `;
  output.querySelectorAll('button').forEach(button => {
    button.disabled = !approved || !Auth.canDo('ausgaben') || conflicts.length > 0;
  });
}

async function broadcastMeldungenLaden() {
  const select = document.getElementById('broadcast-achievement');
  const status = document.getElementById('broadcast-achievement-status');
  if (!select || !status) return;
  const selectedId = select.value ||
    APP.achievementId ||
    '';
  status.innerHTML = '<div class="text-sm text-muted">Meldungen werden geladen …</div>';
  try {
    const meldungen = await DB.getErfolge();
    window._broadcastMeldungen = meldungen;
    select.innerHTML = `
      <option value="">Meldung auswählen …</option>
      ${meldungen.map(meldung => `<option value="${esc(meldung.id)}">
        ${esc(meldung.titel || 'Meldung ohne Titel')} · ${esc(meldung.status || 'Status unbekannt')}
      </option>`).join('')}
    `;
    if (selectedId && meldungen.some(item => String(item.id) === String(selectedId))) {
      select.value = String(selectedId);
    }
    broadcastMeldungFormatAktualisieren();
  } catch (error) {
    status.innerHTML = `<div class="alert alert-danger">Meldungen konnten nicht geladen werden: ${esc(error.message)}</div>`;
  }
}

async function broadcastMeldungAusgabeErstellen(format) {
  if (!Auth.canDo('ausgaben')) {
    toast('Du bist nicht berechtigt, Ausgaben zu erstellen.', 'warning');
    return;
  }
  const achievementId = document.getElementById('broadcast-achievement')?.value;
  if (!achievementId) {
    toast('Bitte zuerst eine Meldung auswählen.', 'warning');
    return;
  }
  try {
    const meldung = await DB.getErfolgById(achievementId);
    if (!meldung) throw new Error('Die Meldung ist nicht mehr verfügbar.');
    if (!['Freigegeben', 'Veröffentlicht'].includes(meldung.status)) {
      throw new Error('Die Meldung muss redaktionell freigegeben sein, bevor eine Ausgabe erstellt wird.');
    }
    const conflicts = broadcastMeldungsKonflikte(meldung);
    if (conflicts.length) {
      throw new Error(`Redaktionelle Angaben weichen von kanonischen Ergebnisdaten ab (${conflicts.join(', ')}). Bitte zuerst prüfen und korrigieren.`);
    }
    if (format === 'a3') {
      await zeigeA3Vorschau(meldung.id);
    } else if (format === 'monitor') {
      await zeigeBildschirmModal(meldung.id);
    } else if (format === 'social') {
      await zeigeSocialModal(meldung.id);
    } else {
      throw new Error('Dieses Ausgabeformat wird für Meldungen nicht unterstützt.');
    }
  } catch (error) {
    toast(`Ausgabe konnte nicht vorbereitet werden: ${error.message}`, 'danger');
  }
}

function broadcastQuelleAktualisieren() {
  const source = document.getElementById('broadcast-source')?.value;
  const results = document.getElementById('broadcast-results-source');
  const achievements = document.getElementById('broadcast-achievement-source');
  if (results) results.hidden = source !== 'results';
  if (achievements) achievements.hidden = source !== 'achievements';
  if (source === 'achievements') broadcastMeldungenLaden();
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
        Bitte zuerst eine Veranstaltung auswählen.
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
      'Bitte zuerst eine Veranstaltung auswählen.',
      'warning'
    );
    return;
  }

  const participants =
    competition.participants || [];

  if (!participants.length) {
    toast(
      'Für diese Veranstaltung sind keine Athletenprofile verknüpft.',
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
  modal._broadcastAthleteCropState = new Map();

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
        Schließen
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
              Monitor Full 16:9
            </option>

            <option value="split">
              Monitor Split 8:9 · 1080 × 1215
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

            Vor der tatsächlichen Ausgabe wird der aktuelle
            Datenschutzstatus für das gewählte Medium geprüft.

          </div>
          <div id="broadcast-athlete-crop-controls" style="margin-top:16px"></div>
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


async function broadcastAthletVorschauAktualisieren() {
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

  const format =
    document.getElementById(
      'broadcast-athlete-format'
    )?.value || 'events';
  const cropFormats = {
    events: 'screen-16x9',
    split: 'screen-split',
    story: 'reel-9x16',
    social: 'feed-4x5'
  };
  const cropFormat = cropFormats[format] || 'screen-16x9';
  const modal =
    document.getElementById('broadcast-athlete-select')?.closest('.modal');
  const cropState =
    modal?._broadcastAthleteCropState instanceof Map
      ? modal._broadcastAthleteCropState
      : new Map();
  if (modal) modal._broadcastAthleteCropState = cropState;
  const cropKey = `${profile.id}|${cropFormat}`;
  const savedCrop = typeof outputBildCropFormatLaden === 'function'
    ? outputBildCropFormatLaden(
        profile.cropSettings ||
        profile.crop_settings ||
        profile.crop ||
        null,
        cropFormat
      )
    : null;
  const crop = outputBildCropNormalisieren(
    cropState.has(cropKey)
      ? cropState.get(cropKey)
      : savedCrop
  );
  const cropImageUrl = profile.bild_url ||
    (() => {
      const config = window.SLZB_CONFIG || {};
      if (!profile.storage_path || !config.supabaseUrl) return '';
      return config.supabaseUrl.replace(/\/$/, '') +
        '/storage/v1/object/public/' +
        encodeURIComponent(profile.storage_bucket || 'achievement-media') +
        '/' +
        profile.storage_path.split('/').map(encodeURIComponent).join('/');
    })();
  const cropControls =
    document.getElementById('broadcast-athlete-crop-controls');
  if (
    cropControls &&
    typeof outputBildCropControls === 'function' &&
    cropImageUrl
  ) {
    const cropResult = {
      id: String(profile.id),
      participants: [{ name: profile.name || '' }],
      selectedMedia: {
        url: cropImageUrl,
        source: 'profile',
        profileId: String(profile.id)
      },
      mediaSelection: 'profile',
      crop
    };
    outputBildCropControls(
      cropControls,
      [cropResult],
      cropFormat,
      (_result, changedCrop) => {
        cropState.set(cropKey, outputBildCropNormalisieren(changedCrop));
        broadcastAthletVorschauAktualisieren();
      }
    );
  } else {
    cropControls?.replaceChildren();
  }
  const previewVersion=(target._previewVersion||0)+1;
  target._previewVersion=previewVersion;

  if(format!=='social'){
    target.style.cssText=
      'position:relative;width:100%;height:460px;overflow:hidden;background:#000';
    try{
      if(
        typeof athletAusgabeAlsBild!=='function'||
        typeof athletAusgabeSzenenLayout!=='function'
      ){
        throw Error('Originalrenderer für die Vorschau nicht verfügbar.');
      }

      const config=window.SLZB_CONFIG||{};
      const imageUrl=profile.bild_url||
        (profile.storage_path&&config.supabaseUrl
          ?config.supabaseUrl.replace(/\/$/,'')+
            '/storage/v1/object/public/'+
            encodeURIComponent(profile.storage_bucket||'achievement-media')+
            '/'+profile.storage_path.split('/').map(encodeURIComponent).join('/')
          :'');
      const bild=imageUrl?await ladeBild(imageUrl):null;
      if(imageUrl&&!bild){
        throw Error('Profilfoto für die Vorschau konnte nicht geladen werden.');
      }
      const output=await athletAusgabeAlsBild({
        veranstaltung:competition.name||'',
        ort:competition.location||'',
        sportart:profile.sportart||'',
        akzent:'blau',
        name:profile.name||'',
        vorname:profile.vorname||'',
        nachname:profile.nachname||'',
        kader:profile.kader||'',
        klasse:profile.klasse||'',
        ziel:competition.name||'',
        erfolge:results.slice(0,6).map(result=>
          [
            result.discipline,
            result.round,
            result.result_text,
            result.placement?result.placement+' . Platz':'',
            result.medal
          ].filter(Boolean).join(' · ')
        ),
        bild
      },
      format === 'events'
        ? 1920
        : format === 'split'
          ? 1080
          : 1080,
      format === 'events'
        ? 1080
        : format === 'split'
          ? 1215
          : 1920,
      crop,
      zeichneAthletPortrait
      );
      if(target._previewVersion!==previewVersion)return;

      const layout=athletAusgabeSzenenLayout(
        output,
        format,
        target.clientWidth,
        target.clientHeight
      );
      const stage=document.createElement('div');
      stage.className='original-athlete-preview-stage';
      stage.dataset.targetWidth=layout.targetWidth;
      stage.dataset.targetHeight=layout.targetHeight;
      stage.dataset.sourceWidth=output.width;
      stage.dataset.sourceHeight=output.height;
      stage.style.cssText=
        'position:absolute;left:'+layout.stageX+'px;top:'+layout.stageY+
        'px;width:'+layout.stageWidth+'px;height:'+layout.stageHeight+
        'px;overflow:hidden;background:#000';
      const image=new Image(output.width,output.height);
      image.className='original-athlete-preview';
      image.alt='';
      image.src=output.dataUrl;
      image.style.cssText=
        'position:absolute;left:'+(layout.imageX-layout.stageX)+'px;top:'+
        (layout.imageY-layout.stageY)+'px;width:'+layout.imageWidth+'px;height:'+
        layout.imageHeight+'px;display:block';
      stage.appendChild(image);
      target.dataset.outputFormat=format;
      target.replaceChildren(stage);
    }catch(error){
      if(target._previewVersion!==previewVersion)return;
      target.replaceChildren(
        Object.assign(document.createElement('div'),{
          className:'alert alert-danger',
          textContent:error?.message||'Originalausgabe konnte nicht geladen werden.'
        })
      );
    }
    return;
  }

  const projected = results.map(result => {
    const canonical = podiumResultViewModel(result, competition);
    const sportingStatus = sportsStorySourceStatus(result, canonical);
    const blocked = sportsStoryStatusBlocks(sportingStatus);
    return {
      id: canonical.id,
      discipline: canonical.discipline,
      category: canonical.category,
      round: canonical.round,
      resultText: canonical.value?.text,
      resultValue: canonical.value?.number,
      resultUnit: canonical.value?.unit,
      placement: blocked ? null : canonical.placement,
      medal: blocked ? null : canonical.medal,
      sportingStatus
    };
  });
  target.innerHTML = `<style>${SPORTS_STORY_REFERENCE_CSS}</style><div style="height:460px">${
    sportsStoryReferenceAthleteHtml(profile, competition, projected, cropImageUrl, crop)
  }</div>`;
  const image = target.querySelector('.reference-photo');
  if (image && typeof outputBildCropAnwenden === 'function') {
    outputBildCropAnwenden(image, cropImageUrl || profile.bild_url, crop);
  }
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
    format === 'events' || format === 'split'
      ? 'events'
      : 'social';

  if (
    typeof zeigeDatenschutzAusgabeSperre !==
    'function'
  ) {
    toast(
      'Datenschutzprüfung nicht verfügbar. Ausgabe abgebrochen.',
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

  const modal =
    document.getElementById('broadcast-athlete-select')?.closest('.modal');
  const cropFormats = {
    events: 'screen-16x9',
    split: 'screen-split',
    story: 'reel-9x16',
    social: 'feed-4x5'
  };
  const cropFormat = cropFormats[format] || 'screen-16x9';
  const cropState =
    modal?._broadcastAthleteCropState instanceof Map
      ? modal._broadcastAthleteCropState
      : new Map();
  const cropKey = `${selection.profile.id}|${cropFormat}`;
  const crop = outputBildCropNormalisieren(
    cropState.get(cropKey) ||
    (typeof outputBildCropFormatLaden === 'function'
      ? outputBildCropFormatLaden(
          selection.profile.cropSettings ||
          selection.profile.crop_settings ||
          selection.profile.crop ||
          null,
          cropFormat
        )
      : null)
  );
  try {
    sessionStorage.setItem(
      `slzb-athlete-crop:${selection.profile.id}:${format}`,
      JSON.stringify(crop)
    );
  } catch (_) {}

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
    'sports-broadcast.html?v=20261218-output-006b3-5c&' +
      params.toString(),
    '_blank',
    'noopener'
  );
}




function broadcastErgebnisTeilnehmerNamen(
  result
) {
  const names = [];

  for (
    const participant of
    result?.participants || []
  ) {
    const name =
      participant.profile?.name ||
      participant.participant_name ||
      participant.name ||
      '';

    if (
      name &&
      !names.includes(name)
    ) {
      names.push(name);
    }
  }

  if (
    !names.length &&
    result?.athlete_profile_id
  ) {
    const competition =
      broadcastAktuelleCompetition();

    const profile =
      broadcastProfilNachId(
        competition,
        result.athlete_profile_id
      );

    if (profile?.name) {
      names.push(profile.name);
    }
  }

  return names;
}



function broadcastErgebnisTeilnehmerProfile(
  result,
  competition
) {
  const profiles = [];
  const usedIds = new Set();

  function addProfile(profile) {
    if (!profile) {
      return;
    }

    const id =
      String(profile.id || '');

    const key =
      id ||
      String(profile.name || '');

    if (
      !key ||
      usedIds.has(key)
    ) {
      return;
    }

    usedIds.add(key);

    profiles.push({
      id:
        profile.id || '',
      name:
        profile.name || '',
      bild_url:
        profile.bild_url || '',
      storage_bucket:
        profile.storage_bucket || '',
      storage_path:
        profile.storage_path || ''
    });
  }

  if (result?.athlete_profile_id) {
    addProfile(
      broadcastProfilNachId(
        competition,
        result.athlete_profile_id
      )
    );
  }

  for (
    const participant of
    result?.participants || []
  ) {
    const embeddedProfile =
      participant.profile || null;

    if (embeddedProfile) {
      addProfile(
        embeddedProfile
      );
      continue;
    }

    const profileId =
      participant.athlete_profile_id ||
      participant.profile_id ||
      '';

    if (profileId) {
      addProfile(
        broadcastProfilNachId(
          competition,
          profileId
        )
      );
    }
  }

  return profiles;
}


function broadcastProfilBildUrl(profile) {
  if (profile?.bild_url) {
    return profile.bild_url;
  }

  if (
    !profile?.storage_path
  ) {
    return '';
  }

  const config =
    window.SLZB_CONFIG || {};

  const base =
    String(
      config.supabaseUrl || ''
    ).replace(/\/$/, '');

  if (!base) {
    return '';
  }

  const bucket =
    profile.storage_bucket ||
    'achievement-media';

  const encodedPath =
    String(profile.storage_path)
      .split('/')
      .map(encodeURIComponent)
      .join('/');

  return (
    base +
    '/storage/v1/object/public/' +
    encodeURIComponent(bucket) +
    '/' +
    encodedPath
  );
}

function broadcastErgebnisHatInhalt(
  result
) {
  return Boolean(
    String(
      result?.result_text || ''
    ).trim() ||
    result?.placement ||
    String(
      result?.medal || ''
    ).trim()
  );
}

function broadcastErgebnisseNachIdFiltern(
  results,
  resultId
) {
  const rows =
    Array.isArray(results)
      ? results
      : [];

  if (!resultId) {
    return rows;
  }

  const selectedId =
    String(resultId);

  return rows.filter(result =>
    String(result?.id || '') === selectedId
  );
}


function broadcastErgebnisLabel(
  result
) {
  const title = [
    result?.discipline,
    result?.round
  ]
    .filter(Boolean)
    .join(' - ') ||
    'Sportliches Ergebnis';

  const detail = [
    result?.result_text,
    result?.placement
      ?result.placement + '. Platz'
      :'',
    result?.medal
  ]
    .filter(Boolean)
    .join(' - ');

  const names =
    broadcastErgebnisTeilnehmerNamen(
      result
    ).join(', ');

  return [
    title,
    names,
    detail
  ]
    .filter(Boolean)
    .join(' | ');
}



function broadcastResultMediaPublicUrl(
  media
) {
  if (!media?.storage_path) {
    return '';
  }

  const bucket =
    media.storage_bucket ||
    'achievement-media';

  return (
    Backend.client.storage
      .from(bucket)
      .getPublicUrl(
        media.storage_path
      )
      .data
      .publicUrl || ''
  );
}


function broadcastResultMediaDateiname(
  name
) {
  return String(
    name || 'wettkampfbild.jpg'
  )
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u00df/g, 'ss')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(-120) ||
    'wettkampfbild.jpg';
}


function broadcastResultMediaAktualisieren(
  resultId,
  newMedia
) {
  for (
    const competition of
    window._competitionsVerwaltung || []
  ) {
    const result =
      (competition.results || [])
        .find(item =>
          String(item.id) ===
          String(resultId)
        );

    if (!result) {
      continue;
    }

    result.media =
      newMedia;

    result.achievement_media =
      newMedia;
  }

  const resultModal =
    document.getElementById(
      'broadcast-result-modal'
    );

  if (
    resultModal?._broadcastResults
  ) {
    const result =
      resultModal._broadcastResults
        .find(item =>
          String(item.id) ===
          String(resultId)
        );

    if (result) {
      result.media =
        newMedia;

      result.achievement_media =
        newMedia;
    }
  }
}


async function broadcastResultMediaNeuLaden(
  resultId
) {
  const mediaSchema = typeof competitionResultMediaSchemaPruefen === 'function'
    ? await competitionResultMediaSchemaPruefen(Backend.client)
    : { available: false };
  const mediaFields =
    'id,result_id,storage_bucket,' +
    'storage_path,media_type,caption,' +
    'alt_text,sort_order,created_at' +
    (mediaSchema.available
      ? ',creator,source,copyright_holder,crop_settings'
      : '');
  const {
    data,
    error
  } =
    await Backend.client
      .from(
        'competition_result_media'
      )
      .select(
        mediaFields
      )
      .eq(
        'result_id',
        resultId
      )
      .order(
        'sort_order',
        {
          ascending: true
        }
      )
      .order(
        'created_at',
        {
          ascending: true
        }
      );

  if (error) {
    throw new Error(
      'Wettkampfbilder konnten nicht geladen werden: ' +
      error.message
    );
  }

  const media =
    Array.isArray(data)
      ?data
      :[];

  broadcastResultMediaAktualisieren(
    resultId,
    media
  );

  return media;
}


function broadcastResultMediaAuswahl() {
  const override =
    window._broadcastResultMediaSelectionOverride;

  if (
    override?.result?.id &&
    override?.competition?.id &&
    String(override.result.competition_id || '') ===
      String(override.competition.id) &&
    broadcastResultMediaCanonicalId(override.result.id)
  ) {
    return override;
  }

  const selection =
    broadcastErgebnisAuswahl();

  if (!selection?.result?.id) {
    return null;
  }

  return selection;
}

function broadcastResultMediaCanonicalId(value) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
    .test(String(value || ''));
}

function broadcastResultMediaDateiZulaessig(file) {
  return ['image/jpeg', 'image/png', 'image/webp'].includes(file?.type) &&
    Number(file?.size) <= 12 * 1024 * 1024;
}

function broadcastResultMediaOeffnenFuerResult(resultId) {
  if (!broadcastResultMediaCanonicalId(resultId)) {
    toast('Für den Foto-Upload wird eine gespeicherte Ergebnis-ID benötigt.', 'warning');
    return;
  }

  const matches = [];
  for (const competition of window._competitionsVerwaltung || []) {
    for (const result of competition.results || []) {
      if (
        String(result.id) === String(resultId) &&
        String(result.competition_id || '') === String(competition.id)
      ) {
        matches.push({ competition, result });
      }
    }
  }

  if (matches.length !== 1) {
    toast('Das gespeicherte Ergebnis konnte nicht eindeutig geladen werden.', 'danger');
    return;
  }

  window._broadcastResultMediaSelectionOverride = matches[0];
  broadcastResultMediaOeffnen();
}

function broadcastResultMediaSchliessen() {
  const openedFromResultsList =
    Boolean(window._broadcastResultMediaSelectionOverride);
  document.getElementById('broadcast-result-media-modal')?.remove();
  window._broadcastResultMediaSelectionOverride = null;

  if (
    !openedFromResultsList &&
    document.getElementById('broadcast-result-modal')
  ) {
    broadcastErgebnisFreigegebeneFotoAuswahlAktualisieren();
  }
}


function broadcastResultMediaOeffnen() {
  const selection =
    broadcastResultMediaAuswahl();

  if (!selection) {
    toast(
      'Bitte zuerst ein Ergebnis auswaehlen.',
      'warning'
    );
    return;
  }

  document.getElementById(
    'broadcast-result-media-modal'
  )?.remove();

  const overlay =
    document.createElement('div');

  overlay.id =
    'broadcast-result-media-modal';

  overlay.className =
    'modal-overlay active';

  overlay.dataset.resultId =
    selection.result.id;

  overlay.innerHTML = `
    <div
      class="modal"
      style="
        width:min(1040px,95vw);
        max-width:1040px;
        max-height:92vh;
        overflow:auto">

      <div class="modal-header">
        <div>
          <div class="text-xs text-muted">
            Wettkampfbilder
          </div>

          <h2 style="margin:3px 0 0">
            ${esc(
              [
                selection.result.discipline,
                selection.result.round
              ]
                .filter(Boolean)
                .join(' - ') ||
              'Aktuelles Ergebnis'
            )}
          </h2>

          <div
            class="text-sm text-muted"
            style="margin-top:4px">
            ${esc(
              selection.competition.name ||
              ''
            )}
          </div>
        </div>

        <button
          type="button"
          class="btn btn-ghost"
          onclick="broadcastResultMediaSchliessen()">
          Schließen
        </button>
      </div>

      <div class="modal-body">
        <div
          style="
            display:flex;
            align-items:center;
            justify-content:space-between;
            gap:12px;
            flex-wrap:wrap;
            margin-bottom:14px">

          <div class="text-sm text-muted">
            Das Hauptbild wird im Ergebnis-Broadcast
            bevorzugt verwendet.
          </div>

          <label
            for="broadcast-result-media-files"
            class="btn btn-primary"
            style="cursor:pointer">
            Bilder hinzufügen
          </label>

          <input
            id="broadcast-result-media-files"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onchange="
              broadcastResultMediaDateivorschau(this)
            "
            style="display:none">
        </div>

        <div
          id="broadcast-result-media-upload-preview"
          class="card"
          hidden
          style="padding:10px;margin-bottom:12px">
          <img
            id="broadcast-result-media-upload-preview-image"
            alt=""
            style="display:block;max-height:180px;max-width:100%;margin:0 auto;border-radius:6px">
          <div
            id="broadcast-result-media-upload-preview-name"
            class="text-xs text-muted"
            style="margin-top:6px;text-align:center">
          </div>
        </div>

        <div class="form-row cols-2" style="margin-bottom:12px">
          <label class="text-sm">
            Fotograf / Urheber
            <input
              id="broadcast-result-media-upload-creator"
              type="text"
              style="display:block;width:100%;margin-top:5px"
              placeholder="Name des Fotografen oder Urhebers">
          </label>
          <label class="text-sm">
            Bildquelle
            <input
              id="broadcast-result-media-upload-source"
              type="text"
              style="display:block;width:100%;margin-top:5px"
              placeholder="Agentur, Archiv oder Einsender">
          </label>
        </div>

        <div class="form-row cols-2" style="margin-bottom:12px">
          <label class="text-sm">
            Copyright-Inhaber (optional)
            <input
              id="broadcast-result-media-upload-copyright"
              type="text"
              style="display:block;width:100%;margin-top:5px"
              placeholder="Rechteinhaber">
          </label>
          <label class="text-sm">
            Bildunterschrift (optional)
            <textarea
              id="broadcast-result-media-upload-caption"
              rows="2"
              style="display:block;width:100%;margin-top:5px"
              placeholder="Kurze Bildunterschrift"></textarea>
          </label>
        </div>

        <div class="form-row cols-2" style="margin-bottom:12px">
          <label class="text-sm">
            Alternativtext
            <input
              id="broadcast-result-media-upload-alt"
              type="text"
              style="display:block;width:100%;margin-top:5px"
              placeholder="Bildinhalt beschreiben">
          </label>
        </div>

        <button
          type="button"
          class="btn btn-primary"
          style="margin-bottom:12px"
          onclick="broadcastResultMediaHochladen(document.getElementById('broadcast-result-media-files'))">
          Hochladen
        </button>

        <div id="broadcast-result-media-schema-status" class="alert alert-info" style="margin-bottom:12px">
          Datenbankschema wird geprüft ...
        </div>

        <div
          id="broadcast-result-media-status"
          class="alert alert-info"
          style="display:none;margin-bottom:12px">
        </div>

        <div
          id="broadcast-result-media-list"
          style="
            display:grid;
            grid-template-columns:
              repeat(auto-fill,minmax(220px,1fr));
            gap:14px">
        </div>
      </div>

      <div class="modal-footer">
        <button
          type="button"
          class="btn btn-primary"
          onclick="broadcastResultMediaSchliessen()">
          Fertig
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(
    overlay
  );

  broadcastResultMediaMetadatenSchemaAnzeigen();
  broadcastResultMediaRendern();
}

async function broadcastResultMediaMetadatenSchemaAnzeigen() {
  const schema = typeof competitionResultMediaSchemaPruefen === 'function'
    ? await competitionResultMediaSchemaPruefen(Backend.client)
    : { available: false, error: 'Die Schema-Prüfung ist nicht verfügbar.' };
  const status = document.getElementById('broadcast-result-media-schema-status');
  const creator = document.getElementById('broadcast-result-media-upload-creator');
  const source = document.getElementById('broadcast-result-media-upload-source');
  if (creator) creator.required = Boolean(schema.available);
  if (source) source.required = Boolean(schema.available);
  if (!status) return schema.available;
  status.className = `alert ${schema.available ? 'alert-info' : 'alert-warning'}`;
  status.textContent = schema.available
    ? 'Urheber und Bildquelle sind bei neuen Uploads erforderlich. Das Foto erhält dadurch keine Ausgabefreigabe.'
    : `Die Medienmigration ist noch nicht verfügbar (${schema.error || 'Schema nicht bestätigt'}). Uploads bleiben nutzbar, aber Urheber- und Quelldaten werden nicht gespeichert. Bitte Migration anwenden und Seite neu laden. Dieses Foto erhält keine Ausgabefreigabe.`;
  return schema.available;
}

function broadcastResultMediaStatus(
  text,
  type
) {
  const el =
    document.getElementById(
      'broadcast-result-media-status'
    );

  if (!el) {
    return;
  }

  el.textContent =
    text || '';

  el.style.display =
    text ?'block':'none';

  el.className =
    'alert alert-' +
    (
      type ||
      'info'
    );
}


async function broadcastResultMediaRendern() {
  const selection =
    broadcastResultMediaAuswahl();

  const target =
    document.getElementById(
      'broadcast-result-media-list'
    );

  if (
    !selection ||
    !target
  ) {
    return;
  }

  try {
    const media =
      await broadcastResultMediaNeuLaden(
        selection.result.id
      );

    if (!media.length) {
      target.innerHTML = `
        <div
          class="text-muted"
          style="
            grid-column:1/-1;
            padding:28px;
            text-align:center;
            border:1px dashed var(--slzb-border);
            border-radius:10px">
          Noch keine Wettkampfbilder hinterlegt.
        </div>
      `;

      return;
    }

    target.innerHTML =
      media.map(
        (item, index) => {
          const imageUrl =
            broadcastResultMediaPublicUrl(
              item
            );

          return `
            <div
              class="card"
              style="
                overflow:hidden;
                padding:0">

              <div
                style="
                  position:relative;
                  aspect-ratio:4/3;
                  overflow:hidden;
                  background:#07182d">

                <img
                  src="${esc(imageUrl)}"
                  alt="${esc(
                    item.alt_text || ''
                  )}"
                  style="
                    width:100%;
                    height:100%;
                    object-fit:cover">

                ${index === 0
                  ?`
                    <div
                      style="
                        position:absolute;
                        left:8px;
                        top:8px;
                        padding:5px 8px;
                        border-radius:5px;
                        background:#dfb84d;
                        color:#03152d;
                        font-size:.68rem;
                        font-weight:900;
                        text-transform:uppercase">
                      Hauptbild
                    </div>
                  `
                  :''
                }
              </div>

              <div style="padding:12px">
                ${!String(item.creator || '').trim() || !String(item.source || '').trim()
                  ? '<div class="alert alert-warning" style="margin-bottom:8px">Bildrechte unvollständig: Fotograf/Urheber und Bildquelle ergänzen.</div>'
                  : ''
                }
                <label class="text-xs text-muted" for="result-media-creator-${esc(item.id)}">
                  Fotograf / Urheber
                </label>
                <input
                  id="result-media-creator-${esc(item.id)}"
                  type="text"
                  value="${esc(item.creator || '')}"
                  placeholder="Nicht hinterlegt"
                  style="width:100%;margin-top:5px">

                <label class="text-xs text-muted" for="result-media-source-${esc(item.id)}" style="display:block;margin-top:8px">
                  Bildquelle
                </label>
                <input
                  id="result-media-source-${esc(item.id)}"
                  type="text"
                  value="${esc(item.source || '')}"
                  placeholder="Nicht hinterlegt"
                  style="width:100%;margin-top:5px">

                <label class="text-xs text-muted" for="result-media-copyright-${esc(item.id)}" style="display:block;margin-top:8px">
                  Copyright-Inhaber (optional)
                </label>
                <input
                  id="result-media-copyright-${esc(item.id)}"
                  type="text"
                  value="${esc(item.copyright_holder || '')}"
                  placeholder="Nicht hinterlegt"
                  style="width:100%;margin-top:5px">

                <label
                  class="text-xs text-muted"
                  for="result-media-caption-${esc(item.id)}">
                  Bildunterschrift
                </label>

                <textarea
                  id="result-media-caption-${esc(item.id)}"
                  rows="2"
                  style="
                    width:100%;
                    margin-top:5px"
                  placeholder="Optional"
                >${esc(item.caption || '')}</textarea>

                <label
                  class="text-xs text-muted"
                  for="result-media-alt-${esc(item.id)}"
                  style="
                    display:block;
                    margin-top:8px">
                  Alternativtext
                </label>

                <input
                  id="result-media-alt-${esc(item.id)}"
                  type="text"
                  value="${esc(item.alt_text || '')}"
                  placeholder="Kurze Bildbeschreibung"
                  style="
                    width:100%;
                    margin-top:5px">

                <div
                  style="
                    display:grid;
                    gap:7px;
                    margin-top:10px">

                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    onclick="
                      broadcastResultMediaTextSpeichern(
                        '${esc(item.id)}'
                      )
                    ">
                    Texte speichern
                  </button>

                  ${index > 0
                    ?`
                      <button
                        type="button"
                        class="btn btn-outline btn-sm"
                        onclick="
                          broadcastResultMediaAlsHauptbild(
                            '${esc(item.id)}'
                          )
                        ">
                        Als Hauptbild
                      </button>
                    `
                    :''
                  }

                  <button
                    type="button"
                    class="btn btn-ghost btn-sm"
                    style="color:var(--slzb-danger)"
                    onclick="
                      broadcastResultMediaLoeschen(
                        '${esc(item.id)}',
                        '${esc(
                          item.storage_bucket ||
                          'achievement-media'
                        )}',
                        '${esc(item.storage_path)}'
                      )
                    ">
                    Bild löschen
                  </button>
                </div>
              </div>
            </div>
          `;
        }
      ).join('');

  } catch (error) {
    console.error(
      '[Ergebnismedien]',
      error
    );

    broadcastResultMediaStatus(
      error.message ||
      'Medien konnten nicht geladen werden.',
      'danger'
    );
  }
}

function broadcastResultMediaDateivorschau(input) {
  const file = input?.files?.[0];
  const preview = document.getElementById('broadcast-result-media-upload-preview');
  const image = document.getElementById('broadcast-result-media-upload-preview-image');
  const name = document.getElementById('broadcast-result-media-upload-preview-name');
  if (!file || !preview || !image || !name) {
    if (preview) preview.hidden = true;
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    if (input.files?.[0] !== file || !preview.isConnected) return;
    if (typeof reader.result !== 'string') {
      broadcastResultMediaStatus('Die Bildvorschau konnte nicht gelesen werden.', 'danger');
      return;
    }
    image.src = reader.result;
    image.alt = '';
    name.textContent = file.name;
    preview.hidden = false;
  };
  reader.onerror = () => {
    broadcastResultMediaStatus('Die Bildvorschau konnte nicht gelesen werden.', 'danger');
  };
  reader.readAsDataURL(file);
}

async function broadcastResultMediaHochladen(
  input
) {
  const selection =
    broadcastResultMediaAuswahl();

  if (!selection) {
    return;
  }

  const files =
    [...(input?.files || [])];

  if (input) {
    input.value = '';
  }

  if (!files.length) {
    return;
  }

  const validFiles =
    files.filter(broadcastResultMediaDateiZulaessig);

  if (!validFiles.length) {
    broadcastResultMediaStatus(
      'Keine zulässigen Bilder ausgewählt.',
      'warning'
    );
    return;
  }

  const caption =
    document.getElementById('broadcast-result-media-upload-caption')?.value?.trim() || null;
  const altText =
    document.getElementById('broadcast-result-media-upload-alt')?.value?.trim() || null;
  const schemaAvailable = await broadcastResultMediaMetadatenSchemaAnzeigen();
  const creator =
    document.getElementById('broadcast-result-media-upload-creator')?.value?.trim() || '';
  const source =
    document.getElementById('broadcast-result-media-upload-source')?.value?.trim() || '';
  const copyrightHolder =
    document.getElementById('broadcast-result-media-upload-copyright')?.value?.trim() || null;
  if (schemaAvailable && (!creator || !source)) {
    broadcastResultMediaStatus('Fotograf/Urheber und Bildquelle sind für neue Uploads erforderlich.', 'warning');
    return;
  }

  broadcastResultMediaStatus(
    'Bilder werden hochgeladen ...',
    'info'
  );

  try {
    const existing =
      await broadcastResultMediaNeuLaden(
        selection.result.id
      );

    let uploaded = 0;
    const errors = [];

    for (
      let index = 0;
      index < validFiles.length;
      index++
    ) {
      const file =
        validFiles[index];

      try {
        await broadcastResultMediaPersistOne(
          selection.result.id,
          file,
          existing.length + index,
          index,
          caption,
          altText,
          schemaAvailable ? { creator, source, copyrightHolder } : null
        );
        uploaded++;

      } catch (error) {
        errors.push(
          file.name +
          ': ' +
          (
            error.message ||
            'Upload fehlgeschlagen'
          )
        );
      }
    }

    await broadcastResultMediaRendern();

    if (errors.length) {
      broadcastResultMediaStatus(
        uploaded +
        ' Bild(er) hochgeladen; ' +
        errors.length +
        ' fehlgeschlagen. ' +
        errors.join(' | '),
        'warning'
      );

      console.warn(
        '[Ergebnismedien]',
        errors
      );

    } else {
      broadcastResultMediaStatus(
        uploaded + ' Bild(er) erfolgreich hochgeladen.' +
          (schemaAvailable
            ? ''
            : ' Urheber- und Quelldaten wurden wegen der fehlenden Migration nicht gespeichert.'),
        schemaAvailable ? 'success' : 'warning'
      );
    }

  } catch (error) {
    console.error(
      '[Ergebnismedien Upload]',
      error
    );

    broadcastResultMediaStatus(
      error.message ||
      'Upload fehlgeschlagen.',
      'danger'
    );
  }
}

async function broadcastResultMediaPersistOne(
  resultId,
  file,
  sortOrder,
  index = 0,
  caption = null,
  altText = null,
  rights = null
) {
  if (!broadcastResultMediaCanonicalId(resultId)) {
    throw new Error('Für den Foto-Upload wird eine gespeicherte Ergebnis-ID benötigt.');
  }
  if (rights && (!String(rights.creator || '').trim() || !String(rights.source || '').trim())) {
    throw new Error('Fotograf/Urheber und Bildquelle sind für neue Uploads erforderlich.');
  }

  const storagePath =
    'competition-results/' +
    resultId +
    '/' +
    Date.now() +
    '-' +
    index +
    '-' +
    broadcastResultMediaDateiname(file?.name);

  const { data: uploadData, error: uploadError } =
    await Backend.client.storage
      .from('achievement-media')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const storedPath = uploadData?.path || storagePath;
  const metadata = {
    result_id: resultId,
    storage_bucket: 'achievement-media',
    storage_path: storedPath,
    media_type: 'image',
    caption: caption || null,
    alt_text: altText || null,
    sort_order: sortOrder,
    created_by: Auth.id()
  };
  if (rights) {
    metadata.creator = String(rights.creator).trim();
    metadata.source = String(rights.source).trim();
    metadata.copyright_holder = String(rights.copyrightHolder || '').trim() || null;
  }
  const { error: insertError } = await Backend.client
    .from('competition_result_media')
    .insert([metadata]);

  if (insertError) {
    let cleanupError = null;
    try {
      const cleanupResult = await Backend.client.storage
        .from('achievement-media')
        .remove([storedPath]);
      cleanupError = cleanupResult?.error || null;
    } catch (error) {
      cleanupError = error;
    }
    if (cleanupError) {
      throw new Error(
        `Metadaten konnten nicht gespeichert werden (${insertError.message}); ` +
          `Storage-Aufräumen fehlgeschlagen (${cleanupError.message || 'unbekannter Fehler'}) ` +
          `für ${storedPath}.`
      );
    }
    throw new Error(`Metadaten konnten nicht gespeichert werden: ${insertError.message}`);
  }

  return {
    result_id: resultId,
    storage_bucket: 'achievement-media',
    storage_path: storedPath,
    media_type: 'image',
    sort_order: sortOrder
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    broadcastResultMediaCanonicalId,
    broadcastResultMediaDateiZulaessig,
    broadcastResultMediaPersistOne,
    broadcastErgebnisseNachIdFiltern
  };
}


async function broadcastResultMediaAlsHauptbild(
  mediaId
) {
  const selection =
    broadcastResultMediaAuswahl();

  if (!selection) {
    return;
  }

  broadcastResultMediaStatus(
    'Hauptbild wird geändert ...',
    'info'
  );

  try {
    const media =
      await broadcastResultMediaNeuLaden(
        selection.result.id
      );

    const selected =
      media.find(item =>
        String(item.id) ===
        String(mediaId)
      );

    if (!selected) {
      throw new Error(
        'Das ausgewählte Bild wurde nicht gefunden.'
      );
    }

    /*
     * Zunächst alle Bilder in einen freien
     * Sortierbereich verschieben.
     */
    for (
      let index = 0;
      index < media.length;
      index++
    ) {
      const item =
        media[index];

      const {
        error
      } =
        await Backend.client
          .from(
            'competition_result_media'
          )
          .update({
            sort_order:
              1000 + index
          })
          .eq(
            'id',
            item.id
          );

      if (error) {
        throw new Error(
          error.message
        );
      }
    }

    const reordered = [
      selected,
      ...media.filter(item =>
        String(item.id) !==
        String(mediaId)
      )
    ];

    for (
      let index = 0;
      index < reordered.length;
      index++
    ) {
      const {
        error
      } =
        await Backend.client
          .from(
            'competition_result_media'
          )
          .update({
            sort_order:
              index
          })
          .eq(
            'id',
            reordered[index].id
          );

      if (error) {
        throw new Error(
          error.message
        );
      }
    }

    await broadcastResultMediaRendern();

    broadcastResultMediaStatus(
      'Hauptbild wurde aktualisiert.',
      'success'
    );

    broadcastErgebnisVorschauAktualisieren();

  } catch (error) {
    console.error(
      '[Hauptbild]',
      error
    );

    broadcastResultMediaStatus(
      error.message ||
      'Hauptbild konnte nicht geändert werden.',
      'danger'
    );
  }
}


async function broadcastResultMediaTextSpeichern(
  mediaId
) {
  const caption =
    document.getElementById(
      'result-media-caption-' +
      mediaId
    )?.value.trim() || null;

  const altText =
    document.getElementById(
      'result-media-alt-' +
      mediaId
    )?.value.trim() || null;

  try {
    const schema = typeof competitionResultMediaSchemaPruefen === 'function'
      ? await competitionResultMediaSchemaPruefen(Backend.client)
      : { available: false };
    const update = {
      caption,
      alt_text: altText
    };
    if (schema.available) {
      update.creator = document.getElementById(
        'result-media-creator-' + mediaId
      )?.value?.trim() || null;
      update.source = document.getElementById(
        'result-media-source-' + mediaId
      )?.value?.trim() || null;
      update.copyright_holder = document.getElementById(
        'result-media-copyright-' + mediaId
      )?.value?.trim() || null;
    }
    const {
      error
    } =
      await Backend.client
        .from(
          'competition_result_media'
        )
        .update(update)
        .eq(
          'id',
          mediaId
        );

    if (error) {
      throw new Error(
        error.message
      );
    }

    const selection =
      broadcastResultMediaAuswahl();

    if (selection) {
      await broadcastResultMediaNeuLaden(
        selection.result.id
      );
    }

    await broadcastResultMediaRendern();
    broadcastResultMediaStatus(
      schema.available
        ? 'Bildtexte und Bildrechte wurden gespeichert.'
        : 'Bildtexte wurden gespeichert. Bildrechte-Metadaten sind wegen der fehlenden Migration nicht verfügbar.',
      schema.available ? 'success' : 'warning'
    );

  } catch (error) {
    console.error(
      '[Bildtexte]',
      error
    );

    broadcastResultMediaStatus(
      error.message ||
      'Bildtexte konnten nicht gespeichert werden.',
      'danger'
    );
  }
}


async function broadcastResultMediaLoeschen(
  mediaId,
  bucket,
  storagePath
) {
  if (
    !confirm(
      'Dieses Wettkampfbild wirklich löschen?'
    )
  ) {
    return;
  }

  broadcastResultMediaStatus(
    'Bild wird gelöscht ...',
    'info'
  );

  try {
    const {
      error: deleteError
    } =
      await Backend.client
        .from(
          'competition_result_media'
        )
        .delete()
        .eq(
          'id',
          mediaId
        );

    if (deleteError) {
      throw new Error(
        deleteError.message
      );
    }

    const {
      error: storageError
    } =
      await Backend.client.storage
        .from(
          bucket ||
          'achievement-media'
        )
        .remove([
          storagePath
        ]);

    if (storageError) {
      console.warn(
        '[Ergebnismedien Storage]',
        storageError
      );
    }

    const selection =
      broadcastResultMediaAuswahl();

    if (selection) {
      const remaining =
        await broadcastResultMediaNeuLaden(
          selection.result.id
        );

      for (
        let index = 0;
        index < remaining.length;
        index++
      ) {
        await Backend.client
          .from(
            'competition_result_media'
          )
          .update({
            sort_order:
              index
          })
          .eq(
            'id',
            remaining[index].id
          );
      }
    }

    await broadcastResultMediaRendern();

    broadcastResultMediaStatus(
      'Bild wurde gelöscht.',
      'success'
    );

    broadcastErgebnisVorschauAktualisieren();

  } catch (error) {
    console.error(
      '[Ergebnismedien löschen]',
      error
    );

    broadcastResultMediaStatus(
      error.message ||
      'Bild konnte nicht gelöscht werden.',
      'danger'
    );
  }
}



function broadcastIstFinalErgebnis(
  result
) {
  const round =
    String(
      result?.round || ''
    )
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  if (!round) {
    return false;
  }

  return (
    /(^|\s|[-_/])(a|b|c)?-?final(e)?($|\s|[-_/])/
      .test(round) ||
    round.includes('endrunde') ||
    round.includes('endlauf') ||
    round.includes('platzierungslauf') ||
    round.includes('medaillenlauf') ||
    round.includes('gold medal') ||
    round.includes('bronze medal')
  );
}

function broadcastMedailleAusErgebnis(
  result
) {
  const medal =
    String(
      result?.medal || ''
    ).trim();

  if (
    medal &&
    medal.toLowerCase() !==
      'keine'
  ) {
    return medal;
  }

  const placement =
    Number(
      result?.placement
    );

  if (placement === 1) {
    return 'Gold';
  }

  if (placement === 2) {
    return 'Silber';
  }

  if (placement === 3) {
    return 'Bronze';
  }

  return '';
}

function broadcastAktuelleErgebnisseOeffnen(
  mode = 'all'
) {
  const competition =
    broadcastAktuelleCompetition();

  if (!competition) {
    toast(
      'Bitte zuerst eine Veranstaltung auswaehlen.',
      'warning'
    );
    return;
  }

  const isMedalMode =
    mode === 'medals';

  const isFinalMode =
    mode === 'finals';

  const isTeamMode =
    mode === 'teams' ||
    mode === 'relays';

  const dialogTitle =
    isMedalMode
      ? 'Medaillen'
      : isFinalMode
        ? 'Finals'
        : isTeamMode
          ? 'Staffel / Team'
          : 'Aktuelle Ergebnisse';

  const emptyMessage =
    isMedalMode
      ? 'Fuer diese Veranstaltung sind noch keine Medaillen oder Top-3-Platzierungen vorhanden.'
      : isFinalMode
        ? 'Fuer diese Veranstaltung sind noch keine Finalergebnisse vorhanden.'
        : isTeamMode
          ? 'Fuer diese Veranstaltung sind noch keine Staffel- oder Teamergebnisse vorhanden.'
          : 'Fuer diese Veranstaltung sind noch keine aktuellen Ergebnisse vorhanden.';

  const results =
    broadcastErgebnisseNachIdFiltern(
      competition.results || [],
      APP.resultId
    )
      .filter(
        broadcastErgebnisHatInhalt
      )
      .filter(result => {
        if (isTeamMode) {
          const resultType =
            String(
              result.result_type || ''
            )
              .trim()
              .toLowerCase();

          return (
            resultType === 'relay' ||
            resultType === 'team'
          );
        }

        if (isFinalMode) {
          return broadcastIstFinalErgebnis(
            result
          );
        }

        if (!isMedalMode) {
          return true;
        }

        const placement =
          Number(
            result.placement
          );

        const medal =
          String(
            result.medal || ''
          )
            .trim()
            .toLowerCase();

        return (
          [1, 2, 3].includes(
            placement
          ) ||
          medal === 'gold' ||
          medal === 'silber' ||
          medal === 'silver' ||
          medal === 'bronze'
        );
      });

  if (!results.length) {
    toast(
      APP.resultId
        ? 'Das ausgewählte Ergebnis gehört nicht zur Veranstaltung oder ist nicht für diese Ausgabe verfügbar.'
        : emptyMessage,
      'info'
    );
    return;
  }

  document.getElementById(
    'broadcast-result-modal'
  )?.remove();

  const overlay =
    document.createElement('div');

  overlay.id =
    'broadcast-result-modal';

  overlay.className =
    'modal-overlay active';

  overlay.innerHTML = `
    <div
      class="modal"
      style="max-width:900px;width:min(900px,94vw);max-height:90vh;overflow:auto">

      <div class="modal-header">
        <div>
          <div class="text-xs text-muted">
            ${esc(dialogTitle)}
          </div>

          <h2 style="margin:3px 0 0">
            ${esc(competition.name)}
          </h2>
        </div>

        <button
          type="button"
          class="btn btn-ghost"
          onclick="document.getElementById('broadcast-result-modal')?.remove()">
          Schliessen
        </button>
      </div>

      <div class="modal-body">
        <div class="form-group">
          <label for="broadcast-result-select">
            Ergebnis auswaehlen
          </label>

          <select
            id="broadcast-result-select"
            class="form-control"
            onchange="broadcastErgebnisFreigegebeneFotoAuswahlAktualisieren()">

            ${results.map(
              (result, index) => `
                <option value="${index}">
                  ${esc(
                    broadcastErgebnisLabel(
                      result
                    )
                  )}
                </option>
              `
            ).join('')}
          </select>
        </div>

        <div
          id="broadcast-result-preview"
          style="margin-top:16px">
        </div>

        <div
          class="form-group"
          style="margin-top:16px">
          <label for="broadcast-result-format">
            Ausgabeformat
          </label>

          <select
            id="broadcast-result-format"
            class="form-control"
            onchange="broadcastErgebnisFreigegebeneFotoAuswahlAktualisieren()">
            <option value="events">
              Monitor Full · 1920 × 1080
            </option>
          </select>
        </div>

        <div class="form-group">
          <label for="broadcast-result-photo">Freigegebenes Profilfoto</label>
          <select
            id="broadcast-result-photo"
            class="form-control"
            onchange="broadcastErgebnisFotoAendern()"
            disabled>
            <option value="">Ohne Foto</option>
          </select>
          <div id="broadcast-result-photo-status" class="text-xs text-muted" hidden></div>
          <div class="text-xs text-muted">
            Es erscheinen nur nachweislich für diesen Kanal freigegebene Einzel-Profilfotos.
            Team- und Staffelbilder werden nicht als Porträt angeboten.
          </div>
        </div>
        <div id="broadcast-result-crop-controls"></div>

      </div>

      <div class="modal-footer">
        <button
          type="button"
          class="btn btn-ghost"
          onclick="document.getElementById('broadcast-result-modal')?.remove()">
          Abbrechen
        </button>

        <button
          type="button"
          class="btn btn-outline"
          onclick="broadcastResultMediaOeffnen()">
          Wettkampfbilder verwalten
        </button>

        <button
          type="button"
          class="btn btn-primary"
          onclick="broadcastErgebnisAusgabeStarten()">
          Broadcast starten
        </button>
        <button
          type="button"
          class="btn btn-outline"
          onclick="broadcastErgebnisAusgabeStarten(true)">
          Standalone-HTML herunterladen
        </button>
      </div>
    </div>
  `;

  /*
   * Ergebnisliste am Dialog sichern.
   */
  overlay._broadcastCompetition =
    competition;

  overlay._broadcastResults =
    results;

  overlay._broadcastMode =
    mode;

  document.body.appendChild(
    overlay
  );

  broadcastErgebnisFreigegebeneFotoAuswahlAktualisieren();
}


function broadcastErgebnisAuswahl() {
  const modal =
    document.getElementById(
      'broadcast-result-modal'
    );

  const index =
    Number(
      document.getElementById(
        'broadcast-result-select'
      )?.value
    );

  const competition =
    modal?._broadcastCompetition ||
    null;

  const result =
    modal?._broadcastResults?.[index] ||
    null;

  if (
    !competition ||
    !result
  ) {
    return null;
  }

  return {
    competition,
    result
  };
}

async function broadcastErgebnisFreigegebeneFotosLaden(selection, channel) {
  if (
    typeof podiumResultViewModel !== 'function' ||
    typeof podiumApprovedOutputMedia !== 'function'
  ) {
    throw new Error('Die bestehende Foto- und Datenschutzprüfung ist nicht verfügbar.');
  }
  const { competition, result } = selection;
  const resultId = String(result.id || '');
  if (!resultId || !Array.isArray(competition.results)) return [];

  const viewModel = podiumResultViewModel(result, competition);
  const approved = await podiumApprovedOutputMedia(
    { results: [viewModel], resultIds: [resultId] },
    { media: { mode: 'auto' } },
    channel,
    competition
  );
  const candidates = [];
  const eventMedia = approved.eventMediaByResultId?.[resultId];
  if (eventMedia?.url && String(eventMedia.resultId || '') === resultId) {
    const sourceRows = Array.isArray(result.media) && result.media.length
      ? result.media
      : Array.isArray(result.achievement_media) ? result.achievement_media : [];
    const linked = sourceRows.find(item =>
      item &&
      String(item.result_id || '') === resultId &&
      String(item.id || '') === String(eventMedia.mediaId || '') &&
      item.storage_path &&
      (item.media_type || 'image') === 'image'
    );
    if (linked) {
      candidates.push({
        key: `event-result:${linked.id}`,
        source: 'event-result',
        label: 'Freigegebenes Foto zu diesem Ergebnis',
        url: eventMedia.url,
        media: linked
      });
    }
  }

  if (
    !viewModel.isTeam &&
    viewModel.participants.length === 1 &&
    viewModel.participants[0].profileId
  ) {
    const profileId = String(viewModel.participants[0].profileId);
    const url = approved.profileMediaById?.[profileId];
    if (url) {
      candidates.push({
        key: `profile:${profileId}`,
        source: 'profile',
        label: 'Freigegebenes Einzel-Profilfoto',
        url,
        profileId
      });
    }
  }
  return candidates.filter(photo => photo.source === 'profile');
}


async function broadcastErgebnisPresentationBauen(selection, photo, crop, motionEnabled = true) {
  if (
    typeof createDynamicResultPresentationModel !== 'function' ||
    typeof athletAusgabeAlsBild !== 'function' ||
    typeof zeichneAthletPortrait !== 'function'
  ) {
    throw new Error('Die Originalkomponenten für die dynamische Ergebnispräsentation sind nicht verfügbar.');
  }
  const { competition, result } = selection;
  const canonical = sportsStoryResultViewModel(result, competition);
  if (result.id && String(result.id) !== String(canonical.id || '')) {
    throw new Error('Das ausgewählte Ergebnis ist nicht eindeutig zugeordnet.');
  }
  const participant = canonical.participants?.[0];
  if (!participant?.profileId) {
    throw new Error('Das Ergebnis ist keinem Athletenprofil zugeordnet.');
  }
  const profileId = String(participant.profileId);
  const sourceParticipant = (result.participants || []).find(item =>
    String(item.athlete_profile_id || item.profile?.id || '') === profileId
  );
  const profile = (competition.participants || []).find(item =>
    String(item.id || '') === profileId
  ) || sourceParticipant?.profile || {};
  const athlete = {
    ...profile,
    id: profileId,
    name: profile.name || participant.name || ''
  };
  const imageUrl = photo?.source === 'profile' && String(photo.profileId) === profileId
    ? photo.url
    : '';
  const image = imageUrl ? await ladeBild(imageUrl) : null;
  const athleteOutput = await athletAusgabeAlsBild({
    veranstaltung: competition.name || '',
    ort: competition.location || '',
    sportart: athlete.sportart || '',
    akzent: 'blau',
    name: athlete.name,
    vorname: athlete.vorname || '',
    nachname: athlete.nachname || '',
    kader: athlete.kader || '',
    klasse: athlete.klasse || '',
    bild: image
  }, 1920, 1080, crop, zeichneAthletPortrait);
  const sportingStatus = sportsStorySourceStatus(result, canonical);
  const blocked = sportsStoryStatusBlocks(sportingStatus);
  const presentationResult = {
    ...canonical,
    sportingStatus,
    placement: blocked ? null : canonical.placement,
    medal: blocked ? null : canonical.medal
  };
  const presentation = createDynamicResultPresentationModel(
    presentationResult,
    competition,
    athlete,
    athleteOutput,
    { motionEnabled }
  );
  presentation.athlete.bild_url = imageUrl
    ? await sportsStoryEmbedApprovedImage(imageUrl) || ''
    : '';
  presentation.athlete.image_crop = outputBildCropNormalisieren(crop);
  return presentation;
}

async function broadcastErgebnisVorschauAktualisieren() {
  const selection =
    broadcastErgebnisAuswahl();

  const target =
    document.getElementById(
      'broadcast-result-preview'
    );

  if (
    !selection ||
    !target
  ) {
    return;
  }

  const modal = document.getElementById('broadcast-result-modal');
  const photo = modal?._broadcastApprovedPhotos
    ?.find(item => item.key === document.getElementById('broadcast-result-photo')?.value);
  const crop = modal?._broadcastCropState?.get(photo?.key) || { x: 0.5, y: 0.22, zoom: 1 };
  const previewVersion=(target._previewVersion||0)+1;
  target._previewVersion=previewVersion;
  if(target._previewManifestId){
    localStorage.removeItem(target._previewManifestId);
    delete target._previewManifestId;
  }
  try{
    const presentation=await broadcastErgebnisPresentationBauen(
      selection,photo,crop,false
    );
    if(target._previewVersion!==previewVersion)return;
    const manifestId='slzb_result_preview_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);
    localStorage.setItem(manifestId,JSON.stringify({
      mode:'result',
      dynamicAthlete:true,
      format:'events',
      motion:{enabled:false},
      presentation
    }));
    target._previewManifestId=manifestId;
    const frame=document.createElement('iframe');
    frame.title='Vorschau der dynamischen Ergebnispräsentation';
    frame.style.cssText='display:block;width:100%;height:320px;border:0;background:#020b18';
    frame.src='sports-broadcast.html?mode=manifest&manifestId='+encodeURIComponent(manifestId);
    frame.addEventListener('load',()=>{
      localStorage.removeItem(manifestId);
      if(target._previewManifestId===manifestId){
        delete target._previewManifestId;
      }
    },{once:true});
    target.replaceChildren(frame);
  }catch(error){
    if(target._previewVersion!==previewVersion)return;
    target.replaceChildren(Object.assign(document.createElement('div'),{
      className:'alert alert-danger',
      textContent:error?.message||'Ergebnisvorschau konnte nicht erstellt werden.'
    }));
  }
}

function broadcastErgebnisCropControlsAktualisieren() {
  const modal = document.getElementById('broadcast-result-modal');
  const target = document.getElementById('broadcast-result-crop-controls');
  const photo = modal?._broadcastApprovedPhotos
    ?.find(item => item.key === document.getElementById('broadcast-result-photo')?.value);
  if (!modal || !target || !photo || typeof outputBildCropControls !== 'function') {
    target?.replaceChildren();
    return;
  }
  const selection = broadcastErgebnisAuswahl();
  if (!selection) return;
  if (!(modal._broadcastCropState instanceof Map)) modal._broadcastCropState = new Map();
  const media = {
    url: photo.url,
    source: photo.source,
    mediaId: photo.media?.id || '',
    profileId: photo.profileId || ''
  };
  const result = {
    id: String(selection.result.id),
    participants: broadcastErgebnisTeilnehmerNamen(selection.result).map(name => ({ name })),
    selectedMedia: media,
    crop: modal._broadcastCropState.get(photo.key) || { x: 0.5, y: 0.22, zoom: 1 }
  };
  outputBildCropControls(target, [result], (changed, crop) => {
    modal._broadcastCropState.set(photo.key, crop);
    broadcastErgebnisVorschauAktualisieren();
  });
}

async function broadcastErgebnisFreigegebeneFotoAuswahlAktualisieren() {
  const selection = broadcastErgebnisAuswahl();
  const modal = document.getElementById('broadcast-result-modal');
  const select = document.getElementById('broadcast-result-photo');
  const status = document.getElementById('broadcast-result-photo-status');
  const format = document.getElementById('broadcast-result-format')?.value || 'events';
  if (!selection || !modal || !select) return;

  const request = (modal._broadcastPhotoRequest || 0) + 1;
  modal._broadcastPhotoRequest = request;
  modal._broadcastPhotoSelection = null;
  modal._broadcastApprovedPhotos = [];
  select.replaceChildren(new Option('Ohne Foto', ''));
  select.disabled = true;
  if (status) {
    status.hidden = true;
    status.textContent = '';
  }
  broadcastErgebnisVorschauAktualisieren();
  broadcastErgebnisCropControlsAktualisieren();

  try {
    const channel = format === 'events' ? 'events' : 'social';
    const photos = await broadcastErgebnisFreigegebeneFotosLaden(selection, channel);
    if (modal._broadcastPhotoRequest !== request || !modal.isConnected) return;
    modal._broadcastApprovedPhotos = photos;
    for (const photo of photos) {
      select.add(new Option(photo.label, photo.key));
    }
    select.disabled = false;
  } catch (error) {
    if (modal._broadcastPhotoRequest !== request || !modal.isConnected) return;
    select.disabled = false;
    if (status) {
      status.textContent = `Fotos konnten nicht sicher freigegeben werden: ${error.message}`;
      status.hidden = false;
    }
  }
  broadcastErgebnisVorschauAktualisieren();
  broadcastErgebnisCropControlsAktualisieren();
}

function broadcastErgebnisFotoAendern() {
  const modal = document.getElementById('broadcast-result-modal');
  const select = document.getElementById('broadcast-result-photo');
  if (!modal || !select) return;
  modal._broadcastPhotoSelection = select.value || '';
  broadcastErgebnisVorschauAktualisieren();
  broadcastErgebnisCropControlsAktualisieren();
}


async function broadcastErgebnisManifestErstellen(motionEnabled = true) {
  const selection =
    broadcastErgebnisAuswahl();

  if (!selection) {
    throw new Error('Ergebnis konnte nicht geladen werden.');
  }

  const {
    competition,
    result
  } = selection;

  const names =
    broadcastErgebnisTeilnehmerNamen(
      result
    );
  const channel='events';
  const modal = document.getElementById('broadcast-result-modal');
  const requestedPhotoKey = document.getElementById('broadcast-result-photo')?.value || '';
  let approvedPhotos = [];
  if (requestedPhotoKey) {
    try {
      approvedPhotos = await broadcastErgebnisFreigegebeneFotosLaden(
        { competition, result },
        channel
      );
    } catch (error) {
      toast(`Freigegebene Fotos konnten nicht geprüft werden: ${error.message}`, 'danger');
      return;
    }
  }
  const selectedPhoto = requestedPhotoKey
    ? approvedPhotos.find(photo => photo.key === requestedPhotoKey)
    : null;
  if (requestedPhotoKey && !selectedPhoto) {
    toast('Die Foto-Freigabe ist nicht mehr nachweisbar. Bitte wähle das Foto erneut aus.', 'warning');
    return;
  }
  const selectedCrop = selectedPhoto
    ? modal?._broadcastCropState?.get(selectedPhoto.key) || { x: 0.5, y: 0.22, zoom: 1 }
    : { x: 0.5, y: 0.22, zoom: 1 };

  if(names.length){
    if(typeof zeigeDatenschutzAusgabeSperre!=='function'){
      throw new Error('Die Datenschutzprüfung ist nicht verfügbar. Ausgabe abgebrochen.');
    }
    const allowed =
      await zeigeDatenschutzAusgabeSperre(
        names,
        channel,
        {
          requiresPhoto: Boolean(selectedPhoto)
        }
      );

    if (!allowed) {
      return null;
    }
  }

  const presentation=await broadcastErgebnisPresentationBauen(
    selection,selectedPhoto,selectedCrop,motionEnabled
  );
  return {
    version: 1,
    mode: 'result',
    dynamicAthlete: true,
    format:'events',
    motion:{enabled:motionEnabled},
    presentation
  };
}

async function broadcastErgebnisAusgabeStarten(downloadStandalone = false) {
  let manifest;
  try{
    manifest=await broadcastErgebnisManifestErstellen(true);
  }catch(error){
    toast(error?.message||'Ergebnis konnte nicht ausgegeben werden.','danger');
    return;
  }
  if(!manifest)return;

  const manifestId='slzb_broadcast_result_'+Date.now()+'_'+
    Math.random().toString(36).slice(2,9);
  localStorage.setItem(manifestId,JSON.stringify(manifest));
  const query=new URLSearchParams({mode:'manifest',manifestId});
  if(downloadStandalone)query.set('download','standalone');

  window.open(
    'sports-broadcast.html?v=20261217-output-006b2e&'+query.toString(),
    '_blank',
    'noopener'
  );
}

function broadcastProgrammZeit(entry){
  const raw=String(entry?.starts_at||'').trim();
  if(!raw)return 'Zeit offen';
  const date=new Date(raw);
  if(Number.isNaN(date.getTime()))return raw;
  return date.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
}

function broadcastProgrammDatum(entry){
  const raw=String(entry?.starts_at||'').trim();
  if(!raw)return '';
  const date=new Date(raw);
  if(Number.isNaN(date.getTime()))return '';
  return date.toLocaleDateString('de-DE',{weekday:'short',day:'2-digit',month:'2-digit'});
}

function broadcastProgrammZeitwert(entry){
  const value=new Date(entry?.starts_at||'').getTime();
  return Number.isFinite(value)?value:Number.MAX_SAFE_INTEGER;
}

function broadcastProgrammIstAktiv(entry){
  const status=String(entry?.status||'').trim().toLowerCase();
  return !['abgesagt','cancelled','canceled','gestrichen','zurueckgezogen','zurückgezogen'].includes(status);
}

function broadcastProgrammProfilBild(profile){
  if(profile?.bild_url)return profile.bild_url;
  if(!profile?.storage_path)return '';
  const config=window.SLZB_CONFIG||{};
  const base=String(config.supabaseUrl||'').replace(/\/$/,'');
  if(!base)return '';
  const bucket=profile.storage_bucket||'achievement-media';
  const path=String(profile.storage_path).split('/').map(encodeURIComponent).join('/');
  return base+'/storage/v1/object/public/'+encodeURIComponent(bucket)+'/'+path;
}

async function broadcastProgrammDatenLaden(competition){
  const results=await Promise.all([
    Backend.client
      .from('competition_entries')
      .select('id,competition_id,athlete_profile_id,discipline,round,starts_at,start_number,status,notiz,created_at')
      .eq('competition_id',competition.id)
      .order('starts_at',{ascending:true,nullsFirst:false}),
    Backend.client
      .from('athleten_profile')
      .select('id,name,sportart,klasse,kader,bild_url,storage_bucket,storage_path')
      .order('name')
  ]);
  const entriesResult=results[0];
  const profilesResult=results[1];
  if(entriesResult.error)throw new Error('Starts konnten nicht geladen werden: '+entriesResult.error.message);
  if(profilesResult.error)throw new Error('Profile konnten nicht geladen werden: '+profilesResult.error.message);
  const profiles=new Map((profilesResult.data||[]).map(function(profile){
    return [String(profile.id),profile];
  }));
  return (entriesResult.data||[])
    .filter(broadcastProgrammIstAktiv)
    .map(function(entry){
      return Object.assign({},entry,{
        profile:profiles.get(String(entry.athlete_profile_id||''))||null
      });
    });
}

function broadcastProgrammSortieren(entries,mode){
  const copy=entries.slice();
  if(mode==='starts'){
    return copy.sort(function(a,b){
      const byName=String(a.profile?.name||'').localeCompare(String(b.profile?.name||''),'de');
      return byName||broadcastProgrammZeitwert(a)-broadcastProgrammZeitwert(b);
    });
  }
  return copy.sort(function(a,b){
    return broadcastProgrammZeitwert(a)-broadcastProgrammZeitwert(b);
  });
}

async function broadcastProgrammOeffnen(mode='day'){
  const competition=broadcastAktuelleCompetition();
  if(!competition){
    toast('Bitte zuerst eine Veranstaltung auswählen.','warning');
    return;
  }
  let entries;
  try{
    entries=await broadcastProgrammDatenLaden(competition);
  }catch(error){
    console.error('[Broadcast Programm]',error);
    toast(error.message||'Starts konnten nicht geladen werden.','danger');
    return;
  }
  if(!entries.length){
    toast('Für diese Veranstaltung sind noch keine Starts hinterlegt.','info');
    return;
  }
  entries=broadcastProgrammSortieren(entries,mode);
  document.getElementById('broadcast-program-modal')?.remove();
  const overlay=document.createElement('div');
  overlay.id='broadcast-program-modal';
  overlay.className='modal-overlay active';
  overlay._broadcastCompetition=competition;
  overlay._broadcastEntries=entries;
  overlay._broadcastProgramMode=mode;
  const title=mode==='starts'?'Starts & Strecken':'Tagesprogramm';

  const cards=entries.map(function(entry){
    const person=entry.profile?.name||'Team / Start';
    const discipline=[entry.discipline,entry.round].filter(Boolean).join(' · ')||'Start';
    const number=entry.start_number?'<div class="text-xs text-muted" style="margin-top:3px">Startnummer: '+esc(entry.start_number)+'</div>':'';
    return '<div class="card" style="display:grid;grid-template-columns:80px 1fr;gap:12px;align-items:center;padding:12px">'+
      '<div style="font-size:1.25rem;font-weight:900;color:#78d5ff">'+esc(broadcastProgrammZeit(entry))+'</div>'+
      '<div><div style="font-weight:850">'+esc(person)+'</div>'+
      '<div class="text-sm" style="margin-top:3px">'+esc(discipline)+'</div>'+number+'</div></div>';
  }).join('');

  overlay.innerHTML=
    '<div class="modal" style="width:min(980px,95vw);max-width:980px;max-height:92vh;overflow:auto">'+
      '<div class="modal-header">'+
        '<div><div class="text-xs text-muted">'+esc(title)+'</div>'+
        '<h2 style="margin:3px 0 0">'+esc(competition.name)+'</h2>'+
        '<div class="text-sm text-muted" style="margin-top:4px">'+entries.length+' Starts</div></div>'+
        '<button type="button" class="btn btn-ghost" id="broadcast-program-close">Schließen</button>'+
      '</div>'+
      '<div class="modal-body">'+
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:10px;max-height:52vh;overflow:auto">'+cards+'</div>'+
        '<div class="form-group" style="margin-top:18px">'+
          '<label for="broadcast-program-format">Ausgabeformat</label>'+
          '<select id="broadcast-program-format" class="form-control">'+
            '<option value="events">SLZB-Bildschirm · 16:9</option>'+
            '<option value="story">Instagram Reel · 9:16 · 1080 × 1920</option>'+
          '</select>'+
        '</div>'+
      '</div>'+
      '<div class="modal-footer">'+
        '<button type="button" class="btn btn-ghost" id="broadcast-program-cancel">Abbrechen</button>'+
        '<button type="button" class="btn btn-primary" id="broadcast-program-start">Broadcast starten</button>'+
      '</div>'+
    '</div>';

  document.body.appendChild(overlay);
  overlay.querySelector('#broadcast-program-close')?.addEventListener('click',function(){overlay.remove();});
  overlay.querySelector('#broadcast-program-cancel')?.addEventListener('click',function(){overlay.remove();});
  overlay.querySelector('#broadcast-program-start')?.addEventListener('click',broadcastProgrammAusgabeStarten);
}

async function broadcastProgrammAusgabeStarten(){
  const modal=document.getElementById('broadcast-program-modal');
  const competition=modal?._broadcastCompetition||null;
  const entries=modal?._broadcastEntries||[];
  const mode=modal?._broadcastProgramMode||'day';
  if(!competition||!entries.length)return;
  const format=document.getElementById('broadcast-program-format')?.value||'events';
  const channel=format==='events'?'events':'social';
  const names=[...new Set(entries.map(function(entry){return entry.profile?.name||'';}).filter(Boolean))];
  const usesPhoto=entries.some(function(entry){return Boolean(broadcastProgrammProfilBild(entry.profile));});
  if(names.length&&typeof zeigeDatenschutzAusgabeSperre==='function'){
    const allowed=await zeigeDatenschutzAusgabeSperre(names,channel,{requiresPhoto:usesPhoto});
    if(!allowed)return;
  }
  const manifestId='slzb_broadcast_program_'+Date.now()+'_'+Math.random().toString(36).slice(2,9);
  const manifest={
    version:1,
    createdAt:new Date().toISOString(),
    mode:'program',
    programMode:mode,
    format:format,
    competition:{
      id:competition.id,
      name:competition.name||'',
      location:competition.location||'',
      starts_on:competition.starts_on||'',
      ends_on:competition.ends_on||''
    },
    entries:entries.map(function(entry){
      return {
        id:entry.id,
        athlete_name:entry.profile?.name||'Team / Start',
        bild_url:broadcastProgrammProfilBild(entry.profile),
        discipline:entry.discipline||'',
        round:entry.round||'',
        starts_at:entry.starts_at||'',
        time_label:broadcastProgrammZeit(entry),
        date_label:broadcastProgrammDatum(entry),
        start_number:entry.start_number||'',
        note:entry.notiz||''
      };
    })
  };
  localStorage.setItem(manifestId,JSON.stringify(manifest));
  console.log('[Broadcast Programm] Manifest:',manifest);
  const params=new URLSearchParams({mode:'manifest',manifestId:manifestId});
  window.open('sports-broadcast.html?v=20261217-output-006b2e&'+params.toString(),'_blank','noopener');
}

function broadcastTeamVorstellenOeffnen() {
  const competition =
    broadcastAktuelleCompetition();

  if (!competition) {
    toast(
      'Bitte zuerst eine Veranstaltung auswählen.',
      'warning'
    );
    return;
  }

  window._broadcastTeamCompetitionId =
    String(competition.id || '');

  console.log(
    '[Broadcast Team] Dialog geöffnet:',
    {
      id: competition.id,
      name: competition.name
    }
  );

  const participants =
    competition.participants || [];

  if (!participants.length) {
    toast(
      'Für diese Veranstaltung sind keine Athletenprofile verknüpft.',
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

  modal.style.maxWidth = '980px';
  modal.style.maxHeight = '92vh';
  modal.style.display = 'flex';
  modal.style.flexDirection = 'column';
  modal.style.overflow = 'hidden';

  const athleteCards =
    participants
      .map(profile => {

        const results =
          broadcastProfilErgebnisse(
            competition,
            profile.id
          );

        const disciplines =
          [
            ...new Set(
              results
                .map(result =>
                  result.discipline
                )
                .filter(Boolean)
            )
          ];

        return `
          <div
            style="
              display:flex;
              align-items:center;
              gap:12px;
              padding:11px;
              border:1px solid var(--slzb-border);
              border-radius:10px;
            ">

            <div
              style="
                width:56px;
                height:56px;
                border-radius:50%;
                overflow:hidden;
                background:#0b2442;
                flex:0 0 auto;
              ">

              ${profile.bild_url
                ? `
                    <img
                      src="${esc(profile.bild_url)}"
                      alt=""
                      style="
                        width:100%;
                        height:100%;
                        object-fit:cover;
                        object-position:center 20%;
                      ">
                  `
                : `
                    <div
                      style="
                        height:100%;
                        display:flex;
                        align-items:center;
                        justify-content:center;
                        font-size:1.6rem;
                      ">
                      \u{1F3C3}
                    </div>
                  `
              }
            </div>

            <div
              style="
                min-width:0;
                flex:1;
              ">

              <div
                style="
                  font-weight:800;
                ">
                ${esc(profile.name)}
              </div>

              <div
                class="text-xs text-muted">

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

              ${disciplines.length
                ? `
                    <div
                      class="text-xs"
                      style="
                        margin-top:4px;
                        color:var(--slzb-text-muted);
                      ">
                      ${esc(
                        disciplines
                          .slice(0, 4)
                          .join(' ? ')
                      )}
                    </div>
                  `
                : ''
              }
            </div>

            <span class="badge">
              ${results.length}
            </span>
          </div>
        `;
      })
      .join('');

  modal.innerHTML = `
    <div class="modal-header">

      <div>
        <h3 style="margin:0">
          Team vorstellen
        </h3>

        <div
          class="text-sm text-muted">
          ${esc(competition.name)}
        </div>
      </div>

      <button
        type="button"
        class="btn btn-ghost btn-sm"
        onclick="
          this.closest('.modal-overlay')
            .remove()
        ">
        Schließen
      </button>

    </div>

    <div
      class="modal-body"
      style="
        overflow-y:auto;
        overscroll-behavior:contain;
        flex:1;
        min-height:0;
      ">

      <div
        style="
          display:grid;
          grid-template-columns:
            minmax(260px,340px) 1fr;
          gap:18px;
        ">

        <div>

          <label
            for="broadcast-team-format"
            style="font-weight:700">
            Ausgabeformat
          </label>

          <select
            id="broadcast-team-format"
            class="form-control"
            style="margin-top:7px">

            <option value="events">
              Monitor Full 16:9
            </option>

            <option value="split">
              Monitor Split 8:9 · 1080 × 1215
            </option>

            <option value="social">
              Instagram 4:5
            </option>

            <option value="story">
              Story / Reel 9:16
            </option>

          </select>

          <div
            class="card"
            style="
              padding:14px;
              margin-top:16px;
            ">

            <div
              class="text-xs text-muted">
              Geplante Sequenz
            </div>

            <div
              style="
                margin-top:8px;
                line-height:1.7;
              ">

              <strong>
                1.
              </strong>
              Veranstaltung

              <br>

              <strong>
                2.
              </strong>
              ${participants.length}
              Athletenprofile

              <br>

              <strong>
                3.
              </strong>
              Teamzusammenfassung

            </div>
          </div>

          <div
            class="alert alert-info"
            style="margin-top:14px">

            Vor dem Start werden alle
            <strong>
              ${participants.length}
            </strong>
            Profile für das gewählte
            Ausgabemedium geprüft.

          </div>

          <div
            class="alert alert-warning">

            Sobald ein beteiligtes Profil
            für diesen Kanal gesperrt ist,
            wird die vollständige
            Teamsequenz nicht erzeugt.

          </div>

        </div>

        <div>

          <div
            style="
              display:flex;
              justify-content:space-between;
              align-items:center;
              margin-bottom:10px;
            ">

            <strong>
              SLZB-Team
            </strong>

            <span class="badge">
              ${participants.length}
            </span>

          </div>

          <div
            style="
              display:grid;
              gap:8px;
            ">
            ${athleteCards}
          </div>

        </div>

      </div>

    </div>

    <div class="modal-footer">

      <button
        type="button"
        class="btn btn-ghost"
        onclick="
          this.closest('.modal-overlay')
            .remove()
        ">
        Abbrechen
      </button>

      <button
        type="button"
        class="btn btn-outline"
        onclick="
          broadcastTeamAusgabeErzeugen(true)
        ">
        Standalone herunterladen
      </button>

      <button
        type="button"
        class="btn btn-primary"
        onclick="
          broadcastTeamAusgabeErzeugen()
        ">
        Teamsequenz starten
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

  /*
   * Hintergrundscrollen sperren.
   */
  const oldOverflow =
    document.body.style.overflow;

  document.body.style.overflow =
    'hidden';

  const observer =
    new MutationObserver(() => {

      if (
        !document.body.contains(
          overlay
        )
      ) {
        document.body.style.overflow =
          oldOverflow;

        observer.disconnect();
      }
    });

  observer.observe(
    document.body,
    {
      childList:true,
      subtree:true
    }
  );
}


function broadcastTeamStandaloneHerunterladen(manifest) {
  const athletes = manifest.athletes || [];
  if (!athletes.length || athletes.some(athlete => !athlete.renderer_output?.dataUrl)) {
    throw new Error('Standalone enthält keine vollständigen Originalausgaben.');
  }

  const count = athletes.length;
  const reel = manifest.format === 'story' || manifest.format === 'reel';
  const duration = reel
    ? count >= 31 ? 1800 : count >= 21 ? 2300 : count >= 13 ? 3000 : count >= 7 ? 4000 : 5000
    : count >= 31 ? 3500 : count >= 21 ? 4000 : count >= 13 ? 5000 : count >= 7 ? 6000 : 7000;
  const html = athletAusgabeStandaloneHtml(
    athletes.map(athlete => athlete.renderer_output),
    duration,
    manifest.format || 'events'
  );
  const url = URL.createObjectURL(
    new Blob([html], { type: 'text/html;charset=utf-8' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'slzb-athletenvorstellung-standalone.html';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    link.remove();
  }, 1000);
}


async function broadcastTeamAusgabeErzeugen(standalone = false) {
  const competitionId =
    String(
      window._broadcastTeamCompetitionId ||
      ''
    );

  const competition =
    (
      window._competitionsVerwaltung || []
    ).find(item =>
      String(item.id) ===
      competitionId
    ) || null;

  console.log(
    '[Broadcast Team] starte:',
    {
      requestedId:
        competitionId,

      foundId:
        competition?.id || null,

      name:
        competition?.name || null
    }
  );

  if (!competition) {
    toast(
      'Veranstaltung nicht gefunden.',
      'warning'
    );
    return;
  }

  const participants =
    competition.participants || [];

  if (!participants.length) {
    toast(
      'Keine Athletenprofile vorhanden.',
      'warning'
    );
    return;
  }

  const format =
    document.getElementById(
      'broadcast-team-format'
    )?.value || 'events';

  const channel =
    format === 'events' || format === 'split'
      ? 'events'
      : 'social';

  const names =
    participants
      .map(profile =>
        profile.name
      )
      .filter(Boolean);

  /*
   * Fail closed.
   */
  if (
    typeof pruefeDatenschutzKanal !==
    'function'
  ) {
    toast(
      'Datenschutzprüfung nicht verfügbar. Ausgabe abgebrochen.',
      'danger'
    );
    return;
  }

  const usesPhoto =
    participants.some(profile =>
      Boolean(profile.bild_url)
    );

  const privacy =
    await pruefeDatenschutzKanal(
      names,
      channel,
      {
        requiresPhoto:
          usesPhoto
      }
    );

  /*
   * Datenschutz wird pro Person und pro Ausgabekanal
   * ausgewertet.
   *
   * Namenssperre:
   * Person wird aus dieser Ausgabe ausgeschlossen.
   *
   * Reine Fotosperre:
   * Person bleibt in der Ausgabe, aber ohne Profilbild.
   *
   * Veranstaltung und Profile werden nicht verändert.
   */
  const privacyByName =
    new Map(
      (privacy.decisions || [])
        .map(decision => [
          String(
            decision.name || ''
          )
            .trim()
            .toLocaleLowerCase('de-DE'),

          decision
        ])
    );

  const excludedParticipants = [];
  const participantsWithoutPhoto = [];
  const outputParticipants = [];

  for (const profile of participants) {
    const normalizedName =
      String(profile.name || '')
        .trim()
        .toLocaleLowerCase('de-DE');

    const decision =
      privacyByName.get(
        normalizedName
      ) || null;

    /*
     * Fail closed:
     * Wenn für eine angefragte Person keine Entscheidung
     * zurückgegeben wurde, wird sie nicht ausgegeben.
     */
    if (!decision) {
      excludedParticipants.push({
        profile,
        reasons: [
          'Keine eindeutige Datenschutzentscheidung verfügbar'
        ]
      });

      continue;
    }

    if (decision.nameBlocked) {
      excludedParticipants.push({
        profile,
        reasons:
          Array.isArray(decision.reasons) &&
          decision.reasons.length
            ?decision.reasons
            :[
              'Namensnennung für diesen Kanal gesperrt'
            ]
      });

      continue;
    }

    /*
     * Die Entscheidung kann eine Fotosperre enthalten,
     * obwohl die Namensnennung zulässig ist.
     */
    if (
      decision.photoBlocked &&
      profile.bild_url
    ) {
      participantsWithoutPhoto.push({
        profile,
        reasons:
          Array.isArray(decision.reasons) &&
          decision.reasons.length
            ?decision.reasons
            :[
              'Foto für diesen Kanal gesperrt'
            ]
      });

      outputParticipants.push({
        ...profile,
        bild_url: '',
        storage_path: '',
        storage_bucket: ''
      });

      continue;
    }

    outputParticipants.push(
      profile
    );
  }

  if (!outputParticipants.length) {
    toast(
      'Für den gewählten Ausgabekanal bleibt keine zulässige Person übrig.',
      'danger'
    );

    if (
      typeof zeigeDatenschutzAusgabeSperre ===
      'function'
    ) {
      await zeigeDatenschutzAusgabeSperre(
        names,
        channel,
        {
          requiresPhoto:
            usesPhoto
        }
      );
    }

    return;
  }

  if (
    excludedParticipants.length ||
    participantsWithoutPhoto.length
  ) {
    const channelLabel =
      privacy.channelLabel ||
      (
        channel === 'social'
          ?'Social Media'
          :'Bildschirm / Veranstaltung'
      );

    const messageParts = [
      'Datenschutzanpassung für '+
      channelLabel+
      ':',
      '',
      outputParticipants.length+
      ' von '+
      participants.length+
      ' Personen können in der Teamvorstellung verwendet werden.'
    ];

    if (excludedParticipants.length) {
      messageParts.push(
        '',
        'Aus der Ausgabe ausgeschlossen:'
      );

      for (
        const item of
        excludedParticipants
      ) {
        messageParts.push(
          '• '+
          (
            item.profile.name ||
            'Unbekannte Person'
          )+
          ' – '+
          item.reasons.join(', ')
        );
      }
    }

    if (participantsWithoutPhoto.length) {
      messageParts.push(
        '',
        'In der Ausgabe, aber ohne Profilbild:'
      );

      for (
        const item of
        participantsWithoutPhoto
      ) {
        messageParts.push(
          '• '+
          (
            item.profile.name ||
            'Unbekannte Person'
          )+
          ' – '+
          item.reasons.join(', ')
        );
      }
    }

    messageParts.push(
      '',
      'Mit den zulässigen Personen fortfahren?'
    );

    const continueAllowed =
      window.confirm(
        messageParts.join('\n')
      );

    if (!continueAllowed) {
      return;
    }
  }

  const manifestId =
    'slzb_broadcast_' +
    Date.now() +
    '_' +
    Math.random()
      .toString(36)
      .slice(2, 9);

  const historicalAchievements =
    new Map();

  if (
    typeof ladeErfolgeDesProfils ===
    'function'
  ) {
    const historyRows =
      await Promise.all(
        outputParticipants.map(
          async profile => {
            const rows =
              await ladeErfolgeDesProfils(
                profile.id,
                profile.name || ''
              );

            return [
              String(profile.id),
              Array.isArray(rows)
                ?rows
                :[]
            ];
          }
        )
      );

    for (
      const [profileId, rows]
      of historyRows
    ) {
      historicalAchievements.set(
        profileId,
        rows
      );
    }
  } else {
    console.warn(
      '[Broadcast Team] ' +
      'ladeErfolgeDesProfils ist nicht verfügbar.'
    );
  }

  console.log(
    '[Broadcast Team] historische Erfolge:',
    {
      athletes:
        outputParticipants.length,
      loaded:
        [...historicalAchievements.values()]
          .reduce(
            (sum, rows) =>
              sum + rows.length,
            0
          )
    }
  );

  const manifest = {
    version: 1,

    createdAt:
      new Date().toISOString(),

    mode:
      'team',

    format,

    privacy: {
      channel:
        channel,

      originalCount:
        participants.length,

      includedCount:
        outputParticipants.length,

      excludedNames:
        excludedParticipants
          .map(item =>
            item.profile.name || ''
          )
          .filter(Boolean),

      withoutPhotoNames:
        participantsWithoutPhoto
          .map(item =>
            item.profile.name || ''
          )
          .filter(Boolean),

      checkedAt:
        new Date().toISOString()
    },

    competition: {
      id:
        competition.id,

      name:
        competition.name,

      location:
        competition.location || '',

      starts_on:
        competition.starts_on || '',

      ends_on:
        competition.ends_on || ''
    },

    athletes:
      outputParticipants.map(profile => ({
        id:
          profile.id,

        name:
          profile.name,

        vorname:
          profile.vorname || '',

        nachname:
          profile.nachname || '',

        sportart:
          profile.sportart || '',

        klasse:
          profile.klasse || '',

        kader:
          profile.kader || '',

        bild_url:
          profile.bild_url || '',

        letzte_erfolge:
          (
            historicalAchievements.get(
              String(profile.id)
            ) || []
          )
            .filter(item => {
              if (
                String(item.status || '')
                  .toLowerCase() ===
                'abgelehnt'
              ) {
                return false;
              }

              const eventDate =
                String(
                  item.event_date || ''
                ).slice(0,10);

              const competitionStart =
                String(
                  competition.starts_on || ''
                ).slice(0,10);

              if (
                eventDate &&
                competitionStart &&
                eventDate >= competitionStart
              ) {
                return false;
              }

              return true;
            })
            .slice(0,3)
            .map(item => ({
              id:
                item.id,

              title:
                item.title ||
                'Sportlicher Erfolg',

              event_date:
                item.event_date || '',

              result_text:
                item.result_text || '',

              placement:
                item.placement || null,

              medal:
                item.medal || ''
            })),

        results:
          broadcastProfilErgebnisse(
            competition,
            profile.id
          ).map(result => ({
            id:
              result.id,

            result_type:
              result.result_type || '',

            event_date:
              result.event_date || '',

            discipline:
              result.discipline || '',

            round:
              result.round || '',

            result_text:
              result.result_text || '',

            placement:
              result.placement || null,

            medal:
              result.medal || ''
          }))
      })),

    results:
      (competition.results || [])
        .map(result => ({
          id:
            result.id,

          result_type:
            result.result_type || '',

          event_date:
            result.event_date || '',

          discipline:
            result.discipline || '',

          round:
            result.round || '',

          result_text:
            result.result_text || '',

          placement:
            result.placement || null,

          medal:
            result.medal || ''
        }))
  };

  if (typeof athletAusgabeAlsBild !== 'function') {
    toast(
      'Originalrenderer für die Athletenvorstellung nicht verfügbar. Ausgabe abgebrochen.',
      'danger'
    );
    return;
  }

  try {
    for (const athlete of manifest.athletes) {
      const profile = outputParticipants.find(item =>
        String(item.id) === String(athlete.id)
      );
      const imageUrl = profile?.bild_url || '';
      const bild = imageUrl ? await ladeBild(imageUrl) : null;
      if (imageUrl && !bild) {
        throw new Error(
          `Profilfoto für ${athlete.name || 'Athlet'} konnte nicht geladen werden.`
        );
      }

      athlete.renderer_output = await athletAusgabeAlsBild({
        veranstaltung: competition.name || '',
        ort: competition.location || '',
        sportart: profile?.sportart || '',
        akzent: 'blau',
        name: profile?.name || '',
        vorname: profile?.vorname || '',
        nachname: profile?.nachname || '',
        kader: profile?.kader || '',
        klasse: profile?.klasse || '',
        bild
      });
    }
  } catch (error) {
    console.error('[Broadcast Team] Originalausgabe fehlgeschlagen:', error);
    toast(
      error?.message || 'Originalausgabe konnte nicht erzeugt werden.',
      'danger'
    );
    return;
  }

  if (standalone) {
    try {
      broadcastTeamStandaloneHerunterladen(manifest);
      document.querySelector('.modal-overlay')?.remove();
    } catch (error) {
      toast(
        error?.message || 'Standalone konnte nicht erstellt werden.',
        'danger'
      );
    }
    return;
  }

  try {
    localStorage.setItem(
      manifestId,
      JSON.stringify(manifest)
    );
  } catch (error) {
    console.error('[Broadcast Team] Renderer-Ausgabe konnte nicht zwischengespeichert werden:', error);
    toast(
      'Originalausgaben sind für den Browser-Speicher zu groß. Bitte die Standalone-Ausgabe herunterladen.',
      'danger'
    );
    return;
  }

  const params =
    new URLSearchParams({
      mode:
        'manifest',

      manifestId
    });

  console.log(
    '[Broadcast Team] Manifest:',
    {
      manifestId,
      competitionId:
        manifest.competition.id,
      competitionName:
        manifest.competition.name,
      athletes:
        manifest.athletes.length,
      results:
        manifest.results.length
    }
  );

  window.open(
    'sports-broadcast.html?v=20261217-output-006b2e&' +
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
  const initialAchievementId = APP.achievementId || '';
  const initialSource =
    initialAchievementId ? 'achievements' : 'results';
  let initialAchievement = null;
  let initialAchievementLoadError = '';
  if (initialAchievementId) {
    try {
      const reports = await DB.getErfolge();
      window._broadcastMeldungen = reports;
      initialAchievement = reports.find(item =>
        String(item.id) === String(initialAchievementId)
      ) || null;
    } catch (error) {
      initialAchievementLoadError = error.message;
    }
  }
  const options =
    competitions
      .map(item => broadcastCompetitionOption(item, APP.competitionId || ''))
      .join('');
  const initialAchievementApproved =
    ['Freigegeben', 'Veröffentlicht'].includes(initialAchievement?.status);
  const initialAchievementOptions =
    (window._broadcastMeldungen || []).map(meldung => `
      <option value="${esc(meldung.id)}" ${String(meldung.id) === String(initialAchievementId) ? 'selected' : ''}>
        ${esc(meldung.titel || 'Meldung ohne Titel')} · ${esc(meldung.status || 'Status unbekannt')}
      </option>
    `).join('');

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
            anschließend zusammenfassen.
          </p>
        </div>

        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          ${APP.resultReturnContext?.kind === 'result' ? `
            <button
              type="button"
              class="btn btn-ghost"
              onclick="competitionResultZurueck('${esc(APP.resultReturnContext.competitionId || '')}','${esc(APP.resultReturnContext.resultId || '')}')">
              ← Zurück zum Ergebnis
            </button>
          ` : APP.returnToCompetitionWorkspace ? `
            <button
              type="button"
              class="btn btn-ghost"
              onclick="competitionWorkspaceReturn()">
              ← Zurück zur Veranstaltung
            </button>
          ` : initialAchievementId ? `
            <button
              type="button"
              class="btn btn-ghost"
              onclick="navigateTo('erfolg-detail',{currentErfolgId:'${esc(initialAchievementId)}'})">
              ← Zurück zur Meldung
            </button>
          ` : ''}
          <a
            class="btn btn-outline"
            href="sports-broadcast.html"
            target="_blank"
            rel="noopener">
            Broadcast-Player ?ffnen
          </a>
        </div>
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
            Veranstaltung auswählen ...
          </option>

          ${options}
        </select>

        <div
          id="broadcast-summary"
          style="margin-top:14px">
        </div>
      </div>

      <section class="card" style="padding:18px;margin-bottom:16px">
        <h2 style="margin:0 0 6px">Ausgabe erstellen</h2>
        <label for="broadcast-source" class="text-sm" style="display:block;margin:10px 0 6px;font-weight:700">
          Ausgabequelle
        </label>
        <select id="broadcast-source" class="form-control" onchange="broadcastQuelleAktualisieren()">
          <option value="results" ${initialSource === 'results' ? 'selected' : ''}>Sportliche Ergebnisse</option>
          <option value="achievements" ${initialSource === 'achievements' ? 'selected' : ''}>Redaktionelle Meldungen</option>
        </select>
        <div id="broadcast-results-source" ${initialSource === 'results' ? '' : 'hidden'}>
        <p class="text-sm text-muted" style="margin:10px 0 14px">
          Direkte Ergebnisausgabe aus der ausgewählten Veranstaltung. Eine Meldung ist nicht erforderlich.
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:8px">
        <button type="button" class="btn btn-primary" onclick="broadcastPodiumOeffnen()">
          Podium
        </button>
        <button type="button" class="btn btn-outline" onclick="broadcastSportsStoryOeffnen('team-result')">
          Mannschaftsergebnis
        </button>
        <button type="button" class="btn btn-outline" onclick="broadcastSportsStoryOeffnen('relay-result')">
          Staffelergebnis
        </button>
        <button type="button" class="btn btn-outline" onclick="broadcastSportsStoryOeffnen('single-result')">
          Einzelergebnis
        </button>
        <button type="button" class="btn btn-outline" onclick="broadcastSportsStoryOeffnen('athlete-selected-results')">
          Athleten-Ergebnisse
        </button>
        <button type="button" class="btn btn-outline" onclick="broadcastSportsStoryOeffnen('selected-event-results')">
          Ausgewählte Event-Ergebnisse
        </button>
        </div>
        </div>
        <div id="broadcast-achievement-source" ${initialSource === 'achievements' ? '' : 'hidden'} style="margin-top:12px">
          <p class="text-sm text-muted" style="margin:0 0 10px">
            Redaktionelle Texte und verknüpfte kanonische Ergebnisse werden gemeinsam verwendet. Das Erstellen einer Ausgabe veröffentlicht die Meldung nicht.
          </p>
          <label for="broadcast-achievement" style="font-weight:700">Meldung</label>
          <select id="broadcast-achievement" class="form-control" onchange="broadcastMeldungFormatAktualisieren()" style="margin-top:6px">
            <option value="">Meldung auswählen …</option>
            ${initialAchievementOptions}
          </select>
          <div id="broadcast-achievement-status" style="margin-top:10px">
            ${initialAchievement
              ? `<div class="alert ${initialAchievementApproved ? 'alert-info' : 'alert-warning'}">
                  <strong>${esc(initialAchievement.status || 'Status unbekannt')}</strong>
                  · ${(initialAchievement.achievementResults || []).length} verknüpftes Ergebnis${(initialAchievement.achievementResults || []).length === 1 ? '' : 'se'}
                  ${(initialAchievement.achievementResults || []).length ? `<div class="text-sm" style="margin-top:5px">${initialAchievement.achievementResults.map((result, index) =>
                    `${index + 1}. ${esc([result.discipline, result.placement ? `${result.placement}. Platz` : '', result.result_text].filter(Boolean).join(' · ') || 'Ergebnis')}`
                  ).join('<br>')}</div>` : ''}
                  ${broadcastMeldungsKonflikte(initialAchievement).length
                    ? `<div style="margin-top:6px"><strong>Abweichung zu kanonischen Ergebnisdaten:</strong> ${broadcastMeldungsKonflikte(initialAchievement).map(esc).join(', ')}. Bitte vor der Ausgabe redaktionell prüfen.</div>`
                    : ''}
                  ${!initialAchievementApproved ? '<div style="margin-top:6px">Ausgaben sind erst nach redaktioneller Freigabe verfügbar.</div>' : ''}
                </div>`
              : initialAchievementLoadError
                ? `<div class="alert alert-danger">Meldung konnte nicht geladen werden: ${esc(initialAchievementLoadError)}</div>`
                : initialAchievementId
                  ? '<div class="alert alert-warning">Die ausgewählte Meldung ist nicht verfügbar oder darf nicht angezeigt werden.</div>'
                : ''}
          </div>
          <div id="broadcast-achievement-output" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
            <button type="button" class="btn btn-outline" onclick="broadcastMeldungAusgabeErstellen('social')" ${initialAchievementApproved && Auth.canDo('ausgaben') && !broadcastMeldungsKonflikte(initialAchievement).length ? '' : 'disabled'}>Social</button>
            <button type="button" class="btn btn-outline" onclick="broadcastMeldungAusgabeErstellen('a3')" ${initialAchievementApproved && Auth.canDo('ausgaben') && !broadcastMeldungsKonflikte(initialAchievement).length ? '' : 'disabled'}>A3</button>
            <button type="button" class="btn btn-outline" onclick="broadcastMeldungAusgabeErstellen('monitor')" ${initialAchievementApproved && Auth.canDo('ausgaben') && !broadcastMeldungsKonflikte(initialAchievement).length ? '' : 'disabled'}>Monitor</button>
          </div>
        </div>
      </section>

      <div
        style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px">

        ${broadcastPhaseCard(
          'Vor der Veranstaltung',
          'Teilnehmer, Starts und Veranstaltung ankündigen.',
          [
            'Veranstaltungsvorschau',
            {
              label: 'Team vorstellen',
              enabled: true,
              onclick:
                'broadcastTeamVorstellenOeffnen()'
            },
            {
              label: 'Athlet vorstellen',
              enabled: true,
              onclick:
                'broadcastAthletVorstellenOeffnen()'
            },
            {
              label: 'Starts verwalten',
              enabled: true,
              onclick:
                "startsVerwaltungOeffnen(" +
                "broadcastAktuelleCompetition()?.id)"
            },
            {
              label: 'Starts & Strecken',
              enabled: true,
              onclick:
                "broadcastProgrammOeffnen('starts')"
            },
            'Countdown'
          ]
        )}

        ${broadcastPhaseCard(
          'Live / währenddessen',
          'Aktuelle Entwicklungen aus der Veranstaltung darstellen.',
          [
            {
              label: 'Tagesprogramm',
              enabled: true,
              onclick:
                "broadcastProgrammOeffnen('day')"
            },
            {
              label: 'Aktuelle Ergebnisse',
              enabled: true,
              onclick:
                'broadcastAktuelleErgebnisseOeffnen()'
            },
            {
              label: 'Finals',
              enabled: true,
              onclick:
                "broadcastAktuelleErgebnisseOeffnen('finals')"
            },
            {
              label: 'Medaillen',
              enabled: true,
              onclick:
                "broadcastAktuelleErgebnisseOeffnen('medals')"
            },
            {
              label: 'Staffel / Team',
              enabled: true,
              onclick:
                "broadcastAktuelleErgebnisseOeffnen('teams')"
            }
          ]
        )}

        ${broadcastPhaseCard(
          'Nach der Veranstaltung',
          'Ergebnisse und Teamleistung zusammenfassen.',
          [
            'Gesamt-Rückblick',
            'Athleten-Rückblick',
            'Team-Ergebnisse',
            'Medaillenspiegel',
            'Staffel-Rückblick'
          ]
        )}
      </div>

      <div
        class="alert alert-info"
        style="margin-top:16px">

        In der nächsten Ausbaustufe wird nach Auswahl
        eines Inhalts das Zielmedium bestimmt:
        Instagram, Story/Reel, SLZB-Bildschirm,
        Print oder Web.

      </div>
    </div>
  `;
}
