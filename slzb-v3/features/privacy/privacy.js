// ============================================================
// SLZB-Erfolge v3 - Datenschutz
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Excel-Import ──────────────────────────────────────────────
async function renderDatenschutzImport() {
  const { data: eintraege } = await Backend.client
    .from('datenschutz_widerspruch')
    .select('*')
    .order('nachname');

  const anzahl = eintraege?.length || 0;

  return `<div class="page">
    <div class="page-header">
      <h1>🔒 Datenschutz-Negativliste</h1>
      <p class="text-muted">Schüler/innen mit Widerspruch zur Veröffentlichung – Import aus Excel</p>
    </div>

    <div class="card mb-4">
      <div class="card-header"><h2>📥 Excel-Datei importieren</h2></div>
      <div class="card-body">
        <div class="alert alert-warning mb-3">
          <span class="alert-icon">⚠️</span>
          <span><strong>Datenschutz:</strong> Diese Daten sind vertraulich. Nur Datenschutzbeauftragte und Admins haben Zugriff.</span>
        </div>
        <div class="form-group mb-3">
          <label>Excel-Datei (.xlsx) <span class="required">*</span></label>
          <input type="file" id="ds-excel-datei" accept=".xlsx,.xls,.csv">
          <div class="form-hint">Format: Name | Vorname | Klasse | Name-Print | Name-Presse | Name-Homepage | Name-Events | Name-Social | Foto-Print | Foto-Presse | Foto-Homepage | Foto-Events | Foto-Social</div>
        </div>
        <div class="form-group mb-3">
          <label>Schuljahr</label>
          <input type="text" id="ds-schuljahr" value="2026/27" style="max-width:120px">
        </div>
        <div class="alert alert-info mb-3">
          <span class="alert-icon">ℹ️</span>
          <span>X oder x in einer Zelle = Widerspruch. Leere Zelle = keine Einschränkung.</span>
        </div>
        <button class="btn btn-primary" onclick="importiereDatenschutzExcel()">📥 Importieren</button>
        <button class="btn btn-danger btn-sm ml-2" onclick="loescheDatenschutzListe()" style="margin-left:8px">🗑️ Liste leeren</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <h2>📋 Aktuelle Liste (${anzahl} Einträge)</h2>
        <button class="btn btn-ghost btn-sm" onclick="navigateTo('einwilligungen')">↻ Aktualisieren</button>
      </div>
      <div class="card-body">
        ${!anzahl ? '<p class="text-muted">Noch keine Einträge. Bitte Excel-Datei importieren.</p>' :
        `<div class="table-wrap"><table style="font-size:.82rem">
          <thead><tr>
            <th>Name</th><th>Klasse</th>
            <th title="Name-Print">N-P</th><th title="Name-Presse">N-Pr</th>
            <th title="Name-Homepage">N-H</th><th title="Name-Events">N-E</th>
            <th title="Name-Social">N-S</th>
            <th title="Foto-Print">F-P</th><th title="Foto-Presse">F-Pr</th>
            <th title="Foto-Homepage">F-H</th><th title="Foto-Events">F-E</th>
            <th title="Foto-Social">F-S</th>
          </tr></thead>
          <tbody>
            ${eintraege.map(e => `<tr>
              <td><strong>${esc(e.nachname)}</strong>, ${esc(e.vorname)}</td>
              <td>${esc(e.klasse||'–')}</td>
              ${['name_print','name_presse','name_homepage','name_events','name_social',
                 'foto_print','foto_presse','foto_homepage','foto_events','foto_social']
                .map(f => `<td style="text-align:center">${e[f]?'<span style="color:#E2001A;font-weight:700">✗</span>':'<span style="color:#888">–</span>'}</td>`).join('')}
            </tr>`).join('')}
          </tbody>
        </table></div>`}
      </div>
    </div>
  </div>`;
}

