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
    APP._dsCache = null; // Cache leeren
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
  APP._dsCache = null;
  navigateTo('einwilligungen');
}

// ── Datenschutz-Prüfung beim Anlegen ─────────────────────────
let _dsCache = null;
let _dsCacheTime = 0;

async function ladeDatenschutzListe() {
  const jetzt = Date.now();
  if (_dsCache && (jetzt - _dsCacheTime) < 5 * 60 * 1000) return _dsCache;
  try {
    const { data } = await Backend.client.from('datenschutz_widerspruch').select('*');
    _dsCache = data || [];
    _dsCacheTime = jetzt;
    return _dsCache;
  } catch(e) {
    return _dsCache || [];
  }
}

async function pruefeDatenschutz(athletenNamen) {
  // athletenNamen: Array von Strings ["Max Mustermann", "Lisa Müller"]
  if (!athletenNamen?.length) return [];
  const liste = await ladeDatenschutzListe();
  const warnungen = [];

  for (const name of athletenNamen) {
    const teile = name.trim().split(' ');
    if (teile.length < 2) continue;
    const vorname = teile.slice(0, -1).join(' ').toLowerCase();
    const nachname = teile[teile.length - 1].toLowerCase();

    // Suche in Negativliste (Fuzzy-Match)
    const treffer = liste.find(e =>
      e.nachname.toLowerCase() === nachname &&
      e.vorname.toLowerCase().startsWith(vorname.slice(0, 3))
    );

    if (!treffer) continue;

    const einschraenkungen = [];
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
  const athlete =
    datenschutzNameTeile(athleteName);

  const entryFirstname =
    datenschutzNormalisiereName(
      privacyEntry?.vorname
    );

  const entryLastname =
    datenschutzNormalisiereName(
      privacyEntry?.nachname
    );

  if (
    !athlete.firstname ||
    !athlete.lastname ||
    !entryFirstname ||
    !entryLastname
  ) {
    return false;
  }

  if (
    athlete.lastname !== entryLastname
  ) {
    return false;
  }

  /*
   * Zus?tzliche Vornamen d?rfen vorhanden sein.
   *
   * Beispiele:
   * Mia Junga <-> Mia Marie Junga
   * Ben David Preuss <-> Ben David Preuss
   */
  const athleteFirst =
    athlete.firstname
      .split(' ')
      .filter(Boolean);

  const entryFirst =
    entryFirstname
      .split(' ')
      .filter(Boolean);

  return (
    athleteFirst[0] &&
    entryFirst[0] &&
    athleteFirst[0] === entryFirst[0]
  );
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

  const list =
    await ladeDatenschutzListe();

  const requiresPhoto =
    options.requiresPhoto !== false;

  const decisions =
    names.map(name => {
      const entry =
        list.find(item =>
          datenschutzNamenPassen(
            name,
            item
          )
        ) || null;

      if (!entry) {
        return {
          name,
          entry: null,
          channel,
          channelLabel:
            channelFields.label,
          nameBlocked: false,
          photoBlocked: false,
          blocked: false,
          reasons: []
        };
      }

      const nameBlocked =
        entry[channelFields.name] === true;

      const photoBlocked =
        requiresPhoto &&
        entry[channelFields.photo] === true;

      const reasons = [];

      if (nameBlocked) {
        reasons.push(
          'Name f?r ' +
          channelFields.label +
          ' gesperrt'
        );
      }

      if (photoBlocked) {
        reasons.push(
          'Foto f?r ' +
          channelFields.label +
          ' gesperrt'
        );
      }

      return {
        name,
        entry,
        channel,
        channelLabel:
          channelFields.label,
        nameBlocked,
        photoBlocked,
        blocked:
          nameBlocked || photoBlocked,
        reasons
      };
    });

  return {
    channel,
    channelLabel:
      channelFields.label,
    requiresPhoto,
    allowed:
      decisions.every(item =>
        !item.blocked
      ),
    blocked:
      decisions.some(item =>
        item.blocked
      ),
    decisions,
    blockedDecisions:
      decisions.filter(item =>
        item.blocked
      )
  };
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
  if (!result?.blocked) {
    return '';
  }

  const people =
    (result.blockedDecisions || [])
      .map(item =>
        item.name +
        ': ' +
        item.reasons.join(', ')
      )
      .join(' | ');

  return (
    'Ausgabe f?r ' +
    result.channelLabel +
    ' gesperrt. ' +
    people
  );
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
    result.blockedDecisions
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
