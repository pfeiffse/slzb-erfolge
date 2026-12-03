// ============================================================
// SLZB-Erfolge v3 - Zentrales Benachrichtigungssystem
// ============================================================
//
// Enthält:
// - Benachrichtigungs-Cache
// - Glocken-Badge
// - Benachrichtigungsdialog
// - periodische Aktualisierung
//
// Funktionen bleiben global verfügbar.
// ============================================================
// ══════════════════════════════════════════════════════════════
// ZENTRALES BENACHRICHTIGUNGS-SYSTEM
// ══════════════════════════════════════════════════════════════

let _benachrichtigungenCache = null;
let _benachrichtigungenTimer = null;

async function ladeBenachrichtigungen() {
  try {
    const alle = await ladeErfolge();
    const heute = new Date(); heute.setHours(0,0,0,0);
    const in7 = new Date(heute); in7.setDate(heute.getDate() + 7);
    const vor3 = new Date(heute); vor3.setDate(heute.getDate() - 3);

    const benachrichtigungen = [];
    const r = Auth.rolle();

    // Trainer: Rückfragen
    if (['trainer','mitarbeiter','schueler'].includes(r)) {
      const rueckfragen = alle.filter(e =>
        e.status === 'Rückfrage an Melder' && e.melderId === Auth.id()
      );
      if (rueckfragen.length) {
        benachrichtigungen.push({
          typ: 'rueckfrage',
          prioritaet: 1,
          titel: `${rueckfragen.length} Rückfrage(n) warten auf Antwort`,
          text: rueckfragen.map(e => e.titel).slice(0,2).join(', '),
          icon: '&#128172;',
          farbe: '#E07000',
          aktion: () => navigateTo('rueckfragen'),
          aktionText: 'Jetzt antworten',
        });
      }
    }

    // Redaktion: Neue Meldungen
    if (['redaktion','oea','admin'].includes(r)) {
      const neu = alle.filter(e => e.status === 'Eingereicht');
      if (neu.length) {
        benachrichtigungen.push({
          typ: 'neue-meldungen',
          prioritaet: 1,
          titel: `${neu.length} neue Meldung(en) warten auf Prüfung`,
          text: neu.slice(0,2).map(e => e.titel).join(', '),
          icon: '&#128228;',
          farbe: '#0B63CE',
          aktion: () => navigateTo('redaktion'),
          aktionText: 'Zur Redaktion',
        });
      }

      // Freigabe ÖA
      const freigabe = alle.filter(e => e.status === 'Freigabe Öffentlichkeitsarbeit');
      if (freigabe.length) {
        benachrichtigungen.push({
          typ: 'freigabe',
          prioritaet: 2,
          titel: `${freigabe.length} Meldung(en) warten auf Freigabe`,
          text: freigabe.slice(0,2).map(e => e.titel).join(', '),
          icon: '&#9989;',
          farbe: '#C9A227',
          aktion: () => navigateTo('ausgaben'),
          aktionText: 'Freigeben',
        });
      }
    }

    // Alle: Bevorstehende Wettkämpfe (nächste 7 Tage, Prio 1+2)
    try {
      const eigene = await ladeKalenderEintraege();
      const alleT = [...((typeof SLZB_TERMINE!=='undefined')?SLZB_TERMINE:[]), ...eigene];
      const bald = alleT.filter(t => {
        if (!t.datum) return false;
        const p = t.datum.split('-');
        const d = new Date(parseInt(p[0]),parseInt(p[1])-1,parseInt(p[2]));
        return d >= heute && d <= in7 && (t.prioritaet===1||t.prioritaet===2);
      });
      if (bald.length) {
        benachrichtigungen.push({
          typ: 'wettkampf',
          prioritaet: 2,
          titel: `${bald.length} Wettkampf/Meisterschaft in den nächsten 7 Tagen`,
          text: bald.slice(0,2).map(t => t.veranstaltung).join(', '),
          icon: '&#127942;',
          farbe: '#4caf50',
          aktion: () => kalenderZeigeAktuell(),
          aktionText: 'Anzeigen',
        });
      }
    } catch(e) {}

    // Vergangene Wettkämpfe ohne Meldung (letzte 3 Tage)
    try {
      const eigene2 = await ladeKalenderEintraege();
      const alleT2 = [...((typeof SLZB_TERMINE!=='undefined')?SLZB_TERMINE:[]), ...eigene2];
      const vergangen = alleT2.filter(t => {
        if (!t.datum) return false;
        const p = t.datum.split('-');
        const d = new Date(parseInt(p[0]),parseInt(p[1])-1,parseInt(p[2]));
        return d >= vor3 && d < heute && (t.prioritaet===1||t.prioritaet===2);
      });
      if (vergangen.length && ['redaktion','oea','admin'].includes(r)) {
        benachrichtigungen.push({
          typ: 'vergangen',
          prioritaet: 3,
          titel: `${vergangen.length} Wettkampf/Meisterschaft ohne Meldung`,
          text: vergangen.slice(0,2).map(t => t.veranstaltung).join(', '),
          icon: '&#128221;',
          farbe: '#888',
          aktion: () => kalenderZeigeAktuell(),
          aktionText: 'Meldung erstellen',
        });
      }
    } catch(e) {}

    _benachrichtigungenCache = benachrichtigungen.sort((a,b) => a.prioritaet - b.prioritaet);
    aktualisiereGlocke();
    return _benachrichtigungenCache;
  } catch(e) {
    return [];
  }
}