async function importiereDatenschutzExcel() {
  const datei = document.getElementById('ds-excel-datei')?.files?.[0];
  const schuljahr = document.getElementById('ds-schuljahr')?.value || '2026/27';
  if (!datei) { toast('Bitte Excel-Datei auswählen', 'warning'); return; }

  toast('⏳ Wird verarbeitet...', 'info');

  try {
    // SheetJS für Excel + CSV
    if (!window.XLSX) {
      await new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
        s.onload = res; s.onerror = rej;
        document.head.appendChild(s);
      });
    }
    const arrayBuffer = await datei.arrayBuffer();
    const wb = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    const istX = (v) => {
      if (!v && v !== 0) return false;
      const s = String(v).trim().toLowerCase();
      return s === 'x' || s === '1' || s === 'ja' || s === 'yes' || s === 'true';
    };

    // ── Automatische Spaltenerkennung ──────────────────────────
    // Suche die Header-Zeile (enthält "Name" oder "Nachname")
    // und erkenne ob eine Nummerierungsspalte vorhanden ist
    let headerZeile = 0;
    let colOffset = 0; // 0 = keine Nummerierungsspalte, 1 = Nummerierungsspalte vorhanden

    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const row = rows[i].map(c => String(c||'').trim().toLowerCase());
      // Prüfe ob diese Zeile eine Header-Zeile ist
      const hasName = row.some(c => c === 'name' || c === 'nachname' || c === 'familienname');
      if (hasName) {
        headerZeile = i;
        // Prüfe ob erste Spalte eine Nummerierung ist (Nr., lfd., #, Nummer)
        const firstCol = row[0];
        // Nummerierungsspalte erkennen: nur wenn explizit Nr./lfd. oder Zahl
        // NICHT bei leerer erster Spalte (könnte auch Nachname-Spalte ohne Header sein)
        if (firstCol === 'nr' || firstCol === 'nr.' || firstCol === 'lfd' || firstCol === '#' ||
            firstCol === 'nummer' || firstCol === 'lfd.' || firstCol === 'no' ||
            /^\d+$/.test(firstCol)) {
          colOffset = 1;
        }
        break;
      }
    }

    // Spalten-Mapping basierend auf Header-Zeile
    const headerRow = rows[headerZeile].map(c => String(c||'').trim().toLowerCase());
    const findCol = (...namen) => {
      for (const name of namen) {
        const idx = headerRow.findIndex(h => h.includes(name));
        if (idx >= 0) return idx;
      }
      return -1;
    };

    // Spalten-Indizes ermitteln (mit Fallback auf feste Positionen + Offset)
    const COL = {
      nachname:      findCol('nachname', 'name', 'familienname') >= 0 ? findCol('nachname', 'name', 'familienname') : (0 + colOffset),
      vorname:       findCol('vorname', 'firstname') >= 0 ? findCol('vorname', 'firstname') : (1 + colOffset),
      klasse:        findCol('klasse', 'class') >= 0 ? findCol('klasse', 'class') : (2 + colOffset),
      name_print:    findCol('name-print', 'name print', 'n-print') >= 0 ? findCol('name-print', 'name print', 'n-print') : (3 + colOffset),
      name_presse:   findCol('name-presse', 'name presse', 'n-presse') >= 0 ? findCol('name-presse', 'name presse', 'n-presse') : (4 + colOffset),
      name_homepage: findCol('name-homepage', 'name homepage', 'n-homepage') >= 0 ? findCol('name-homepage', 'name homepage', 'n-homepage') : (5 + colOffset),
      name_events:   findCol('name-events', 'name events', 'n-events') >= 0 ? findCol('name-events', 'name events', 'n-events') : (6 + colOffset),
      name_social:   findCol('name-social', 'name social', 'n-social') >= 0 ? findCol('name-social', 'name social', 'n-social') : (7 + colOffset),
      foto_print:    findCol('foto-print', 'foto print', 'f-print') >= 0 ? findCol('foto-print', 'foto print', 'f-print') : (8 + colOffset),
      foto_presse:   findCol('foto-presse', 'foto presse', 'f-presse') >= 0 ? findCol('foto-presse', 'foto presse', 'f-presse') : (9 + colOffset),
      foto_homepage: findCol('foto-homepage', 'foto homepage', 'f-homepage') >= 0 ? findCol('foto-homepage', 'foto homepage', 'f-homepage') : (10 + colOffset),
      foto_events:   findCol('foto-events', 'foto events', 'f-events') >= 0 ? findCol('foto-events', 'foto events', 'f-events') : (11 + colOffset),
      foto_social:   findCol('foto-social', 'foto social', 'f-social') >= 0 ? findCol('foto-social', 'foto social', 'f-social') : (12 + colOffset),
      sportart:      findCol('sportart', 'sport', 'disziplin') >= 0 ? findCol('sportart', 'sport', 'disziplin') : -1,
    };

    const daten = [];
    // Starte ab der Zeile NACH der Header-Zeile
    for (let i = headerZeile + 1; i < rows.length; i++) {
      const cols = rows[i].map(c => String(c||'').trim());
      const nachname = cols[COL.nachname] || '';
      const vorname  = cols[COL.vorname]  || '';

      // Leerzeilen überspringen
      if (!nachname || !vorname) continue;
      // Weitere Header-Zeilen überspringen
      if (nachname.toLowerCase().includes('name') || nachname.toLowerCase().includes('nachname')) continue;
      // Trennzeichen überspringen
      if (nachname === '-' || nachname === '–' || nachname === '/' || nachname.length < 2) continue;
      // Reine Zahlen (Nummerierungen) überspringen
      if (/^\d+$/.test(nachname)) continue;
      // Komplett leere Zeilen überspringen
      if (cols.every(c => !c || c === '-' || c === '–' || c === '/' || c === ' ')) continue;
      // Vorname darf keine reine Zahl sein
      if (/^\d+$/.test(vorname)) continue;
      // Vorname muss mindestens 2 Zeichen haben
      if (vorname.length < 2) continue;

      daten.push({
        nachname,
        vorname,
        klasse:         cols[COL.klasse] || null,
        name_print:     istX(cols[COL.name_print]),
        name_presse:    istX(cols[COL.name_presse]),
        name_homepage:  istX(cols[COL.name_homepage]),
        name_events:    istX(cols[COL.name_events]),
        name_social:    istX(cols[COL.name_social]),
        foto_print:     istX(cols[COL.foto_print]),
        foto_presse:    istX(cols[COL.foto_presse]),
        foto_homepage:  istX(cols[COL.foto_homepage]),
        foto_events:    istX(cols[COL.foto_events]),
        foto_social:    istX(cols[COL.foto_social]),
        sportart:       COL.sportart >= 0 ? (cols[COL.sportart] || null) : null,
        schuljahr,
        importiert_von: Auth.id(),
      });
    }

    if (!daten.length) { toast('Keine gültigen Daten gefunden', 'warning'); return; }

    // Alte Einträge für dieses Schuljahr löschen
    await Backend.client.from('datenschutz_widerspruch').delete().eq('schuljahr', schuljahr);

    // Neue Einträge einfügen (in Batches)
    const BATCH = 50;
    for (let i = 0; i < daten.length; i += BATCH) {
      const { error } = await Backend.client.from('datenschutz_widerspruch').insert(daten.slice(i, i+BATCH));
      if (error) throw new Error(error.message);
    }

    toast(`✅ ${daten.length} Einträge importiert`, 'success');
    navigateTo('einwilligungen');
  } catch(e) {
    toast('Fehler: ' + e.message, 'danger');
  }
}

async function loescheDatenschutzListe() {
  const schuljahr = document.getElementById('ds-schuljahr')?.value || '2026/27';
  if (!confirm(`Alle Datenschutz-Einträge für ${schuljahr} löschen?`)) return;
  await Backend.client.from('datenschutz_widerspruch').delete().eq('schuljahr', schuljahr);
  toast('🗑️ Liste geleert', 'success');
  navigateTo('einwilligungen');
}

