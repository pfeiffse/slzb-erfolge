# OUTPUT-007B.1 – Serverseitige Datenschutzentscheidung

## Gesamtstatus: BLOCKED

Es gibt weiterhin **keinen funktionsfähigen, zentralen serverseitigen Freigabe-
und Auslieferungspfad**. Die Änderungen dieses Arbeitsstands sind ausschließlich
vorbereitete Eindämmungsmaßnahmen, keine Freigabe für eine Veröffentlichung.
Insbesondere sind ein serverseitiger Matcher, atomare Freigabe, verbindliche
Kanal-Rollenrechte und widerrufbare Auslieferung nicht implementiert.

## Verbindliche Grundlage

- Repository: `pfeiffse/slzb-erfolge`
- Tatsächlicher Remote-Basisbranch: `agent/OUTPUT-007B1-security-fixes`
- Verifizierter Basis-HEAD: `73710224bc74f94d94d1317970645bb5b46488f7`
- Darin enthaltener Korrekturcommit:
  `60f02e1181948f21022617356fca239ec34134dd`
- Isolierter Arbeitsbranch: `agent/OUTPUT-007B1-server-security`
- Neuer Code-/Testcommit: `1f5472d6c40e1e43736eb20401c472cb38b426e1`
- Neuer Browser-Testcommit: `ddf2356c065daa7b33a05b138bdd8d1bfe9fd32e`

Der Basis-HEAD wurde nach Fetch gegen den Remote-Branch geprüft; der
Korrekturcommit ist dessen direkter Vorgänger. Die Sicherheitskorrekturen,
Migration und unabhängigen Tests sind im Basisstand enthalten. Die Berichte
`docs/OUTPUT-007B1-security-fixes.md` und
`docs/OUTPUT-007B1-independent-security-review.md` wurden gelesen.
Dieser Bericht wird nach dem Codecommit separat committed. Der SHA des
Berichtcommits kann nicht selbst in seinem Inhalt stehen; der vollständige
Branch-HEAD ist mit `git rev-parse HEAD` abrufbar.

## Ist-Architektur und verbleibende Schutzlücken

Das Frontend ist JavaScript auf GitHub Pages; Supabase/PostgreSQL stellt
Tabellen, RLS und RPCs bereit. `datenschutz_widerspruch` ist die bestehende
Negativliste mit getrennten Namens- und Foto-Feldern für `print`, `presse`,
`homepage`, `events` und `social`. Der tolerante Matcher und die
quell-, listen- und kanalgebundenen Klärungsdaten existieren bislang im
Browser. Eine fachliche Ergebnisbestätigung `bestaetigt` ist **keine**
Veröffentlichungsfreigabe.

Die beiden RPCs `datenschutz_pruefe_ausgabe` und
`datenschutz_gepruefter_statuswechsel` der vorbereiteten Migration
`20261225211000_output_007b1_security_fixes.sql` liefern immer `false`.
Sie sind Platzhalter; sie unterscheiden die vier geforderten Status nicht
und berechnen keine serverseitige Entscheidung. Der lokale technische
Fehler wird derzeit als `BLOCKED` mit `technicalBlock` gekennzeichnet,
nicht als serverseitiges `TECHNICAL_BLOCK`. Die bestehende Sperre wurde
nicht durch einen behaupteten `CLEAR`-Pfad ersetzt.

Die erforderliche Architektur muss alle beteiligten Datensatz- und
Personen-IDs aus vertrauenswürdigen Datenbankzeilen beziehen, die Negativliste
und Namens- und Fotoprüfung serverseitig auswerten, Klärungen und Kanalrechte
serverseitig binden und Entscheidung, Versionsprüfung und Statuswechsel in
einer Transaktion gegen konkurrierende Änderungen absichern. Weder ein
Browser-Hash noch ein vom Client geliefertes Namensarray oder eine einzelne
Quell-ID darf dafür Autorität sein. PODIUM und Sports-Story übergeben bei
mehreren Ergebnissen derzeit nur die erste Ergebnis-ID
(`slzb-v3/features/output/podium-output.js`,
`slzb-v3/features/output/sports-story-output.js`).

Die Auslieferung benötigt zudem einen serverseitig kontrollierten,
widerrufbaren Endpunkt: Bei jedem Abruf müssen Datensatz, Identität, Kanal,
Fotorechte und aktueller Listenstand erneut verbindlich gelten; langlebige
oder manipulierbare lokale Manifeste dürfen keine Autorität sein. Für bereits
angezeigte Inhalte bedarf es einer begrenzten Gültigkeit und eines
Widerrufs-/Aktualisierungsmechanismus. Derzeit werden Manifest-Erzeugung und
öffentliche Broadcast-Wiedergabe im Ausgangsstand gesperrt. Es gibt keinen
nachgewiesenen entsprechenden Auslieferungsdienst. Öffentlich erreichbare
Medien-URLs und Cache-Verhalten müssen vor Aktivierung separat geklärt werden.
Bereits heruntergeladene oder extern weitergegebene Dateien können nicht
nachträglich technisch zurückgerufen werden.