function aktualisiereGlocke() {
  const n = _benachrichtigungenCache || [];
  const kritisch = n.filter(x => x.prioritaet === 1).length;
  const gesamt = n.length;

  // Glocken-Badge in der Topbar aktualisieren
  const badge = document.getElementById('benachrichtigungs-badge');
  if (badge) {
    badge.textContent = gesamt || '';
    badge.style.display = gesamt ? 'flex' : 'none';
    badge.style.background = kritisch ? '#E2001A' : '#C9A227';
  }
}

function zeigeBenachrichtigungen() {
  const n = _benachrichtigungenCache || [];
  if (!n.length) { toast('Keine neuen Benachrichtigungen', 'info'); return; }

  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.style.maxWidth = '480px';

  modal.innerHTML = `
    <div class="modal-header">
      <h3>&#128276; Benachrichtigungen</h3>
      <button class="btn btn-ghost btn-sm" onclick="this.closest('.modal-overlay').remove()">&#10005;</button>
    </div>
    <div class="modal-body" style="padding:0">
      ${n.map(b => `
        <div style="padding:14px 16px;border-bottom:1px solid var(--slzb-border);
                    border-left:4px solid ${b.farbe}">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
            <div style="flex:1">
              <div style="font-weight:700;font-size:.9rem;margin-bottom:3px">
                ${b.icon} ${esc(b.titel)}
              </div>
              <div style="font-size:.78rem;color:var(--slzb-text-muted)">${esc(b.text)}</div>
            </div>
            <button class="btn btn-outline btn-sm" style="font-size:.75rem;flex-shrink:0"
              onclick="this.closest('.modal-overlay').remove();(${b.aktion.toString()})()">
              ${esc(b.aktionText)} →
            </button>
          </div>
        </div>`).join('')}
    </div>
    <div class="modal-footer">
      <button class="btn btn-ghost" onclick="this.closest('.modal-overlay').remove()">Schließen</button>
      <button class="btn btn-ghost btn-sm" onclick="ladeBenachrichtigungen();this.closest('.modal-overlay').remove()">
        &#8635; Aktualisieren
      </button>
    </div>`;

  overlay.appendChild(modal);
  overlay.addEventListener('click', ev => { if(ev.target===overlay) overlay.remove(); });
  document.body.appendChild(overlay);
}

// Benachrichtigungen beim Start und alle 5 Minuten laden
function starteBenachrichtigungsTimer() {
  ladeBenachrichtigungen();
  clearInterval(_benachrichtigungenTimer);
  _benachrichtigungenTimer = setInterval(ladeBenachrichtigungen, 5 * 60 * 1000);
}

