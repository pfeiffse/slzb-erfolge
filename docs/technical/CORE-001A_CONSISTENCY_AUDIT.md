# CORE-001A – Functional Consistency & Workflow Audit

**Audit-Baseline:** `origin/main` / `e483e36247eacf0e2292ddf8b2681f5fc9fddd7e`

**Audit-Branch:** `agent/CORE-001A-consistency-audit`

**Prüfart:** statische Verfolgung der tatsächlichen UI-Aufrufe, der Datenübergaben und der im Repository vorhandenen Tests/Migrationen.
**Browserprüfung:** nein. Es wurden keine Produktivdaten geladen oder geändert.

## A) Executive Summary

Die Anwendung enthält zwei getrennte fachliche Datenspuren: sportliche Ergebnisse in `competition_results` mit Profil-/Teilnehmer-IDs und redaktionelle Meldungen in `achievements` mit Meldungsstatus, Freitextbeteiligten und eigener Medienbeziehung. Im Ergebnisimport werden kanonische Ergebnis-IDs und explizite Personen-IDs verarbeitet. Diese Trennung ist sinnvoll, die Verknüpfungen zwischen den Spuren sind aber noch nicht durchgängig: Das Profil bietet „Schnell-Meldung“ statt „Ergebnis hinzufügen“, und mehrere Meldungsformulare speichern keine kanonischen Ergebnis-IDs.

Die Veranstaltungsansicht ist ein brauchbarer Einstieg zu zentraler Ergebniserfassung, Ergebnisimport, Starts und Broadcast Studio. Die Ergebnisliste ist jedoch eine Anzeige mit Fotoaktion und Profilverknüpfung, kein vollständiger Ergebniseditor. Der „Teilnehmende verwalten“-Weg führt ebenfalls in diese Veranstaltungsdetailansicht; separate Aktionen zur Teilnehmerzuordnung sind dort nicht vorhanden. Start-Neuanlage und Startimport sind gegenwärtig ausdrücklich deaktiviert.

Die Sammelmeldung hat Raster-/CSV-Eingabe, Einzelzeilen-Vorschau sowie Modi für Einzelmeldungen, Mehrtitel und Veranstaltungsbilanz. Sie ist fachlich keine Ergebnissammlung: Es gibt keine Auswahl vorhandener Ergebnis-IDs, keine gemeinsame Sammlungsidentität, keine Sortier-/Gruppierungseinstellungen und keine gemeinsame Vorschau. Die Modi speichern je nach Pfad mehrere unabhängige `achievements` oder eine einzelne Meldung mit zusammengefasstem Freitext.

Zwei Ergebnisbild-Einstiege speichern in dieselbe `competition_result_media`-Tabelle, implementieren Upload, Validierung und Fehlerbereinigung jedoch separat. Das Formular zur manuellen Ergebniserfassung überträgt dabei keine Urheber-/Quellenfelder; der Broadcast-Upload kann diese Felder erfassen. Die Ausgabepipeline prüft Personen-/Kanalzustimmung, aber nicht die Urheber-/Quellenfelder des einzelnen Bildes.

**Empfohlene CORE-001B-Reihenfolge:** zuerst Bildrechte- und Identitätsübergänge klären; danach Ergebnisbearbeitung und Starts-Zugänge; anschließend Sammelmeldung/Veranstaltungsbericht auf explizite Ergebnis-IDs ausrichten; zum Schluss Rücknavigation, Rollenanzeige und kleine UI-Konsistenzpunkte. P0-Befunde wurden nicht bestätigt.

## Prüfumfang und Leseschlüssel

- Untersucht wurden die angeforderten Kernbereiche in `slzb-v3/features/{events,results,athletes,submissions,editorial,media,output}`, `app.js`, `backend.js` sowie die direkt relevanten Supabase-Migrationen und E2E-/Outputtests.
- „Vorhanden“ bedeutet: konkreter Einstieg und Funktionsaufruf im Quellcode gefunden. Das ist kein Nachweis eines erfolgreichen Produktiv- oder Browserlaufs.
- „Browsergeprüft: NEIN“ gilt für alle aufgeführten Workflows. Playwright ist im Checkout nicht installiert (`node_modules/.bin/playwright` fehlt); es wurde keine Staging- oder Produktivsession eingerichtet.
- Tests wurden im Rahmen dieses Audit-only-Auftrags nicht ausgeführt. Vorhandene Tests wurden als Quelltext ausgewertet; ihr Vorhandensein gilt nicht als bestandenes Laufzeitergebnis.
- Zeilenangaben bezeichnen die Dateien am genannten Baseline-Commit.

## B) Funktionslandkarte

| Bereich | Tatsächliche Einstiegspunkte | Gemeinsame Fachfunktion / Daten | Audit-Einschätzung |
|---|---|---|---|
| Veranstaltungen | Seitenleiste/Dashboard → Veranstaltungen; Veranstaltungskarte → Workspace; Detailmodal | `competitions`; Erstellen/Bearbeiten in `competition-management.js`; Workspace leitet an andere Module weiter | Sinnvoller zentraler Einstieg, aber Teilnehmendenaktion zeigt derzeit nur Details. |
| Teilnehmende | Workspace „Teilnehmende verwalten“; Profil → „Zur Veranstaltung“ | `competition_participants`, `athleten_profile` | Workspace-Einstieg ist irreführend als Verwaltung: Detailmodal zeigt Verknüpfte, bietet dort aber keine Zuordnung/Entfernung. |
| Starts | Workspace → Startverwaltung; Broadcast Studio → Starts verwalten; Startimport-Dialog | `competition_entries`, Teilnehmerbeziehungen und Profile | Vorhandene Starts können bearbeitet werden; Neuanlage und Import-Speicherung sind deaktiviert. |
| Ergebnisse | Dashboard/Navigation → zentrale Erfassung; Veranstaltung → Erfassung; Veranstaltung → Ergebnisimport; Veranstaltungsdetail → Liste | `competition_results`, `competition_result_participants`; `competitionResultToViewModel` verlangt eine stabile ID | Manuelle Anlage und Import treffen dieselbe Ergebnistabelle, aber nutzen unterschiedliche Schreibpfade. Keine zentrale Ergebnisübersicht/-bearbeitung gefunden. |
| Sportlerprofile | Navigation → Profilverwaltung; Profilmodal → Ergebnisse, Fotos/Medien, Schnell-Meldung | Profile über `athleten_profile.id`; Ergebnisse über `athlete_profile_id` bzw. `competition_result_participants` | Ergebnisanzeige folgt IDs; ein Einstieg zur zentralen Ergebniserfassung aus dem Profil fehlt. |
| Einzel-/Teammeldung | Dashboard/FAB/Navigation → Neue Meldung; Veranstaltung → Meldung erstellen; Profil → Schnell-Meldung | `achievements`, `achievement_participants`, `achievement_media`; Status/Redaktion | Eine gemeinsame Basiseingabe für mehrere Sportmeldungsarten, aber profil- und veranstaltungsbezogene IDs werden nicht durchgehend gespeichert. |
| Sammelmeldung / Mehrtitel / Bilanz | Neue Meldung → Meldungsart; separate Sammel-, Mehrtitel- und Bilanzformulare | Mehrere `achievements` oder ein `achievement` mit Textzusammenfassung | Kein gruppiertes Objekt und keine Verbindung zu bestehenden zentralen Ergebnissen. |
| Redaktion | Meine Meldungen/Rückfragen/Redaktion → Meldungsdetail | Gemeinsames `renderErfolgDetail`; Kerndaten, Beteiligte, Medien, Video, Texte, Status, Datenschutz, Ausgaben | Ein gemeinsamer Editor für Meldungen; Typ-spezifische Struktur wird nicht vollständig modelliert. |
| Medien | Ergebniserfassung → Bildauswahl; Ergebnisdetail → Foto hinzufügen; Profil → Fotos & Medien; Meldungsdetail → Bildupload; Broadcast Studio → Ergebnisbildverwaltung | Ergebnisbilder: `competition_result_media` mit kanonischer `result_id`; Meldungsbilder: `achievement_media` mit `achievement_id` | Ergebnis-Einstiege verwenden dasselbe Resultatmodell, jedoch getrennte Upload-/Validierungsfunktionen; Legacy-Meldungsmedien sind ein eigener fachlicher Pfad. |
| Ausgaben/Broadcast | Workspace → Broadcast Studio; Navigation/Ausgaben; Meldungsdetail → A3/Bildschirm/Social; eigenständige PODIUM-/Sports-Story-Dialoge | PODIUM/Sports Story wählen Ergebnis-IDs aus der Veranstaltung; Meldungsdetail-Ausgaben rendern `achievements` | Mehrere sinnvolle Ansichten. Die Ergebnis-Ausgabe wird aus Broadcast Studio geöffnet; Meldungs- und Ergebnis-Ausgaben sind keine gemeinsame Datenspur. |
| Rollen | Rollenabhängige Seitennavigation; `Auth.canDo`; zusätzlich Supabase-RLS/RPC | Frontend-Rollen: `trainer`, `mitarbeiter`, `schueler`, `redaktion`, `oea`, `datenschutz`, `admin` | UI-Einstiege und Serverregeln sind getrennt. Workspace-Aktionsbuttons sind nicht nach Rolle gefiltert; der Server muss sie verbindlich begrenzen. |

