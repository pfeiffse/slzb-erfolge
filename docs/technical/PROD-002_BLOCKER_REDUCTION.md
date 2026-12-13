# PROD-002: Blocker-Reduktion

Basis: `main` `ae5456848578866cb65b8f2c245379d517848b3d`;
Audit: `origin/agent/PROD-001-product-readiness`,
`docs/technical/PROD-001_PRODUCT_READINESS.md`. STAGING-002 ist laut
menschlicher Bestätigung COMPLETE: 7/7 authentifizierte E2E, 30/30 Verify
und 97/97 Smoke-Ressourcen bestanden. Diese Evidenz beweist weder die hier
untersuchten Fehlerpfade noch die aktuelle Produktionskonfiguration.

Es wurden keine Produktionsdatensätze gelesen, keine produktiven Funktionen
aufgerufen und keine Produktionsänderungen vorgenommen. Die untenstehenden
Abfragen sind **nicht ausgeführt** und keine Freigabe für eine Verbindung.
Repository-Migrationen sind kein Nachweis ihres produktiven Deployments.

## FIXED

- **B-01:** Der Veranstaltungs-Workspace bietet beschriftete Aktionen für
  Teilnehmende, Starts und Ergebniserfassung an und nutzt die bestehenden
  kontextgebundenen Routen. Der vorbereitete authentifizierte Staging-E2E
  klickt diese sichtbaren Controls statt die drei Routen per JavaScript
  aufzurufen. Ein lokaler Chromium-Test klickte alle drei Controls mit
  synthetischem Veranstaltungskontext; dabei waren die Zielrouten gestubbt.
  Der geänderte authentifizierte E2E muss noch in ausdrücklich freigegebenem
  Staging ausgeführt werden.

## VERIFIED_NOT_A_BLOCKER

Keiner.

## STILL_BLOCKER

- **B-02:** Ein einzelnes Update bestehender Startdaten überschreibt weder
  Zuordnungen noch Status-/Importmetadaten. Mangels bestätigtem atomarem
  Serverpfad sind manuelle Neuanlage sowie Änderung von Startart oder
  Zuordnung im Startformular vorläufig gesperrt; Fehler werden angezeigt.
  Der weiterhin erreichbare separate Startimport ist nicht durch diese Sperre
  geschützt und verwendet getrennte Schreibaufrufe mit clientseitiger
  Rücknahme. Dadurch bleibt die benötigte Startverwaltung für V1 unvollständig.
  Synthetische Tests prüfen
  Updatefehler, Versionskonflikte, unklaren Netzwerkstatus und die Sperre vor
  gefährlichen Insert-/Delete-Schritten; ein tatsächlicher Insert-Fehler mit
  transaktionalem Rollback ist damit **nicht** getestet. Der Versionsvergleich
  schützt nur gegen Schreibpfade, die `updated_at` zuverlässig erneuern,
  und ersetzt keine Datenbanktransaktion. Der separate Schema-/Staging-Human-Gate
  und notwendige Negativtests stehen in
  `docs/technical/PROD-002_START_SAVE_GATE.md`.
- **B-05:** Die human-approved Produktionsmetadaten bestätigen aktivierte RLS
  und eine INSERT-Policy für `competition_entry_participants`, die aktiven
  Nutzern der genannten Rollen mit eigenem `created_by` das Einfügen erlaubt,
  ohne die Bearbeitungsberechtigung am übergeordneten Start zu prüfen.
  `competition_entries` erlaubt UPDATE dagegen nur Eigentümern oder
  Redaktion/OEA/Admin. Eine fremde Zuordnung ist damit nach dem bestätigten
  Policy-Vertrag möglich, soweit keine andere serverseitige Prüfung
  entgegensteht und die sonstigen Constraints erfüllt sind. Eine solche
  zusätzliche Prüfung ist durch die vorliegenden Metadaten nicht belegt.
  Quellen: `.agent/human-input/STAGING-002-authoritative-workspace-schema.md`
  und `.agent/human-input/STAGING-001-production-schema-metadata.md`.
  Ob diese Trennung fachlich beabsichtigt ist, muss menschlich entschieden
  werden; bis dahin kein Freigabenachweis. Keine Policy geändert.
- **B-06:** Voting-Löschung ist für normale berechtigte Rollen erreichbar:
  Navigation `voting` in `slzb-v3/app.js`, Löschknopf in
  `features/voting/voting.js`, Rollenzuordnung in `backend.js`. Kleinste
  V1-Ausgrenzung wäre, diesen Knopf nicht anzubieten und den Löschhandler
  `loescheVotingKampagne` für V1 zusätzlich wirksam zu sperren; mit
  Rollentests und direktem Handler-Negativtest belegen. Ein reines Verbergen
  ist keine API-Autorisierung. Noch nicht umgesetzt, keine Funktion repariert.
