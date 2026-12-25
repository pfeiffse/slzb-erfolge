// ============================================================
// SLZB-Erfolge v3 - Athletenprofile
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
async function ladeAthletenProfile(suchbegriff = '') {
  try {
    let query = Backend.client
      .from('athleten_profile')
      .select('*')
      .eq('aktiv', true)
      .order('name');
    if (suchbegriff) {
      query = query.or(`name.ilike.%${suchbegriff}%,vorname.ilike.%${suchbegriff}%,nachname.ilike.%${suchbegriff}%,sportart.ilike.%${suchbegriff}%`);
    }
    const { data, error } = await query.limit(50);
    if (error) throw new Error(error.message);
    return data || [];
  } catch(e) {
    console.warn('[Athleten-Profile]', e.message);
    return [];
  }
}

async function speichereAthletProfil(profil) {
  const { data, error } = await Backend.client
    .from('athleten_profile')
    .upsert([{ ...profil, erstellt_von: Auth.id(), aktualisiert_am: new Date().toISOString() }])
    .select().single();
  if (error) throw new Error(error.message);
  return data;
}

async function loescheAthletProfil(id) {
  const { error } = await Backend.client
    .from('athleten_profile')
    .update({ aktiv: false })
    .eq('id', id);
  if (error) throw new Error(error.message);
}

// Athleten-Profile Verwaltung
async function zeigeAthletenProfileVerwaltung() {
  const profile = await ladeAthletenProfile();
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal modal-xl';
  modal.style.maxWidth = '800px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>👤 Athleten-Profile</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
        <span>Athleten-Profile speichern Name, Sportart und Standardbild dauerhaft. Beim Erstellen einer Athletenvorstellung können Profile direkt geladen werden.</span>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:16px">
        <input type="text" id="ap-suche" placeholder="Athlet suchen..." style="flex:1"
          oninput="apSuche(this.value)">
        <button class="btn btn-primary btn-sm" onclick="zeigeAthletProfilFormular()">+ Neues Profil</button>
      </div>
      <div id="ap-liste">
        ${profile.length === 0 ? '<p class="text-muted">Noch keine Profile angelegt.</p>' :
          `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px">
            ${profile.map(p => `
              <div style="border:1px solid var(--slzb-border);border-radius:10px;overflow:hidden;cursor:pointer"
                onclick="apProfilWaehlen(${JSON.stringify(p).replace(/"/g,'&quot;')})">
                <div style="height:120px;background:var(--slzb-bg-secondary);overflow:hidden">
                  ${p.bild_url
                    ? `<img src="${esc(p.bild_url)}" style="width:100%;height:100%;object-fit:cover;object-position:center 20%"
                        onerror="this.style.display='none'">`
                    : `<div style="height:100%;display:flex;align-items:center;justify-content:center;font-size:2.5rem">🏃</div>`}
                </div>
                <div style="padding:10px">
                  <div style="font-weight:700;font-size:.9rem">${esc(p.name)}</div>
                  <div style="font-size:.78rem;color:#888;margin-top:2px">${esc(p.sportart||'–')}${p.klasse?' · '+esc(p.klasse):''}</div>
                  ${p.kader ? `<div style="font-size:.72rem;color:#666">${esc(p.kader)}</div>` : ''}
                  <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
                    <button class="btn btn-primary btn-sm" style="font-size:.72rem;width:100%;margin-bottom:4px"
                      onclick="event.stopPropagation();apZurVeranstaltungHinzu(${JSON.stringify(p).replace(/\"/g,'&quot;')})">➕ Zur Veranstaltung</button>
                    ${Auth.canDo('erfassen') ? `<button class="btn btn-outline btn-sm" style="font-size:.72rem;width:100%;margin-bottom:4px"
                      onclick="event.stopPropagation();ergebnisAusProfilHinzufuegen(${JSON.stringify(p).replace(/\"/g,'&quot;')})">Ergebnis hinzufügen</button>` : ''}
                    <button class="btn btn-ghost btn-sm" style="font-size:.72rem;flex:1"
                      onclick="event.stopPropagation();zeigeAthletProfilFormular(${JSON.stringify(p).replace(/"/g,'&quot;')})">✏️ Bearbeiten</button>
                    <button class="btn btn-outline btn-sm" style="font-size:.72rem;width:100%;margin-top:4px"
                      onclick="event.stopPropagation();zeigeSchnellMeldungAusProfil(${JSON.stringify(p).replace(/\"/g,'&quot;')})">Meldung erstellen</button>
                    <button class="btn btn-ghost btn-sm" style="font-size:.72rem;color:#E2001A"
                      onclick="event.stopPropagation();apLoeschen('${p.id}')">🗑️</button>
                  </div>
                </div>
              </div>`).join('')}
          </div>`}
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

async function apSuche(suchbegriff) {
  const profile = await ladeAthletenProfile(suchbegriff);
  const liste = document.getElementById('ap-liste');
  if (!liste) return;
  if (!profile.length) { liste.innerHTML = '<p class="text-muted">Keine Profile gefunden.</p>'; return; }
  liste.innerHTML = `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px">
    ${profile.map(p => `
      <div style="border:1px solid var(--slzb-border);border-radius:10px;overflow:hidden;cursor:pointer"
        onclick="apProfilWaehlen(${JSON.stringify(p).replace(/"/g,'&quot;')})">
        <div style="height:100px;background:var(--slzb-bg-secondary);overflow:hidden">
          ${p.bild_url ? `<img src="${esc(p.bild_url)}" style="width:100%;height:100%;object-fit:cover">` : '<div style="height:100%;display:flex;align-items:center;justify-content:center;font-size:2rem">🏃</div>'}
        </div>
        <div style="padding:8px">
          <div style="font-weight:700;font-size:.88rem">${esc(p.name)}</div>
          <div style="font-size:.75rem;color:#888">${esc(p.sportart||'–')}</div>
          ${Auth.canDo('erfassen') ? `<button class="btn btn-outline btn-sm" style="margin-top:8px"
            onclick="event.stopPropagation();ergebnisAusProfilHinzufuegen(${JSON.stringify(p).replace(/\"/g,'&quot;')})">Ergebnis hinzufügen</button>` : ''}
          <button class="btn btn-ghost btn-sm" style="margin-top:8px"
            onclick="event.stopPropagation();zeigeSchnellMeldungAusProfil(${JSON.stringify(p).replace(/\"/g,'&quot;')})">Meldung erstellen</button>
        </div>
      </div>`).join('')}
  </div>`;
}