### Datenbeziehungen und Trennlinien

- Zentrale Ergebnisidentität ist `competition_results.id`. Teilnehmende werden über `athlete_profile_id` und `competition_result_participants.result_id` mit stabilen IDs verbunden.
- Ergebnisimport erzeugt/erhält `result_id` über den serverseitigen Batchpfad. Die Importoberfläche verlangt bei nicht eindeutigen Personen eine explizite Auswahl/Bestätigung; sie soll Identitäten nicht allein aus einem gleichen Namen ableiten.
- Redaktionelle Meldungen sind `achievements` und verwenden `achievement_id` für Meldungsbeteiligte und -medien. `meldungsart` beschreibt den Typ, ersetzt aber keine Gruppenbeziehung zu Ergebnissen.
- `competition_id` in `achievements` und `competition_id` in `competition_results` sind getrennte Beziehungen. Ein gleicher Titel oder Personenname ist kein Link.
- Ausgabe-Viewmodels (PODIUM/Sports Story) führen Ergebnis-IDs weiter. Sie sind unterschiedliche Ausgabeansichten, keine zusätzlichen Ergebnis-Speicher.

## C) Workflow-Matrix

| Workflow / Einstieg | Ziel und tatsächlicher Aufruf | Kontext / Validierung / Speicherung | Rücknavigation | Status |
|---|---|---|---|---|
| Veranstaltungen → Veranstaltung erstellen/bearbeiten | `zeigeCompetitionFormular` → `speichereCompetition` | `competitions`; Name erforderlich, Ende darf nicht vor Beginn liegen; Sportart/Ebene optional | Nach Speichern zurück zur Veranstaltungsübersicht; Dialog schließen/Abbrechen | Vorhanden, nicht browsergeprüft |
| Veranstaltung → Workspace öffnen | Karte ruft `competitionWorkspaceDashboardTest`; Workspace zeigt Kennzahlen und Actions | `competitionId` wird an `competitionWorkspaceOpen` übergeben und Veranstaltung vor Aktionen geladen | Workspace bleibt bei Dialog-Aktionen offen; Seitenaktionen speichern eigenen Rückkehrkontext | Vorhanden, vorhandene staging E2E-Spezifikation nicht ausgeführt |
| Workspace → Teilnehmende verwalten | `competitionWorkspaceOpen('participants', id)` → `zeigeCompetitionDetail(id)` | Nur im Detailmodal geladene Teilnehmende/Profil-Links; keine Zuordnungsaktionen in diesem Modal | Modal schließen führt zum Workspace zurück | Einstieg vorhanden, Zielbezeichnung überverspricht; nicht browsergeprüft |
| Workspace → Starts verwalten | `competitionWorkspaceOpen('starts', id)` → `startsVerwaltungOeffnen(id)` | Veranstaltung und bestehende `competition_entries`; Edit verwendet Start-ID und `competition_id`, Update mit Versionsvergleich | Schließen führt zum Workspace zurück | Vorhanden für bestehende Starts; nicht browsergeprüft |
| Startliste → Start neu/importieren | Startdialog zeigt „+ Start (derzeit nicht verfügbar)“ und „Importieren (derzeit gesperrt)“; `startImportSave` stoppt vor jedem Schreibpfad | Importvorschau kann Profile/Starts analysieren; Speichern wird sofort abgebrochen; keine neue `start_id` | Dialog schließen; keine Rückleitung nach erfolgreichem Speichern, da nicht speicherbar | Nicht verfügbar |
| Workspace/Veranstaltung → Ergebnis erfassen | `navigateTo('ergebnis-erfassen', {competitionId})` → `renderErgebnisErfassung` → `speichereZentralesErgebnis` | `competition_id` vorbelegt; Sportlerprofil als Auswahl; Ergebnisart, Datum, Platz, numerischer/Textwert; Teilnehmerzeilen mit Profil-IDs; Aufruf `create_competition_result_with_participants` | Formular-Kopf kann zum Workspace zurück. Speichern navigiert jedoch stets zum Dashboard und verwirft den Workspace-Kontext | Einstieg und Form vorhanden; Backend-RPC-Verhalten nicht aus Migrationen belegbar; nicht browsergeprüft |
| Ergebnisübersicht → Neues Ergebnis | Keine eigenständige zentrale Ergebnisübersicht oder `results`-Route im Seitenrouter gefunden; Dashboard hat nur „Ergebnis erfassen“ | Direkte Erfassung ohne Veranstaltung erlaubt, legt vor dem Ergebnis eine Veranstaltung an; keine Ergebnis-ID als Eingabe | Dashboard | Fehlender Einstieg |
| Veranstaltung → Ergebnisse verwalten/bearbeiten | `competitionResultCard` rendert Ergebnisdetails, Beteiligte und „Foto hinzufügen“ | Ergebnis-ID wird für Fotoaktion verwendet; keine Bearbeiten-/Löschenaktion in der Ergebnisliste; keine Update-Form für `competition_results` gefunden | Detailmodal schließen | Anzeige/Medienzugriff vorhanden; Bearbeitung fehlt |
| Veranstaltung → Ergebnis importieren | `zeigeErgebnisImport` ist Alias auf `resultImportUniversalOpen(competitionId)`; Vorschau/Commit über Import-RPC | `competition_id`, Batch-ID, explizite Mapping-/Personenauswahl; nach Commit kanonische IDs; Fotoaktion nur mit zurückgelieferter ID | Importdialog schließen; kein geprüfter ursprünglicher Einstiegsrücksprung | Implementiert; vorhandene synthetische Browsertests nicht ausgeführt |
| Sportlerprofil → Ergebnisse anzeigen | `ladeZentraleErgebnisseDesProfils` | Direkte Ergebniszuordnung und Teilnehmerbeziehungen werden über `athlete_profile_id` abgefragt, anschließend nach Ergebnis-ID dedupliziert | Profilmodal bleibt geöffnet | Vorhanden, ID-basiert; nicht browsergeprüft |
| Sportlerprofil → Ergebnis hinzufügen | Profilkarte bietet „Schnell-Meldung“, nicht zentrale Ergebniserfassung | Schnell-Meldung ruft `DB.erstelleErfolg` und legt `achievements`/`achievement_participants` an; kein `competition_results`-RPC und kein `competition_id`-Link | Nach Speichern bleibt der Profilkontext nicht als Rücksprungziel erhalten | Fehlender gewünschter Einstieg; fachlich andere Speicherung |
| Meldungsübersicht → Neue Meldung | Navigation/FAB → `renderNeueMeldung`; Typauswahl; gemeinsamer Basiskern für Sportmeldungen | `APP.selectedMeldungsart`; bei Veranstaltung wird `competition_id` vorbelegt; Speichern über unterschiedliche typabhängige Funktionen | Abbrechen meist zurück zur Typauswahl; Speichern je nach Typ zu Meldungsdetail oder Meine Meldungen | Vorhanden, mehrere Typen und teils eigene Speicherrouten |
| Veranstaltung → Meldung erstellen | Workspace übergibt `competitionId` und `returnToCompetitionWorkspace`; `competitionMessageContextPrefill` füllt Veranstaltungs-ID, Titel und Sportart | Meldung speichert in `achievements`; nur ID/Name nicht in allen Speichermodi erhalten | Vor dem Speichern expliziter Workspace-Button; erfolgreiche Speicherung routet häufig zu Meldungsdetail/Meine Meldungen | Kontext beim Einstieg vorhanden; Rücksprung nach Speichern nicht konsistent |
| Ergebnis → Meldung erstellen | Kein Einstieg aus Ergebnisliste/-detail auf Meldungsformular gefunden | Keine Übergabe von `result_id` an `achievements` | Nicht vorhanden | Fehlender Einstieg |
| Mehrere Ergebnisse → Sammelmeldung | Sammelraster/CSV kann mehrere Freitextzeilen erfassen; kein Ergebnis-ID-Selektor | Einzelmodus legt pro Zeile eigenes `achievement` an; Mehrtitelmodus legt mehrere Einzelerfolge plus Zusammenfassung an; Bilanzmodus legt einen Teamerfolg mit Freitextzusammenfassung an | Je nach Modus Meldungsübersicht oder verbleibendes Raster | Vorhanden als Mehrfacheingabe, nicht als gruppierte Ergebnismeldung |
| Meldungsdetail → Redaktion/Status/Medien/Ausgaben | `renderErfolgDetail` mit Tabs und `getStatusAktionen` | Statusaktionen rollen-/statusabhängig; Kerndateneditor generisch; Ausgabe blockiert vor Status Freigegeben/Veröffentlicht | Zurück zu Redaktion oder Meine Meldungen; kein Ursprungsereignis als Rücksprungziel | Vorhanden für `achievements`; nicht für zentrale `competition_results` |
| Veranstaltung → Ausgabe | Workspace → `broadcast` mit `competitionId` und Rückkehrflag; Broadcast lädt Veranstaltungsverwaltung | PODIUM/Sports Story verwenden Resultat-IDs; Formate enthalten Social, A3, Monitor Vollbild/Split, Reel | Zurück-Button zum Workspace bei übergebenem Flag | Vorhanden; vorhandene Workspace E2E-Spezifikation nicht ausgeführt |
| Ergebnis → Medien/Profil/Broadcast | Ergebnisliste → Foto hinzufügen; Profilgalerie lädt Ergebnisbilder; Broadcast Studio verwaltet Ergebnisbilder | Jeweils `result_id`, bei Profil zusätzlich `athlete_profile_id`; Ausgabe verwendet Resultat-ID | Ergebnisdetail bleibt bei Mediadialog; Profilgalerie bleibt im Profil; Broadcast kann Workspace zurückgeben | Mehrere Einstiege; geteilte Persistenz nur teilweise |

