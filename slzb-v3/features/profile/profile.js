// ============================================================
// SLZB-Erfolge v3 - Mein Profil
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Mein Profil ──────────────────────────────────────────────
function renderMeinProfil() {
  return`<div class="page">
    <div class="page-header"><h1>👤 Mein Profil</h1></div>
    <div class="grid grid-2 mb-4">
      <div class="card">
        <div class="card-header"><h2>Meine Daten</h2></div>
        <div class="card-body">
          <table style="width:100%;font-size:.85rem">
            <tr><td class="text-muted" style="padding:6px 0;width:40%">Name</td><td><strong>${esc(Auth.name())}</strong></td></tr>
            <tr><td class="text-muted" style="padding:6px 0">E-Mail</td><td>${esc(Auth.email())}</td></tr>
            <tr><td class="text-muted" style="padding:6px 0">Rolle</td><td><span class="badge badge-info">${esc({schueler:'Schüler/in',trainer:'Trainer/Melder',mitarbeiter:'Mitarbeiter',redaktion:'Redaktion',oea:'Öffentlichkeitsarbeit',datenschutz:'Datenschutz',admin:'Administrator'}[Auth.rolle()]||Auth.rolle())}</span></td></tr>
          </table>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><h2>🔑 Passwort ändern</h2></div>
        <div class="card-body">
          <div class="alert alert-info mb-3"><span class="alert-icon">ℹ️</span>
            <span>Mindestens 12 Zeichen (Supabase-Anforderung).</span></div>
          <div class="form-group"><label>Neues Passwort <span class="required">*</span></label>
            <input type="password" id="pw-neu" placeholder="Mindestens 12 Zeichen" autocomplete="new-password"
              oninput="pruefePwStaerke(this.value)">
            <div id="pw-staerke-bar"><div id="pw-staerke-fill"></div></div>
            <div id="pw-staerke-text" class="form-hint"></div>
          </div>
          <div class="form-group"><label>Passwort bestätigen <span class="required">*</span></label>
            <input type="password" id="pw-bestaetigung" placeholder="Passwort wiederholen" autocomplete="new-password">
            <div id="pw-match-hint" class="form-hint"></div>
          </div>
          <div id="pw-fehler" style="display:none" class="alert alert-danger mb-3">
            <span class="alert-icon">❌</span><span id="pw-fehler-text"></span></div>
          <div id="pw-erfolg" style="display:none" class="alert alert-success mb-3">
            <span class="alert-icon">✅</span><span>Passwort erfolgreich geändert!</span></div>
          <button class="btn btn-primary w-full" onclick="speichereEigenesPasswort()" id="pw-speichern-btn">
            🔑 Passwort ändern
          </button>
        </div>
      </div>
    </div>
    <div class=\"card mt-4\">
      <div class=\"card-header\"><h2>\ud83d\udd14 Benachrichtigungen</h2></div>
      <div class=\"card-body\">
        <p class=\"text-sm text-muted mb-3\">Erhalte eine Push-Benachrichtigung auf diesem Ger\u00e4t wenn deine Meldungen freigegeben oder kommentiert werden.</p>
        <div style=\"display:flex;gap:12px;flex-wrap:wrap\">
          <button class=\"btn btn-primary btn-sm\" onclick=\"aktivierePush()\">\ud83d\udd14 Benachrichtigungen aktivieren</button>
          <button class=\"btn btn-ghost btn-sm\" onclick=\"deaktivierePush()\">\ud83d\udd15 Deaktivieren</button>
        </div>
        <p class=\"text-xs text-muted mt-2\">Hinweis: Auf dem iPhone nur in Safari m\u00f6glich, wenn die App zum Homescreen hinzugef\u00fcgt wurde.</p>
      </div>
    </div>
  </div>`;
}