// ── Auto-Profil aus Meldung ───────────────────────────────────────────────────
// Erstellt automatisch ein Athleten-Profil wenn noch keines vorhanden
async function erstelleProfilAusMeldungWennNoetig(athletName, sportart, erfolgId) {
  if (!athletName || athletName === 'Athlet' || athletName === '–') return;
  try {
    // Prüfe ob Profil bereits existiert
    const vorhandene = await ladeAthletenProfile(athletName);
    if (vorhandene.length > 0) {
      // Profil existiert: verknüpfe Meldung mit Profil
      const profil = vorhandene[0];
      if (erfolgId && profil.id) {
        // Speichere Profil-ID in der Meldung
        await Backend.client.from('achievements')
          .update({ profil_id: profil.id })
          .eq('id', erfolgId)
      }
      return;
    }
    // Kein Profil → automatisch anlegen
    const nameParts = athletName.trim().split(' ');
    const vorname = nameParts.slice(0, -1).join(' ') || athletName;
    const nachname = nameParts.length > 1 ? nameParts[nameParts.length-1] : '';
    const neuesProfil = {
      name: athletName,
      vorname,
      nachname,
      sportart: sportart || null,
      aktualisiert_am: new Date().toISOString(),
    };
    const gespeichert = await speichereAthletProfil(neuesProfil);
    if (gespeichert?.id && erfolgId) {
      await Backend.client.from('achievements')
        .update({ profil_id: gespeichert.id })
        .eq('id', erfolgId)
    }
    console.info('[Auto-Profil] Erstellt für:', athletName);
  } catch(e) {
    console.warn('[Auto-Profil] Fehler:', e.message);
  }
}

// ── Erfolge eines Athleten laden ──────────────────────────────────────────────
async function ladeZentraleErgebnisseDesProfils(profilId) {
  try {
    const [direkt, team] = await Promise.all([
      Backend.client
        .from('competition_results')
        .select('*, competitions(name,location,starts_on,ends_on)')
        .eq('athlete_profile_id', profilId)
        .order('event_date', { ascending: false }),

      Backend.client
        .from('competition_result_participants')
        .select('result_id, competition_results(*, competitions(name,location,starts_on,ends_on))')
        .eq('athlete_profile_id', profilId)
    ]);

    if (direkt.error) {
      throw new Error(direkt.error.message);
    }

    if (team.error) {
      throw new Error(team.error.message);
    }

    const ergebnisse = [
      ...(direkt.data || []),
      ...(team.data || [])
        .map(item => item.competition_results)
        .filter(Boolean)
    ];

    const eindeutig = new Map();

    ergebnisse.forEach(ergebnis => {
      eindeutig.set(ergebnis.id, ergebnis);
    });

    return [...eindeutig.values()]
      .sort((a, b) =>
        String(b.event_date || '')
          .localeCompare(String(a.event_date || ''))
      );

  } catch (e) {
    console.warn('[Profil-Ergebnisse]', e.message);
    return [];
  }
}