// ── Datenschutz-Prüfung beim Anlegen ─────────────────────────
async function ladeDatenschutzListeMitStatus() {
  try {
    if (!Backend?.client) throw new Error('Backend unavailable');
    const { data, error } = await Backend.client
      .from('datenschutz_widerspruch')
      .select('*');
    if (error) throw new Error(error.message);
    if (!Array.isArray(data)) throw new Error('Invalid negative list response');
    const restrictionFields = [
      'name_print', 'name_presse', 'name_homepage', 'name_events', 'name_social',
      'foto_print', 'foto_presse', 'foto_homepage', 'foto_events', 'foto_social'
    ];
    if (data.some(item =>
      !item?.id ||
      !String(item.vorname || '').trim() ||
      !String(item.nachname || '').trim() ||
      restrictionFields.some(field => typeof item[field] !== 'boolean')
    )) {
      throw new Error('Invalid negative list data');
    }
    return {
      available: true,
      data,
      checkedAt: new Date().toISOString(),
      version: await datenschutzListenVersion(data)
    };
  } catch {
    return {
      available: false,
      data: [],
      checkedAt: new Date().toISOString(),
      error: 'Negativliste nicht verfügbar',
      version: null
    };
  }
}

async function ladeDatenschutzListe() {
  const status = await ladeDatenschutzListeMitStatus();
  return status.data;
}

async function datenschutzListenVersion(list) {
  const values = list
    .map(item => [
      item.id || '',
      item.vorname || '',
      item.nachname || '',
      item.klasse || '',
      item.schuljahr || '',
      item.importiert_am || '',
      ['name_print','name_presse','name_homepage','name_events','name_social',
       'foto_print','foto_presse','foto_homepage','foto_events','foto_social']
        .map(field => item[field] === true ? '1' : '0')
        .join('')
    ])
    .sort((left, right) => String(left[0]).localeCompare(String(right[0])));
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(values))
  );
  return `sha256-${Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('')}`;
}

async function datenschutzOutputPayloadHash(payload) {
  let bytes;
  if (payload instanceof Blob) {
    bytes = await payload.arrayBuffer();
  } else if (payload instanceof ArrayBuffer) {
    bytes = payload;
  } else if (payload && typeof payload.arrayBuffer === 'function') {
    bytes = await payload.arrayBuffer();
  } else {
    bytes = new TextEncoder().encode(String(payload ?? '')).buffer;
  }
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return `sha256-${Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('')}`;
}

async function datenschutzPrepareOutputDelivery(options) {
  if (!Backend?.client || typeof Backend.client.rpc !== 'function') {
    throw new Error('Serverseitige Ausgabeberechtigung nicht verfügbar.');
  }
  const sourceIds = [...new Set((options.sourceIds || [])
    .map(value => String(value || '').trim())
    .filter(Boolean))];
  if (!sourceIds.length) {
    throw new Error('Für die Ausgabe fehlt eine eindeutige servergebundene Quell-ID.');
  }
  const channel = String(options.channel || '').trim();
  const sourceType = String(options.sourceType || '').trim();
  if (!channel || !sourceType) {
    throw new Error('Ausgabekanal oder Quelltyp fehlt.');
  }
  const idempotencyPayload = JSON.stringify({
    sourceType,
    sourceIds: sourceIds.slice().sort(),
    channel,
    requiresPhoto: Boolean(options.requiresPhoto)
  });
  const idempotencyKey = `export-${await datenschutzOutputPayloadHash(idempotencyPayload)}`;
  const { data: authorization, error: authorizationError } =
    await Backend.client.rpc('output_request_publication', {
      p_source_type: sourceType,
      p_source_ids: sourceIds,
      p_names: (options.names || []).map(value => String(value || '').trim()).filter(Boolean),
      p_channel: channel,
      p_requires_photo: Boolean(options.requiresPhoto),
      p_idempotency_key: idempotencyKey,
      p_expires_seconds: 300
    });
  if (authorizationError || !authorization?.allowed ||
      authorization.state !== 'CLEAR' || !authorization.authorizationId) {
    throw new Error('Die serverseitige Ausgabeberechtigung ist abgelaufen, gesperrt oder nicht verfügbar.');
  }
  const contentHash = await datenschutzOutputPayloadHash(options.payload);
  const monitorId = globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `browser-${await datenschutzOutputPayloadHash(idempotencyPayload)}`;
  const { data: delivery, error: deliveryError } =
    await Backend.client.rpc('output_issue_delivery_token', {
      p_authorization_id: authorization.authorizationId,
      p_monitor_id: monitorId,
      p_content_hash: contentHash,
      p_ttl_seconds: 60
    });
  if (deliveryError || !delivery?.allowed || !delivery.token) {
    throw new Error('Das serverseitige Ausgabetoken konnte nicht erteilt werden.');
  }
  const { data: validated, error: validationError } =
    await Backend.client.rpc('output_validate_delivery', {
      p_token: delivery.token,
      p_monitor_id: monitorId,
      p_content_hash: contentHash
    });
  if (validationError || !validated?.allowed || validated.state !== 'CLEAR') {
    throw new Error('Die serverseitige Ausgabeberechtigung wurde vor dem Export widerrufen.');
  }
  return Object.freeze({
    authorizationId: authorization.authorizationId,
    contentHash,
    monitorId,
    expiresAt: delivery.expiresAt
  });
}