function renderStatusFortschritt(status) {
  const schritte = [
    { key: 'Entwurf',       label: 'Entwurf',    icon: '📝' },
    { key: 'Eingereicht',   label: 'Eingereicht', icon: '📤' },
    { key: 'Redaktion',     label: 'Prüfung',     icon: '✏️' },
    { key: 'Freigegeben',   label: 'Freigegeben', icon: '✅' },
    { key: 'Veröffentlicht',label: 'Veröffentlicht', icon: '🌐' },
  ];

  // Sonderstatus
  const sonderStatus = {
    'Rückfrage an Melder':    { step: 1, farbe: '#E07000', label: '💬 Rückfrage' },
    'Unvollständig':          { step: 1, farbe: '#E07000', label: '⚠️ Unvollständig' },
    'Dublettenverdacht':      { step: 2, farbe: '#E07000', label: '🔄 Dublette?' },
    'Einwilligungsprüfung':   { step: 2, farbe: '#0B63CE', label: '🔒 Einwilligung' },
    'Wegen Einwilligung gesperrt': { step: 2, farbe: '#E2001A', label: '🔒 Gesperrt' },
    'Archiviert':             { step: 4, farbe: '#888', label: '🗄️ Archiviert' },
  };

  const sonder = sonderStatus[status];
  const aktuellerSchritt = sonder ? sonder.step :
    schritte.findIndex(s => s.key === status);
  const farbe = sonder ? sonder.farbe : '#4caf50';

  return `<div style="margin:12px 0 16px">
    <div style="display:flex;align-items:center;gap:0;position:relative">
      <!-- Verbindungslinie -->
      <div style="position:absolute;top:14px;left:14px;right:14px;height:2px;background:var(--slzb-border);z-index:0"></div>
      <div style="position:absolute;top:14px;left:14px;height:2px;z-index:1;background:${farbe};
        width:${Math.max(0, Math.min(100, (aktuellerSchritt / (schritte.length-1)) * 100))}%;
        transition:width .5s ease"></div>
      ${schritte.map((s, i) => {
        const aktiv = i <= aktuellerSchritt && !sonder;
        const istAktuell = i === aktuellerSchritt && !sonder;
        return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;z-index:2">
          <div style="width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;
            font-size:.75rem;border:2px solid ${aktiv?farbe:'var(--slzb-border)'};
            background:${istAktuell?farbe:aktiv?'rgba(76,175,80,0.15)':'var(--slzb-bg-secondary)'};
            ${istAktuell?'box-shadow:0 0 0 3px rgba(76,175,80,0.25)':''}">
            ${aktiv ? s.icon : '<span style="color:#888">○</span>'}
          </div>
          <span style="font-size:.65rem;color:${aktiv?'var(--slzb-text)':'#888'};text-align:center;white-space:nowrap">
            ${s.label}
          </span>
        </div>`;
      }).join('')}
    </div>
    ${sonder ? `<div style="text-align:center;margin-top:8px">
      <span style="background:${sonder.farbe};color:#fff;padding:3px 12px;border-radius:12px;font-size:.78rem;font-weight:700">
        ${sonder.label}
      </span>
    </div>` : ''}
  </div>`;
}

// Redaktion über eine neue Meldung informieren
async function sendeRedaktionsPush(erfolgId, titel, extra = {}) {
  // 1. In-App-Benachrichtigung (Supabase notifications-Tabelle)
  try {
    await Backend.client.from('notifications').insert([{
      typ: 'neue_meldung',
      titel: `Neue Meldung: ${titel}`,
      nachricht: `${Auth.name()} hat eine neue Meldung eingereicht.`,
      link: `/erfolg-detail/${erfolgId}`,
      erstellt_von: Auth.id(),
      erstellt_von_name: Auth.name(),
      gelesen: false,
    }]);
  } catch(e) {
    console.info('[Push] In-App-Benachrichtigung:', e.message);
  }

  // 2. E-Mail via Edge Function (notify-new-meldung)
  try {
    const { error } = await Backend.client.functions.invoke('notify-new-meldung', {
      body: {
        erfolgId,
        titel,
        melder: Auth.name(),
        sportart: extra.sportart || '',
        datum: extra.datum || new Date().toLocaleDateString('de-DE'),
      }
    });
    if (error) console.warn('[Push] E-Mail-Fehler:', error.message);
    else console.info('[Push] E-Mail gesendet für:', titel);
  } catch(e) {
    // Edge Function nicht verfügbar - kein Fehler für den Nutzer
    console.info('[Push] E-Mail nicht gesendet:', e.message);
  }

  return { ok: true };
}

// ══════════════════════════════════════════════════════════════
// SPORTLER/IN DES MONATS – ABSTIMMUNG
// ══════════════════════════════════════════════════════════════
