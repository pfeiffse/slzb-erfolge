# STAGING-001 – Schema- und Staging-Implementierungsplan

**Analysephase: ABGESCHLOSSEN**

**SCHEMA_READY_FOR_STAGING: YES**

**Status der Umsetzung: HUMAN_DECISION_NEEDED**
**Stand: 2026-12-12**

Diese Freigabe betrifft ausschließlich die bestätigte Struktur für die sechs
minimalen authentifizierten Workspace-E2E-Flows. Sie genehmigt weder eine
Staging-Provisionierung noch Datenbank-, Auth-, Storage-, Secret- oder
CI-Änderungen. In diesem Arbeitsschritt wurden ausschließlich Dokumentationen
geändert; es wurde keine externe Infrastruktur angesprochen oder verändert.

## Autoritative Grundlage und Ergebnis

Die drei genehmigten Human-Input-Dateien sind die maßgebliche Produktionsquelle:

- `.agent/human-input/STAGING-001-production-schema-metadata.md`
- `.agent/human-input/STAGING-001-production-schema-metadata-phase2.md`
- `.agent/human-input/STAGING-001-production-schema-metadata-phase3.md`

Sie enthalten Strukturmetadaten, keine Produktionsdatensätze oder Secrets.
Phase 1 und 2 bestätigen die Tabellen, Spalten, Constraints, RLS-Policies,
Rollen, Funktionen und Grants für den Workspace-Mindestumfang. Phase 3
bestätigt zusätzlich alle 17 geordneten Labels von `achievement_status`,
`slzb_can_view_achievement(uuid)`, `slzb_can_edit_achievement(uuid)`, deren
SECURITY-DEFINER-Eigenschaften und EXECUTE-Grants sowie beide Sequenzen.

Abgleich mit der vorhandenen Schema-Baseline
(`supabase/migrations/20261130154835_remote_schema.sql`):

- Sie enthält die bestätigten 17 Labels, beide Achievement-Helfer mit
  `SECURITY DEFINER` und `search_path = public`, die Grants für `anon`,
  `authenticated` und `service_role`, sowie die beiden Sequenzen.
- `achievement_participants.student_id` ist nullable und hat den bestätigten
  FK auf `students(id)`. Der aktive E2E-05-Pfad darf daher `NULL` schreiben;
  dafür wird kein Student-Datensatz benötigt.
- `achievements.achievement_no` verwendet als Default `achievement_no_seq`;
  `next_achievement_no()` verwendet `erfolg_seq`. Beide Namen und ihre
  unterschiedlichen Aufrufpfade sind eine bestätigte Produktionsabweichung.
  Neue Einzel-, Mannschafts- und Duplikatmeldungen über die App überlassen die
  Nummer jetzt dem Spalten-Default; die Sammelmeldungs-RPC setzt die Spalte
  ebenfalls nicht und verwendet damit denselben Default. Die RPC
  `next_achievement_no()` bleibt unverändert, wird von diesen Schreibwegen
  aber nicht mehr aufgerufen.
  Die Staging-Replay-Migration enthält denselben `achievement_no`-Default wie
  die bestätigte Produktionsmetadatenquelle. Ein Live-Abgleich mit dem
  Staging-Projekt war in dieser Sitzung nicht möglich; die Replay-Definition
  ist daher kein Nachweis für dessen aktuellen Remote-Zustand. Beide Sequenzen
  bleiben getrennt bestehen; es gibt keine Migration oder Sequenzänderung.

Es besteht **kein offener struktureller Schema-Blocker** für die sechs Flows.
Die vorhandene Migrationskette muss im agentischen Implementierungsschritt
reproduzierbar lokal wiederhergestellt und gegen die drei Human-Inputs
verifiziert werden, bevor sie auf ein freigegebenes Staging-Projekt angewandt
wird. Das ist ein noch auszuführender Engineering-/Replay-Check, keine fehlende
Produktionsmetadaten- oder Schemaentscheidung. Werden beim Replay weitere
Abweichungen sichtbar, wird vor einer Staging-Anwendung erneut bei
`HUMAN_DECISION_NEEDED` gestoppt.

## Sicherheits- und Schemaentscheidungen

- Die E2E-Identität ist ein dediziertes Staging-Auth-Konto mit einer
  ausdrücklich angelegten `profiles`-Zeile: identische `user_id`, synthetischer
  eindeutiger `username`, neutraler `display_name`, `role = trainer` und
  `active = true`. Es ist kein automatischer Profil-Trigger bestätigt.
  Profilanlage benötigt den genehmigten Operator-/Admin-Pfad, da der
  authentifizierte INSERT-Pfad Admin-Rechte verlangt.
- `trainer` ist die minimale Rolle für die sechs Roundtrips. Der Browser nutzt
  ausschließlich den normalen authenticated Client. Ein Service-Role-Key
  gelangt weder in Frontend-Konfiguration noch Browser, Playwright
  `storageState`, Logs oder Testartefakte.