## D) Meldungstypen-Matrix

Die folgenden Angaben beziehen sich auf die tatsächlich gefundenen Formulare und die gemeinsame Speicherung in `achievements`; sie behaupten keine Browserausführung.

| Meldungstyp | Felder / Pflichtfelder | Mehrfachauswahl / Validierung | Speicherung / Vorschau / Veröffentlichung | Konkrete Lücke |
|---|---|---|---|---|
| Einzelerfolg | Gemeinsame Kerndaten: Titel, Sportart, Datum erforderlich; Platz, Wettbewerb, Disziplin, Ort, Ebene, Medaille, Ergebnis und Kurzinfo optional; Athletenname im UI als Pflicht markiert | Freitextname; `validiereFormular` verlangt Titel/Sportart/Datum. Fehlender Athletenname führt bei Einreichen nur zu einer bestätigungspflichtigen Warnung | Ein `achievement`; Bilder in `achievement_media`; Detaileditor, Statusworkflow und A3/Bildschirm/Social-Vorschau | Kein kanonischer Ergebnisbezug. Profil-ID wird nicht als Teilnehmer-ID in `achievement_participants` gespeichert; spätere Zuordnung kann auf Namen beruhen. |
| Teamerfolg / Mannschaftsmeldung | Gemeinsame Kerndaten; Teamname als Freitext; beteiligte Personen jeweils Freitextname + Rolle | Keine Profile-/Team-ID, keine Positionen, keine Reservekennzeichnung; Speichervalidierung verlangt keine Mindestzahl Beteiligter | Ein `achievement`, Beteiligte in `achievement_participants`; Meldungsdetail und allgemeine Ausgabe | Teamidentität wird nicht separat persistiert; Speichern nutzt Teamtext nur als Titel-Fallback. Ergebnis/Rollen/Positionen bilden keine strukturierte Mannschaft ab. |
| Sammelmeldung (Raster) | Je Zeile Titel, Sportart, Datum erforderlich; Wettbewerb, Platz, Medaille, Athlet/Team, Ebene, Kurzinfo optional; optionaler gemeinsamer Bildblock | Zeilen hinzufügen/entfernen, CSV/XLSX in Raster; Validierung je Zeile; Vorschau ist Tabellenansicht. Keine bestehende Ergebnis- oder Profil-ID-Auswahl. | Im Modus „einzel“ pro Zeile ein unabhängiges `achievement` mit `meldungsart: Sammelmeldung`; Bilddateien werden nacheinander an alle erfolgreichen Meldungen geladen | Keine Sammlungs-ID, gemeinsame Felder, Gruppierung, Sortierung oder vollständige Gruppenvorschau; Zeilen sind Einzelmeldungen mit Typbezeichnung. |
| Mehrtitel-Athlet | Athletenname, Sportart, Veranstaltung und Datum erforderlich; Zeilen: Disziplin erforderlich, Platz/Typ/Ergebnis optional | Mehrere Zeilen; keine gemeinsame Ergebnis-/Personen-ID; keine Vorabvorschau oder Einheitsspeicherung | Erst je Disziplin ein `Einzelerfolg`, danach zusätzliche Zusammenfassungsmeldung vom Typ `Mehrtitel-Athlet` | Doppelte Meldungsobjekte statt einer verbundenen Ergebnisgruppe; Person bleibt Name-Freitext. Fehlerstatus pro Kinddatensatz ist nur aggregiert. |
| Veranstaltungs-Bilanz | Titel, Veranstaltungsname, Sportart, Datum erforderlich; Athlet und Disziplin je Zeile erforderlich; Platz/Ergebnis optional | Mehrere Freitextzeilen; keine Resultat-ID-Auswahl, keine Sortier-/Gruppierungsvorschau | Ein `Teamerfolg`; Zeileninhalt wird in `ergebnisText` zusammengefügt; Beteiligte werden als Freitext angelegt | Kein Nachweis einer vollständigen Veranstaltungsbilanz. Veranstaltung wird aus altem Workspace-LocalStorage oder Text übernommen, nicht aus einer Liste kanonischer Ergebnisse. |
| Fertiger Artikel | Artikeltext, Sportart, Datum erforderlich; Titel wird generiert | Keine Ergebnis-/Personenauswahl; eigene Pflichtfeldprüfung | Ein `achievement` mit `quelleOriginal`; Upload von Meldungsbildern; keine Vorschau vor Einreichen | Redaktioneller Text hat keine strukturierte Ergebnisreferenz und keine gemeinsame Kontextvorbelegung wie die Sportmeldungen. |
| Minimalmeldung | Kurzinfo, Sportart, Datum erforderlich; Athlet/Team, Wettbewerb, Ort und Titel optional | Keine Mehrfachauswahl; Titel aus erstem Satz generierbar | Ein `achievement` mit Status „Unvollständig“; anschließender Detail-/Redaktionsworkflow | Identitäts- und Veranstaltungskontext bleiben Freitext; ein „Einreichen“ ist fachlich ein unvollständiger Datensatz. |
| Jubiläum / Schulnachricht / Countdown | Separate Sonderseiten/Workflows; nicht Teil der Sportmeldungsform-Auswahl | Keine zentralen Ergebniszeilen-Auswahl im gefundenen Einstieg | Eigene Render-/Einreichpfade in den jeweiligen Modulen | In diesem Audit nicht als `competition_results`-Meldungstyp behandelt; kein Ergebnis-Link am Einstieg gefunden. |

