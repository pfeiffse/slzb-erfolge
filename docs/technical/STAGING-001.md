# STAGING-001 – Sichere Staging- und authentifizierte E2E-Architektur

**Status: `HUMAN_DECISION_NEEDED`**  
**Umfang:** Analyse und Implementierungsplan. Es wurden keine Supabase-Projekte, Auth-Benutzer, Secrets, Tabellen, RLS-Regeln, Deployments oder CI-Einstellungen angelegt oder geändert. Es wurden keine produktiven Daten gelesen, kopiert oder exportiert. Die Analyse beschränkt sich auf eingecheckte Konfiguration, Quellcode, Migrationen und Testdokumentation.

## 1. Bestand und Konsequenzen

- `slzb-v3/config.js` enthält die Supabase-Konfiguration der aktuellen Live-Anwendung. `backend.js` erzeugt daraus den Client mit persistentem Browser-Session-Storage und Token-Refresh. Anmeldung erfolgt per Supabase E-Mail/Passwort; nach Anmeldung verlangt `Auth` ein aktives `profiles`-Profil. Diese Konfiguration darf nicht für Staging-Tests wiederverwendet oder überschrieben werden.
- GitHub Pages veröffentlicht die statische Anwendung; die Root-Seite leitet nach `slzb-v3/` weiter. Eine getrennte Staging-Auslieferung samt separater App-Konfiguration ist noch nicht vorhanden. Ein anderer Supabase-Endpunkt muss zur Build-/Deployment-Zeit ausdrücklich eingesetzt werden; die veröffentlichte Staging-App darf nie auf Produktion zeigen.
- `playwright.config.mjs` startet derzeit einen lokalen statischen Server. Der einzige E2E-Test prüft die Login-Shell ohne Login und blockiert externe Requests. Authentifizierte Tests sind laut `tests/e2e/README.md` noch nicht automatisiert. `.agent/memory/testing.md` verlangt zusätzlich `node scripts/dev/verify.mjs` und erklärt Browser-Abnahme ausdrücklich für notwendig.
- Im Repository ist kein `.github/workflows/`-Verzeichnis vorhanden. GitHub Actions Checks und eine Staging-Umgebung müssen erst eingerichtet werden.
- **Schema-Blocker:** Die aktuelle App referenziert `competition_participants`, `competition_entries`, `competition_results` und `competition_result_participants`. Diese Tabellen sind im eingecheckten `20261130154835_remote_schema.sql` nicht definiert. Die Migration `20261210081500_competition_result_media.sql` referenziert zudem `competition_results`. Die Quelle und Vollständigkeit des verbindlichen Schemas müssen vor jeder Staging-Provisionierung geklärt werden. Keine Tabellen-/Spaltenstruktur hierfür aus dem Live-Projekt ableiten.

## 2. Benötigte, voneinander getrennte Ressourcen

1. **Eigenständiges Supabase-Staging-Projekt** mit separater Projekt-URL, eigenem Anon/Publishable Key, Auth-Konfiguration, Datenbank, Storage und Auth-Benutzerbestand. Nicht aus Produktion wiederherstellen, klonen oder mit Produktionsdaten befüllen. Region und Kostenplan sind durch eine zuständige Person freizugeben.
2. **Separate statische Staging-Site und Origin.** Bevorzugt eine eigene Staging-Site/Repository oder ein eigener Hostname; kein gemeinsamer Origin mit der Produktiv-App, damit Service-Worker, Cache und statische Konfiguration nicht zwischen Umgebungen geteilt werden. Die Staging-App erhält ausschließlich Staging-URL und Staging-Anon-Key. Build-Prüfung muss abbrechen, wenn die konfigurierte URL der Produktionsinstanz entspricht.
3. **Geschützte GitHub Actions Environment `staging-e2e`** mit erforderlichen Reviewern, separaten Staging-Variablen/Secrets und minimalen `GITHUB_TOKEN`-Rechten (`contents: read`). PRs von Forks und nicht freigegebenen Branches dürfen keine Auth-Secrets erhalten.
4. **Dediziertes Supabase-E2E-Konto** und dazugehöriger aktiver `profiles`-Datensatz, nur im Staging-Projekt. Konto weder mit realem Benutzer noch mit Produktiv-Login teilen; Passwort rotieren und nach festgelegter Aufbewahrungsfrist sperren/löschen.
5. **Synthetische, reproduzierbare Fixture-Daten** als versionierter Staging-Seed bzw. eigener Fixture-Job, nicht als Datenexport. Jede Testausführung erhält einen eindeutigen, isolierten Testdatensatz und bereinigt nur diesen Datensatz im Staging-Projekt.
6. **Abgeschaltete bzw. abgefangene externe Nebenwirkungen:** keine produktiven E-Mail-, Push-, Social-, Webhook- oder sonstigen Integrationen; Supabase-Mailversand deaktivieren oder an einen ausdrücklich freigegebenen Sink leiten. Auth-Redirects und erlaubte Origins ausschließlich auf die Staging-Site beschränken.