- **B-10:** Die Athletenvorstellung ist über Event-Poster und den
  Redaktions-Schnellzugriff erreichbar (`features/output/output-pages.js`,
  `app.js`); die Vorschau bietet `avSpeichereWorkspace()` an
  (`features/events/workspace.js`). Kleinste V1-Ausgrenzung wäre, den
  Speicherknopf und `avSpeichereWorkspace()` für V1 zu sperren. Der globale
  lokale Entwurfsspeicher `speichereAthletenVorstellungDaten()` benötigt
  ebenfalls eine Sperre, sofern er angeboten wird; weitere Speicher- und
  Wiederherstellungspfade sind vor Abnahme auf Erreichbarkeit zu prüfen.
  UI- und Handler-Negativtests müssen den Ausschluss belegen. Noch nicht
  umgesetzt, keine Speicherfunktion repariert.

## HUMAN_SCHEMA_VERIFICATION_NEEDED

- **B-03:** Die freigegebenen Metadaten bestätigen eine öffentliche
  Zeilen-Policy, aber keine hinreichend genaue effektive Spaltenberechtigung.
  Repository-Tabellengrant allein beweist den Live-Zustand nicht. Abfrage A.
- **B-04:** Für `athleten_profile` sind RLS und Policies zusammengefasst,
  aber die exakten SELECT/UPDATE-Prädikate und ihre Hilfsfunktionen für
  deaktivierte Nutzer nicht belegt. Abfrage B.
- **B-07:** Definition und effektives anonymes EXECUTE-Recht der Funktion
  `email_for_username(text)` sind nicht in den freigegebenen Metadaten
  bestätigt. Abfrage C; keine Funktion ausführen.
- **B-08:** Für die drei Voting-Tabellen fehlen freigegebene effektive
  Rechte und Policy-Prädikate. Ein V1-Scope-Ausschluss sperrt keine öffentliche
  API. Abfrage D.
- **B-09:** Code vertraut Aufruferdaten; Deployment, aktiver Code und
  vorgeschaltete Zugriffsprüfung sind nicht belegt. Eine SQL-Schemaabfrage
  kann Edge-Deployment/Gateway nicht zuverlässig nachweisen. Ein Berechtigter
  prüft ausschließlich Metadaten der Funktion `notify-new-meldung`: deployed
  ja/nein, deployed Revision/Quellcode-Hash, JWT-Verifikation und etwaige
  vorgelagerte Rollen-/Meldungsberechtigungsprüfung. Keine Aufrufe, Nutzdaten
  oder Secrets. Eine reine JWT-Prüfung belegt keine Rollen- oder
  Meldungsberechtigung.

### Kleinste noch benötigte Metadatenabfragen

Nur nach ausdrücklicher Freigabe durch Berechtigte gegen das verifizierte
Produktionsziel ausführen. Die Abfragen lesen ausschließlich Kataloge und
effektive Rechte, keine Tabelleninhalte. `pg_policies` liefert alle Policies
der jeweils benannten Tabelle einschließlich permissiver/restriktiver
Kombinationen; Rollenvererbung und PUBLIC-Rechte bei der Bewertung beachten.
Falls eine Policy eine Hilfsfunktion aufruft, nur deren Definition und
EXECUTE-Recht zusätzlich prüfen; bei unklarer Gateway-/API-Konfiguration
bleibt der Befund offen.

Für einen tatsächlich in den Policy-Ergebnissen referenzierten Helfer
liefert die folgende Abfrage nach Einsetzen seiner exakten Signatur ausschließlich
diese Funktion. Eine fehlende Ergebniszeile ist keine Entwarnung.

```sql
SELECT p.oid::regprocedure AS signature, p.prosecdef,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       pg_catalog.pg_get_functiondef(p.oid) AS definition
FROM pg_catalog.pg_proc p
WHERE p.oid = to_regprocedure('<schema.funktion(argumenttypen)>');
```

**A — anonyme Meldungsspalten und SELECT-Policies**

```sql
SELECT a.attname,
       has_column_privilege('anon', 'public.achievements', a.attname, 'SELECT') AS anon_select
FROM pg_catalog.pg_attribute a
WHERE a.attrelid = 'public.achievements'::regclass
  AND a.attname IN ('consent_checked', 'ai_draft', 'duplicate_note')
  AND a.attnum > 0 AND NOT a.attisdropped;
SELECT rowsecurity FROM pg_catalog.pg_tables
WHERE schemaname = 'public' AND tablename = 'achievements';
SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_catalog.pg_policies
WHERE schemaname = 'public' AND tablename = 'achievements'
  AND cmd IN ('SELECT', 'ALL');
```

Diese exemplarischen internen Spalten decken den Befund ab; fehlende Spalten
oder abweichende Klassifizierung nicht als Entwarnung interpretieren.

**B — Policies und Rechte für Athletenprofile**