### Gemeinsame Formular- und Editorlogik

- `renderNeueMeldung` routet über `APP.selectedMeldungsart` auf mehrere Renderer. `kerndatenFelder` und `leseDatenAusFormular` teilen die Grundfelder; Speichern geschieht dennoch in typabhängigen Funktionen.
- Der gemeinsame Formularvalidierer verlangt für normale Meldungen Titel, Sportart und Datum; optionale Schemaobjekte für Typen sind nicht in allen Aufrufern maßgeblich. Eine Pflichtfeldmarkierung im HTML stimmt daher nicht zwingend mit einem harten Abbruch überein.
- `renderErfolgDetail` bietet für bearbeitbare Meldungen denselben allgemeinen Kerndateneditor, unabhängig von Einzel-, Team-, Gruppen- oder Artikeltyp. Strukturiertes Team-/Gruppenmodell lässt sich dort nicht vollständig bearbeiten.
- Der Meldungsstatus steuert die Ausgabe: Meldungsdetails schalten Ausgabeaktionen vor Freigabe/Veröffentlichung deaktiviert. Die Ergebnis-Ausgaben arbeiten dagegen über `competition_results` und verwenden eigene kanonische Auswahl.

## E) Sammelmeldungen – Detailbefund

### Tatsächlich vorhanden

- Drei Modusoptionen: „Einzelne Meldungen“, „Mehrtitel-Athlet“ und „Veranstaltungs-Bilanz“.
- Raster mit Zeilenanlage/-entfernung; je Zeile Titel, Sportart, Datum, Wettbewerb, Platz, Medaille, Athlet/Team, Ebene und Kurzinfo.
- CSV/XLSX-Dateiauswahl, tabellarische Vorschau der ersten fünf CSV-Zeilen und Übernahme in das editierbare Raster.
- Einzelmodus: Validierung und Vorschau aller gültigen Rasterzeilen vor dem Speichern; je Zeile separater Aufruf `DB.erstelleErfolg`.
- Optionaler Bildblock, der die gewählten Bilder nacheinander jedem erfolgreich angelegten Meldungsdatensatz zuordnet.
- Mehrtitelmodus: Gruppiert eingegebene Zeilen im Browser nach dem Feld „Athlet“, erstellt aber pro Zeile ein eigenes `Einzelerfolg`-Achievement und optional ein weiteres zusammenfassendes Achievement.
- Bilanzmodus: Erstellt ein `Teamerfolg`-Achievement mit einer Textliste und Freitextbeteiligten.

### Nicht vorhanden oder nicht fachlich abgebildet

- Keine Auswahl bestehender `competition_results` und kein `result_id` im Raster.
- Keine Sammlungs-/Gruppenidentität, die mehrere Achievements/Ergebnisse persistent zusammenhält.
- Kein gemeinsamer Veranstaltungsschlüssel pro Sammlung, der gegen unterschiedliche Zeilenwerte validiert wird. Die Bilanz übernimmt Veranstaltungs-/Sportart-/Datumskontext aus der ersten Zeile.
- Keine Sortiersteuerung außer aktueller Zeilenreihenfolge; keine Gruppierung nach Person oder Disziplin.
- Kein gemeinsamer Titel/Beschreibungskopf für eine echte Sammlung und keine vollständige Gruppenvorschau im Mehrtitel-/Bilanzmodus.
- Keine Möglichkeit, ein Ergebnis in der Sammlung zu ergänzen oder zu entfernen, ohne die Freitextzeile zu bearbeiten; dies ändert nicht das zentrale Ergebnis.
- Mehrtitel-Zusammenfassungen können unabhängig von den Einzelmeldungen scheitern; die Zusammenfassung wird aus allen noch vorhandenen Rasterzeilen erstellt, nicht nur den erfolgreich gespeicherten. Die Zusammenfassung wird außerdem ohne zweiten `beteiligte`-Parameter gespeichert, sodass kein Teilnehmerlink entsteht.
- Das separate Veranstaltungs-Bilanzformular baut zwar `beteiligte` auf, übergibt sie aber als Feld im Datenobjekt statt als zweiten Parameter von `DB.erstelleErfolg`; laut Persistenzsignatur werden dadurch keine `achievement_participants` aus dieser Liste angelegt.
- Teilfehler im Einzelmodus können eine falsche Rasterzeile entfernen (Befund CORE-001A-003).

### Wiederverwendbare vorhandene Funktionen

- `competitionResultToViewModel` verlangt eine stabile Ergebnis-ID und gibt Teilnehmerprofil-IDs aus.
- `sportsStorySelectedResults` wählt Ergebnisse über explizite IDs aus und prüft die Auswahl gegen die Ergebnisse einer Veranstaltung.
- Der Importdialog enthält bereits explizite Personen-ID-Auswahl und Vorschau/Commit-Trennung; das ist ein Muster für ID-sichere Auswahl, kein Sammelmeldungsformular.
- `DB.erstelleErfolg` ist die vorhandene Persistenz für redaktionelle Meldungen. Sie kann jedoch keine Gruppenzugehörigkeit oder kanonische Ergebnisverknüpfung aus dem Sammelraster ableiten.

## F) Parallele Implementierungen und Abgrenzung

| Vergleich | Nachweis | Einordnung |
|---|---|---|
| Manuelle Ergebniserfassung vs. Import | Manuell: `speichereZentralesErgebnis` ruft `create_competition_result_with_participants`; Import: universeller Batch-RPC; beide laden in der Oberfläche aus `competition_results` und `competition_result_participants` | Zwei Schreibwege in dieselbe fachliche Ergebnistabelle, nicht zwei getrennte Ergebnisspeicher. Unterschiedliche Validierungs-/Speicherlogik ist bewusst zu prüfen; der Quelltext der manuellen RPC-Funktion fehlt in den eingecheckten Migrationen. |
| Zentrale Ergebnisansicht vs. Profilansicht | Veranstaltungsdetail rendert `competitionResultCard`; Profil lädt direkte Ergebnisse und Ergebnisbeteiligungen, dedupliziert per `id` | Unterschiedliche Ansichten auf dieselbe Ergebnisspur; keine belegte doppelte Ergebnis-Speicherung. |
| Ergebnisbilder bei Erfassung vs. Broadcast Studio | `ergebnisWettkampfbilderHochladen` und `broadcastResultMediaPersistOne` laden jeweils in `achievement-media` und legen Zeilen in `competition_result_media` mit `result_id` an | Belegte doppelte Upload-/Metadatenpersistenz für dieselbe Medienbeziehung. Einstiegspunkte sind sinnvoll, Upload-/Rechtevalidierung sollte eine gemeinsame Fachfunktion verwenden. |
| Meldungsbilder vs. Ergebnisbilder | Meldungsformular/Detail: `achievement_media` mit `achievement_id`; zentrale Ergebnisse: `competition_result_media` mit `result_id` | Unterschiedliche Datentypen und Rechte-/Statusabläufe; nicht pauschal zusammenführen. |
| PODIUM vs. Sports Story | Beide führen Event-/Resultat-IDs in Ausgabe-Viewmodels; PODIUM bildet Podien, Sports Story Einzel-/Athleten-/ausgewählte Ergebnisse ab; Auswahl und Renderpfade sind formatspezifisch | Sinnvolle Ausgabevarianten, keine doppelte Speicherung. Gemeinsame Bildcrop-Utilities sind vorhanden. |
| Legacy-Ergebnis-Poster vs. zentrale Ergebnisse | `result-update.js`/Profil-Schnellmeldung legen redaktionelle `achievements` an; zentrale Ergebniserfassung nutzt `competition_results` | Nicht als austauschbare Ergebnisformulare behandeln. Das Problem ist die irreführende Profil-„Schnell-Meldung“ als Ersatz für „Ergebnis hinzufügen“. |
| Sammelraster vs. Mehrtitel-/Bilanzformulare | Eigene Form-/Save-Funktionen; Sammelmodus selbst verzweigt zusätzlich in separate Pfade | Belegte Mehrfachimplementierung von Sammel-/Bilanzverhalten, aber kein Vorschlag, eine davon pauschal zu löschen. Erst Zielsemantik und IDs in CORE-001B festlegen. |

