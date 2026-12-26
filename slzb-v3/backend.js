// ============================================================
// SLZB-Erfolge v3 – Supabase Backend
// ============================================================
const Backend = {
  client: null,

  async init() {
    const cfg = window.SLZB_CONFIG || {};
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) {
      throw new Error('config.js fehlt oder ist nicht konfiguriert.');
    }
    this.client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
  },

  async session() {
    const { data } = await this.client.auth.getSession();
    return data.session;
  },

  async requireOk(promise, label='Backend') {
    const { data, error } = await promise;
    if (error) throw new Error(`${label}: ${error.message}`);
    return data;
  },

  async invoke(name, body) {
    const { data, error } = await this.client.functions.invoke(name, { body });
    if (error) {
      let detail = error.message;
      try {
        if (error.context) {
          const ctx = await error.context.json();
          detail = ctx?.error || ctx?.message || JSON.stringify(ctx);
        }
      } catch(_) {}
      console.error(`Edge Function ${name} Fehler:`, detail, error);
      throw new Error(detail);
    }
    if (data?.error) throw new Error(data.error);
    return data;
  },

  async getProfile(userId) {
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('user_id', userId)
      .single();
    if (error) {
      console.warn('getProfile Fehler:', error.message);
      return null;
    }
    return data;
  },

  async updateProfile(userId, updates) {
    const { error } = await this.client
      .from('profiles')
      .update(updates)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
  },
};

// ── Auth ─────────────────────────────────────────────────────
const Auth = {
  _session: null,
  _profile: null,

  async init() {
    const session = await Backend.session();

    if (session) {
      const profile = await Backend.getProfile(session.user.id);

      if (profile && profile.active === true) {
        this._session = session;
        this._profile = profile;
      } else {
        await Backend.client.auth.signOut();
        this._session = null;
        this._profile = null;
      }
    } else {
      this._session = null;
      this._profile = null;
    }

    Backend.client.auth.onAuthStateChange(async (event, session) => {
      if (!session) {
        this._session = null;
        this._profile = null;
        return;
      }

      const profile = await Backend.getProfile(session.user.id);

      if (profile && profile.active === true) {
        this._session = session;
        this._profile = profile;
      } else {
        this._session = null;
        this._profile = null;
      }
    });

    return this.isLoggedIn();
  },

  async login(email, password) {
    const { data, error } = await Backend.client.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      return {
        ok: false,
        fehler: 'E-Mail oder Passwort falsch.'
      };
    }

    const profile = await Backend.getProfile(data.user.id);

    if (!profile) {
      await Backend.client.auth.signOut();
      this._session = null;
      this._profile = null;

      return {
        ok: false,
        fehler: 'Kein freigeschaltetes Profil fuer dieses Konto.'
      };
    }

    if (profile.active !== true) {
      await Backend.client.auth.signOut();
      this._session = null;
      this._profile = null;

      return {
        ok: false,
        fehler: 'Dieses Konto ist nicht freigeschaltet.'
      };
    }

    this._session = data.session;
    this._profile = profile;

    return { ok: true };
  },

  async logout() {
    await Backend.client.auth.signOut();
    this._session = null;
    this._profile = null;
  },

  isLoggedIn() {
    return !!this._session && this._profile?.active === true;
  },

  id() {
    return this.isLoggedIn() ? this._session.user.id : null;
  },

  email() {
    return this.isLoggedIn() ? (this._session.user.email || '') : '';
  },

  name() {
    if (!this.isLoggedIn()) return '';
    return this._profile.display_name ||
      this._profile.username ||
      this.email();
  },

  rolle() {
    return this.isLoggedIn()
      ? String(this._profile.role || '')
      : '';
  },

  username() {
    return this.isLoggedIn()
      ? (this._profile.username || '')
      : '';
  },

  canDo(action) {
    if (!this.isLoggedIn()) return false;

    const r = this.rolle();

    const perms = {
      erfassen:    ['trainer','mitarbeiter','redaktion','oea','admin','schueler'],
      bearbeiten:  ['redaktion','oea','admin'],
      freigeben:   ['redaktion','oea','admin'],
      datenschutz: ['datenschutz','admin'],
      admin:       ['admin'],
      ausgaben:    ['redaktion','oea','admin'],
      nichtSport:  ['mitarbeiter','trainer','redaktion','oea','admin'],
      voting:      ['redaktion','oea','admin','schueler'],
    };

    return (perms[action] || []).includes(r);
  },

  async aenderePasswort(neuesPasswort) {
    const { error } = await Backend.client.auth.updateUser({
      password: neuesPasswort
    });

    if (error) throw new Error(error.message);
  },
};