async function pruefeDatenschutz(athletenNamen) {
  // athletenNamen: Array von Strings ["Max Mustermann", "Lisa Müller"]
  if (!athletenNamen?.length) return [];
  const listeStatus = await ladeDatenschutzListeMitStatus();
  if (!listeStatus.available) {
    return athletenNamen.map(name => ({
      name,
      status: 'BLOCKED',
      technicalBlock: true,
      einschraenkungen: ['Negativliste nicht erreichbar'],
      keinSocial: true,
      keinPrint: true,
      keinHomepage: true
    }));
  }
  if (typeof window?.DSMatching?.datenschutzFindeTreffer !== 'function') {
    return athletenNamen.map(name => ({
      name,
      status: 'BLOCKED',
      technicalBlock: true,
      einschraenkungen: ['Datenschutzprüfung nicht verfügbar'],
      keinSocial: true,
      keinPrint: true,
      keinHomepage: true
    }));
  }
  const liste = listeStatus.data;
  const warnungen = [];

  for (const name of athletenNamen) {
    const matches = window.DSMatching.datenschutzFindeTreffer(name, liste);
    if (!matches.length) continue;

    const exact = matches.find(item => item.match.kind === 'exact');
    const uncertain = matches.find(item => item.match.kind !== 'exact');
    const treffer = uncertain?.entry || exact?.entry || null;
    if (!treffer) continue;

    const status = uncertain ? 'REVIEW_REQUIRED' : 'BLOCKED';

    const einschraenkungen = [];
    if (uncertain) einschraenkungen.push('Unsichere Namenszuordnung');
    if (treffer.name_print)    einschraenkungen.push('Name in Print');
    if (treffer.name_presse)   einschraenkungen.push('Name in Presse');
    if (treffer.name_homepage) einschraenkungen.push('Name auf Homepage');
    if (treffer.name_events)   einschraenkungen.push('Name bei Events');
    if (treffer.name_social)   einschraenkungen.push('Name auf Social Media');
    if (treffer.foto_print)    einschraenkungen.push('Foto in Print');
    if (treffer.foto_presse)   einschraenkungen.push('Foto in Presse');
    if (treffer.foto_homepage) einschraenkungen.push('Foto auf Homepage');
    if (treffer.foto_events)   einschraenkungen.push('Foto bei Events');
    if (treffer.foto_social)   einschraenkungen.push('Foto auf Social Media');

    if (einschraenkungen.length) {
      warnungen.push({
        name: `${treffer.vorname} ${treffer.nachname}`,
        resultName: name,
        status,
        matches: matches.map(item => ({
          entryId: item.entry.id,
          name: `${item.entry.vorname} ${item.entry.nachname}`,
          kind: item.match.kind,
          reasons: item.match.reasons
        })),
        klasse: treffer.klasse,
        einschraenkungen,
        // Welche Ausgaben sind betroffen?
        keinSocial: treffer.name_social || treffer.foto_social,
        keinPrint:  treffer.name_print  || treffer.foto_print,
        keinHomepage: treffer.name_homepage || treffer.foto_homepage,
      });
    }
  }
  return warnungen;
}

// Warnung anzeigen wenn Datenschutz-Einschränkungen gefunden
async function zeigeDatenschutzWarnung(athletenNamen, onWeiter) {
  const warnungen = await pruefeDatenschutz(athletenNamen);
  if (!warnungen.length) { onWeiter(); return; }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '500px';

  modal.innerHTML = `
    <div class="modal-header" style="background:#E2001A;color:#fff">
      <h3 style="color:#fff;margin:0">🔒 Datenschutz-Hinweis</h3>
    </div>
    <div class="modal-body">
      <div class="alert alert-danger mb-3">
        <span class="alert-icon">⚠️</span>
        <span>Für folgende Person(en) liegen Datenschutz-Widersprüche vor:</span>
      </div>
      ${warnungen.map(w => `
        <div style="background:#fff3f3;border:1px solid #fcc;border-radius:8px;padding:12px;margin-bottom:10px">
          <div style="font-weight:700;margin-bottom:6px">👤 ${esc(w.name)}${w.klasse?' ('+esc(w.klasse)+')':''}</div>
          <div style="font-size:.85rem">
            ${w.einschraenkungen.map(e => `<span style="background:#E2001A;color:#fff;padding:2px 8px;border-radius:10px;margin:2px;display:inline-block;font-size:.78rem">✗ ${esc(e)}</span>`).join('')}
          </div>
        </div>`).join('')}
      <div class="alert alert-warning mt-3">
        <span class="alert-icon">ℹ️</span>
        <span>Die Meldung kann trotzdem gespeichert werden. Beachte die Einschränkungen bei der Veröffentlichung.</span>
      </div>
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Abbrechen</button>
      <button class="btn btn-warning" onclick="this.closest('.modal-overlay').remove();(${onWeiter.toString()})()">
        ⚠️ Trotzdem speichern
      </button>
    </div>`;

  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(modal);
  document.body.appendChild(overlay);
}

// Datenschutz-Badge für Ausgaben
function datenschutzNormalisiereName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\u00df/g, 'ss')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}


function datenschutzNameTeile(value) {
  const parts =
    datenschutzNormalisiereName(value)
      .split(' ')
      .filter(Boolean);

  if (parts.length < 2) {
    return {
      firstname: '',
      lastname: ''
    };
  }

  return {
    firstname:
      parts.slice(0, -1).join(' '),

    lastname:
      parts[parts.length - 1]
  };
}


function datenschutzNamenPassen(
  athleteName,
  privacyEntry
) {
  if (
    typeof window?.DSMatching?.datenschutzVergleicheNamen ===
    'function'
  ) {
    const match =
      window.DSMatching.datenschutzVergleicheNamen(
        athleteName,
        privacyEntry
      );
    return match.kind === 'exact';
  }
  return false;
}


function datenschutzKanalFelder(channel) {
  const fields = {
    print: {
      name: 'name_print',
      photo: 'foto_print',
      label: 'Print'
    },

    presse: {
      name: 'name_presse',
      photo: 'foto_presse',
      label: 'Presse'
    },

    homepage: {
      name: 'name_homepage',
      photo: 'foto_homepage',
      label: 'Homepage'
    },

    events: {
      name: 'name_events',
      photo: 'foto_events',
      label: 'Veranstaltung / Bildschirm'
    },

    digital_signage: {
      name: 'name_events',
      photo: 'foto_events',
      label: 'Bildschirm'
    },

    social: {
      name: 'name_social',
      photo: 'foto_social',
      label: 'Social Media'
    },

    social_media: {
      name: 'name_social',
      photo: 'foto_social',
      label: 'Social Media'
    }
  };

  return fields[channel] || null;
}

async function datenschutzQuellHash(value) {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(value || ''))
  );
  return `sha256-${Array.from(new Uint8Array(digest), byte =>
    byte.toString(16).padStart(2, '0')
  ).join('')}`;
}

async function ladeDatenschutzRedaktionsentscheidung(options = {}) {
  if (!options.sourceType || !options.sourceId || !options.resultName ||
      !options.negativeEntryId || !options.channel ||
      !options.listVersion || !options.sourceHash) return null;
  if (!Backend?.client) return null;
  try {
    const { data, error } = await Backend.client
      .from('datenschutz_abgleich_entscheidungen')
      .select('*')
      .eq('source_type', options.sourceType)
      .eq('source_id', String(options.sourceId))
      .eq('result_name_normalized', datenschutzNormalisiereName(options.resultName))
      .eq('negative_entry_id', options.negativeEntryId)
      .eq('channel', options.channel)
      .order('created_at', { ascending: false })
      .limit(1);
    if (error) return null;
    const decision = data?.[0] || null;
    if (
      typeof window?.DSMatching?.datenschutzEntscheidungGilt === 'function'
        ? !window.DSMatching.datenschutzEntscheidungGilt(
          decision,
          options.listVersion,
          options.sourceHash,
          options.channel
        )
        : !decision
    ) return null;
    return decision;
  } catch {
    return null;
  }
}