## G) Priorisierte Befunde

### CORE-001A-001

- **ID:** CORE-001A-001
- **Priorität:** P1 – zentrale Profilaktion führt nicht zum zentralen Ergebnis.
- **Aufwand:** M
- **Bereich:** Sportlerprofile / Ergebnisse / Identitätszuordnung
- **Betroffener Workflow:** Sportlerprofil → Ergebnis hinzufügen → Profil und Veranstaltung anzeigen.
- **Einstiegspunkt:** Profilverwaltungskarte → „Schnell-Meldung“.
- **Tatsächliches Verhalten:** Profilaktion öffnet das kompakte Meldungsformular und speichert über `DB.erstelleErfolg` in `achievements`. Zentrale Profilresultate werden dagegen ausschließlich aus `competition_results` und Ergebnisbeteiligungen geladen. Im legacy Meldungspfad wird eine Profil-ID als `profilId` in den Beteiligten übergeben, aber die Achievement-Persistenz schreibt Teilnehmer als `student_id`/Freitextrolle; ein nachgelagerter Profil-Link sucht anhand des Namens und nimmt den ersten Treffer.
- **Gewünschtes Verhalten:** Ein Profil-Einstieg öffnet dieselbe kanonische Ergebniserfassung wie Veranstaltung/Dashboard, übergibt `athlete_profile_id` ohne Namensauflösung und kehrt nach dem Speichern ins Profil zurück. Eine redaktionelle Meldung bleibt ein eigener Vorgang.
- **Betroffene Dateien/Funktionen:** `features/athletes/profiles.js` – `zeigeAthletenProfileVerwaltung`, `zeigeSchnellMeldungAusProfil`, `smEinreichen`, `ladeZentraleErgebnisseDesProfils`; `features/results/results.js` – `renderErgebnisErfassung`, `speichereZentralesErgebnis`; `features/submissions/form-helpers.js` – `fuelleAthletAusProfil`; `features/submissions/persistence.js` – `speichereErfolg`; `backend.js` – `DB.erstelleErfolg`.
- **Vorhandene wiederverwendbare Funktion:** Zentrale Ergebniserfassung nimmt Profil-IDs an; Profilansicht liest direkte Profil-IDs und Teilnehmerlinks.
- **Konkrete Korrekturempfehlung:** Separaten Einstieg zur bestehenden zentralen Ergebniserfassung mit expliziter Profil-ID und Rücksprungkontext bereitstellen. Schnell-Meldung als redaktionelle Meldung benennen/beibehalten; keine Namenszuordnung als Ergebnis-Link verwenden.
- **Regressionrisiko:** Bestehende Schnell-Meldungen dürfen nicht stillschweigend zu Sportergebnissen migriert oder als dieselbe Datenspur behandelt werden.
- **Nachweis:** `features/athletes/profiles.js:45, 89, 922, 1010`; `features/results/results.js:5, 1441`; `features/submissions/form-helpers.js:10`; `features/submissions/persistence.js:167`; `backend.js:394-416, 654-693`.
- **Browsergeprüft:** NEIN

### CORE-001A-002

- **ID:** CORE-001A-002
- **Priorität:** P1 – Sammelmeldung bildet die fachlich erwartete Sammlung nicht ab.
- **Aufwand:** L
- **Bereich:** Sammelmeldung / Meldungen / Ergebnisse
- **Betroffener Workflow:** Meldungsübersicht oder Veranstaltung → mehrere Ergebnisse auswählen → Sammelmeldung erstellen.
- **Einstiegspunkt:** Neue Meldung → Sammelmeldung; außerdem Mehrtitel- und Bilanzformulare.
- **Tatsächliches Verhalten:** Das Sammelraster verarbeitet Freitextzeilen. Standardmodus erzeugt je Zeile ein unabhängiges `achievement`; Mehrtitel erzeugt unabhängige Einzelerfolge plus eine Zusammenfassung, die aus allen Zeilen statt nur erfolgreichen Einzelmeldungen gebaut wird und ohne Beteiligtenparameter gespeichert wird; Bilanz erzeugt ein einzelnes Teamerfolg-Achievement mit Freitextliste. Kein Pfad übernimmt kanonische `result_id`s oder speichert eine Gruppenbeziehung.
- **Gewünschtes Verhalten:** Eine Sammelmeldung bildet ausgewählte/ergänzte Ergebnisse, Personen, Reihenfolge, Gruppierung und gemeinsame redaktionelle Felder als erkennbare Sammlung ab; Vorschau zeigt genau diese Auswahl, nicht eine vollständige Bilanz.
- **Betroffene Dateien/Funktionen:** `features/submissions/bulk-submission.js` – `renderSammelmeldungForm`, `sammelRasterEinreichen`, `sammelEinreichenMehrtitel`, `sammelEinreichenBilanz`; `features/submissions/multi-title.js` – `mtEinreichen`; `features/submissions/event-summary.js` – `vbEinreichen`.
- **Vorhandene wiederverwendbare Funktion:** `competitionResultToViewModel`; `sportsStorySelectedResults`; vorhandene ID-basierte Ergebnisdaten aus `competition.results`.
- **Konkrete Korrekturempfehlung:** Für CORE-001B zunächst die Semantik „Sammelmeldung“ gegenüber „mehrere separate Meldungen“ festlegen. Danach vorhandene Ergebnis-IDs und Auswahlmuster wiederverwenden; nicht lediglich den Meldungstitel oder `meldungsart` umbenennen.
- **Regressionrisiko:** Bestehende Sammel-, Mehrtitel- und Bilanzdatensätze/Statusabläufe sind eigenständige Meldungen; keine automatische Zusammenführung oder Umdeutung.
- **Nachweis:** `features/submissions/bulk-submission.js:8, 154, 288, 368, 409`; `features/submissions/multi-title.js:12, 105`; `features/submissions/event-summary.js:44, 162`; `backend.js:394-416, 654-693`; `features/events/competition-result-view-model.js:38`; `features/output/sports-story-output.js:97`.
- **Browsergeprüft:** NEIN

### CORE-001A-003

- **ID:** CORE-001A-003
- **Priorität:** P1 – Teilfehler im Sammelraster kann nicht gespeicherte Eingabe entfernen.
- **Aufwand:** S
- **Bereich:** Sammelmeldung / Eingabedaten
- **Betroffener Workflow:** Sammelmeldung → mehrere Zeilen einreichen → eine oder mehrere Zeilen schlagen fehl.
- **Einstiegspunkt:** Sammelraster „Alle einreichen“.
- **Tatsächliches Verhalten:** Nach partiellen Erfolgen wird `ok` als Anzahl erfolgreicher Zeilen verwendet und anschließend `gueltig.slice(0, ok)` aus dem Raster entfernt. Das ist nicht die Menge der tatsächlich erfolgreichen Zeilen. Scheitert beispielsweise die erste Zeile und gelingt die zweite, wird die fehlgeschlagene erste Zeile entfernt, obwohl sie nicht gespeichert wurde.
- **Gewünschtes Verhalten:** Nur Zeilen entfernen, deren eigener Speichervorgang erfolgreich war; fehlgeschlagene Zeilen bleiben mit Fehlermeldung im Raster.
- **Betroffene Dateien/Funktionen:** `features/submissions/bulk-submission.js` – `sammelRasterEinreichen`.
- **Vorhandene wiederverwendbare Funktion:** Zeilen besitzen lokale IDs (`z.id`); erfolgreiche Meldungs-IDs werden separat gesammelt.
- **Konkrete Korrekturempfehlung:** Erfolg pro Zeilen-ID festhalten und nur diese IDs aus `_sammelZeilen` und DOM entfernen. Keine Änderung an der Persistenz oder an Meldungsstatus erforderlich.
- **Regressionrisiko:** Nutzer dürfen bereits gespeicherte Zeilen nicht erneut einreichen; fehlgeschlagene Zeilen dürfen nicht aus der Eingabe verschwinden.
- **Nachweis:** `features/submissions/bulk-submission.js:288-355`, insbesondere `gueltig.slice(0, ok)` bei Zeile 345.
- **Browsergeprüft:** NEIN