Ältere Veranstaltungs-Poster und Highlights
(`slzb-v3/features/output/event-poster.js`,
`slzb-v3/features/output/highlights.js`) verwenden freigegebene Meldungen
ohne den zentralen Prüfpfad. Bereits vorhandene veröffentlichte Daten werden
durch den neuen Ergebnis-Trigger nicht rückwirkend entfernt oder unsichtbar.
Die vollständige Kette und sämtliche direkten Ausgabewege sind deshalb
**nicht abgesichert**. Der tatsächliche Produktionszustand wurde nicht geprüft.

## Vorbereitete Eindämmung

`supabase/migrations/20261225220000_output_007b1_server_security_containment.sql`:

- Entzieht `PUBLIC`, `anon` und `authenticated` die Schreib- und
  `TRUNCATE`-Rechte auf `datenschutz_abgleich_entscheidungen`. Die bisherige
  Insert-Policy prüft Rolle und `created_by`, aber nicht zuverlässig die
  serverseitige Echtheit von Quell-ID, Person, Kanal oder Version. Bis eine
  sichere RPC existiert, können **auch berechtigte Redaktionsrollen keine
  Klärung speichern**.
- Verweigert Insert und alle Updates von `competition_results`, solange
  `NEW.status = 'veroeffentlicht'`; ein bereits so markierter Datensatz kann
  in einen nicht veröffentlichten Status überführt werden. Das ist keine
  Freigabeprüfung und schützt keine anderen Ausgabepfade oder Altbestände.
- Entzieht `TRUNCATE`, `REFERENCES` und `TRIGGER` auf
  `competition_results` für diese Rollen; RLS schützt `TRUNCATE` nicht.
- Verwendet keinen `SECURITY DEFINER`; der Trigger hat einen festen
  `search_path` und keine öffentliche Ausführungsberechtigung.

Die vorherigen Fail-Closed-RPCs, Achievement-Trigger und Broadcast-Sperren
bleiben unverändert. Es wurde keine Positivliste, parallele
Datenschutzverwaltung oder automatische Veröffentlichung eingeführt.

## Rollen- und Kanalbefund

Dies ist eine **Ist-Matrix**, keine als vollständig durchgesetzt behauptete
Zielmatrix. `T` = Trainer, `R` = Redaktion, `O` = Öffentlichkeitsarbeit
(`oea`), `D` = Datenschutz, `A` = Admin. Voraussetzungen wie aktives Profil,
Eigentümerschaft und konkreter RLS-Zustand bleiben maßgeblich.

| Vorgang | Nachgewiesener Stand |
|---|---|
| Ergebnis erfassen/bearbeiten | RLS erlaubt T eigene Ergebnisse sowie R/O/A; weitere vorhandene Rollen `mitarbeiter` und `schueler` können ebenfalls eigene Ergebnisse erfassen/bearbeiten. |
| Fachlich bestätigen | Kein eigener, getrennt durchgesetzter Bestätigungsmechanismus nachgewiesen; Ergebnis-Update-Rechte erlauben Änderungen durch den Ersteller bzw. R/O/A. `bestaetigt` ist nicht die Veröffentlichungsfreigabe. |
| Datenschutzkonflikt klären | Bislang war Insert für R/O/D/A vorgesehen; mit der neuen vorbereiteten Eindämmung für alle API-Rollen gesperrt. |
| Veröffentlichung freigeben | Vorbereitete RPCs verweigern alle Freigaben; bei Ergebnissen blockiert zusätzlich die neue Migration den Status `veroeffentlicht`. |
| Pausieren/sperren | Es besteht kein nachgewiesener zentraler kanalgebundener Pause-/Widerrufsmechanismus. Die Negativliste kann laut Schema von D/A geändert werden; bestehende Status-Updates haben eigene RLS-Regeln. |
| Entscheidungen/Audit einsehen | Entscheidungen: R/O/D/A laut vorbereiteter Select-Policy; allgemeines `audit_log`: A laut Schema. Die kanalbezogene Audit-Autorisierung ist nicht nachgewiesen. |
| Broadcast-Inhalte verwalten | Medienoperationen sind laut Storage-/Media-Policies für R/O/A vorgesehen; `Auth.canDo('ausgaben')` begrenzt die UI auf R/O/A, ist aber keine serverseitige Kanalberechtigung. |