async function speichereDatenschutzRedaktionsentscheidung(decision) {
  if (!window?.DSMatching?.datenschutzIstRedaktionsberechtigt?.(Auth.rolle())) {
    throw new Error('Keine Berechtigung für redaktionelle Datenschutzentscheidungen.');
  }
  if (!Backend?.client) throw new Error('Backend nicht verfügbar.');
  if (!decision.sourceType || !decision.sourceId || !decision.resultName ||
      !decision.negativeEntryId || !decision.channel ||
      !decision.listVersion || !decision.sourceHash) {
    throw new Error('Datenschutzentscheidung ist nicht vollständig gebunden.');
  }
  if (!['identical','different','unresolved'].includes(decision.decisionType)) {
    throw new Error('Ungültige Datenschutzentscheidung.');
  }
  if (!String(decision.reason || '').trim()) {
    throw new Error('Eine Begründung ist erforderlich.');
  }

  const row = {
    source_type: decision.sourceType,
    source_id: String(decision.sourceId),
    result_name: decision.resultName,
    result_name_normalized: datenschutzNormalisiereName(decision.resultName),
    negative_entry_id: decision.negativeEntryId || null,
    channel: decision.channel,
    decision_type: decision.decisionType,
    reason: decision.reason.trim(),
    list_version: decision.listVersion,
    source_hash: decision.sourceHash,
    created_by: Auth.id()
  };
  const { error } = await Backend.client
    .from('datenschutz_abgleich_entscheidungen')
    .insert(row);
  if (error) throw new Error(error.message);
  return { ok: true };
}