function formatiereSammelergebnisseFuerAusgabe(results) {
  const personGroups = new Map();
  return results.map(result => {
    const group = result.grouping_mode === 'discipline'
      ? result.discipline || 'Disziplin nicht angegeben'
      : [...new Set((result.participants || []).map(item => item.athlete_profile_id).filter(Boolean))]
        .map(profileId => {
          if (!personGroups.has(profileId)) personGroups.set(profileId, personGroups.size + 1);
          return `Personengruppe ${personGroups.get(profileId)}`;
        }).join(', ') || 'Person nicht verfügbar';
    return [
      group,
      result.grouping_mode === 'discipline' ? '' : result.discipline,
      result.placement ? `${result.placement}. Platz` : '',
      result.medal && result.medal !== 'keine' ? result.medal : ''
    ].filter(Boolean).join(' – ');
  }).join('\n');
}

// ── Erfolge (Supabase) ───────────────────────────────────────
function ergebnisVerknuepfungStatus(error, linkTable = false) {
  if (linkTable && ['42P01', 'PGRST205'].includes(error?.code)) {
    return 'erweiterung_fehlt';
  }
  if (error?.code === '42501' || [401, 403].includes(error?.status)) {
    return 'berechtigung_fehlt';
  }
  return 'nicht_verfuegbar';
}

function ergebnisVerknuepfungHinweis(status) {
  if (status === 'erweiterung_fehlt') {
    return 'Ergebnisverknüpfungen sind nicht verfügbar: Die optionale Datenbankerweiterung fehlt.';
  }
  if (status === 'berechtigung_fehlt') {
    return 'Ergebnisverknüpfungen sind nicht verfügbar: Die erforderliche Leseberechtigung fehlt.';
  }
  if (status === 'nicht_verfuegbar') {
    return 'Ergebnisverknüpfungen sind derzeit nicht verfügbar.';
  }
  return '';
}