Es gibt keine nachgewiesene separate serverseitige Berechtigungsmatrix für
Schulmonitor (`events`/`digital_signage`) gegenüber öffentlichem Social
(`social`/`social_media`). Alias-Normalisierung und tatsächliche
Kanalberechtigungen müssen vor Aktivierung serverseitig verbindlich definiert
und geprüft werden. Keine redaktionelle Klärung darf eine bestätigte Sperre
aufheben.

## Transaktionen, Widerruf und Aktivierung

Die neue Migration ist transaktional und wurde nur in einem isolierten
synthetischen PostgreSQL-Container ausgeführt. Die getesteten Trigger und
Rechte verweigern konkrete Statuswechsel beziehungsweise Inserts; das ist
**kein** Nachweis für eine atomare positive Entscheidung, Versionsbindung,
Live-Widerruf oder parallele Freigabe. Keine Produktionsmigration wurde
ausgeführt.

**Nicht produktiv aktivieren.** Voraussetzungen für eine spätere Aktivierung:

1. Vollständiges tatsächliches Schema, RLS, Rollenmitgliedschaften, alte
   Policies, Funktionen, Storage- und CDN-Einstellungen in einem isolierten
   Staging verifizieren; Altentscheidungen und bereits veröffentlichte
   Datensätze fachlich prüfen. Die Basismigration hält bei unvollständigen
   Altentscheidungen an.
2. Autoritative, fail-closed Serverentscheidung mit allen vier Status,
   getrennter Name-/Fotoprüfung, datensatz- und kanalgebundenen Rollen,
   revisionssicheren Klärungen und Sperren implementieren. Bestehende
   direkt erreichbare APIs und alle Ausgabewege einbeziehen.
3. Versions-/Sperrprotokoll für sämtliche Listen-, Identitäts-, Ergebnis-,
   Medien- und Rollenänderungen sowie serverseitig kontrollierte und
   widerrufbare Auslieferung implementieren. Das Manifest selbst darf keine
   unbegrenzte Auslieferung ermöglichen.
4. In isoliertem Staging Migrationsreihenfolge und vollständige
   Negativ-, Rollen-, API-, Race-, Delivery-, XSS- und Regressionstests
   nachweisen; Freigabe und unabhängigen Retest einholen. Danach erst über
   eine getrennt autorisierte Aktivierung entscheiden.

Bei einem Fehler **innerhalb** der Migration verhindert `BEGIN`/`COMMIT`
eine teilweise Übernahme. Nach einem bereits committed Rollout ist das bloße
Entfernen des Triggers oder Wiedererteilen der Insert-Rechte keine sichere
Rücknahme: Es würde Schutz entfernen. Für eine Rücknahme müssen zuerst alle
betroffenen Auslieferungswege gesperrt und mindestens gleichwertige
serverseitige Schutzmaßnahmen installiert und geprüft sein. Ohne diese
Voraussetzung ist nur ein sicherer Stillstand vertretbar; keine pauschale
Rollback-Anweisung zur Wiederöffnung wird gegeben.

## Sicherheits- und Regressionstests

`PASS` bei isolierten Fixtures ist kein Nachweis für die produktive
Supabase-Konfiguration oder einen vollständigen Freigabepfad.

| Verbindlicher Sicherheitstest | Status | Nachweis oder Grenze |
|---|---|---|
| 1. Direkte Veröffentlichung trotz Sperre | FAIL | Isolierter Trigger blockiert die getesteten direkten Ergebnis- und Achievement-Statusänderungen; Altbestände und andere Ausgaben sind nicht abgedeckt. |
| 2. `REVIEW_REQUIRED` ohne Ausgabe | NOT_RUN | Browser-Matching-Tests bestehen; kein entsprechender serverseitiger Status-/Ausgabepfad vorhanden. |
| 3. `TECHNICAL_BLOCK` ohne Ausgabe | FAIL | Boolean-RPC verweigert im Fixture; expliziter serverseitiger Status fehlt. |
| 4. Fehlende/unerreichbare Liste | NOT_RUN | Browser-Negativtest besteht; serverseitiger Listenlesepfad existiert nicht. |
| 5. Zweitnamen/Namensvarianten | NOT_RUN | Browser-Matching besteht; serverseitiger Matcher fehlt. |
| 6. Trainer darf nicht redaktionell entscheiden | PASS | Isoliertes PostgreSQL: Trainer-Insert abgewiesen; auch Redaktions-Insert ist vorsorglich gesperrt. |
| 7. Keine kanalübergreifende Wiederverwendung | NOT_RUN | Kein serverseitiger Entscheidungspfad; Browser-Unit-Test prüft Kanalbindung. |
| 8. Veraltete Entscheidungen nach Listenänderung | NOT_RUN | Kein serverseitiger Versions-/Entscheidungspfad. |
| 9. Parallele Freigabe und Widerruf | NOT_RUN | Keine positive atomare Freigabe oder widerrufbare Auslieferung verfügbar. |
| 10. Manipulierte IDs und direkte API | FAIL | Forged-Insert und direkte Statuswechsel im isolierten Fixture blockiert; vollständige API-/Ausgabekette nicht abgedeckt. |
| 11. XSS und manipulierte Manifeste | NOT_RUN | Zwei gezielte Browser-Negativtests bestanden; ein vollständiger XSS- und Auslieferungsnachweis für alle Pfade fehlt. |
| 12. Keine Negativlisteninformationen in öffentlichen Ausgaben/Logs | NOT_RUN | Bestehende lokale Leckageprüfungen bestehen; nicht alle öffentlichen Pfade und Logs sind geprüft. |