```sql
SELECT rowsecurity FROM pg_catalog.pg_tables
WHERE schemaname = 'public' AND tablename = 'athleten_profile';
SELECT has_table_privilege('authenticated', 'public.athleten_profile', 'SELECT') AS can_select,
       has_table_privilege('authenticated', 'public.athleten_profile', 'UPDATE') AS can_update,
       has_any_column_privilege('authenticated', 'public.athleten_profile', 'SELECT') AS any_column_select,
       has_any_column_privilege('authenticated', 'public.athleten_profile', 'UPDATE') AS any_column_update;
SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_catalog.pg_policies
WHERE schemaname = 'public' AND tablename = 'athleten_profile'
  AND cmd IN ('SELECT', 'UPDATE', 'ALL');
SELECT a.attname,
       has_column_privilege('authenticated', a.attrelid, a.attnum, 'SELECT') AS can_select,
       has_column_privilege('authenticated', a.attrelid, a.attnum, 'UPDATE') AS can_update
FROM pg_catalog.pg_attribute a
WHERE a.attrelid = 'public.athleten_profile'::regclass
  AND a.attnum > 0 AND NOT a.attisdropped;
```

Tabellen- und mögliche Spaltenrechte sowie gegebenenfalls Policy-Helfer sind
gemeinsam zu bewerten; fehlende Tabellenrechte allein schließen nicht
notwendigerweise Spaltenrechte aus.

**C — Login-Funktion**

```sql
SELECT p.oid::regprocedure AS signature, p.prosecdef,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       pg_catalog.pg_get_functiondef(p.oid) AS definition
FROM pg_catalog.pg_proc p
JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.oid = to_regprocedure('public.email_for_username(text)');
```

**D — Voting-Rechte und Policies**

```sql
SELECT t.tablename, t.rowsecurity,
       has_table_privilege('anon', format('%I.%I', t.schemaname, t.tablename), 'SELECT') AS anon_select,
       has_table_privilege('anon', format('%I.%I', t.schemaname, t.tablename), 'INSERT') AS anon_insert,
       has_any_column_privilege('anon', format('%I.%I', t.schemaname, t.tablename), 'SELECT') AS anon_any_column_select,
       has_any_column_privilege('anon', format('%I.%I', t.schemaname, t.tablename), 'INSERT') AS anon_any_column_insert
FROM pg_catalog.pg_tables t
WHERE t.schemaname = 'public'
  AND t.tablename IN ('voting_campaigns', 'voting_candidates', 'voting_votes');
SELECT tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_catalog.pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('voting_campaigns', 'voting_candidates', 'voting_votes')
  AND cmd IN ('SELECT', 'INSERT', 'ALL');
SELECT c.relname, a.attname, a.attnotnull, a.atthasdef,
       has_column_privilege('anon', c.oid, a.attnum, 'SELECT') AS anon_select,
       has_column_privilege('anon', c.oid, a.attnum, 'INSERT') AS anon_insert
FROM pg_catalog.pg_class c
JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
JOIN pg_catalog.pg_attribute a ON a.attrelid = c.oid
WHERE n.nspname = 'public'
  AND c.relname IN ('voting_campaigns', 'voting_candidates', 'voting_votes')
  AND a.attnum > 0 AND NOT a.attisdropped;
```

Auch hier mögliche Spaltenrechte und Policy-Helfer prüfen, bevor fehlende
Tabellenrechte als Entwarnung gewertet werden.

## OUT_OF_V1

Abstimmungs-Löschung und der separate Athletenvorstellungs-Speicher sind
fachlich nicht für V1 vorgesehen, aber derzeit erreichbar; sie stehen deshalb
bis zum nachgewiesenen Ausschluss unter STILL_BLOCKER statt in dieser Kategorie.

## Lokale Prüfung

- `node scripts/dev/verify.mjs`: 30 Selbsttests und 97 Smoke-Ressourcen
  bestanden; Syntax- und Diff-Prüfung bestanden.
- `node --test scripts/dev/start-management-safety.test.mjs
  scripts/dev/workspace-dashboard.test.mjs`: 17 Tests bestanden.
- Der authentifizierte Staging-E2E ist vorbereitet und per `playwright test
  --list --project=staging-authenticated` auffindbar, wurde aber nicht
  ausgeführt. Es wurden weder Staging-Secrets erfunden noch Remote-Staging
  verändert.
- PowerShell ist lokal nicht verfügbar; die Node-Varianten von Verify und
  Smoke wurden verwendet.
- Das UX-Review fand nach Nachbesserung keinen Navigationsblocker; die
  Begründung der deaktivierten Neuanlage ist auf Touch-Geräten noch nicht
  ausreichend sichtbar. Das technische Review bestätigte den begrenzten
  Versionsschutz, beanstandete aber den weiterhin erreichbaren,
  nichttransaktionalen Import. Dieser wurde auftragsgemäß nicht erweitert
  oder repariert und bleibt ein offenes Freigaberisiko.

## Gate

**HUMAN_SCHEMA_VERIFICATION_NEEDED.** Keine Freigabe oder Merge nach `main`;
offene Blocker und gezielte menschliche Prüfungen bleiben Voraussetzung.