const DB = {

  // Alle Erfolge laden
  async getErfolge(filter = {}) {
    let q = Backend.client
      .from('achievements')
      .select('*, competitions(name)')
      .order('submitted_at', { ascending: false });
    if (filter.melderId)    q = q.eq('melder_id', filter.melderId);
    if (filter.status)      q = q.eq('status', filter.status);
    if (filter.statusIn)    q = q.in('status', filter.statusIn);
    // Papierkorb: nur gelöschte anzeigen (Admin)
    if (filter.nurGeloescht) {
      q = q.not('deleted_at', 'is', null);
    } else {
      // Standard: gelöschte ausblenden
      q = q.is('deleted_at', null);
    }
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    const erfolge = (data || []).map(e => this._mapErfolg(e));
    await this.ladeVerknuepfteErgebnisse(erfolge);
    return erfolge;
  },

  // Soft-Delete: deleted_at setzen (reversibel)
  async softDelete(erfolgId, grund = '') {
    const { error } = await Backend.client
      .from('achievements')
      .update({
        deleted_at:       new Date().toISOString(),
        deleted_by:       Auth.id(),
        deleted_by_name:  Auth.name(),
        delete_reason:    grund || null,
      })
      .eq('id', erfolgId)
      .is('deleted_at', null);
    if (error) throw new Error(error.message);
    // Protokoll ohne Status-Änderung (nur Kommentar)
    try {
      await Backend.client.from('achievement_status_history').insert([{
        achievement_id:  erfolgId,
        changed_at:      new Date().toISOString(),
        changed_by:      Auth.id(),
        changed_by_name: Auth.name(),
        comment:         `Soft-Delete durch ${Auth.name()}${grund ? ': ' + grund : ''}`,
      }]);
    } catch(_) {}
  },

  // Wiederherstellen: deleted_at zurücksetzen
  async wiederherstellen(erfolgId) {
    const { error } = await Backend.client
      .from('achievements')
      .update({ deleted_at: null, deleted_by: null, deleted_by_name: null, delete_reason: null })
      .eq('id', erfolgId);
    if (error) throw new Error(error.message);
    try {
      await Backend.client.from('achievement_status_history').insert([{
        achievement_id:  erfolgId,
        changed_at:      new Date().toISOString(),
        changed_by:      Auth.id(),
        changed_by_name: Auth.name(),
        comment:         `Wiederhergestellt durch ${Auth.name()}`,
      }]);
    } catch(_) {}
  },

  // Hard-Delete: wirklich löschen (nur Admin)
  async hardDelete(erfolgId) {
    await Backend.client.from('achievement_participants').delete().eq('achievement_id', erfolgId);
    await Backend.client.from('achievement_status_history').delete().eq('achievement_id', erfolgId);
    await Backend.client.from('achievement_media').delete().eq('achievement_id', erfolgId);
    const { error } = await Backend.client.from('achievements').delete().eq('id', erfolgId);
    if (error) throw new Error(error.message);
  },

  


  // Bilder für einen Erfolg laden (mit Signed URLs)
  async getBilder(erfolgId) {
    const { data, error } = await Backend.client
      .from('achievement_media')
      .select('*')
      .eq('achievement_id', erfolgId)
      .order('created_at');
    if (error || !data?.length) return [];
    const bilder = await Promise.all(data.map(async (b) => {
      // Public URL verwenden (Bucket ist öffentlich) - kein Ablauf-Problem
      const { data: pubData } = Backend.client.storage
        .from('achievement-media')
        .getPublicUrl(b.storage_path);
      let signedUrl = pubData?.publicUrl || null;

      // Fallback: Signed URL (24h) wenn Public URL nicht funktioniert
      if (!signedUrl) {
        try {
          const { data: urlData, error: urlErr } = await Backend.client.storage
            .from('achievement-media')
            .createSignedUrl(b.storage_path, 86400); // 24h statt 1h
          signedUrl = urlData?.signedUrl || null;
          if (urlErr) console.warn('[getBilder] Signed URL Fehler:', urlErr.message);
        } catch(e) { console.warn('Signed URL:', e.message); }
      }
      return {
        id:           b.id,
        storagePath:  b.storage_path,
        originalName: b.original_name,
        mimeType:     b.mime_type,
        signedUrl,
        caption:      b.caption || '',
        altText:      b.alt_text || '',
        creator:      b.creator || b.copyright_holder || '',
        source:       b.source || '',
        fileSize:     b.file_size,
      };
    }));
    return bilder;
  },

  // Einzelnen Erfolg laden
  async getErfolgById(id) {
    const { data, error } = await Backend.client
      .from('achievements')
      .select('*, competitions(name)')
      .eq('id', id)
      .single();
    if (error) return null;
    const erfolg = this._mapErfolg(data);
    await this.ladeVerknuepfteErgebnisse([erfolg]);

    // Beteiligungen laden
    const { data: bet } = await Backend.client
      .from('achievement_participants')
      .select('*')
      .eq('achievement_id', id);
    erfolg.beteiligte = (bet || []).map(b => ({
      schuelerId:          b.student_id,
      // participant_role enthält den Freitext-Namen (kein student_name in der DB)
      anzeigename:         b.participant_role || b.student_id || '–',
      rolle:               b.student_id ? (b.participant_role || 'Athlet') : 'Athlet',
      einwilligungsstatus: b.consent_status || 'Nicht geprüft',
    }));

    // Protokoll laden
    const { data: prot } = await Backend.client
      .from('achievement_status_history')
      .select('*')
      .eq('achievement_id', id)
      .order('changed_at', { ascending: true });
    erfolg.protokoll = (prot || []).map(p => ({
      statusAlt: p.old_status      || '',
      statusNeu: p.new_status      || '',
      zeitpunkt: p.changed_at      || new Date().toISOString(),
      person:    p.changed_by_name || '',
      kommentar: p.comment         || '',
    }));

    // Bilder laden
    erfolg.bilder = await this.getBilder(id);

    return erfolg;
  },

  async ladeVerknuepfteErgebnisse(erfolge) {
    if (!erfolge.length) return;

    for (const achievement of erfolge) {
      achievement.achievementResults = [];
      achievement.ergebnisVerknuepfungenStatus = 'verfuegbar';
      achievement.ergebnisVerknuepfungenHinweis = '';
      if (achievement.meldungsart === 'Sammelmeldung') {
        achievement.beschreibungGemeinsam = achievement.kurzinfo;
      }
    }

    const reportById = new Map(erfolge.map(achievement => [achievement.id, achievement]));
    const markUnavailable = (achievementIds, error, linkTable = false) => {
      const status = ergebnisVerknuepfungStatus(error, linkTable);
      for (const achievementId of achievementIds) {
        const achievement = reportById.get(achievementId);
        if (!achievement) continue;
        achievement.ergebnisVerknuepfungenStatus = status;
        achievement.ergebnisVerknuepfungenHinweis = ergebnisVerknuepfungHinweis(status);
      }
    };

    const meldungIds = erfolge.map(e => e.id);
    let linkResponse;
    try {
      linkResponse = await Backend.client
        .from('achievement_result_links')
        .select('achievement_id,result_id,sort_order,grouping_mode')
        .in('achievement_id', meldungIds)
        .order('sort_order');
    } catch (error) {
      markUnavailable(meldungIds, error, true);
      return;
    }
    if (linkResponse.error) {
      markUnavailable(meldungIds, linkResponse.error, true);
      return;
    }
    const links = linkResponse.data || [];
    const linkedReportIds = [...new Set(links.map(link => link.achievement_id))];
    if (!links.length) return;

    const resultIds = [...new Set(links.map(link => link.result_id))];
    let resultResponse;
    let participantResponse;
    try {
      [resultResponse, participantResponse] = await Promise.all([
        Backend.client
          .from('competition_results')
          .select('id,competition_id,competition_name,event_date,location,sport_id,discipline,placement,medal,result_text,title,short_info,result_type,athlete_profile_id')
          .in('id', resultIds),
        Backend.client
          .from('competition_result_participants')
          .select('result_id,athlete_profile_id,participant_role,position,is_reserve')
          .in('result_id', resultIds)
          .order('position')
      ]);
    } catch (error) {
      markUnavailable(linkedReportIds, error);
      return;
    }
    if (resultResponse.error) {
      markUnavailable(linkedReportIds, resultResponse.error);
      return;
    }

    const resultMap = new Map((resultResponse.data || []).map(result => [result.id, result]));
    const participantRows = participantResponse.error ? [] : [...(participantResponse.data || [])];
    if (participantResponse.error) {
      markUnavailable(linkedReportIds, participantResponse.error);
    } else {
      for (const result of resultResponse.data || []) {
        if (result.athlete_profile_id && !participantRows.some(row => row.result_id === result.id)) {
          participantRows.push({
            result_id: result.id,
            athlete_profile_id: result.athlete_profile_id,
            participant_role: 'athlete',
            position: 1,
            is_reserve: false
          });
        }
      }
    }
    const profileIds = [...new Set(participantRows.map(row => row.athlete_profile_id).filter(Boolean))];
    let profiles = [];
    if (profileIds.length) {
      let profileResponse;
      try {
        profileResponse = await Backend.client
          .from('athleten_profile')
          .select('id,name')
          .in('id', profileIds);
      } catch (error) {
        markUnavailable(linkedReportIds, error);
      }
      if (profileResponse?.error) {
        markUnavailable(linkedReportIds, profileResponse.error);
      } else {
        profiles = profileResponse?.data || [];
      }
    }

    const profileMap = new Map(profiles.map(profile => [profile.id, profile]));
    const participantsByResult = new Map();
    for (const participant of participantRows) {
      if (!participantsByResult.has(participant.result_id)) {
        participantsByResult.set(participant.result_id, []);
      }
      participantsByResult.get(participant.result_id).push({
        ...participant,
        profile: profileMap.get(participant.athlete_profile_id) || null
      });
    }

    for (const link of links || []) {
      const result = resultMap.get(link.result_id);
      if (!result) {
        markUnavailable([link.achievement_id], { code: 'RESULT_UNAVAILABLE' });
        continue;
      }
      const achievement = reportById.get(link.achievement_id);
      if (!achievement) continue;
      achievement.achievementResults.push({
        ...result,
        sort_order: link.sort_order,
        grouping_mode: link.grouping_mode,
        participants: participantsByResult.get(result.id) || []
      });
    }

    for (const meldung of erfolge) {
      if (meldung.achievementResults.length) {
        meldung.verknuepfteErgebnisIds = meldung.achievementResults.map(result => result.id);
        if (meldung.meldungsart === 'Sammelmeldung') {
          meldung.ergebnisText = formatiereSammelergebnisseFuerAusgabe(meldung.achievementResults);
        }
      }
    }
  },

  async speichereSammelmeldung(daten) {
    const resultIds = daten.ergebnisIds || [];
    if (resultIds.some(id => id === null || id === undefined)) {
      throw new Error('Ergebnis-IDs dürfen nicht leer sein.');
    }
    if (new Set(resultIds.map(String)).size !== resultIds.length) {
      throw new Error('Doppelte Ergebnis-IDs sind nicht erlaubt.');
    }
    if (!resultIds.length) throw new Error('Bitte mindestens ein Ergebnis auswählen.');
    if (!daten.titel?.trim()) throw new Error('Bitte einen gemeinsamen Titel eingeben.');
    if (!daten.wettbewerbId) throw new Error('Bitte eine Veranstaltung auswählen.');
    if (!daten.datum) throw new Error('Bitte ein Veranstaltungsdatum auswählen.');
    if (!['person', 'discipline'].includes(daten.gruppierung)) {
      throw new Error('Bitte eine gültige Gruppierung auswählen.');
    }

    const reportId = daten.meldungId || crypto.randomUUID();
    const { data, error } = await Backend.client.rpc('save_achievement_group_report', {
      p_report_id: reportId,
      p_expected_version: daten.erwarteteVersion ?? null,
      p_title: daten.titel,
      p_sport_id: daten.sportartId || null,
      p_competition_id: daten.wettbewerbId,
      p_event_date: daten.datum,
      p_description: daten.beschreibung || '',
      p_grouping_mode: daten.gruppierung,
      p_result_ids: resultIds
    });
    if (error) throw new Error(error.message);
    if (!data) throw new Error('Sammelmeldung wurde nicht gespeichert: Die Datenbank hat keine Meldungs-ID zurückgegeben.');
    return { ok: true, id: data };
  },

  async erstelleErfolg(daten, beteiligte = []) {
    if (!Auth.canDo('erfassen')) {
      throw new Error('Du bist nicht berechtigt, Meldungen zu erstellen.');
    }

    // Backend-Validierung (einheitlich mit Frontend)
    if (!daten.titel?.trim()) throw new Error('Titel ist Pflichtfeld');
    if (!daten.sportartText && !daten.sportartId) throw new Error('Sportart ist Pflichtfeld');
    if (!daten.datum) throw new Error('Datum ist Pflichtfeld');
    if (daten.platzierung !== null && daten.platzierung !== undefined && daten.platzierung < 1)
      throw new Error('Platzierung muss mindestens 1 sein');

    const resultId = APP.resultPrefill?.id &&
      String(APP.resultPrefill.id) === String(APP.resultId)
      ? String(APP.resultId)
      : '';
    if (resultId) {
      const { error: linkSchemaError } = await Backend.client
        .from('achievement_result_links')
        .select('achievement_id')
        .limit(0);
      if (linkSchemaError) {
        const detail = ['42P01', 'PGRST205'].includes(linkSchemaError.code)
          ? 'Die optionale Datenbankmigration für Ergebnisreferenzen ist nicht installiert.'
          : linkSchemaError.message;
        throw new Error(
          `Ergebnisreferenz nicht verfügbar; die Meldung wurde nicht gespeichert: ${detail}`
        );
      }
    }

    const row = await this.unmapErfolg(daten);
    const { data, error } = await Backend.client
      .from('achievements')
      .insert([row])
      .select()
      .single();
    if (error) throw new Error(error.message);
    if (!data?.achievement_no) {
      throw new Error('Meldung wurde gespeichert, aber die Datenbank hat keine Meldungsnummer zurückgegeben.');
    }

    // Beteiligungen speichern (student_id kann NULL sein bei Freitext-Namen)
    if (beteiligte.length > 0) {
      const betRows = beteiligte.map(b => ({
        achievement_id:   data.id,
        student_id:       b.schuelerId || null,
        participant_role: b.anzeigename || b.rolle || 'Athlet',
        consent_status:   b.einwilligungsstatus || 'Nicht geprüft',
      }));
      const { error: betError } = await Backend.client
        .from('achievement_participants')
        .insert(betRows);
      if (betError) console.warn('Beteiligungen speichern:', betError.message);
    }

    if (resultId) {
      const { error: linkError } = await Backend.client
        .from('achievement_result_links')
        .insert([{
          achievement_id: data.id,
          result_id: resultId,
          sort_order: 0,
          grouping_mode: 'discipline'
        }]);
      if (linkError) {
        throw new Error(
          `Die Meldung wurde gespeichert, aber die Ergebnisverknüpfung konnte nicht gespeichert werden: ${linkError.message}`
        );
      }
    }

    // Protokolleintrag
    await this.protokolliere(data.id, '', daten.status || 'Entwurf', 'Meldung erstellt');

    return { ok: true, id: data.id, nr: data.achievement_no };
  },

  // Status wechseln
  async statusWechsel(erfolgId, statusNeu, kommentar = '') {
    const alt = await this.getErfolgById(erfolgId);
    if (!alt) return { ok: false };
    if (['Freigegeben','Veröffentlicht','Teilweise freigegeben'].includes(statusNeu)) {
      if (typeof pruefeDatenschutzKanal !== 'function') {
        return { ok: false, fehler: 'Datenschutzprüfung nicht verfügbar.', privacyStatus: 'BLOCKED', technicalBlock: true };
      }
      const names = (alt.beteiligte || [])
        .map(item => item.anzeigename || '')
        .filter(Boolean);
      try {
        const privacy = await pruefeDatenschutzKanal(names, 'social', {
          requiresPhoto: true,
          forceListReload: true,
          sourceType: 'achievement',
          sourceId: erfolgId
        });
        if (!privacy.allowed) {
          return {
            ok: false,
            fehler: privacy.reviewRequired
              ? 'Unsichere Namenszuordnung; Freigabe bleibt zurückgestellt.'
              : privacy.technicalBlock
                ? 'Technische Sperre: Negativliste konnte nicht geprüft werden.'
                : 'Bestätigte Datenschutzsperre verhindert die Freigabe.',
            privacyStatus: privacy.status,
            technicalBlock: Boolean(privacy.technicalBlock),
            reviewRequired: Boolean(privacy.reviewRequired)
          };
        }
      } catch (error) {
        return {
          ok: false,
          fehler: 'Datenschutzprüfung nicht verfügbar. Veröffentlichung bleibt gesperrt.',
          privacyStatus: 'BLOCKED',
          technicalBlock: true
        };
      }
      const { data, error } = await Backend.client.rpc(
        'datenschutz_gepruefter_statuswechsel',
        {
          p_achievement_id: erfolgId,
          p_status: statusNeu,
          p_comment: kommentar || ''
        }
      );
      if (error || !data || data.allowed !== true || data.state !== 'CLEAR') {
        return {
          ok: false,
          fehler: 'Serverseitige Datenschutzfreigabe ist nicht verfügbar. Veröffentlichung bleibt gesperrt.',
          privacyStatus: 'BLOCKED',
          technicalBlock: true
        };
      }
      await this.protokolliere(erfolgId, alt.status, statusNeu, kommentar);
      return { ok: true };
    }
    const { error } = await Backend.client
      .from('achievements')
      .update({ status: statusNeu })
      .eq('id', erfolgId);
    if (error) return { ok: false, fehler: error.message };
    await this.protokolliere(erfolgId, alt.status, statusNeu, kommentar);
    return { ok: true };
  },

  // Protokolleintrag
  async protokolliere(erfolgId, statusAlt, statusNeu, kommentar = '') {
    // ENUM-Felder dürfen keinen leeren String haben
    const row = {
      achievement_id:  erfolgId,
      new_status:      statusNeu,
      changed_at:      new Date().toISOString(),
      changed_by:      Auth.id(),
      changed_by_name: Auth.name(),
      comment:         kommentar || null,
    };
    // old_status nur setzen wenn nicht leer (ENUM akzeptiert keinen leeren String)
    if (statusAlt && statusAlt.trim()) {
      row.old_status = statusAlt;
    }
    const { error } = await Backend.client
      .from('achievement_status_history')
      .insert([row]);
    if (error) console.warn('Protokoll speichern:', error.message);
  },

  // Artikeltext speichern
  async speichereArtikeltext(erfolgId, text) {
    const { error } = await Backend.client
      .from('achievements')
      .update({ article_text: text })
      .eq('id', erfolgId);
    return !error;
  },

  // KI-Entwurf speichern
  async speichereKIEntwurf(erfolgId, text) {
    const { error } = await Backend.client
      .from('achievements')
      .update({ ai_draft: text })
      .eq('id', erfolgId);
    return !error;
  },

  // Dashboard-Statistiken
  async getDashboardStats() {
    const { data } = await Backend.client
      .from('achievements')
      .select('status');
    if (!data) return {};
    const count = (stati) => data.filter(e => stati.includes(String(e.status))).length;
    return {
      gesamt:         data.length,
      freigegeben:    count(['Freigegeben', 'Veröffentlicht']),
      offen:          count(['Eingereicht', 'Datenprüfung', 'Redaktion', 'Einwilligungsprüfung', 'Dublettenverdacht']),
      unvollstaendig: count(['Unvollständig']),
      gesperrt:       count(['Wegen Einwilligung gesperrt']),
      rueckfragen:    count(['Rückfrage an Melder']),
      freigabeOea:    count(['Freigabe Öffentlichkeitsarbeit']),
    };
  },

  // Dubletten prüfen
  async pruefeDubletten(daten) {
    if (!daten.datum) return [];
    const sportName = daten.sportartText || SLZB_DB.getSportart(daten.sportartId)?.name || '';
    const { data } = await Backend.client
      .from('achievements')
      .select('id, achievement_no, title')
      .eq('event_date', daten.datum)
      .eq('sport_id', sportName)
      .eq('placement', daten.platzierung)
      .not('status', 'eq', 'Gelöscht/Anonymisiert');
    return data || [];
  },

  // Mapping: Supabase → App (englische Spaltennamen → deutsche App-Namen)
  _mapErfolg(e) {
    // Sportartname aus lokaler DB (IDs sind identisch)
    const sportartText = SLZB_DB.getSportart(e.sport_id)?.name || e.sport_id || '';
    // Wettbewerbname: aus competitions-Join oder direkt
    const wettbewerbText = e.competitions?.name || e.competition_id || '';

    return {
      id:                   e.id,
      version:              e.version,
      erfolgNr:             e.achievement_no,
      meldungsart:          e.report_type,
      titel:                e.title,
      sportartId:           e.sport_id,
      sportartText:         sportartText,
      disziplin:            e.discipline || '',
      wettbewerbId:         e.competition_id,
      wettbewerbText:       wettbewerbText,
      datum:                e.event_date,
      datumBis:             e.event_date_bis || null,
      ort:                  e.location,
      ebene:                e.level,
      platzierung:          e.placement,
      medaille:             e.medal,
      ergebnisWert:         e.result_value,
      ergebnisEinheit:      e.result_unit,
      ergebnisText:         e.result_text,
      kurzinfo:             e.short_info || '',
      beschreibungGemeinsam:e.short_info || '',
      textArtikel:          e.article_text,
      textKIEntwurf:        e.ai_draft,
      quelleUrl:            e.source_url,
      status:               String(e.status || 'Entwurf'),
      melderId:             e.reporter_id,
      melderName:           e.reporter_name,
      eingangsdatum:        e.submitted_at || e.updated_at,
      einwilligungGeprueft: e.consent_checked,
      dublettenhinweis:     e.duplicate_flag,
      dublettenhinweisText: e.duplicate_note,
      videoUrl:             e.video_url || null,
      deletedAt:            e.deleted_at || null,
      deletedBy:            e.deleted_by || null,
      deletedByName:        e.deleted_by_name || null,
      deleteReason:         e.delete_reason || null,
      beteiligte:           [],
      protokoll:            [],
      medien:               [],
    };
  },

  // Wettbewerb-ID aus Supabase holen oder neu anlegen
  async getOderErstelleWettbewerb(name, datum) {
    if (!name) return null;
    // Suche nach vorhandenem Wettbewerb
    const { data: existing } = await Backend.client
      .from('competitions')
      .select('id')
      .ilike('name', name.trim())
      .limit(1);
    if (existing?.length) return existing[0].id;
    // Neu anlegen – ID wird automatisch generiert (WB-xxxxxxxx)
    const { data: created, error } = await Backend.client
      .from('competitions')
      .insert([{
        name:      name.trim(),
        starts_on: datum || null,
      }])
      .select('id')
      .single();
    if (error) {
      console.warn('Wettbewerb anlegen fehlgeschlagen:', error.message);
      return null;
    }
    return created?.id || null;
  },

  // Mapping: App → Supabase (deutsche App-Namen → englische Spaltennamen)
  // Erfolg aktualisieren (Kerndaten bearbeiten)
  async aktualisiereErfolg(erfolgId, daten) {
    try {
      // Kontext-ID hat Vorrang; Namensauflösung ist nur ohne
      // Veranstaltungs-Kontext ein Rückwärtskompatibilitätsweg.
      const wbName = daten.wettbewerbText || '';
      let competitionId = daten.wettbewerbId || null;
      if (!competitionId && wbName) {
        competitionId = await this.getOderErstelleWettbewerb(wbName, daten.datum);
      }

      const updateData = {
        title:          daten.titel,
        sport_id:       daten.sportartId || null,
        discipline:     daten.disziplin || '',
        competition_id: competitionId,
        event_date:     daten.datum || null,
        event_date_bis: daten.datumBis || null,
        event_date_bis: daten.datumBis || null,
        location:       daten.ort || '',
        level:          daten.ebene || '',
        placement:      daten.platzierung || null,
        medal:          daten.medaille || 'keine',
        result_value:   daten.ergebnisWert || null,
        result_unit:    daten.ergebnisEinheit || '',
        result_text:    daten.ergebnisText || '',
        short_info:     daten.kurzinfo || '',
        source_url:     daten.quelleUrl || '',
        article_text:   daten.textArtikel || '',
        updated_at:     new Date().toISOString(),
      };

      const { error } = await Backend.client
        .from('achievements')
        .update(updateData)
        .eq('id', erfolgId)
        .is('deleted_at', null);

      if (error) return { ok: false, fehler: error.message };
      return { ok: true };
    } catch(e) {
      return { ok: false, fehler: e.message };
    }
  },

  // Beteiligte ersetzen
  async ersetzeBeteiligte(erfolgId, beteiligte) {
    try {
      await Backend.client.from('achievement_participants').delete().eq('achievement_id', erfolgId);
      for (const b of beteiligte) {
        if (!b.anzeigename) continue;
        await Backend.client.from('achievement_participants').insert({
          achievement_id:   erfolgId,
          student_id:       b.schuelerId || null,
          participant_role: b.anzeigename,
          consent_status:   b.einwilligungsstatus || 'Nicht geprüft',
        });
      }
      return { ok: true };
    } catch(e) {
      return { ok: false, fehler: e.message };
    }
  },

    async unmapErfolg(e) {
    // sport_id: direkt aus lokaler DB (IDs sind identisch: SP01, SP14 etc.)
    const sportId = e.sportartId || null;

    // competition_id: aus Supabase laden oder anlegen
    const wbName = e.wettbewerbText || SLZB_DB.getWettbewerb(e.wettbewerbId)?.name || '';
    const competitionId = e.wettbewerbId
      ? e.wettbewerbId
      : await this.getOderErstelleWettbewerb(wbName, e.datum);

    return {
      report_type:     e.meldungsart,
      title:           e.titel,
      sport_id:        sportId,
      discipline:      e.disziplin || '',
      competition_id:  competitionId,
      event_date:      e.datum || null,
      location:        e.ort || '',
      level:           e.ebene || '',
      placement:       e.platzierung || null,
      medal:           e.medaille || 'keine',
      result_value:    e.ergebnisWert || null,
      result_unit:     e.ergebnisEinheit || '',
      result_text:     e.ergebnisText || '',
      short_info:      e.kurzinfo || '',
      article_text:    e.textArtikel || '',
      ai_draft:        e.textKIEntwurf || '',
      source_url:      e.quelleUrl || '',
      status:          e.status || 'Entwurf',
      reporter_id:     Auth.id(),
      reporter_name:   Auth.name(),
      submitted_at:    new Date().toISOString(),
      consent_checked: false,
      duplicate_flag:  false,
      duplicate_note:  '',
    };
  },

  // Alias für Rückwärtskompatibilität (sync)
  _unmapErfolg(e) {
    // Wird nur noch intern genutzt – async Version bevorzugen
    return {
      report_type:     e.meldungsart,
      title:           e.titel,
      sport_id:        e.sportartId || null,
      discipline:      e.disziplin || '',
      competition_id:  null,
      event_date:      e.datum || null,
      location:        e.ort || '',
      level:           e.ebene || '',
      placement:       e.platzierung || null,
      medal:           e.medaille || 'keine',
      result_value:    e.ergebnisWert || null,
      result_unit:     e.ergebnisEinheit || '',
      result_text:     e.ergebnisText || '',
      short_info:      e.kurzinfo || '',
      article_text:    e.textArtikel || '',
      ai_draft:        e.textKIEntwurf || '',
      source_url:      e.quelleUrl || '',
      status:          e.status || 'Entwurf',
      reporter_id:     Auth.id(),
      reporter_name:   Auth.name(),
      submitted_at:    new Date().toISOString(),
      consent_checked: false,
      duplicate_flag:  false,
      duplicate_note:  '',
    };
  },
};


// ── UserAdmin ────────────────────────────────────────────────
const UserAdmin = {
  users: [],

  async call(action, payload={}) {
    return await Backend.invoke('admin-user', { action, ...payload });
  },

  async load() {
    const result = await this.call('list');
    this.users = result.users || result || [];
    return this.users;
  },

  async loadFallback() {
    const { data, error } = await Backend.client
      .from('profiles')
      .select('user_id, username, display_name, role, active, created_at')
      .order('created_at');
    if (error) throw new Error(error.message);
    this.users = (data||[]).map(u=>({...u, id: u.user_id}));
    return this.users;
  },

  roleLabel(role) {
    return {
      trainer:'Trainer/Melder', redaktion:'Redaktion',
      oea:'Öffentlichkeitsarbeit', datenschutz:'Datenschutz', admin:'Administrator'
    }[role] || role;
  },

  fmtDate(value) {
    return value
      ? new Date(value).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'})
      : 'Nie';
  },
};