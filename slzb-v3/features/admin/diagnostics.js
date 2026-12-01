// ============================================================
// SLZB-Erfolge v3 - Admin-Diagnose
// ============================================================
//
// Automatisch aus app2.js extrahiert.
// Klassische globale Funktionen bleiben erhalten.
// ============================================================
// ── Diagnose-Seite (Admin) ───────────────────────────────────
function renderDiagnose() {
  return `<div class="page">
    <div class="page-header"><h1>🔍 Diagnose & Debug</h1><p>Nur für Administratoren.</p></div>

    <div class="card mb-3">
      <div class="card-header"><h2>Supabase-Verbindung</h2></div>
      <div class="card-body">
        <div class="form-row cols-2">
          <div>
            <div class="section-title">Konfiguration</div>
            <table style="font-size:.82rem;width:100%">
              <tr><td class="text-muted" style="padding:4px 0;width:40%">URL</td><td>${esc(window.SLZB_CONFIG?.supabaseUrl||'–')}</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">Anon-Key</td><td class="text-xs">${(window.SLZB_CONFIG?.supabaseAnonKey||'').slice(0,30)}...</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">Nutzer-ID</td><td class="text-xs">${esc(Auth.id()||'–')}</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">E-Mail</td><td>${esc(Auth.email()||'–')}</td></tr>
              <tr><td class="text-muted" style="padding:4px 0">Rolle</td><td>${esc(Auth.rolle()||'–')}</td></tr>
            </table>
          </div>
          <div>
            <div class="section-title">Tests</div>
            <div class="flex gap-2" style="flex-wrap:wrap">
              <button class="btn btn-outline btn-sm" onclick="testDbVerbindung()">🗄️ DB testen</button>
              <button class="btn btn-outline btn-sm" onclick="testEdgeFunction()">⚡ Edge Function testen</button>
              <button class="btn btn-outline btn-sm" onclick="testNutzerListe()">👥 Nutzerliste laden</button>
            </div>
            <div id="diagnose-ergebnis" class="mt-3"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h2>Debug-Log</h2>
        <button class="btn btn-ghost btn-sm" onclick="document.getElementById('debug-log').innerHTML=dbg.join('<br>')">Aktualisieren</button>
      </div>
      <div class="card-body">
        <pre id="debug-log" style="font-size:.72rem;max-height:300px;overflow-y:auto;background:#f8f9fa;padding:12px;border-radius:8px">${dbg.join('\n')}</pre>
      </div>
    </div>
  </div>`;
}

async function testDbVerbindung() {
  const el = document.getElementById('diagnose-ergebnis');
  el.innerHTML = '<div class="alert alert-info"><span class="alert-icon">⏳</span><span>Teste DB...</span></div>';
  try {
    const { data, error } = await Backend.client.from('profiles').select('id').limit(1);
    if (error) throw new Error(error.message);
    el.innerHTML = `<div class="alert alert-success"><span class="alert-icon">✅</span><span>DB erreichbar. ${data?.length||0} Profile gefunden.</span></div>`;
    debug('DB-Test OK');
  } catch(e) {
    el.innerHTML = `<div class="alert alert-danger"><span class="alert-icon">❌</span><span>DB-Fehler: ${esc(e.message)}</span></div>`;
    debug('DB-Test FEHLER: '+e.message);
  }
}

async function testEdgeFunction() {
  const el = document.getElementById('diagnose-ergebnis');
  el.innerHTML = '<div class="alert alert-info"><span class="alert-icon">⏳</span><span>Teste Edge Function admin-user...</span></div>';
  try {
    debug('Edge Function Test: action=list');
    const result = await Backend.invoke('admin-user', { action: 'list' });
    el.innerHTML = `<div class="alert alert-success"><span class="alert-icon">✅</span><span>Edge Function OK. Antwort: ${esc(JSON.stringify(result).slice(0,200))}</span></div>`;
    debug('Edge Function OK: '+JSON.stringify(result).slice(0,100));
  } catch(e) {
    el.innerHTML = `<div class="alert alert-danger"><span class="alert-icon">❌</span><span>Edge Function Fehler: ${esc(e.message)}</span></div>`;
    debug('Edge Function FEHLER: '+e.message);
  }
}

async function testNutzerListe() {
  const el = document.getElementById('diagnose-ergebnis');
  el.innerHTML = '<div class="alert alert-info"><span class="alert-icon">⏳</span><span>Lade Nutzerliste...</span></div>';
  try {
    // Erst Edge Function versuchen
    let users;
    try {
      const result = await UserAdmin.call('list');
      users = result.users || result || [];
      debug('Nutzerliste via Edge Function: '+users.length+' Nutzer');
    } catch(e) {
      debug('Edge Function fehlgeschlagen, Fallback auf profiles: '+e.message);
      users = await UserAdmin.loadFallback();
      debug('Nutzerliste via profiles: '+users.length+' Nutzer');
    }
    el.innerHTML = `<div class="alert alert-success"><span class="alert-icon">✅</span><span>${users.length} Nutzer geladen.</span></div>
      <pre style="font-size:.72rem;background:#f8f9fa;padding:10px;border-radius:6px;margin-top:8px;max-height:200px;overflow-y:auto">${esc(JSON.stringify(users,null,2).slice(0,1000))}</pre>`;
  } catch(e) {
    el.innerHTML = `<div class="alert alert-danger"><span class="alert-icon">❌</span><span>Fehler: ${esc(e.message)}</span></div>`;
    debug('Nutzerliste FEHLER: '+e.message);
  }
}