## 3. Zu spiegelnde Schema- und Sicherheitsbestandteile

Staging wird aus freigegebenen Migrationen auf einer leeren, separaten Datenbank aufgebaut, nicht als Datenbankkopie. Zu spiegeln sind nur die Schemaobjekte, die die sechs Flows tatsächlich benötigen, aber deren Definitionen vollständig inklusive Constraints, Indizes, Trigger, Foreign Keys, Grants und Abhängigkeiten:

- Authentifizierte Benutzerbeziehung `auth.users` → `public.profiles` mit `user_id`, `role`, `active` sowie den von der UI verwendeten Anzeige-/Loginfeldern. Supabase-Auth-E-Mail/Passwort-Einstellungen und Redirect-Allowlist sind staging-spezifisch.
- `public.competitions`, `public.sports`, `public.athleten_profile` sowie die im aktuellen Workspace-/Start-/Ergebnis-Code verwendeten `competition_participants`, `competition_entries`, `competition_results` und `competition_result_participants`.
- Workspace-/Meldungsdaten: `public.veranstaltungs_workspace`, `public.achievements`, `public.achievement_participants`, `public.achievement_status_history`; `public.achievement_media`, sofern der Test Medienansicht/-zugriff benötigt.
- `public.competition_result_media` und privater Storage-Bucket `achievement-media` nur, wenn der Broadcast-Flow Medien abruft. Die vorhandene Media-Migration erwartet den Bucket und `competition_results`; Pfad-/Bucket-RLS sowie Storage-Policies gehören dazu.
- Im Datenbankcode verwendete Enums, insbesondere `app_role` und `achievement_status`; unterstützende Funktionen/RPCs wie `slzb_user_active`, `slzb_has_role`, `slzb_can_view_achievement`, `slzb_can_edit_achievement`, `current_user_role`, `status_transition_allowed` und `next_achievement_no`, soweit sie in den freigegebenen Migrationsabhängigkeiten der obigen Tabellen liegen.
- Alle RLS-Policies und Grants aus den aktuellen Migrationen unverändert mitnehmen. Nicht per Test-Setup deaktivieren oder erweitern; niemals `service_role` im Browser verwenden. Nicht benötigte Legacy-/Produktionsbereiche und deren Daten nicht spiegeln.

**Vorbedingung:** Eine zuständige Person bestätigt das vollständige, aktuelle Schema als Migrationsquelle. Fehlende Definitionen für die vier `competition_*`-Tabellen und deren Policies müssen als separate Schemaarbeit geklärt werden, bevor ein frischer Staging-Seed erfolgreich sein kann. Eine live-Datenbank-Abfrage ist dafür nicht Teil dieses Plans.

## 4. Minimale synthetische Fixtures

Fixtures enthalten ausschließlich erfundene Inhalte, keine Namen, IDs, Bilder, E-Mail-Adressen oder sonstigen Daten realer Schüler, Mitarbeitender oder Veranstaltungen. Beispielpräfix: `E2E-ONLY-<run-id>`.

- Eine fiktive Sportart bzw. vorhandener staging-seed-Datensatz, eine Veranstaltung mit klarer E2E-Kennung und gültigen Testdaten.
- Zwei erfundene Athletenprofile (z. B. „Alex Beispiel“ und „Sam Testlauf“) und Zuordnungen zur Veranstaltung.
- Mindestens zwei Starts/Entries, damit Teilnehmenden- und Startansichten sinnvolle Listen zeigen.
- Ein synthetisches Ergebnis samt Ergebnis-Teilnehmenden-Beziehung, das im Ergebnisbereich und Broadcast sichtbar ist.
- Eine Meldung/`achievement` mit passendem synthetischem Beteiligten und Veranstaltungsbezug, soweit die aktuelle UI diesen Zusammenhang anzeigt.
- Kein Bild nötig für reine Navigation. Falls Medien zwingend erforderlich sind: eigens erzeugte neutrale Testgrafik ohne Personen/Logos, nur unter einem staging-spezifischen Pfad wie `e2e/<run-id>/`; nichts aus Produktions-Storage übernehmen.