- Der aktive E2E-05-Pfad speichert Freitextbeteiligte mit
  `student_id = NULL` und dem Namen in `participant_role`. Es gibt keinen
  `students`-Fixture und keine nicht-null `student_id`. Die Tabelle und der
  bestätigte FK bleiben in der Schema-Baseline erhalten.
- Neue Meldungsnummern werden nach erfolgreichem INSERT aus dem gespeicherten
  Datensatz übernommen. Tests prüfen, dass bei Einzel- und
  Mannschaftsmeldungen keine Nummer mitgesendet wird und dass die persistierte
  Datenbanknummer zurückgegeben wird. Der UNIQUE-Constraint und vorhandene
  Nummern bleiben unverändert.
- Es werden ausschließlich synthetische, staging-eigene Daten verwendet:
  keine Produktions-IDs/-Namen/-Inhalte, keine Medien oder Storage-Objekte.
  Medien-/Storage-E2E-Tests und Import-E2E sind nicht Teil des Mindestumfangs.
- Die bestehende `slzb-v3/config.js` enthält eine feste Projektkonfiguration.
  Die E2E-Ausführung muss eine staging-only Runtime-Konfiguration einspeisen
  und geschlossen fehlschlagen, falls Staging-Variablen fehlen oder die
  Zielprojektidentität nicht der freigegebenen Staging-Identität entspricht.
  Ein Rückfall auf die eingecheckte Konfiguration ist verboten.

## Sechs authentifizierte Workspace-Flows

| Test | Flow und Erfolgsnachweis |
|---|---|
| E2E-01 | Anmeldung → synthetische Veranstaltung öffnen → Workspace anzeigen; authentifizierte Sitzung und richtiger Workspace sind sichtbar. |
| E2E-02 | Workspace → synthetische Teilnehmende anzeigen/bearbeiten → zurück; Änderung ist nach erneutem Laden vorhanden. |
| E2E-03 | Workspace → synthetische Starts anzeigen/bearbeiten → zurück; Start und Teilnehmerrelation sind nach erneutem Laden vorhanden. |
| E2E-04 | Workspace → synthetisches Ergebnis erfassen → zurück; Ergebnis und verknüpfte Ergebnisbeteiligte sind persistent. |
| E2E-05 | Workspace → synthetische Meldung erstellen → zurück; Nummern-RPC war erfolgreich, Meldung ist persistent und Freitextbeteiligung hat `student_id = NULL`. |
| E2E-06 | Workspace → bildfreien Broadcast-/Ausgabepfad öffnen → zurück; synthetische Inhalte werden ohne Medien-/Storage-Zugriff angezeigt. |

Alle sechs Tests schlagen bei `pageerror` und unerwartetem `console.error` fehl.
Jede nötige Ausnahme muss konkret benannt, begründet und eng begrenzt werden;
keine pauschale Unterdrückung von Browserfehlern.

## Ausführbarer Implementierungsplan nach Freigabe

1. **Freigegebenes Ziel festlegen.** Separate Supabase-Staging-Instanz mit
   eindeutig bekannter Projekt-ID und URL benennen. Projekt-ID als
   Allowlist-Wert für alle späteren Provisionierungs-, Reset- und
   Deployment-Schritte hinterlegen. Keine Verbindung zu Produktion herstellen.
2. **Schema-Baseline reproduzierbar machen.** Die eingecheckten
   Supabase-Migrationen als versionierte Quelle nutzen; fehlende lokale
   Supabase-CLI-Projektkonfiguration ergänzen, falls für den Replay nötig.
   Schema in einer frischen lokalen Supabase-Instanz wiederherstellen und
   verifizieren: die bestätigten Tabellen/Constraints/RLS-Policies und
   Funktionsgrants, vollständige `achievement_status`-Labels,
   SECURITY-DEFINER-Helfer sowie beide separat existierenden Sequenzen.
   `achievement_participants.student_id` muss nullable bleiben. Keine
   Produktionszeilen oder -Secrets importieren. Den erfolgreichen Replay als
   reproduzierbaren lokalen Prüf-/Setup-Schritt dokumentieren.
3. **Staging-Auth explizit provisionieren.** Auf dem freigegebenen Staging
   dediziertes Auth-Testkonto anlegen und separat eine aktive `profiles`-Zeile
   mit der Auth-UUID, Rolle `trainer` und synthetischen Profildaten anlegen.
   Zuordnung und Projekt-ID vor Einsatz prüfen. Keine automatische
   Profilanlage voraussetzen.
4. **Web-App sicher konfigurieren.** Den lokalen E2E-Server so erweitern, dass
   die App-Konfiguration ausschließlich aus staging-spezifischen
   Umgebungsvariablen erzeugt/geladen wird. Vor App-Start Projekt-ID und URL
   gegen die explizite Staging-Allowlist validieren und bei Abweichung
   abbrechen. Browser-Netzwerkzugriff auf lokalen E2E-Server und freigegebenen
   Staging-Origin begrenzen; Produktions-Origin immer blockieren.
