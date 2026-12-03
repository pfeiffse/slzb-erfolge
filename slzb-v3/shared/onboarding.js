function hilfeTooltip(text) {
  return `<span class="hilfe-tooltip" title="${esc(text)}" style="
    display:inline-flex;align-items:center;justify-content:center;
    width:16px;height:16px;border-radius:50%;background:rgba(11,99,206,0.15);
    color:#0B63CE;font-size:.7rem;font-weight:700;cursor:help;margin-left:4px;
    border:1px solid rgba(11,99,206,0.3)">?</span>`;
}

// ── Onboarding-Tour ───────────────────────────────────────────
function zeigeOnboardingTour(rolle) {
  // Prüfe ob Tour schon gesehen
  if (localStorage.getItem(`slzb_tour_${rolle}`)) return;

  const touren = {
    trainer: [
      { titel: '👋 Willkommen bei SLZB-Erfolge!', text: 'Diese App hilft dir, sportliche Erfolge deiner Schülerinnen und Schüler zu melden und zu veröffentlichen.', seite: null },
      { titel: '➕ Neue Meldung erstellen', text: 'Klicke auf "Neue Meldung" um einen Erfolg einzureichen. Wähle die passende Meldungsart: Einzelerfolg, Teamerfolg oder Sammelmeldung.', seite: 'neue-meldung' },
      { titel: '📋 Meine Meldungen', text: 'Hier siehst du alle deine eingereichten Meldungen und ihren aktuellen Status. Du wirst benachrichtigt wenn Rückfragen kommen.', seite: 'meine-meldungen' },
      { titel: '📅 Veranstaltungskalender', text: 'Im Kalender findest du alle anstehenden Wettkämpfe und Veranstaltungen. Du kannst direkt Countdown-Poster erstellen.', seite: 'kalender' },
      { titel: '✅ Fertig!', text: 'Du bist bereit! Starte mit deiner ersten Meldung. Bei Fragen wende dich an die Redaktion.', seite: null },
    ],
    redaktion: [
      { titel: '👋 Willkommen in der Redaktion!', text: 'Als Redakteur prüfst und gibst du Meldungen frei, erstellst Poster und verwaltest die Veröffentlichungen.', seite: null },
      { titel: '✏️ Redaktionsübersicht', text: 'Hier siehst du alle eingereichten Meldungen. Klicke auf eine Meldung um sie zu prüfen, zu bearbeiten und freizugeben.', seite: 'redaktion' },
      { titel: '✅ Freigaben & Ausgaben', text: 'Freigegebene Meldungen können hier als Poster, Bildschirm- oder Social-Media-Ausgabe exportiert werden.', seite: 'ausgaben' },
      { titel: '🎯 Event-Poster', text: 'Erstelle Athleten-Vorstellungen, Countdown-Poster und Foto-Karussells für Instagram und Digital Signage.', seite: 'ausgaben-events' },
      { titel: '✅ Fertig!', text: 'Du bist bereit! Starte mit der Redaktionsübersicht.', seite: null },
    ],
  };

  const tour = touren[rolle] || touren.trainer;
  let schritt = 0;

  function zeigeSchritt(i) {
    document.querySelector('.onboarding-overlay')?.remove();
    if (i >= tour.length) {
      localStorage.setItem(`slzb_tour_${rolle}`, '1');
      return;
    }

    const s = tour[i];
    const overlay = document.createElement('div');
    overlay.className = 'onboarding-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:99999;display:flex;align-items:center;justify-content:center;padding:20px';

    overlay.innerHTML = `
      <div style="background:var(--slzb-bg);border-radius:16px;padding:28px;max-width:420px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.5);text-align:center">
        <div style="font-size:2.5rem;margin-bottom:12px">${s.titel.split(' ')[0]}</div>
        <h3 style="margin-bottom:12px;font-size:1.1rem">${esc(s.titel.slice(s.titel.indexOf(' ')+1))}</h3>
        <p style="color:var(--slzb-text-muted);font-size:.9rem;line-height:1.6;margin-bottom:20px">${esc(s.text)}</p>
        <div style="display:flex;justify-content:center;gap:6px;margin-bottom:20px">
          ${tour.map((_,j) => `<div style="width:8px;height:8px;border-radius:50%;background:${j===i?'#003366':'var(--slzb-border)'}"></div>`).join('')}
        </div>
        <div style="display:flex;gap:10px;justify-content:center">
          <button class="btn btn-ghost btn-sm" onclick="document.querySelector('.onboarding-overlay').remove();localStorage.setItem('slzb_tour_${rolle}','1')">
            Überspringen
          </button>
          ${i > 0 ? `<button class="btn btn-ghost btn-sm" onclick="zeigeOnboardingSchritt(${i-1})">← Zurück</button>` : ''}
          <button class="btn btn-primary" onclick="zeigeOnboardingSchritt(${i+1})">
            ${i < tour.length-1 ? 'Weiter →' : '✅ Loslegen!'}
          </button>
        </div>
      </div>`;

    document.body.appendChild(overlay);
    if (s.seite) setTimeout(() => navigateTo(s.seite), 300);
  }

  window.zeigeOnboardingSchritt = zeigeSchritt;
  setTimeout(() => zeigeSchritt(0), 800);
}

// Tour zurücksetzen (für Hilfe-Menü)
function tourZuruecksetzen() {
  ['trainer','redaktion','oea','admin','mitarbeiter','schueler'].forEach(r => {
    localStorage.removeItem(`slzb_tour_${r}`);
  });
  toast('Tour zurückgesetzt – beim nächsten Login startet sie neu', 'info');
}