Seed/Reset darf ausschließlich durch staging-spezifische Migrationen/Fixtures laufen. Kein Setup-Skript darf Produktions-URL akzeptieren; Tests müssen vor dem Login die Staging-URL gegen eine feste Allowlist prüfen.

## 5. E2E-Konto und Rollenminimum

**Kandidat für das kleinste Konto: `trainer`**, mit `profiles.active = true`. Die eingecheckten Policies erlauben dieser Rolle das Einfügen einer Veranstaltung und einer eigenen Meldung; die Meldungsleseberechtigung ist an den eigenen `reporter_id` gebunden. Die Rolle ist daher für ein Testkonto mit eigenen synthetischen Datensätzen naheliegender als `admin` oder `redaktion`.

Das ist noch keine bestätigte Berechtigung für alle sechs Flows: Policies der im Baseline-Dump fehlenden `competition_*`-Tabellen sind nicht verifizierbar. Vor Freigabe müssen die sechs Navigations- und Lesevorgänge sowie erforderliche Schreibvorgänge mit dem Trainer-Profil und echten staging-RLS-Policies getestet werden. Falls einzelne Flows zwingend redaktionelle Rechte benötigen, Human Approval für genau diese Rolle einholen; niemals vorsorglich `admin` vergeben oder RLS lockern. Für reine Browsernavigation sollen Fixtures vorab über den freigegebenen Seed entstehen, sodass das Browserkonto keine unnötigen Admin-/Seed-Rechte braucht.

## 6. Playwright-Authentifizierung und Fehlerbehandlung

- Separates Playwright-Staging-Projekt mit `STAGING_BASE_URL`; bestehender lokaler öffentlicher Smoke-Test bleibt credential-frei und blockiert weiterhin externe Requests.
- Im Staging-Setup die tatsächliche Login-UI verwenden: `#login-email`, `#login-passwort`, `doLogin()`. Nach erfolgreichem Login verifizieren, dass die App angemeldet ist und das erwartete aktive E2E-Profil geladen hat. Kein Auth-Bypass, kein `service_role`, kein direktes Schreiben von Tokens in die App.
- Ein Playwright-Setup-Project darf den authentifizierten Zustand als `storageState` in ein temporäres, gitignoriertes Verzeichnis schreiben. Datei und Traces mit Tokens nie committen oder als CI-Artefakt veröffentlichen; nach Jobende löschen. Passwort/Tokens nicht ausgeben, in Assertions aufnehmen oder in Logs/Traces hängen lassen.
- Die Staging-Site, die dedizierte Staging-Supabase-Origin und benötigte lokale Testserver sind die einzigen erlaubten Netzwerkziele. Alle anderen Requests blockieren. Keine Auth-Secrets im statischen App-Bundle hinterlegen; Supabase Anon-Key ist öffentlich und wird pro Umgebung konfiguriert.
- Listener vor Navigation registrieren: `page.on('console', ...)` und `page.on('pageerror', ...)`. Jede `console`-Meldung vom Typ `error` und jedes ungefangene `pageerror` wird testbezogen gesammelt und in `afterEach` als fehlgeschlagene Assertion ausgegeben. Keine pauschale Allowlist und keine unterdrückten Fehler; notwendige Ausnahmen müssen einzeln fachlich begründet und geprüft werden. Keine Zugangsdaten in Fehlermeldungen aufnehmen.

## 7. Die sechs Workspace-Browserflows

Jeder Flow beginnt nach Login beim fiktiven E2E-Event. Prüfe Sichtbarkeit, Event-Kontext und Rücknavigation, nicht bloß URL-Änderung. Zurück muss denselben Workspace und dasselbe Event wiederherstellen.

1. **Veranstaltung → Workspace:** E2E-Veranstaltung in der Veranstaltungsverwaltung auswählen; Workspace-Dashboard lädt mit passendem Eventnamen/Kontext.
2. **Workspace → Teilnehmende → zurück:** Teilnehmenden-Aktion öffnen; die zwei synthetischen Profile und ihre Eventzuordnung prüfen; zurück führt zum Workspace.
3. **Workspace → Starts → zurück:** Startverwaltung öffnen; synthetische Starts/Einträge erscheinen im Eventkontext; zurück führt zum Workspace.
4. **Workspace → Ergebnis → zurück:** Ergebnisbereich/Aktion öffnen; das synthetische Ergebnis erscheint; zurück führt zum Workspace. Keine echten Uploads oder externen Veröffentlichungen.
5. **Workspace → Meldung → zurück:** Meldungsaktion öffnen; Eventbezug ist vorausgefüllt/erhalten und die synthetische Meldung wird angezeigt bzw. kann im isolierten Fixture geprüft werden; zurück führt zum Workspace. Schreibtests erstellen ausschließlich run-eigene Datensätze.
6. **Workspace → Broadcast → zurück:** Broadcast für das Event öffnen; synthetisches Ergebnis auswählbar, keine echte Ausgabe/Publikation starten; Rücknavigation stellt Workspace und Event wieder her.