### CORE-001A-004

- **ID:** CORE-001A-004
- **Priorität:** P1 – Ergebnisverwaltung und Ergebnisbearbeitung sind nicht vollständig erreichbar.
- **Aufwand:** M
- **Bereich:** Ergebnisse / Veranstaltung / Navigation
- **Betroffener Workflow:** Veranstaltung → Ergebnisse verwalten → Ergebnis bearbeiten; Ergebnisübersicht → Neues Ergebnis.
- **Einstiegspunkt:** Workspace „Ergebnisse verwalten“ und Veranstaltungsdetail.
- **Tatsächliches Verhalten:** Die Veranstaltungsübersicht zeigt zentrale Ergebnisse mit IDs, Teilnehmern und einer Medienaktion. Eine Bearbeitungsaktion oder zentrale Ergebnis-Update-Form wurde in den Frontendaufrufen nicht gefunden. Im Seitenrouter gibt es eine Erfassung, aber keine zentrale Ergebnisübersicht-Route; Dashboard verlinkt direkt auf „Ergebnis erfassen“.
- **Gewünschtes Verhalten:** Vorhandene manuelle und importierte Ergebnisse sollen über dieselbe Ergebnisverwaltung mit ihren kanonischen IDs bearbeitbar sein; eine Ergebnisübersicht kann einen Einstieg zur selben Erfassung anbieten.
- **Betroffene Dateien/Funktionen:** `features/events/competition-management.js` – `competitionResultCard`, `zeigeCompetitionDetail`; `features/results/results.js` – `renderErgebnisErfassung`, `speichereZentralesErgebnis`; `app.js` – `navigateTo`/Seitentabelle.
- **Vorhandene wiederverwendbare Funktion:** Veranstaltungsdetail lädt `competition_results` und `competition_result_participants`; `competitionResultToViewModel` vereinheitlicht die Ergebnisdarstellung.
- **Konkrete Korrekturempfehlung:** Eine Ergebnisliste/-bearbeitung als Oberfläche über den bestehenden Ergebnisdatensätzen anbinden. Vor dem Umsetzen die im Repository nicht enthaltene Create-RPC und die serverseitigen Update-Regeln verifizieren.
- **Regressionrisiko:** Importierte Ergebnisse und ihre Quell-/Batchinformationen dürfen nicht durch einen manuellen Editor überschrieben oder ihrer Provenienz beraubt werden.
- **Nachweis:** `features/events/competition-management.js:50, 819, 1331`; `features/results/results.js:5, 1441, 1705`; `app.js:542-547`.
- **Browsergeprüft:** NEIN

### CORE-001A-005

- **ID:** CORE-001A-005
- **Priorität:** P1 – zentrale Start-Neuanlage und Startimport sind nicht verfügbar.
- **Aufwand:** M
- **Bereich:** Teilnehmende / Starts / Ergebnis aus Start
- **Betroffener Workflow:** Veranstaltung → Starts verwalten → Start erstellen/importieren/bearbeiten → Ergebnis erfassen.
- **Einstiegspunkt:** Workspace-Startaktion oder Broadcast Studio → Startverwaltung.
- **Tatsächliches Verhalten:** Startverwaltung lädt und bearbeitet vorhandene `competition_entries` samt Start-ID, Profil-ID und Veranstaltung. Die Schaltflächen für „+ Start“ und „Importieren“ sind deaktiviert. `startImportSave` beendet sich unmittelbar mit einem Hinweis, bevor der vorhandene Schreibpfad erreicht wird. In der Startliste wurde kein „Ergebnis erfassen“-Aufruf gefunden; die zentrale Ergebnisform nimmt keine `start_id` entgegen.
- **Gewünschtes Verhalten:** Nutzer können zulässige Starts anlegen/importieren und vom konkreten Start aus ein Ergebnis mit Veranstaltung, Disziplin und Beteiligten vorbelegt erfassen, sofern die vorhandenen Beziehungen eine eindeutige Zuordnung erlauben.
- **Betroffene Dateien/Funktionen:** `features/events/start-management.js` – `startsVerwaltungOeffnen`, `startManagementFormOeffnen`, `startManagementSpeichern`; `features/events/start-import.js` – `startImportSave`; `features/results/results.js` – `renderErgebnisErfassung`, `speichereZentralesErgebnis`.
- **Vorhandene wiederverwendbare Funktion:** Bestehende Startverwaltung enthält ID- und Versionsvergleich beim Bearbeiten; Ergebnisformular akzeptiert `competitionId` und Teilnehmer-Profil-IDs.
- **Konkrete Korrekturempfehlung:** In CORE-001B die derzeit absichtlich gesperrten Schreibpfade separat mit dem vorgesehenen atomaren Serverpfad abstimmen; anschließend die Ergebnisaktion aus einem konkreten Start nur mit dessen echten IDs an dieselbe zentrale Ergebnislogik anbinden.
- **Regressionrisiko:** Kein unzulässiges Profil-/Startmatching aus Namen oder Disziplintext; bestehender Versionskonfliktschutz muss erhalten bleiben.
- **Nachweis:** `features/events/start-management.js:832, 916, 1057, 1402`; `features/events/start-import.js:1649`; `features/results/results.js:1441`.
- **Browsergeprüft:** NEIN

### CORE-001A-006

- **ID:** CORE-001A-006
- **Priorität:** P1 – Ergebnisbild-Einstiege haben unterschiedliche Rechte-/Metadatenregeln.
- **Aufwand:** M
- **Bereich:** Medien / Ergebnis / Ausgabe / Berechtigungen
- **Betroffener Workflow:** Ergebnis erfassen → Bild hochladen; Ergebnis → Medien verwalten; Broadcast Studio → Bild auswählen/Ausgabe.
- **Einstiegspunkt:** Bildauswahl im Ergebnisformular und Ergebnisbildverwaltung im Broadcast Studio.
- **Tatsächliches Verhalten:** Beide Uploadpfade schreiben `competition_result_media` per kanonischer `result_id`, implementieren Dateivalidierung, Storagepfad, Metadateneintrag und Fehlerbereinigung separat. Das Ergebnisformular speichert keine Urheber-/Quellen-/Copyrightfelder; der Broadcastdialog kann Urheber und Quelle verlangen und speichern. Ausgabeauswahl prüft Personen-/Kanalzustimmung, wählt verknüpfte Ergebnisbilder aber ohne Prüfung der Medienfelder `creator`/`source`. Die Migration beschreibt Crop-Daten ausdrücklich nicht als Veröffentlichungsfreigabe. Zusätzlich beschränkt RLS Medieninsert auf Redaktion/ÖA/Admin, während die zentrale Ergebniserfassung für weitere Rollen sichtbar ist.
- **Gewünschtes Verhalten:** Mehrere Medien-Einstiege bleiben möglich, verwenden aber dieselbe Medienpersistenz und dieselben Rechte-/Freigabeanforderungen; fehlende Rechteinformationen dürfen nicht durch einen anderen Uploadweg umgangen werden.
- **Betroffene Dateien/Funktionen:** `features/results/results.js` – `ergebnisWettkampfbilderHochladen`; `features/output/broadcast-studio.js` – `broadcastResultMediaHochladen`, `broadcastResultMediaPersistOne`; `features/output/podium-output.js` – `podiumApprovedEventMediaByResultId`; `supabase/migrations/20261210081500_competition_result_media.sql`; `supabase/migrations/20261216070000_media_001b12_credits_crops.sql`.
- **Vorhandene wiederverwendbare Funktion:** Gemeinsame Tabelle `competition_result_media`, Storage-Bucket `achievement-media`, kanonische ID-Prüfung in Broadcast Studio und gemeinsame Bildcrop-Utilities für Ergebnis-Ausgaben.
- **Konkrete Korrekturempfehlung:** Upload-/Metadatenpersistenz und Rechteprüfung für Ergebnisbilder vereinheitlichen; beide UI-Einstiege dürfen danach dieselbe Funktion aufrufen. Vor einem Freigabeverhalten erst fachliche Bedeutung der vorhandenen Zustimmungsfelder und RLS-Rollen bestätigen.
- **Regressionrisiko:** Eine pauschale Zusammenlegung mit `achievement_media` würde Meldungsrechte und Ergebnisrechte vermischen; bei Rollenkorrektur keine zusätzliche Schreibberechtigung ohne explizite Freigabe.
- **Nachweis:** `features/results/results.js:1268`; `features/output/broadcast-studio.js:1102, 1665, 1800`; `features/output/podium-output.js:1290`; `supabase/migrations/20261210081500_competition_result_media.sql:93-175`; `supabase/migrations/20261216070000_media_001b12_credits_crops.sql:3-19`.
- **Browsergeprüft:** NEIN