5. **Synthetische Fixtures einrichten.** Idempotente Fixtures je Testlauf mit
   eindeutiger Testlauf-ID erzeugen. Nur die jeweils benötigten synthetischen
   Wettbewerbe, Sportart, Athletenprofile, Teilnahmen, Starts, Ergebnisse,
   Ergebnisbeteiligte und Achievement-Daten verwenden. RLS-konforme
   `created_by`-/Reporter-Zuordnung berücksichtigen. Keine echten
   Personen-/Produktionsdaten, keine `students`-Zeile, keine Medien und keine
   Importdaten anlegen.
6. **Playwright-Authentifizierung und Tests umsetzen.** Ein Setup-Projekt meldet
   sich mit staging-only E2E-Zugangsdaten über den normalen Auth-Pfad an und
   speichert einen staging-only `storageState` (zum Beispiel unter
   `playwright/.auth/`); Pfad gitignored, nie als CI-Artefakt hochladen.
   Keinen Service-Role-Key an Browser oder Testseiten geben. Die sechs Flows
   oben als getrennte authentifizierte Tests implementieren, Zustandsänderungen
   persistent verifizieren und `pageerror`/unerwartetes `console.error`
   fehlschlagen lassen. Für E2E-05 ausdrücklich RPC-Antwort und gespeicherte
   NULL-Beteiligung prüfen, damit kein App-Fallback den Fehler verdeckt.
7. **Staging-only Fixture-Reset absichern.** Reset außerhalb der Browsertests
   als separaten Setup-/Teardown-Schritt ausführen. Ein privilegiertes
   Staging-Credential ausschließlich in einer geschützten Laufzeitumgebung
   bereitstellen. Vor jedem Write Projekt-ID/URL gegen Allowlist prüfen und
   sonst fail-closed abbrechen. Nur durch Testlauf-ID eindeutig markierte
   synthetische Datensätze gezielt anlegen/bereinigen; keine globalen
   `TRUNCATE`-/Tabellenlöschungen und keine Trainer-DELETE-Annahme für
   Ergebnisse. Reset-Credential nie loggen oder in Browser/Storage-State
   einbringen.
8. **CI vorbereiten, dann Merge-Gates aktivieren.** Nach Freigabe CI-Secrets
   staging-spezifisch hinterlegen und einen Workflow für lokalen Schema-Replay,
   öffentlichen Smoke-Test und die sechs authentifizierten Staging-E2Es
   einrichten. Authentifizierte Jobs nur in vertrauenswürdigen geschützten
   Kontexten ausführen; Fork-/untrusted PRs erhalten keine Staging-Secrets.
   Storage-State und Zugangsdaten nicht als Artefakte veröffentlichen.
   Workflow-Ergebnisse prüfen; erforderliche Checks/Branch-Protection erst nach
   separater menschlicher Freigabe aktivieren.

## Verbleibende Human Actions – exakt

Vor jeder externen Infrastruktur- oder Secret-Änderung sind noch erforderlich:

1. Das separate Supabase-Projekt/die Umgebung als STAGING-001-Ziel auswählen,
   bereitstellen oder ausdrücklich benennen und seine Projekt-ID/URL als
   zulässiges Ziel bestätigen.
2. Das dedizierte Staging-Auth-Testkonto über einen vertrauenswürdigen
   Operator/Admin-Pfad provisionieren.
3. Für genau diese Auth-UUID die explizite `profiles`-Zeile mit
   `role = trainer` und `active = true` anlegen und die Zuordnung bestätigen.
4. Staging-URL, Staging-Anon-Key und Testkonto-Zugangsdaten in den freigegebenen
   lokalen/CI-Secret-Speicher legen; keine Werte in Git oder Logs schreiben.
5. Den privilegierten, staging-only Fixture-Reset-Pfad samt eingeschränktem
   Credential, Projekt-Allowlist und gezieltem Bereinigungsumfang genehmigen.
6. CI-Ausführung mit Staging-Secrets sowie die späteren erforderlichen
   CI-/Merge-Gates ausdrücklich freigeben.

Weitere Produktions-Schema-Metadaten oder `students`-Fixtures sind für den
bestätigten Mindestumfang nicht erforderlich. Nach diesen Freigaben können die
Schema-Replay-Prüfung, sichere App-Konfiguration, synthetische Fixture-
Automatisierung, Playwright-`storageState`, sechs E2E-Tests, Fehlerprüfungen,
geschützter Reset-Code und CI-Workflow agentisch im Repository umgesetzt und
lokal validiert werden. Externe Projektanlage, Auth-/Profil-Provisionierung,
Secret-Eintragung und Aktivierung der Merge-Schutzregeln bleiben
menschengesteuerte Aktionen.

**Stopp: HUMAN_DECISION_NEEDED.** Bis die obigen Actions vorliegen, keine
externe Infrastruktur verändern und keine Staging- oder Produktionsdaten
schreiben.