function formatiereProfilErgebnis(ergebnis, profilId = '') {
  const comp =
    ergebnis.competitions?.name ||
    ergebnis.competition_name ||
    'Veranstaltung nicht hinterlegt';

  const ort =
    ergebnis.competitions?.location ||
    ergebnis.location ||
    '';

  const datum = ergebnis.event_date
    ? new Date(ergebnis.event_date + 'T00:00:00')
        .toLocaleDateString('de-DE')
    : '';

  const medalIcon =
    ergebnis.medal === 'Gold' ? '\u{1F947}' :
    ergebnis.medal === 'Silber' ? '\u{1F948}' :
    ergebnis.medal === 'Bronze' ? '\u{1F949}' :
    '\u{1F3C1}';

  const platz =
    ergebnis.placement
      ? ergebnis.placement + '. Platz'
      : '';

  const leistung =
    ergebnis.result_text ||
    [
      ergebnis.result_value,
      ergebnis.result_unit
    ].filter(v => v !== null && v !== undefined && v !== '')
     .join(' ');

  const hauptzeile = [
    ergebnis.discipline,
    platz,
    leistung
  ].filter(Boolean).join(' \u00b7 ');

  return `
    <div
      class="card"
      style="margin-bottom:8px;padding:12px 14px">
      <div style="display:flex;gap:10px;align-items:flex-start">
        <div style="font-size:1.45rem;line-height:1">
          ${medalIcon}
        </div>

        <div style="flex:1;min-width:0">
          <div style="font-weight:700">
            ${esc(hauptzeile || 'Ergebnis')}
          </div>

          <div
            class="text-sm"
            style="margin-top:3px">
            ${esc(comp)}
          </div>

          <div
            class="text-xs text-muted"
            style="margin-top:2px">
            ${esc(
              [datum, ort, ergebnis.round]
                .filter(Boolean)
                .join(' ? ')
            )}
          </div>

          ${ergebnis.short_info ? `
            <div
              class="text-xs"
              style="margin-top:6px">
              ${esc(ergebnis.short_info)}
            </div>
          ` : ''}
        </div>

        <div>
          <span class="badge">
            ${esc(ergebnis.status || '')}
          </span>
          ${typeof competitionResultDetailsOpen === 'function' ? `
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              style="margin-top:6px"
              onclick="competitionResultDetailsOpen('${esc(ergebnis.competition_id || '')}','${esc(ergebnis.id)}',null,'${esc(profilId)}')">
              Details
            </button>
          ` : ''}
          ${Auth.canDo('ausgaben') && typeof openSportsStoryOutput === 'function' ? `
            <button
              type="button"
              class="btn btn-outline btn-sm"
              style="margin-top:6px"
              onclick="athletenProfilErgebnisAusgabeOeffnen('${esc(profilId)}','${esc(ergebnis.id)}','${esc(ergebnis.competition_id || '')}')">
              Ausgabe erstellen
            </button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

async function athletenProfilErgebnisAusgabeOeffnen(profileId, resultId, competitionId) {
  if (!Auth.canDo('ausgaben')) {
    toast('Du bist nicht berechtigt, Ausgaben zu erstellen.', 'warning');
    return;
  }
  try {
    if (!(window._competitionsVerwaltung || []).some(item =>
      String(item.id) === String(competitionId)
    )) {
      await ladeCompetitionVerwaltung();
    }
    const competition = (window._competitionsVerwaltung || []).find(item =>
      String(item.id) === String(competitionId)
    );
    if (!competition) throw new Error('Die Veranstaltung zum Ergebnis ist nicht verfügbar.');
    openSportsStoryOutput(competition.id, 'single-result', {
      resultId,
      profileId
    });
  } catch (error) {
    toast(`Ausgabe konnte nicht vorbereitet werden: ${error.message}`, 'danger');
  }
}

function ergebnisAusProfilHinzufuegen(profil) {
  const profileId = String(profil?.id || '');
  if (!profileId) {
    toast('Das Profil besitzt keine gültige ID.', 'warning');
    return;
  }
  if (!Auth.canDo('erfassen')) {
    toast('Du bist nicht berechtigt, Ergebnisse zu erfassen.', 'warning');
    return;
  }

  document.querySelectorAll('.modal-overlay')
    .forEach(overlay => overlay.remove());

  navigateTo('ergebnis-erfassen', {
    athleteProfileId: profileId,
    resultReturnContext: {
      kind: 'profile',
      profile: {
        id: profileId,
        name: profil.name || '',
        vorname: profil.vorname || '',
        nachname: profil.nachname || '',
        sportart: profil.sportart || ''
      }
    }
  });
}

async function ladeUndZeigeZentraleProfilErgebnisse(profilId, containerId) {
  const container = document.getElementById(containerId);

  if (!container) return;

  container.innerHTML =
    '<div style="padding:12px;text-align:center"><div class="spinner"></div></div>';

  const ergebnisse =
    await ladeZentraleErgebnisseDesProfils(profilId);

  if (!ergebnisse.length) {
    container.innerHTML = `
      <div
        class="text-sm text-muted"
        style="padding:12px">
        Noch keine Ergebnisse erfasst.
      </div>
    `;
    return;
  }

  const gold =
    ergebnisse.filter(e => e.medal === 'Gold').length;

  const silber =
    ergebnisse.filter(e => e.medal === 'Silber').length;

  const bronze =
    ergebnisse.filter(e => e.medal === 'Bronze').length;

  container.innerHTML = `
    <div
      style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      <span class="badge">
        ${ergebnisse.length} Ergebnisse
      </span>

      ${gold ? `<span class="badge">\u{1F947} ${gold}</span>` : ''}
      ${silber ? `<span class="badge">\u{1F948} ${silber}</span>` : ''}
      ${bronze ? `<span class="badge">\u{1F949} ${bronze}</span>` : ''}
    </div>

    ${ergebnisse.map(ergebnis => formatiereProfilErgebnis(ergebnis, profilId)).join('')}
  `;
}

async function ladeZentraleProfilMedien(profilId) {
  const [direct, participationLinks] = await Promise.all([
    Backend.client
      .from('competition_results')
      .select('id,competition_id,event_date,discipline,result_type,competition_name,competitions(name)')
      .eq('athlete_profile_id', profilId),
    Backend.client
      .from('competition_result_participants')
      .select('result_id')
      .eq('athlete_profile_id', profilId)
  ]);

  if (direct.error) {
    throw new Error(`Einzelergebnisse konnten nicht geladen werden: ${direct.error.message}`);
  }
  if (participationLinks.error) {
    throw new Error(`Ergebnisbeteiligungen konnten nicht geladen werden: ${participationLinks.error.message}`);
  }

  const resultIds = [...new Set([
    ...(direct.data || []).map(result => result.id),
    ...(participationLinks.data || []).map(link => link.result_id)
  ].filter(Boolean).map(String))];

  if (!resultIds.length) {
    return { results: [], participants: [], media: [] };
  }

  const mediaSchema = typeof competitionResultMediaSchemaPruefen === 'function'
    ? await competitionResultMediaSchemaPruefen(Backend.client)
    : { available: false };
  const mediaFields =
    'id,result_id,storage_bucket,storage_path,media_type,caption,alt_text,created_at' +
    (mediaSchema.available ? ',creator,source,copyright_holder' : '');
  const [resultsQuery, participantsQuery, mediaQuery] = await Promise.all([
    Backend.client
      .from('competition_results')
      .select('id,competition_id,event_date,discipline,result_type,competition_name,competitions(name)')
      .in('id', resultIds),
    Backend.client
      .from('competition_result_participants')
      .select('result_id,athlete_profile_id')
      .in('result_id', resultIds),
    Backend.client
      .from('competition_result_media')
      .select(mediaFields)
      .in('result_id', resultIds)
      .eq('media_type', 'image')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
  ]);

  for (const [label, result] of [
    ['Ergebnisse', resultsQuery],
    ['Ergebnisbeteiligungen', participantsQuery],
    ['Ergebnismedien', mediaQuery]
  ]) {
    if (result.error) {
      throw new Error(`${label} konnten nicht geladen werden: ${result.error.message}`);
    }
  }

  return {
    results: resultsQuery.data || [],
    participants: participantsQuery.data || [],
    media: mediaQuery.data || []
  };
}

async function ladeUndZeigeProfilMedien(profilId, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML =
    '<div class="text-sm text-muted" style="padding:12px">Fotos & Medien werden geladen …</div>';

  try {
    const { results, participants, media } =
      await ladeZentraleProfilMedien(profilId);
    const resultsById = new Map(results.map(result => [String(result.id), result]));
    const participantCountByResult = new Map();
    for (const participant of participants) {
      const id = String(participant.result_id || '');
      participantCountByResult.set(id, (participantCountByResult.get(id) || 0) + 1);
    }

    const seenPaths = new Set();
    const resultImages = [];
    for (const item of media) {
      const bucket = item.storage_bucket || 'achievement-media';
      const path = String(item.storage_path || '');
      const result = resultsById.get(String(item.result_id || ''));
      if (!path || !result) continue;

      const dedupeKey = `${bucket}:${path}`;
      if (seenPaths.has(dedupeKey)) continue;
      seenPaths.add(dedupeKey);

      const storage = Backend.client.storage?.from(bucket);
      if (typeof storage?.createSignedUrl !== 'function') {
        throw new Error('Geschützte Bildvorschauen sind in dieser Anwendungsversion nicht verfügbar.');
      }
      const { data, error } = await storage.createSignedUrl(path, 300);
      if (error) {
        throw new Error(`Bildvorschau konnte nicht geladen werden: ${error.message}`);
      }

      const team = ['team', 'relay', 'mixed', 'match'].includes(
        String(result.result_type || '').toLowerCase()
      ) || (participantCountByResult.get(String(result.id)) || 0) > 1;
      resultImages.push({
        ...item,
        url: data?.signedUrl || '',
        result,
        team
      });
    }

    const profileImage = container.dataset.profileImage || '';
    const standardImage = profileImage
      ? `<article class="card" style="padding:10px">
          <img src="${esc(profileImage)}" alt="" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px">
          <div class="text-sm" style="margin-top:7px"><strong>Standard-Profilfoto</strong></div>
          <div class="text-xs text-muted">Bestehendes Profilbild. Veröffentlichung separat prüfen.</div>
        </article>`
      : '';

    const resultImagesHtml = resultImages.map(item => {
      const result = item.result;
      const eventName =
        result.competitions?.name ||
        result.competition_name ||
        'Veranstaltung nicht hinterlegt';
      const date = result.event_date
        ? new Date(`${result.event_date}T00:00:00`).toLocaleDateString('de-DE')
        : 'Datum nicht hinterlegt';
      const discipline = result.discipline || 'Ergebnisbezug nicht hinterlegt';
      const relationship = item.team ? 'Team-/Staffelfoto' : 'Einzelergebnisfoto';

      return `<article class="card" style="padding:10px">
        ${item.url
          ? `<img src="${esc(item.url)}" alt="${esc(item.alt_text || '')}" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px">`
          : '<div class="text-sm text-muted">Geschützte Vorschau nicht verfügbar.</div>'}
        <div class="text-sm" style="margin-top:7px"><strong>${esc(relationship)}</strong></div>
        <div class="text-xs text-muted">${esc(eventName)} · ${esc(date)}</div>
        <div class="text-xs text-muted">${esc(discipline)}</div>
        <div class="text-xs text-muted">${esc(item.caption || 'Keine Bildunterschrift')}</div>
        <div class="text-xs text-muted">Alternativtext: ${esc(item.alt_text || 'Nicht hinterlegt')}</div>
        <div class="text-xs text-muted">Fotograf/Urheber: ${esc(item.creator || 'Nicht hinterlegt')}</div>
        <div class="text-xs text-muted">Bildquelle: ${esc(item.source || 'Nicht hinterlegt')}</div>
        ${item.copyright_holder
          ? `<div class="text-xs text-muted">Copyright-Inhaber: ${esc(item.copyright_holder)}</div>`
          : ''}
        <div class="text-xs text-muted">Ausgabefreigabe: nicht im Ergebnismedien-Schema erfasst</div>
      </article>`;
    }).join('');

    container.innerHTML = standardImage || resultImagesHtml
      ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px">${standardImage}${resultImagesHtml}</div>`
      : '<div class="text-sm text-muted" style="padding:12px">Noch keine eindeutig zugeordneten Medien vorhanden.</div>';
  } catch (error) {
    console.error('[Profil-Medien]', error);
    container.innerHTML =
      `<div class="alert alert-danger">${esc(error.message || 'Profilmedien konnten nicht geladen werden.')}</div>`;
  }
}


async function ladeErfolgeDesProfils(profilId, profilName) {
  try {
    // Methode 1: über profil_id Spalte
    const { data: viaId } = await Backend.client
      .from('achievements')
      .select('id,title,sport_id,event_date,placement,medal,status,result_text')
      .eq('profil_id', profilId)
      .is('deleted_at', null)
      .order('event_date', { ascending: false })
      .limit(20);

    if (viaId?.length) return viaId;

    // Methode 2: über Athletenname in beteiligte (Fallback)
    const { data: viaBeteiligte } = await Backend.client
      .from('achievements')
      .select('id,title,sport_id,event_date,placement,medal,status,result_text,achievement_participants!inner(participant_role)')
      .ilike('achievement_participants.participant_role', `%${profilName}%`)
      .is('deleted_at', null)
      .order('event_date', { ascending: false })
      .limit(20);

    return viaBeteiligte || [];
  } catch(e) {
    console.warn('[Profil-Erfolge]', e.message);
    return [];
  }
}

function zeigeAthletProfilFormular(profil = null, options = {}) {
  window._apProfilKontext = options || {};
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';

  modal.style.maxHeight = '92vh';
  modal.style.display = 'flex';
  modal.style.flexDirection = 'column';
  modal.style.overflow = 'hidden';

  modal.style.maxWidth = '500px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>${profil ? '✏️ Profil bearbeiten' : '+ Neues Athleten-Profil'}</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body" style="overflow-y:auto;overscroll-behavior:contain;flex:1;min-height:0">
      <div class="form-row cols-2">
        <div class="form-group">
          <label>Vorname <span class="required">*</span></label>
          <input type="text" id="ap-vorname" value="${esc(profil?.vorname||'')}" placeholder="Max">
        </div>
        <div class="form-group">
          <label>Nachname <span class="required">*</span></label>
          <input type="text" id="ap-nachname" value="${esc(profil?.nachname||'')}" placeholder="Mustermann">
        </div>
        <div class="form-group">
          <label>Sportart</label>
          <input type="text" id="ap-sportart" value="${esc(profil?.sportart||'')}" list="ap-sportarten-list" placeholder="z.B. Eisschnelllauf">
          <datalist id="ap-sportarten-list">${(typeof SLZB_DB !== 'undefined' ? SLZB_DB.sportarten : []).map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist>
        </div>
        <div class="form-group">
          <label>Klasse / Jahrgang</label>
          <input type="text" id="ap-klasse" value="${esc(profil?.klasse||'')}" placeholder="z.B. 11b">
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label>Kader / Kategorie</label>
          <input type="text" id="ap-kader" value="${esc(profil?.kader||'')}" placeholder="z.B. Nationalkader U20">
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label>Standardbild</label>
          <input type="file" id="ap-bild" accept="image/jpeg,image/png,image/webp"
            onchange="apBildVorschau(this)">
          ${profil?.bild_url ? `<img src="${esc(profil.bild_url)}" id="ap-bild-preview"
            style="max-height:80px;max-width:100%;margin-top:6px;border-radius:6px;object-fit:cover">` :
            `<img id="ap-bild-preview" src="" style="display:none;max-height:80px;max-width:100%;margin-top:6px;border-radius:6px;object-fit:cover">`}
        </div>
        <div class="form-group" style="grid-column:1/-1">
          <label>Notizen</label>
          <textarea id="ap-notizen" rows="2" placeholder="Interne Notizen..."
            style="width:100%;resize:vertical">${esc(profil?.notizen||'')}</textarea>
        </div>
      </div>
    </div>
    ${profil?.id ? `
    <div class="card mb-3" style="margin:0 0 12px">
      <div class="card-header" style="padding:10px 16px;display:flex;align-items:center;justify-content:space-between">
        <h3 style="font-size:.88rem;margin:0">\u{1F3C6} Ergebnisse</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="ladeUndZeigeZentraleProfilErgebnisse(\'${profil.id}\',\'ap-zentrale-ergebnisse\')">Laden</button>
          ${Auth.canDo('erfassen') ? `<button class="btn btn-primary btn-sm" onclick="ergebnisAusProfilHinzufuegen(${JSON.stringify(profil).replace(/\"/g,'&quot;')})">Ergebnis hinzufügen</button>` : ''}
        </div>
      </div>
      <div id="ap-zentrale-ergebnisse" style="padding:8px 16px">
        <div class="text-sm text-muted">Noch keine Ergebnisse geladen.</div>
      </div>
    </div>` : ''}
    ${profil?.id ? `
    <div class="card mb-3" style="margin:0 0 12px">
      <div class="card-header" style="padding:10px 16px;display:flex;align-items:center;justify-content:space-between">
        <h3 style="font-size:.88rem;margin:0">🏆 Bisherige Erfolge</h3>
        <button class="btn btn-ghost btn-sm" onclick="ladeUndZeigeProfilErfolge('${profil.id}','${esc(profil.name||'')}',this)">
          Laden
        </button>
      </div>
      <div id="ap-erfolge-liste" style="padding:8px 16px;font-size:.82rem;color:var(--slzb-text-muted)">
        ← Klicke "Laden" um Erfolge anzuzeigen
      </div>
    </div>` : ''}
    ${profil?.id ? `
    <div class="card mb-3" style="margin:0 0 12px">
      <div class="card-header" style="padding:10px 16px;display:flex;align-items:center;justify-content:space-between">
        <h3 style="font-size:.88rem;margin:0">Fotos & Medien</h3>
        <button class="btn btn-ghost btn-sm" onclick="ladeUndZeigeProfilMedien('${profil.id}','ap-profil-medien')">Laden</button>
      </div>
      <div id="ap-profil-medien" data-profile-image="${esc(profil.bild_url || '')}" style="padding:8px 16px">
        <div class="text-sm text-muted">Medien werden nur aus eindeutigen Profil- und Ergebnisbeteiligungen geladen.</div>
      </div>
    </div>` : ''}
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-primary" onclick="apSpeichern('${profil?.id||''}')">💾 Speichern</button>
    </div>`;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);

  const previousBodyOverflow =
    document.body.style.overflow;

  document.body.style.overflow = 'hidden';

  const profilModalObserver =
    new MutationObserver(() => {
      if (!document.body.contains(overlay)) {
        document.body.style.overflow =
          previousBodyOverflow;

        profilModalObserver.disconnect();
      }
    });

  profilModalObserver.observe(
    document.body,
    {
      childList: true,
      subtree: true
    }
  );

}

function apBildVorschau(input) {
  const file = input?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const preview = document.getElementById('ap-bild-preview');
    if (preview) { preview.src = ev.target.result; preview.style.display = 'block'; }
    window._apBildDataUrl = ev.target.result;
  };
  reader.readAsDataURL(file);
}

async function apSpeichern(existingId) {
  const vorname = document.getElementById('ap-vorname')?.value.trim();
  const nachname = document.getElementById('ap-nachname')?.value.trim();
  // Schema-Validierung
  const fehler = typeof validiereNachSchema === 'function' && typeof VALIDIERUNGSREGELN !== 'undefined'
    ? validiereNachSchema({ vorname, nachname }, VALIDIERUNGSREGELN.athletenProfil || {})
    : (!vorname || !nachname ? ['Vor- und Nachname sind Pflichtfelder'] : []);
  if (fehler.length) { toast(fehler[0], 'warning'); return; }

  const name = `${vorname} ${nachname}`.trim();
  let bildUrl = null;
  let storagePath = null;

  // Bild hochladen wenn vorhanden
  if (window._apBildDataUrl) {
    try {
      const response = await fetch(window._apBildDataUrl);
      const blob = await response.blob();
      const dateiname = `${Auth.id()}/${name.replace(/\s+/g,'_')}_${Date.now()}.jpg`;
      const { data: uploadData, error: uploadErr } = await Backend.client.storage
        .from('achievement-media')
        .upload(dateiname, blob, { contentType: 'image/jpeg', upsert: true });
      if (!uploadErr) {
        storagePath = uploadData.path;
        const { data: pubData } = Backend.client.storage
          .from('achievement-media').getPublicUrl(storagePath);
        bildUrl = pubData?.publicUrl || null;
      }
    } catch(e) { console.warn('Bild-Upload:', e.message); }
    window._apBildDataUrl = null;
  }

  const profil = {
    ...(existingId ? { id: existingId } : {}),
    name,
    vorname,
    nachname,
    sportart: document.getElementById('ap-sportart')?.value.trim() || null,
    klasse: document.getElementById('ap-klasse')?.value.trim() || null,
    kader: document.getElementById('ap-kader')?.value.trim() || null,
    notizen: document.getElementById('ap-notizen')?.value.trim() || null,
    ...(bildUrl ? { bild_url: bildUrl, storage_path: storagePath } : {}),
  };

  try {
    const gespeichert = await speichereAthletProfil(profil);
    toast(`✅ Profil "${name}" gespeichert`, 'success');
    document.querySelector('.modal-overlay')?.remove();
    window._apBildDataUrl = null;

    const callback = window._apProfilKontext?.onSaved;
    window._apProfilKontext = null;

    if (typeof callback === 'function') {
      await callback(gespeichert);
    }
  } catch(e) {
    toast('Fehler: ' + e.message, 'danger');
  }
}

async function apLoeschen(id) {
  if (!confirm('Profil wirklich löschen?')) return;
  try {
    await loescheAthletProfil(id);
    toast('Profil gelöscht', 'info');
    document.querySelector('.modal-overlay')?.remove();
    zeigeAthletenProfileVerwaltung();
  } catch(e) { toast('Fehler: ' + e.message, 'danger'); }
}

// Profil in Athletenvorstellung laden

// Erfolge eines Profils laden und anzeigen
async function ladeUndZeigeProfilErfolge(profilId, profilName, btn) {
  const container = document.getElementById('ap-erfolge-liste');
  if (!container) return;
  if (btn) { btn.disabled = true; btn.textContent = '⏳'; }

  const erfolge = await ladeErfolgeDesProfils(profilId, profilName);

  if (!erfolge.length) {
    container.innerHTML = '<p style="color:var(--slzb-text-muted);margin:0">Noch keine Erfolge gefunden.</p>';
    if (btn) { btn.disabled = false; btn.textContent = 'Laden'; }
    return;
  }

  const monatNamen = ['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  container.innerHTML = erfolge.map(e => {
    const datum = e.event_date ? new Date(e.event_date) : null;
    const datumStr = datum ? `${datum.getDate()}. ${monatNamen[datum.getMonth()]} ${datum.getFullYear()}` : '';
    const medaille = e.medal && e.medal !== 'keine' ? {Gold:'🥇',Silber:'🥈',Bronze:'🥉'}[e.medal] || '' : '';
    const platz = e.placement ? `${e.placement}. Platz` : '';
    return `<div style="padding:6px 0;border-bottom:1px solid var(--slzb-border);display:flex;align-items:center;gap:8px;cursor:pointer"
      onclick="navigateTo('erfolg-detail',{currentErfolgId:'${e.id}'});this.closest('.modal-overlay').remove()">
      <span style="font-size:1.1rem">${medaille || '🏅'}</span>
      <div style="flex:1">
        <div style="font-weight:600;font-size:.82rem">${esc(e.title||'–')}</div>
        <div style="font-size:.72rem;color:var(--slzb-text-muted)">${datumStr}${platz?' · '+platz:''}</div>
      </div>
      <span style="font-size:.7rem;color:var(--slzb-primary)">→</span>
    </div>`;
  }).join('');

  if (btn) { btn.disabled = false; btn.textContent = '↻'; }
}


// ── Profil zu Veranstaltung hinzufügen (Mehrfachauswahl) ─────
function apZurVeranstaltungHinzu(erstesProfilJson) {
  ladeAthletenProfile().then(alleProfile => {
    const veranstaltungen = ladeGespeicherteVeranstaltungen();
    const erstesProfilObj = typeof erstesProfilJson === 'string'
      ? JSON.parse(erstesProfilJson.replace(/&quot;/g,'"'))
      : erstesProfilJson;

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.style.maxWidth = '540px';

    window._apAuswahl = new Set([erstesProfilObj.id]);
    window._apAlleProfile = alleProfile;

    modal.innerHTML = `
      <div class="modal-header">
        <h3>➕ Profile zu Veranstaltung</h3>
        <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
      </div>
      <div class="modal-body">
        <div style="font-size:.78rem;font-weight:700;color:var(--slzb-text-muted);
                    text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">
          Athleten auswählen <span style="font-weight:400;text-transform:none">(Mehrfachauswahl)</span>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px">
          ${alleProfile.map(p => `
            <div onclick="apToggleAuswahl('${p.id}',this)"
              style="display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:8px;
                     border:2px solid ${p.id===erstesProfilObj.id?'#003366':'var(--slzb-border)'};
                     background:${p.id===erstesProfilObj.id?'rgba(0,51,102,.1)':'var(--slzb-bg-secondary)'};
                     cursor:pointer;transition:all .15s;user-select:none" data-selected="${p.id===erstesProfilObj.id?'1':'0'}">
              ${p.bild_url
                ? `<img src="${esc(p.bild_url)}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;flex-shrink:0">`
                : `<div style="width:32px;height:32px;border-radius:50%;background:#003366;display:flex;align-items:center;justify-content:center;color:#fff;font-size:.8rem;flex-shrink:0">${esc(p.name.slice(0,2).toUpperCase())}</div>`}
              <div>
                <div style="font-weight:700;font-size:.85rem">${esc(p.name)}</div>
                <div style="font-size:.72rem;color:var(--slzb-text-muted)">${esc(p.sportart||'–')}</div>
              </div>
              <div id="ap-check-${p.id}" style="margin-left:auto;font-size:1.1rem">${p.id===erstesProfilObj.id?'✅':'○'}</div>
            </div>`).join('')}
        </div>
        <div style="font-size:.78rem;font-weight:700;color:var(--slzb-text-muted);
                    text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Ziel-Veranstaltung</div>
        ${veranstaltungen.map(v => `
          <div onclick="apFuegeAuswahlZuVeranstaltungHinzu('${v.id}')"
            style="border:1px solid var(--slzb-border);border-radius:8px;padding:10px 14px;
                   margin-bottom:6px;cursor:pointer;transition:border-color .15s"
            onmouseover="this.style.borderColor='#003366'" onmouseout="this.style.borderColor='var(--slzb-border)'">
            <div style="font-weight:700;font-size:.88rem">${esc(v.veranstaltung)}</div>
            <div style="font-size:.75rem;color:var(--slzb-text-muted)">${v.sportart?esc(v.sportart)+' · ':''}${(v.athleten||[]).length} Athlet(en)</div>
          </div>`).join('')}
        <button class="btn btn-outline" style="width:100%;margin-top:8px"
          onclick="apFuegeAuswahlZuNeuerVeranstaltung()">✨ Neue Veranstaltung erstellen</button>
      </div>
      <div class="modal-footer">
        <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
        <span id="ap-auswahl-count" style="font-size:.82rem;color:var(--slzb-text-muted);align-self:center">1 ausgewählt</span>
      </div>`;

    overlay.appendChild(modal);
    overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
    document.body.appendChild(overlay);
  });
}

function apToggleAuswahl(profilId, el) {
  if (!window._apAuswahl) window._apAuswahl = new Set();
  const check = document.getElementById('ap-check-'+profilId);
  if (window._apAuswahl.has(profilId)) {
    window._apAuswahl.delete(profilId);
    el.style.borderColor = 'var(--slzb-border)';
    el.style.background = 'var(--slzb-bg-secondary)';
    if (check) check.textContent = '○';
  } else {
    window._apAuswahl.add(profilId);
    el.style.borderColor = '#003366';
    el.style.background = 'rgba(0,51,102,.1)';
    if (check) check.textContent = '✅';
  }
  const cnt = document.getElementById('ap-auswahl-count');
  if (cnt) cnt.textContent = window._apAuswahl.size + ' ausgewählt';
}

async function apFuegeAuswahlZuVeranstaltungHinzu(veranstaltungsId) {
  const profile = (window._apAlleProfile||[]).filter(p => (window._apAuswahl||new Set()).has(p.id));
  if (!profile.length) { toast('Bitte mindestens ein Profil auswählen', 'warning'); return; }
  document.querySelectorAll('.modal-overlay').forEach(o => o.remove());
  const liste = ladeGespeicherteVeranstaltungen();
  const v = liste.find(x => x.id === veranstaltungsId);
  if (!v) return;
  window._avGespeicherteDaten = {
    veranstaltung: v.veranstaltung, ort: v.ort||'', sportart: v.sportart||'',
    format: v.format||'carousel', teamfotoUrl: v.teamfotoUrl||null,
    athleten: (v.athleten||[]).map(a => ({...a, erfolgeStr: a.erfolge?.join(', ')||'', startsStr: a.starts?.join('\n')||'', bildUrl: a.bildUrl||null, bildObj: null}))
  };
  zeigeAthletenVorstellungMitDaten();
  setTimeout(async () => {
    for (const p of profile) {
      await apProfilWaehlen(p, false); // false = Modal nicht schließen
      await new Promise(r=>setTimeout(r,300));
    }
    toast('✅ '+profile.length+' Athlet(en) zu "'+v.veranstaltung+'" hinzugefügt', 'success');
  }, 800);
}

async function apFuegeAuswahlZuNeuerVeranstaltung() {
  const profile = (window._apAlleProfile||[]).filter(p => (window._apAuswahl||new Set()).has(p.id));
  if (!profile.length) { toast('Bitte mindestens ein Profil auswählen', 'warning'); return; }
  document.querySelectorAll('.modal-overlay').forEach(o => o.remove());
  window._avGespeicherteDaten = null;
  zeigeAthletenVorstellung();
  setTimeout(async () => {
    for (const p of profile) { await apProfilWaehlen(p, false); await new Promise(r=>setTimeout(r,300)); }
    toast('✅ '+profile.length+' Athlet(en) hinzugefügt – bitte Veranstaltungsname eingeben', 'info');
    setTimeout(() => {
      const el = document.getElementById('av-veranstaltung');
      if (el) { el.focus(); el.select(); }
    }, 200);
  }, 800);
}

// ── Schnell-Meldung direkt aus Profil ────────────────────────────
function zeigeSchnellMeldungAusProfil(profil) {
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '480px';

  const mi = {1:'🥇',2:'🥈',3:'🥉'};

  modal.innerHTML = `
    <div class="modal-header" style="background:linear-gradient(135deg,#003366,#001F4D);color:#fff;border-radius:14px 14px 0 0">
      <div>
        <h3 style="color:#fff">Meldung erstellen</h3>
        <div style="font-size:.78rem;color:rgba(255,255,255,.6)">${esc(profil.name)} · ${esc(profil.sportart||'')}</div>
      </div>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()" style="color:#fff">✕</button>
    </div>
    <div class="modal-body" style="padding:16px">
      <div class="alert alert-info" style="margin-bottom:12px">
        Redaktionelle Meldung. Für ein kanonisches Wettkampfergebnis bitte „Ergebnis hinzufügen“ verwenden.
      </div>
      <div class="form-group mb-3">
        <label style="font-weight:700;font-size:.82rem;text-transform:uppercase;letter-spacing:.05em;color:var(--slzb-text-muted)">Wettbewerb / Veranstaltung</label>
        <input type="text" id="sm-wettbewerb" placeholder="z.B. Deutsche Meisterschaft"
          style="width:100%;margin-top:4px" list="sm-wb-list">
        <datalist id="sm-wb-list">
          ${ladeGespeicherteVeranstaltungen().map(v => `<option value="${esc(v.veranstaltung)}">`).join('')}
        </datalist>
      </div>
      <div class="form-group mb-3">
        <label style="font-weight:700;font-size:.82rem;text-transform:uppercase;letter-spacing:.05em;color:var(--slzb-text-muted)">Platzierung</label>
        <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
          ${[1,2,3,4,5,6,7,8].map(p => `
            <button onclick="smSetPlatz(${p},this)"
              style="flex:1;min-width:44px;padding:10px 4px;border-radius:8px;border:2px solid var(--slzb-border);
                     background:var(--slzb-bg-secondary);font-size:.95rem;font-weight:800;cursor:pointer;font-family:inherit">
              ${mi[p]||p+'.'}</button>`).join('')}
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
        <div class="form-group">
          <label style="font-size:.78rem;font-weight:700;color:var(--slzb-text-muted)">Disziplin</label>
          <input type="text" id="sm-disziplin" placeholder="z.B. 1000m" style="width:100%;margin-top:4px">
        </div>
        <div class="form-group">
          <label style="font-size:.78rem;font-weight:700;color:var(--slzb-text-muted)">Datum</label>
          <input type="date" id="sm-datum" value="${new Date().toISOString().slice(0,10)}" style="width:100%;margin-top:4px">
        </div>
      </div>
      <div id="sm-vorschau" style="background:var(--slzb-bg-secondary);border-radius:8px;padding:10px 14px;
           font-size:.82rem;color:var(--slzb-text-muted);border:1px solid var(--slzb-border)">
        ← Wettbewerb und Platz wählen
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-outline" onclick="smEinreichen(false, ${JSON.stringify(profil).replace(/"/g,'&quot;')})">📋 Nur Meldung</button>
      <button class="btn btn-primary" onclick="smEinreichen(true, ${JSON.stringify(profil).replace(/"/g,'&quot;')})">🖼️ Meldung + Poster</button>
    </div>`;

  window._smPlatz = null;
  window._smProfil = profil;

  overlay.appendChild(modal);
  schutzeModalVorAussenklick(overlay, modal);
  document.body.appendChild(overlay);
}

function smSetPlatz(platz, btn) {
  window._smPlatz = platz;
  const farben = {1:'#C9A227',2:'#8A9BB0',3:'#C2783A'};
  document.querySelectorAll('[onclick^="smSetPlatz"]').forEach(b => {
    b.style.borderColor = 'var(--slzb-border)';
    b.style.background = 'var(--slzb-bg-secondary)';
  });
  const f = farben[platz] || '#003366';
  btn.style.borderColor = f;
  btn.style.background = f;
  btn.style.color = platz <= 3 ? '#000' : '#fff';
  // Vorschau
  const wb = document.getElementById('sm-wettbewerb')?.value.trim();
  const disziplin = document.getElementById('sm-disziplin')?.value.trim();
  const mi = {1:'🥇',2:'🥈',3:'🥉'};
  const vorschau = document.getElementById('sm-vorschau');
  if (vorschau && wb) {
    vorschau.innerHTML = `✅ <strong>${esc(window._smProfil?.name)}</strong> · ${mi[platz]||platz+'.'} Platz${disziplin?' – '+esc(disziplin):''} bei ${esc(wb)}`;
    vorschau.style.color = 'var(--slzb-text)';
    vorschau.style.borderColor = '#4caf50';
  }
}

async function smEinreichen(mitPoster, profilJson) {
  const profil = typeof profilJson === 'string' ? JSON.parse(profilJson.replace(/&quot;/g,'"')) : profilJson;
  const platz = window._smPlatz;
  const wb = document.getElementById('sm-wettbewerb')?.value.trim();
  const disziplin = document.getElementById('sm-disziplin')?.value.trim();
  const datum = document.getElementById('sm-datum')?.value;

  if (!wb) { toast('Bitte Wettbewerb eingeben', 'warning'); return; }
  if (!platz) { toast('Bitte Platzierung wählen', 'warning'); return; }

  document.querySelector('.modal-overlay')?.remove();
  toast('⏳ Meldung wird eingereicht...', 'info');

  try {
    const sportartObj = (typeof SLZB_DB !== 'undefined')
      ? SLZB_DB.sportarten.find(s => s.name === profil.sportart)
      : null;

    const meldungsDaten = {
      meldungsart:  'Einzelerfolg',
      titel:        `${platz}. Platz${disziplin?' – '+disziplin:''} bei ${wb}`,
      sportartId:   sportartObj?.id || null,
      sportartText: profil.sportart || '',
      disziplin:    disziplin || '',
      wettbewerbText: wb,
      datum:        datum || new Date().toISOString().slice(0,10),
      platzierung:  platz,
      medaille:     platz===1?'Gold':platz===2?'Silber':platz===3?'Bronze':'keine',
      status:       'Eingereicht',
    };
    const beteiligte = [{ schuelerId: null, anzeigename: profil.name, rolle: 'Athlet',
                          einwilligungsstatus: 'Nicht geprüft', profilId: profil.id }];

    const result = await DB.erstelleErfolg(meldungsDaten, beteiligte);
    if (!result.ok) throw new Error(result.fehler);

    APP._erfolgeCache = null;
    toast(`✅ Meldung ${result.nr} eingereicht!`, 'success');

    if (mitPoster) {
      if (typeof pruefeDatenschutzKanal !== 'function') {
        toast('Datenschutzprüfung nicht verfügbar. Das Poster bleibt gesperrt.', 'warning');
        return;
      }
      const privacy = await pruefeDatenschutzKanal(
        [profil.name],
        'social',
        {
          requiresPhoto: Boolean(profil.bild_url),
          sourceType: 'achievement',
          sourceId: result.id
        }
      );
      if (!privacy.allowed) {
        toast('Datenschutzprüfung verhindert den Poster-Download.', 'warning');
        return;
      }
      // Poster erstellen
      const W = 1080, H = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = W; canvas.height = H;
      const ctx = canvas.getContext('2d');
      window._bildOffset = { x:0.5, y:0.2 }; window._bildZoom = 1.0;
      let bild = null;
      if (profil.bild_url) {
        bild = await new Promise(res => {
          const img = new Image(); img.onload = () => res(img); img.onerror = () => res(null);
          img.src = profil.bild_url;
        });
      }
      await zeichneAthletPortrait(ctx, W, H, {
        name: profil.name, vorname: profil.vorname, nachname: profil.nachname,
        sportart: profil.sportart || '', veranstaltung: wb, kader: disziplin || '',
        erfolge: [`${platz}. Platz${disziplin?' – '+disziplin:''}`],
        bild, akzent: 'rot',
      });
      const a = document.createElement('a');
      a.download = `SLZB_${profil.name.replace(/\s+/g,'_')}_${datum||'heute'}.png`;
      canvas.toBlob(blob => { a.href = URL.createObjectURL(blob); a.click(); }, 'image/png');
      toast('✅ Poster heruntergeladen!', 'success');
    }
  } catch(e) {
    toast('Fehler: ' + e.message, 'danger');
  }
}
async function apProfilWaehlen(profil) {
  document.querySelector('.modal-overlay')?.remove();
  // Finde den nächsten freien Athleten-Slot oder füge neuen hinzu
  const liste = document.getElementById('av-athleten-liste');
  if (!liste) { toast('Bitte zuerst das Athletenvorstellungs-Formular öffnen', 'warning'); return; }

  avAthletHinzu();
  const id = _avCounter;
  setTimeout(async () => {
    const setVal = (elId, val) => { const el = document.getElementById(elId); if (el && val) el.value = val; };
    setVal(`av-vorname-${id}`, profil.vorname || profil.name.split(' ')[0]);
    setVal(`av-nachname-${id}`, profil.nachname || profil.name.split(' ').slice(1).join(' '));
    setVal(`av-kader-${id}`, profil.kader);
    // Profil-ID für spätere Aktualisierung speichern
    const profilIdEl = document.getElementById(`av-athlet-${id}`);
    if (profilIdEl && profil.id) profilIdEl.dataset.profilId = profil.id;
    if (profil.bild_url) {
      const preview = document.getElementById(`av-bild-preview-${id}`);
      if (preview) { preview.src = profil.bild_url; preview.style.display = 'block'; }
      // Bild als DataURL laden
      try {
        const res = await fetch(profil.bild_url);
        const blob = await res.blob();
        const reader = new FileReader();
        reader.onload = ev => {
          const img = new Image();
          img.onload = () => { window[`_avBildObj_${id}`] = img; };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(blob);
      } catch(e) { console.warn('Profil-Bild:', e.message); }
    }
    toast(`✅ ${profil.name} hinzugefügt`, 'success');
  }, 100);
}

// ══════════════════════════════════════════════════════════════
// ERGEBNIS-UPDATE AUS WORKSPACE
// ══════════════════════════════════════════════════════════════