async function pruefeDatenschutzKanal(
  athleteNames,
  channel,
  options = {}
) {
  const channelFields =
    datenschutzKanalFelder(channel);

  if (!channelFields) {
    throw new Error(
      'Unbekannter Datenschutzkanal: ' +
      channel
    );
  }

  const names =
    [...new Set(
      (Array.isArray(athleteNames)
        ? athleteNames
        : [athleteNames]
      )
        .map(value =>
          String(value || '').trim()
        )
        .filter(Boolean)
    )];

  const listStatus = await ladeDatenschutzListeMitStatus();

  const requiresPhoto =
    options.requiresPhoto !== false;

  if (!listStatus.available) {
    const decisions = names.map(name => ({
      name,
      entry: null,
      channel,
      channelLabel: channelFields.label,
      status: 'BLOCKED',
      technicalBlock: true,
      nameBlocked: true,
      photoBlocked: requiresPhoto,
      blocked: true,
      reasons: ['Negativliste ist nicht erreichbar; technische Sperre']
    }));
    return {
      channel,
      channelLabel: channelFields.label,
      requiresPhoto,
      status: 'BLOCKED',
      technicalBlock: true,
      listAvailable: false,
      listError: 'Negativliste nicht verfügbar',
      allowed: false,
      blocked: true,
      reviewRequired: false,
      decisions,
      blockedDecisions: decisions,
      reviewDecisions: []
    };
  }

  const matcher = window?.DSMatching;
  if (typeof matcher?.datenschutzFindeTreffer !== 'function') {
    return {
      channel,
      channelLabel: channelFields.label,
      requiresPhoto,
      status: 'BLOCKED',
      technicalBlock: true,
      listAvailable: true,
      allowed: false,
      blocked: true,
      reviewRequired: false,
      decisions: names.map(name => ({
        name,
        channel,
        channelLabel: channelFields.label,
        status: 'BLOCKED',
        technicalBlock: true,
        nameBlocked: true,
        photoBlocked: requiresPhoto,
        blocked: true,
        reasons: ['Datenschutzprüfung nicht verfügbar']
      })),
      blockedDecisions: names.map(name => ({
        name,
        channel,
        channelLabel: channelFields.label,
        status: 'BLOCKED',
        technicalBlock: true,
        nameBlocked: true,
        photoBlocked: requiresPhoto,
        blocked: true,
        reasons: ['Datenschutzprüfung nicht verfügbar']
      })),
      reviewDecisions: []
    };
  }

  let sourceHash;
  try {
    sourceHash = await datenschutzQuellHash({
      sourceType: options.sourceType || '',
      sourceId: options.sourceId || '',
      athleteNames: names,
      channel
    });
  } catch {
    return {
      channel,
      channelLabel: channelFields.label,
      requiresPhoto,
      status: 'BLOCKED',
      technicalBlock: true,
      listAvailable: true,
      allowed: false,
      blocked: true,
      reviewRequired: false,
      decisions: [],
      blockedDecisions: [],
      reviewDecisions: []
    };
  }

  if (!names.length) {
    return {
      channel,
      channelLabel: channelFields.label,
      requiresPhoto,
      status: 'REVIEW_REQUIRED',
      technicalBlock: false,
      listAvailable: true,
      allowed: false,
      blocked: false,
      reviewRequired: true,
      decisions: [{
        name: '',
        channel,
        channelLabel: channelFields.label,
        status: 'REVIEW_REQUIRED',
        blocked: true,
        reasons: ['Keine Personenangaben zur Prüfung verfügbar']
      }],
      blockedDecisions: [],
      reviewDecisions: [{
        name: '',
        channel,
        channelLabel: channelFields.label,
        status: 'REVIEW_REQUIRED',
        blocked: true,
        reasons: ['Keine Personenangaben zur Prüfung verfügbar']
      }]
    };
  }

  const decisions = await Promise.all(names.map(async name => {
    const matches = matcher.datenschutzFindeTreffer(name, listStatus.data);

    if (!matches.length) {
      return {
        name,
        entry: null,
        matches: [],
        channel,
        channelLabel: channelFields.label,
        status: 'CLEAR',
        technicalBlock: false,
        nameBlocked: false,
        photoBlocked: false,
        blocked: false,
        reasons: []
      };
    }

    const editorialDecisions = await Promise.all(matches.map(item =>
      ladeDatenschutzRedaktionsentscheidung({
          sourceType: options.sourceType,
          sourceId: options.sourceId,
          resultName: name,
          negativeEntryId: item.entry.id,
          channel,
          listVersion: listStatus.version,
          sourceHash
        })
    ));
    const resolvedMatches = matches.map((item, index) => ({
      ...item,
      editorial: editorialDecisions[index]
    })).filter(item =>
      item.editorial?.decision_type !== 'different' ||
      item.match.kind === 'exact'
    ).map(item => ({
      ...item,
      match: item.editorial?.decision_type === 'identical'
        ? { kind: 'exact', reasons: [] }
        : item.match
    }));

    if (!resolvedMatches.length) {
      return {
        name,
        entry: null,
        matches,
        channel,
        channelLabel: channelFields.label,
        status: 'CLEAR',
        technicalBlock: false,
        nameBlocked: false,
        photoBlocked: false,
        blocked: false,
        reasons: []
      };
    }

    const exactMatches = resolvedMatches.filter(item => item.match.kind === 'exact');
    const uncertainMatches = resolvedMatches.filter(item => item.match.kind !== 'exact');

    if (uncertainMatches.length || !exactMatches.length) {
      const reasons = [...new Set(
        uncertainMatches
          .flatMap(item => item.match.reasons)
          .concat(['Mögliche Übereinstimmung erfordert redaktionelle Identitätsprüfung'])
      )];
      return {
        name,
        entry: uncertainMatches[0]?.entry || exactMatches[0]?.entry || null,
        matches: resolvedMatches,
        channel,
        channelLabel: channelFields.label,
        status: 'REVIEW_REQUIRED',
        technicalBlock: false,
        nameBlocked: true,
        photoBlocked: requiresPhoto,
        blocked: true,
        reasons
      };
    }

    const blockedEntries = exactMatches.filter(item =>
      item.entry[channelFields.name] === true ||
      (requiresPhoto && item.entry[channelFields.photo] === true)
    );
    const entry = blockedEntries[0]?.entry || exactMatches[0].entry;
    const nameBlocked = blockedEntries.some(item => item.entry[channelFields.name] === true);
    const photoBlocked = requiresPhoto &&
      blockedEntries.some(item => item.entry[channelFields.photo] === true);
    const reasons = [];
    if (nameBlocked) reasons.push(`Name für ${channelFields.label} gesperrt`);
    if (photoBlocked) reasons.push(`Foto für ${channelFields.label} gesperrt`);

    return {
      name,
      entry,
      matches: resolvedMatches,
      channel,
      channelLabel: channelFields.label,
      status: nameBlocked || photoBlocked ? 'BLOCKED' : 'CLEAR',
      technicalBlock: false,
      nameBlocked,
      photoBlocked,
      blocked: nameBlocked || photoBlocked,
      reasons
    };
  }));

  const blockedDecisions =
    decisions.filter(item =>
      item.status === 'BLOCKED'
    );
  const reviewDecisions =
    decisions.filter(item =>
      item.status === 'REVIEW_REQUIRED'
    );

  const localAllowed = decisions.every(item => item.status === 'CLEAR');
  if (localAllowed && !options.localReviewOnly) {
    try {
      if (!Backend?.client) throw new Error('Backend unavailable');
      const sourceIds =
        (Array.isArray(options.sourceIds)
          ? options.sourceIds
          : [options.sourceId])
          .map(value => String(value || '').trim())
          .filter(Boolean);
      if (!sourceIds.length) {
        throw new Error('Eine eindeutige servergebundene Quell-ID ist erforderlich.');
      }
      const rpcName = sourceIds.length > 1
        ? 'datenschutz_pruefe_ausgabe_multi'
        : 'datenschutz_pruefe_ausgabe';
      const rpcArgs = sourceIds.length > 1
        ? {
            p_names: names,
            p_channel: channel,
            p_requires_photo: requiresPhoto,
            p_source_type: options.sourceType || null,
            p_source_ids: sourceIds
          }
        : {
            p_names: names,
            p_channel: channel,
            p_requires_photo: requiresPhoto,
            p_source_type: options.sourceType || null,
            p_source_id: sourceIds[0]
          };
      const { data, error } = await Backend.client.rpc(rpcName, rpcArgs);
      if (error || !data || data.allowed !== true || data.state !== 'CLEAR') {
        throw new Error('Server verification unavailable');
      }
    } catch {
      const blockedDecisions = names.map(name => ({
        name,
        entry: null,
        matches: [],
        channel,
        channelLabel: channelFields.label,
        status: 'BLOCKED',
        technicalBlock: true,
        nameBlocked: true,
        photoBlocked: requiresPhoto,
        blocked: true,
        reasons: ['Serverseitige Datenschutzprüfung nicht verfügbar']
      }));
      return {
        channel,
        channelLabel: channelFields.label,
        requiresPhoto,
        status: 'BLOCKED',
        technicalBlock: true,
        listAvailable: true,
        listVersion: listStatus.version,
        listCheckedAt: listStatus.checkedAt,
        allowed: false,
        blocked: true,
        reviewRequired: false,
        decisions: blockedDecisions,
        blockedDecisions,
        reviewDecisions: []
      };
    }
  }

  return {
    channel,
    channelLabel:
      channelFields.label,
    requiresPhoto,
    status:
      blockedDecisions.length
        ? 'BLOCKED'
        : reviewDecisions.length
          ? 'REVIEW_REQUIRED'
          : 'CLEAR',
    technicalBlock:
      decisions.some(item =>
        item.technicalBlock
      ),
    listAvailable:
      listStatus.available,
    listVersion:
      listStatus.version,
    listCheckedAt:
      listStatus.checkedAt,
    allowed: localAllowed,
    blocked:
      decisions.some(item =>
        item.status === 'BLOCKED'
      ),
    reviewRequired:
      decisions.some(item =>
        item.status === 'REVIEW_REQUIRED'
      ),
    decisions,
    blockedDecisions,
    reviewDecisions
  };
}