### CORE-001A-007

- **ID:** CORE-001A-007
- **Priorität:** P1 – Veranstaltungsbericht kann eine vollständige Bilanz suggerieren, obwohl er Freitextzeilen verdichtet.
- **Aufwand:** M
- **Bereich:** Veranstaltungsbericht / Ergebnisse / Meldungen
- **Betroffener Workflow:** Veranstaltung → ausgewählte Ergebnisse → Veranstaltungsbericht/Bilanz → Vorschau.
- **Einstiegspunkt:** Meldungsart „Veranstaltungs-Bilanz“ oder Bilanzmodus im Sammelraster.
- **Tatsächliches Verhalten:** Bilanzformular erfasst Athlet/Disziplin als Freitext und fasst Zeilen in `ergebnisText` eines `Teamerfolg` zusammen. Die Liste `beteiligte` wird in den Datenpayload geschrieben, aber nicht als zweiter Parameter an `DB.erstelleErfolg` übergeben; deshalb speichert dieser Aufruf keine `achievement_participants` aus der Liste. Der Sammelmodus nimmt nur `wettbewerb`, Sportart und Datum aus der ersten Zeile für den gemeinsamen Datensatz. Es gibt keine Auswahl bestehender zentraler Ergebnis-IDs und keine Kennzeichnung, ob die redaktionelle Auswahl vollständig ist. Der alte Workspace-Vorbeleg nutzt LocalStorage-Daten, nicht den zentralen Wettbewerbsdatensatz.
- **Gewünschtes Verhalten:** Ausgewählte Ergebnisse werden explizit als Auswahl erkennbar dargestellt; Bericht darf nicht als vollständige Veranstaltungsbilanz ausgegeben werden, wenn nur ein Teil ausgewählt ist.
- **Betroffene Dateien/Funktionen:** `features/submissions/event-summary.js` – `vbLadeAusWorkspace`, `renderVeranstaltungsBilanzForm`, `vbEinreichen`; `features/submissions/bulk-submission.js` – `sammelEinreichenBilanz`; `features/output/sports-story-output.js` – Auswahl mehrerer Event-Ergebnisse.
- **Vorhandene wiederverwendbare Funktion:** Ergebnis-ID-basierte Auswahl und Vorschau der Sports-Story-Ausgabe; zentrale Veranstaltungsergebnisliste.
- **Konkrete Korrekturempfehlung:** Berichtsauswahl an kanonische Ergebnis-IDs und bestehenden Veranstaltungskontext anbinden; Auswahlumfang in Vorschau und redaktioneller Bezeichnung sichtbar halten. Keine implizite Vollständigkeitsbehauptung aus Freitextzeilen erzeugen.
- **Regressionrisiko:** Nicht ausgewählte Ergebnisse dürfen weder still ergänzt noch als ausgewählt ausgegeben werden; alte LocalStorage-Bilanzen nicht als zentrale Veranstaltung behandeln.
- **Nachweis:** `features/submissions/event-summary.js:14, 44, 162`; `features/submissions/bulk-submission.js:409`; `backend.js:394-416, 654-693`; `features/output/sports-story-output.js:97, 1065`.
- **Browsergeprüft:** NEIN

### CORE-001A-008

- **ID:** CORE-001A-008
- **Priorität:** P2 – Erfolgreiches Speichern verliert den Workspace-Rücksprungkontext.
- **Aufwand:** S
- **Bereich:** Navigation / Kontextübernahme / Veranstaltung und Meldung
- **Betroffener Workflow:** Workspace → Ergebnis erfassen/Meldung erstellen → Speichern → ursprüngliche Veranstaltung.
- **Einstiegspunkt:** Workspace-Seitenaktion mit `returnToCompetitionWorkspace: true`.
- **Tatsächliches Verhalten:** Formular-Kopf bietet einen Workspace-Rücksprung. Ergebnis speichern navigiert jedoch ohne Bedingung zu `dashboard`; Meldungsspeichern wechselt zu Meldungsdetail oder Meine Meldungen. `navigateTo` löscht `competitionId`, wenn der nächste Aufruf es nicht mitgibt. Somit gehen Ergebnis-/Meldungs-ID, Ursprung und Workspace-Kontext nach erfolgreichem Speichern verloren.
- **Gewünschtes Verhalten:** Nach Speichern zum Ausgangskontext zurückkehren oder eine klare Folgeaktion mit erhaltenem Veranstaltungskontext anbieten; Fehler/Abbrechen bleiben im Formular.
- **Betroffene Dateien/Funktionen:** `features/events/workspace.js` – `competitionWorkspaceOpen`, `competitionWorkspaceReturn`; `features/results/results.js` – `speichereZentralesErgebnis`; `features/submissions/persistence.js` – `speichereErfolg`, `speichereTeamerfolg`; `app.js` – `navigateTo`.
- **Vorhandene wiederverwendbare Funktion:** `competitionWorkspaceContextSet`/`competitionWorkspaceReturn`; Rückkehrflag wird beim Workspace-Einstieg bereits übergeben.
- **Konkrete Korrekturempfehlung:** Den vorhandenen Rückkehrkontext bei erfolgreichen Speicherpfaden berücksichtigen und IDs nicht aus dem Formularzustand erraten. Für Profile/Ergebnis-Dialoge denselben expliziten Ursprungstyp verwenden.
- **Regressionrisiko:** Direkter Einstieg ohne Workspace darf nicht auf eine möglicherweise nicht gesetzte Veranstaltung zurückspringen.
- **Nachweis:** `features/events/workspace.js:3329, 3372, 3495`; `features/results/results.js:144, 1799`; `features/submissions/persistence.js:114, 199`; `app.js:515-534`.
- **Browsergeprüft:** NEIN

### CORE-001A-009