| Regression / Prüfung | Status | Ergebnis |
|---|---|---|
| Datenschutzmatching und unabhängige Negativtests | PASS | `node --test tests/privacy/*.test.mjs`: 28/28, keine übersprungen. |
| PODIUM, Medien, Sports-Story | PASS | `node --test tests/output/*.test.mjs`: 58/58, keine übersprungen. |
| Meldungen und Ergebnisimport | PASS | `node --test tests/submissions/*.test.mjs scripts/dev/result-import.test.mjs`: 68/68, keine übersprungen. |
| Meldungsfreigabe als vollständiger Rollen-/API-Workflow | NOT_RUN | Die Submission-Tests ersetzen keinen End-to-End-Freigabetest. |
| Isolierte SQL-Eindämmung | PASS | `node scripts/dev/test-output-007b1-containment.mjs`: PostgreSQL 16, synthetische Fixtures, Netzwerk `none`, keine Host-Ports, temporäres Datenverzeichnis; Migration zweimal ausgeführt. |
| Manipuliertes Manifest und redaktionelles XSS im Browser | PASS | Projekt `privacy-browser`: 2/2; nur synthetische Daten, externe Browser-Requests blockiert. Dies prüft nicht sämtliche Ausgabewege. |
| Browser-Regression Import | PASS | Projekt `result-import-browser`: 10/10. |
| Browser-Regression PODIUM/Broadcast | FAIL | Projekt `podium-workspace`: 9/14. Ein Layouttest erwartet das absichtlich gesperrte Manifest, drei Trainer-Fixtures haben kein `Auth.canDo`, ein Broadcast-Test erwartet eine Ausgabe ohne die nun nötige Datenschutzprüfung. Keine Tests oder Assertions wurden geändert. |
| Broadcast-/Manifest-Integration | NOT_RUN | Statische Tests und ein manipulierter Browser-Manifestaufruf geprüft; kein zulässiger serverseitiger Auslieferungslauf vorhanden. |
| Bildfreigabe und Kanalberechtigungen | NOT_RUN | Medien-/Kanal-Unit-Tests bestanden; echte serverseitige Rollen-/Kanal- und Storage-Prüfung fehlt. |
| Syntax / Diff | PASS | `node --check scripts/dev/test-output-007b1-containment.mjs`; `git diff --check`. |
| Pflichtskripte `smoke-test.ps1`, `verify.ps1` | NOT_RUN | `pwsh` nicht installiert. |
| Dedizierte Secret-Scanning-/Review-/CodeQL-Tools | NOT_RUN | In dieser Sitzung nicht verfügbar; lokaler Secret-Muster-Scan der Codeänderungen ohne Treffer. |
| Windows-Pixelvergleich OUTPUT-006B | NOT_RUN | Separater bekannter Restpunkt; keine Layout- oder Originalbildänderung. |

Die isolierte SQL-Fixture bildet nur die für diese Tests nötigen Tabellen,
Rollen und Policies nach und ersetzt keinen vollständigen Schema-Replay oder
PostgREST-/Supabase-Test. Es wurden keine echten Schülerdaten verwendet.

## Geänderte Dateien und manuelle Prüfungen

- `supabase/migrations/20261225220000_output_007b1_server_security_containment.sql`
  – vorbereitete Eindämmung; nicht produktiv ausgeführt.
- `scripts/dev/test-output-007b1-containment.mjs`
  – startet und entfernt ausschließlich einen eigenen isolierten Testcontainer.
- `tests/privacy/server-security-containment-fixture.sql` und
  `tests/privacy/server-security-containment.sql` – synthetische
  Datenbankfixture und Negativprüfungen.
- `tests/e2e/output007b1-security.spec.mjs` und `playwright.config.mjs`
  – zwei synthetische Browser-Negativtests und eigenes Testprojekt.
- `docs/OUTPUT-007B1-server-security.md` – dieser Bericht.

Manuelle Browser-Workflows und echte Rollen-/Kanaltests sind erst in einem
isolierten Staging nach Implementierung des vollständigen Server- und
Auslieferungspfads sinnvoll. Es erfolgten kein Push, Merge, Deployment,
produktiver Datenbankzugriff oder Veröffentlichung.