async function zeigeDatenschutzRedaktionsklaerung(
  sourceType,
  sourceId,
  athleteNames,
  channel
) {
  if (!window?.DSMatching?.datenschutzIstRedaktionsberechtigt?.(Auth.rolle())) {
    toast('Du bist nicht berechtigt, unsichere Datenschutztreffer zu klären.', 'warning');
    return;
  }

  const result = await pruefeDatenschutzKanal(
    athleteNames,
    channel,
    {
      requiresPhoto: true,
      localReviewOnly: true,
      sourceType,
      sourceId
    }
  );

  if (result.status === 'CLEAR') {
    toast('Keine weitere Datenschutzklärung erforderlich.', 'success');
    return;
  }

  const candidates = (result.decisions || [])
    .filter(item => item.status === 'REVIEW_REQUIRED')
    .map(item => ({
      name: item.name,
      matches: (item.matches || []).filter(match => match.match.kind !== 'exact')
    }));

  if (!candidates.length) {
    if (result.technicalBlock) {
      toast('Technische Sperre: Die Negativliste konnte nicht geprüft werden.', 'danger');
    } else {
      toast('Die möglichen Treffer sind bereits als BLOCKED zu sperren.', 'danger');
    }
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '680px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>🔒 Unsichere Datenschutzzuordnung</h3>
      <button type="button" class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">✕</button>
    </div>
    <div class="modal-body">
      ${candidates.map(candidate => `
        <div style="border:1px solid var(--slzb-border);border-radius:8px;padding:12px;margin-bottom:12px">
          <div style="font-weight:800;margin-bottom:6px">${esc(candidate.name)}</div>
          <div class="text-sm text-muted">Mögliche Einträge in der Negativliste:</div>
          ${(candidate.matches || []).map(item => `
            <div style="margin-top:6px">
              <strong>${esc(`${item.entry.vorname} ${item.entry.nachname}`)}</strong>
              ${item.entry.klasse ? ` · ${esc(item.entry.klasse)}` : ''}
              <div class="text-sm">${esc(item.match.reasons.join('; ') || 'Namensähnlichkeit')}</div>
            </div>
          `).join('') || '<div class="text-sm">Keine lesbaren Kandidaten verfügbar.</div>'}
          <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">
            ${(candidate.matches || []).map(item => `
              <div style="display:flex;flex-wrap:wrap;gap:6px">
                <button type="button" class="btn btn-danger btn-sm"
                  data-source-type="${esc(sourceType)}"
                  data-source-id="${esc(String(sourceId))}"
                  data-result-name="${esc(candidate.name)}"
                  data-entry-id="${esc(String(item.entry.id))}"
                  data-channel="${esc(channel)}"
                  data-decision-type="identical"
                  onclick="datenschutzRedaktionsklaerungAusButton(this)">
                  Identische Person: ${esc(`${item.entry.vorname} ${item.entry.nachname}`)}
                </button>
                <button type="button" class="btn btn-warning btn-sm"
                  data-source-type="${esc(sourceType)}"
                  data-source-id="${esc(String(sourceId))}"
                  data-result-name="${esc(candidate.name)}"
                  data-entry-id="${esc(String(item.entry.id))}"
                  data-channel="${esc(channel)}"
                  data-decision-type="different"
                  onclick="datenschutzRedaktionsklaerungAusButton(this)">
                  Nachweislich verschieden
                </button>
                <button type="button" class="btn btn-outline btn-sm"
                  data-source-type="${esc(sourceType)}"
                  data-source-id="${esc(String(sourceId))}"
                  data-result-name="${esc(candidate.name)}"
                  data-entry-id="${esc(String(item.entry.id))}"
                  data-channel="${esc(channel)}"
                  data-decision-type="unresolved"
                  onclick="datenschutzRedaktionsklaerungAusButton(this)">
                  Nicht eindeutig
                </button>
              </div>
            `).join('')}
          </div>
        </div>
      `).join('')}
      <div class="alert alert-info">Eine bestätigte Sperre darf redaktionell nicht aufgehoben werden.</div>
    </div>
  `;

  overlay.appendChild(modal);
  if (typeof schutzeModalVorAussenklick === 'function') {
    schutzeModalVorAussenklick(overlay, modal);
  }
  document.body.appendChild(overlay);

  overlay._datenschutzResult = result;
  overlay._datenschutzCandidateNames = candidates.map(item => item.name);
  overlay._datenschutzAthleteNames = [...new Set(
    (result.decisions || []).map(item => item.name).filter(Boolean)
  )];
}

function zeigeDatenschutzRedaktionsklaerungAusButton(button) {
  const { sourceType, sourceId, athleteNames, channel } = button?.dataset || {};
  if (!sourceType || !sourceId || !athleteNames || !channel) {
    toast('Datenschutzprüfung ist ungültig.', 'danger');
    return;
  }
  try {
    const names = JSON.parse(athleteNames);
    if (!Array.isArray(names) || names.some(name => typeof name !== 'string')) {
      throw new Error('Invalid participant names');
    }
    zeigeDatenschutzRedaktionsklaerung(sourceType, sourceId, names, channel);
  } catch {
    toast('Datenschutzprüfung ist ungültig.', 'danger');
  }
}

function datenschutzRedaktionsklaerungAusButton(button) {
  const { sourceType, sourceId, resultName, entryId, channel, decisionType } =
    button?.dataset || {};
  if (!sourceType || !sourceId || !resultName || !entryId ||
      !channel || !['identical', 'different', 'unresolved'].includes(decisionType)) {
    toast('Datenschutzentscheidung ist ungültig.', 'danger');
    return;
  }
  datenschutzRedaktionEntscheiden(
    sourceType,
    sourceId,
    resultName,
    decisionType,
    entryId,
    channel,
    button.closest('.modal-overlay')?._datenschutzAthleteNames || []
  );
}

async function datenschutzRedaktionEntscheiden(
  sourceType,
  sourceId,
  resultName,
  decisionType,
  negativeEntryId,
  channel,
  athleteNames
) {
  const labels = {
    identical: 'Begründung für die Identitätsbestätigung',
    different: 'Begründung für die Feststellung verschiedener Personen',
    unresolved: 'Begründung für die Rückstellung'
  };
  const reason = window.prompt(labels[decisionType] || 'Begründung');
  if (!reason?.trim()) {
    toast('Eine Begründung ist erforderlich.', 'warning');
    return;
  }

  try {
    const listStatus = await ladeDatenschutzListeMitStatus();
    if (!listStatus.available) {
      throw new Error('Negativliste nicht verfügbar. Entscheidung bleibt gesperrt.');
    }
    const currentMatch = window.DSMatching.datenschutzFindeTreffer(
      resultName,
      listStatus.data
    ).find(item => String(item.entry.id) === String(negativeEntryId));
    if (!currentMatch) {
      throw new Error('Negativlisteneintrag wurde geändert. Bitte erneut prüfen.');
    }
    await speichereDatenschutzRedaktionsentscheidung({
      sourceType,
      sourceId,
      resultName,
      negativeEntryId,
      channel,
      decisionType,
      reason,
      listVersion: listStatus.version,
      sourceHash: await datenschutzQuellHash({
        sourceType,
        sourceId,
        athleteNames,
        channel
      })
    });
    document.querySelector('.modal-overlay')?.remove();
    toast(
      decisionType === 'identical'
        ? 'Identische Person bestätigt – Sperre angewendet.'
        : decisionType === 'different'
          ? 'Namenskonflikt als unterschiedliche Person geklärt.'
          : 'Veröffentlichung bleibt zurückgestellt.',
      decisionType === 'different' ? 'success' : 'warning'
    );
  } catch (error) {
    toast(error.message, 'danger');
  }
}


async function datenschutzAusgabeErlaubt(
  athleteNames,
  channel,
  options = {}
) {
  const result =
    await pruefeDatenschutzKanal(
      athleteNames,
      channel,
      options
    );

  return result.allowed;
}


function datenschutzGateMeldung(result) {
  if (!result?.blocked && !result?.reviewRequired) {
    return '';
  }

  return 'Datenschutzprüfung verhindert die öffentliche Ausgabe.';
}


async function zeigeDatenschutzAusgabeSperre(
  athleteNames,
  channel,
  options = {}
) {
  const result =
    await pruefeDatenschutzKanal(
      athleteNames,
      channel,
      options
    );

  if (result.allowed) {
    return true;
  }

  const overlay =
    document.createElement('div');

  overlay.className =
    'modal-overlay';

  const modal =
    document.createElement('div');

  modal.className =
    'modal';

  modal.style.maxWidth =
    '560px';

  const cards =
    [
      ...(result.blockedDecisions || []),
      ...(result.reviewDecisions || [])
    ]
      .map(item => `
        <div
          style="background:#fff3f3;border:1px solid #e5a5a5;border-radius:8px;padding:12px;margin-bottom:9px">

          <div style="font-weight:800">
            ${esc(item.name)}
          </div>

          <div
            class="text-sm"
            style="margin-top:5px">
            ${item.reasons
              .map(reason =>
                '<div>\u2715 ' +
                esc(reason) +
                '</div>'
              )
              .join('')
            }
          </div>
        </div>
      `)
      .join('');

  modal.innerHTML = `
    <div
      class="modal-header"
      style="background:#E2001A;color:#fff">

      <h3
        style="color:#fff;margin:0">
        Datenschutz: Ausgabe gesperrt
      </h3>
    </div>

    <div class="modal-body">
      <div class="alert alert-danger">
        Die gew?nschte ?ffentliche Ausgabe
        darf nicht erzeugt werden.
      </div>

      <p>
        Ausgabekanal:
        <strong>
          ${esc(result.channelLabel)}
        </strong>
      </p>

      ${cards}

      <div class="alert alert-info">
        Die intern gespeicherten Ergebnisse
        bleiben erhalten. Die Sperre betrifft
        ausschlie?lich diese ?ffentliche Ausgabe.
      </div>
    </div>

    <div class="modal-footer">
      <button
        type="button"
        class="btn btn-primary"
        onclick="this.closest('.modal-overlay').remove()">
        Schlie?en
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

  return false;
}


function datenschutzBadgeHTML(warnungen) {
  if (!warnungen?.length) return '';

  const hatSocial =
    warnungen.some(w =>
      w.keinSocial
    );

  const hatPrint =
    warnungen.some(w =>
      w.keinPrint
    );

  const hatHomepage =
    warnungen.some(w =>
      w.keinHomepage
    );

  const hatEvents =
    warnungen.some(w =>
      (
        w.einschraenkungen || []
      ).some(item =>
        item.includes('bei Events')
      )
    );

  return `
    <div
      class="alert alert-danger"
      style="margin-bottom:8px">

      <span class="alert-icon">
        \u{1F512}
      </span>

      <span>
        <strong>Datenschutz:</strong>

        ${hatSocial
          ? '<span style="background:#E2001A;color:#fff;padding:1px 8px;border-radius:10px;margin:0 4px">\u2715 Social Media</span>'
          : ''
        }

        ${hatPrint
          ? '<span style="background:#E2001A;color:#fff;padding:1px 8px;border-radius:10px;margin:0 4px">\u2715 Print</span>'
          : ''
        }

        ${hatHomepage
          ? '<span style="background:#E2001A;color:#fff;padding:1px 8px;border-radius:10px;margin:0 4px">\u2715 Homepage</span>'
          : ''
        }

        ${hatEvents
          ? '<span style="background:#E2001A;color:#fff;padding:1px 8px;border-radius:10px;margin:0 4px">\u2715 Events</span>'
          : ''
        }
      </span>
    </div>
  `;
}


// ══════════════════════════════════════════════════════════════
// BILD-POSITION ANPASSEN (Crop/Pan)
// ══════════════════════════════════════════════════════════════

// Bild-Offset und Zoom für aktuelles Poster
window._bildOffset = { x: 0.5, y: 0.5 }; // 0-1, Mittelpunkt des sichtbaren Bereichs
window._bildZoom = 1.0; // 1.0 = normal, >1 = hineingezoomt

if (typeof window !== 'undefined') {
  window.datenschutzPrepareOutputDelivery = datenschutzPrepareOutputDelivery;
  window.datenschutzOutputPayloadHash = datenschutzOutputPayloadHash;
}