- **ID:** CORE-001A-009
- **Priorität:** P2 – Workspace-Aktionssichtbarkeit ist nicht konsistent mit den Rollenregeln der Navigation.
- **Aufwand:** S
- **Bereich:** Rollen und Berechtigungen / Veranstaltungs-Workspace
- **Betroffener Workflow:** Verschiedene Rollen → Veranstaltung öffnen → zentrale Aktionen.
- **Einstiegspunkt:** Veranstaltungs-Workspace mit Teilnehmenden-, Start-, Ergebnis-, Import-, Meldungs- und Ausgabeaktionen.
- **Tatsächliches Verhalten:** Die normale Navigation und `Auth.canDo` enthalten Rollenlisten; die Workspace-Aktionsbuttons werden in `competitionWorkspaceDashboardHtml` ohne Rollenfilter gerendert. Serverseitige Begrenzungen sind für Import und Ergebnisbild-Medien teilweise sichtbar; Create-RPC für manuelle Ergebnisse ist nicht als Migration eingecheckt. Es wurde kein Rollenbrowserlauf ausgeführt.
- **Gewünschtes Verhalten:** Rollenabhängige Einstiegspunkte dürfen variieren, aber sichtbare Aktionen müssen zu den tatsächlich erlaubten Aktionen passen; Server-RLS/RPC bleibt maßgebliche Sicherheitsgrenze.
- **Betroffene Dateien/Funktionen:** `features/events/workspace.js` – `competitionWorkspaceDashboardHtml`, `competitionWorkspaceOpen`; `backend.js` – `Auth.canDo`; relevante Ergebnisimport-/Medienmigrationen.
- **Vorhandene wiederverwendbare Funktion:** Rollenmetadaten der Navigation und `Auth.canDo`; serverseitige RLS/RPC-Regeln.
- **Konkrete Korrekturempfehlung:** Für jede Workspace-Aktion erlaubte Rollen und serverseitigen Endpunkt dokumentieren; danach UI-Visibility an diese vorhandenen Regeln angleichen. Keine zusätzlichen Berechtigungen vergeben.
- **Regressionrisiko:** UI-Verbergen ersetzt keine Serverprüfung; vorhandene Redaktions- und Datenschutzzuständigkeiten dürfen nicht erweitert werden.
- **Nachweis:** `features/events/workspace.js:2625-2810`; `backend.js:192-205`; `supabase/migrations/20261213210000_sport_import_002_universal_results.sql:104-146`; `supabase/migrations/20261210081500_competition_result_media.sql:93-175`.
- **Browsergeprüft:** NEIN

### Nicht als Befund gewertet

- Keine bestätigte parallele Ergebnis-Datenbank: manuelle Erfassung und Import schreiben laut Frontend in dieselben zentralen Ergebnistabellen. Die manuelle RPC-Implementierung ist jedoch in den geprüften Migrationen nicht enthalten und daher nicht serverseitig auditierbar.
- Keine bestätigte automatische Namenszuordnung in der zentralen Importlogik: vorhandene Importoberfläche/Migration verlangt explizite Profilzuordnung bzw. Bestätigung für kontextübergreifende Identitäten.
- Keine bestätigte P0-Berechtigungs- oder Veröffentlichungslücke: Ergebnisbild-RLS und Ausgabe-Personenprüfung sind im Quelltext vorhanden. Die fehlende bildbezogene Rechteprüfung ist als P1-Prüf-/Konsolidierungsbedarf dokumentiert, nicht als nachgewiesene Veröffentlichung.
- PODIUM und Sports Story werden nicht pauschal als Duplikate gewertet; sie stellen unterschiedliche Auswahl- und Ausgabevarianten dar und führen Ergebnis-IDs weiter.

## H) CORE-001B – empfohlene Umsetzungspakete

1. **Ergebnisbild-Rechte und gemeinsame Uploadpersistenz** — Befund 006. Gemeinsame Ergebnisbild-Persistenz für bestehende Ergebnis- und Broadcast-Einstiege verwenden; Pflichtfelder/Freigabe serverseitig mit Rollenregeln abgleichen. **Akzeptanz:** beide Einstiege speichern mit derselben `result_id`; gleiche Größen-/Typ-/Rechtevalidierung; Foto ohne erforderliche Rechteinformation wird in keiner Ausgabe als automatisch freigegeben gewählt; keine Änderung an `achievement_media`.
2. **Profil → zentrale Ergebniserfassung** — Befund 001. Einstieg im Profil auf dieselbe Ergebniserfassung routen und `athlete_profile_id` explizit vorbelegen. **Akzeptanz:** kein Namensmatching; nach Speichern erscheint die ID-verknüpfte Leistung in Profil und Veranstaltung; Schnell-Meldung bleibt als getrennte redaktionelle Meldung verfügbar; Rücksprung zum Profil.
3. **Zentrale Ergebnisverwaltung** — Befund 004. Bestehende manuelle/importierte Resultate über eine gemeinsame Liste/Editoroberfläche erreichbar machen; vor Update-Routing vorhandene RPC-/RLS-Implementierung verifizieren. **Akzeptanz:** Anzeige und Bearbeitung verwenden dieselbe kanonische `result_id`; Import-Provenienz und Teilnehmer-IDs bleiben erhalten; kein separater Importeditor für nachträgliche Änderungen.
4. **Starts: gesperrte Pfade und Ergebnisübergang** — Befund 005. Sicherheitsgrund der deaktivierten Neuanlage/des Imports zuerst klären; genehmigten atomaren Pfad wiederverwenden und vom Start zur zentralen Erfassung führen. **Akzeptanz:** Start-ID und Veranstaltung bleiben explizit; Disziplin und Beteiligte werden aus dem Start vorbelegt; bestehender Versionskonfliktschutz bleibt; kein stilles Matching.
5. **Sammelmeldung und Veranstaltungsbericht** — Befunde 002 und 007. Fachliche Trennung zwischen mehreren einzelnen Meldungen, echter Sammelmeldung und ausgewähltem Veranstaltungsbericht festlegen; vorhandene Ergebnis-ID-Auswahl wiederverwenden. **Akzeptanz:** Auswahl, Hinzufügen/Entfernen und Reihenfolge sind sichtbar; Gruppe/Report unterscheidet ausgewählte Ergebnisse von vollständiger Bilanz; Vorschau entspricht genau der gespeicherten Auswahl; Teilfehler entfernen nur erfolgreich gespeicherte Zeilen.
6. **Kontext und Rücknavigation** — Befund 008, abhängig von den konkreten Einstiegen in Paket 2/5. Bestehenden Rückkehrkontext bei Erfolg/Abbruch/Fehler konsistent anwenden. **Akzeptanz:** Workspace → Ergebnis/Meldung → Speichern kehrt zur ursprünglichen Veranstaltung zurück; Profil → Ergebnis → Speichern kehrt zum Profil zurück; direkter Einstieg ohne Ursprungskontext fällt nicht auf einen fremden Kontext zurück.
7. **Rollenanzeige im Workspace** — Befund 009. Sichtbarkeit mit vorhandenen `Auth.canDo`-/Serverregeln abgleichen. **Akzeptanz:** jede sichtbare Aktion ist serverseitig autorisiert; nicht erlaubte Aktionen sind verständlich verborgen/deaktiviert; keine neue Rolle oder Schreibberechtigung.
8. **Sammelraster-Teilfehler** — Befund 003 kann unabhängig vorgezogen werden. **Akzeptanz:** bei gemischten Erfolgen/Fehlern werden nur erfolgreich gespeicherte Zeilen entfernt; Fehlermeldung bleibt der tatsächlichen Zeilen-ID zugeordnet.

## Browser- und Teststatus

- **Browsergeprüft:** nein – keine der Nutzerworkflows wurde in einer laufenden Browser-/Staginginstanz ausgeführt; nur Quelltext und vorhandene E2E-Tests wurden untersucht.
- **Vorhandene E2E-Abdeckung:** `tests/e2e/workspace-auth.spec.mjs` beschreibt synthetische Staging-Workflows für Workspace, Teilnehmende, Starts, Ergebniserfassung, Meldung und Broadcast; es setzt Staging-Gates voraus. `tests/e2e/result-import-browser.spec.mjs` enthält synthetische RPC-Stubs für Importauswahl, ID-Zuordnung und Ergebnisbilder.
- **Nicht ausgeführt:** E2E, Ergebnisimporttests und vollständige Testsuiten. Der Checkout enthält keine installierte Playwright-Abhängigkeit; eine Stagingkonfiguration wurde nicht eingerichtet.
- **Nicht geprüft:** reale Rollen-/RLS-Ausführung, tatsächliche serverseitige Implementation der manuellen Ergebnis-Create-RPC, Ergebnisbearbeitung in der Datenbank, Live-Publikation sowie Upload und Bildrechte mit realen Medien.

## Abschluss / Scopebestätigung

- Keine Produktionscodeänderungen.
- Keine Datenbankänderungen oder Migrationen.
- Keine RLS-Änderungen.
- Keine Ergebnisdatenänderungen.
- Kein Merge nach `main`.