## 8. GitHub-CI-Checks

1. **Bei Pull Requests und Pushes:** `npm ci`; `node scripts/dev/verify.mjs`; bestehender `npm run test:e2e`-Public-Smoke-Test ohne Credentials und ohne externe Requests. Danach gegebenenfalls JS-Syntax- und Diff-Checks für betroffene Dateien. Diese Checks benötigen keine Staging-Secrets.
2. **Geschützter Auth-E2E-Job:** Chromium installieren, ausschließlich auf `staging-e2e`-Environment ausführen und die sechs Flows gegen den Staging-Origin prüfen. Ausführung zunächst nur manuell oder für freigegebene Pushes/Branches; keine Secrets für Fork-PRs oder ungeprüfte Preview-Deployments. Ergebnis und nicht-sensitive Screenshots dürfen getrennt von `storageState`, Cookies, Auth-Headern und Zugangsdaten gespeichert werden.
3. **Staging-Deploy-/Konfigurationscheck:** Test-Build erhält Staging-URL/Anon-Key; URL-Allowlist verbietet Produktions-Host; staging-Bundle nach Deploy auf korrekte Ziel-URL prüfen. Deploy und Auth-E2E getrennte Jobs/Environments, kein automatisches Promotion-/Deploy-Ziel Produktion.
4. Nach erfolgreicher Einführung: die credential-freien Checks als verpflichtende PR-Checks festlegen. Auth-E2E kann nur dann verpflichtend sein, wenn GitHub Environment-Zugriff und sichere Ausführung für alle zulässigen PR-Quellen geklärt sind.

**Später benötigte GitHub-Environment-Werte:** `STAGING_BASE_URL`, `SUPABASE_STAGING_URL`, `SUPABASE_STAGING_ANON_KEY` (bevorzugt Actions Variables, da öffentlich), `E2E_EMAIL` und `E2E_PASSWORD` (Environment Secrets). Kein Produktions-Secret. Kein Supabase `service_role`-Key in Playwright. Falls ein separater Fixture-Provisioner technisch zwingend Admin-API benötigt, muss dessen kurzlebiger, staging-only Zugang separat begrenzt, geschützt und von Browser-Testjobs getrennt freigegeben werden; vorzuziehen ist ein manueller Konto-Seed durch zuständige Person plus SQL-Fixtures ohne Service-Key.

## 9. Erforderliche menschliche Freigaben – Stopp-Punkte

Vor Infrastruktur- oder Authentifizierungsänderungen sind explizite Entscheidungen erforderlich:

1. Zuständige Person bestätigt die Staging-Verantwortung, getrennte Supabase-/Pages-Ressourcen, Region/Kosten und Aufbewahrungsfristen.
2. Schema-Verantwortliche bestätigen die autoritative Migration und lösen den dokumentierten `competition_*`-Schema-Blocker; danach Review der staging-eigenen RLS/Storage-Policies.
3. Produkt-/Datenschutzverantwortliche bestätigen die synthetischen Fixture-Felder, externe Nebenwirkungen (Mail/Push/Uploads) sowie das Verbot echter Personen-/Produktionsdaten.
4. Verantwortliche Admin-Person legt das dedizierte Auth-Konto im Staging an und genehmigt die minimale Rolle nach RLS-Prüfung. Kein Konto wird durch diesen Plan angelegt.
5. Repository-Administratoren genehmigen Staging-Origin, GitHub Environment-Reviewer, Zugriff auf E2E-Secrets und Workflow-Trigger/Branchschutz.
6. Nach technischem Review wird die erste Staging-Ausführung manuell freigegeben. Erst ein eigener, später genehmigter Implementierungsauftrag darf Migrationen, Accounts, Secrets, Workflows oder Deployments erstellen.

**Bis diese Freigaben vorliegen: `HUMAN_DECISION_NEEDED`. Keine Provisionierung, keine Authentifizierung gegen Produktion und keine Infrastrukturänderungen.**