# SPORT-IMPORT-002 – universeller Ergebnisimport (MVP)

## Umfang

Der Workspace einer Veranstaltung bietet einen universellen Ergebnisimport für
CSV, TSV, aus Tabellen kopierte Daten und XLSX. Der Browser analysiert Dateien
lokal, schlägt Feldzuordnungen vor und zeigt Fehler, Beteiligte sowie eine
serverseitige Konflikt-/Dublettenvorschau. Es wird nichts geschrieben, bevor
der angemeldete Benutzer die Vorschau bestätigt.

Der Import speichert kanonische Zeilen in `competition_results` und die
Beteiligten atomar in `competition_result_participants`. DNS, DNF, DSQ, WDR,
ABORTED und PROVISIONAL sind sportliche Ergebnisstatus in der Importprovenienz;
der davon getrennte Veröffentlichungsstatus bleibt `vorlaeufig`. Ergebnis-
und Profilstammdaten werden nicht überschrieben oder durch den Import verändert.
Namenszuordnungen zu aktiven Profilen müssen manuell bestätigt werden.
Entry-ID und Kategorie/Gruppe werden als begrenzte Provenienzwerte mitgeführt;
die Entry-ID ist in diesem MVP kein Fremdschlüssel auf eine Startmeldung.
Quellklassifikation/Geschlechtskategorie bleibt von Kategorie und sportlichem
Ergebnisstatus getrennt. Auszeichnungen werden strukturiert als PB, SB, NR,
NJR, SR, CR oder OTHER mit optionalem freien Label gespeichert und in der
kanonischen Projektion zurückgegeben.

Die verfügbaren Ergebnisfamilien sind Zeit/Geschwindigkeit, Messwert,
Punkte/Wertung, Rangliste, Match, Team/Staffel, Mehrkampf und Teilnahme. Ein
Einzelergebnis verlangt genau ein Profil; Teams und Staffeln können mehrere
geordnete Beteiligte einschließlich Reservekennzeichen enthalten.

## Idempotenz und Konflikte

Quellnamespace und stabile Quell-Ergebnis-ID bilden den Wiederholungsschlüssel.
Zusammengesetzte Ereignis-/Ergebnis-IDs verwenden eine versionierte, verlustfreie
JSON-Tupel-Kodierung statt mehrdeutiger Trennzeichen. Wenn eine Quelle keine
Ergebnis-ID liefert, erzeugt der Browser einen SHA-256-Fingerabdruck der
kanonischen Daten einschließlich Quellpersonen-IDs und normalisierter
Quellnamen. Ein gleicher Schlüssel mit gleichen Daten wird als unverändert
erkannt; gleiche Schlüssel mit abweichenden Daten werden als Konflikt gemeldet
und niemals überschrieben.

Die Matching-Reihenfolge ist bekannte externe Profil-ID, bestätigte
Quell-ID/-Alias, exakter Name, Name plus zulässiger Kontext und zuletzt ein
fuzzy Vorschlag; fuzzy Treffer werden nie automatisch verknüpft. Schema-aware
Metadaten lesen vorhandene `external_ids`, `name_aliases`, `birth_year` und
`club` nur über bestehende, autorisierte Profil-Lesepfade. Bestätigte
Quellidentitäten werden mit Namespace, externer Beteiligten-ID bzw.
normalisiertem Quellnamen, Kontext und Profilverknüpfung in einer separaten
Import-Provenienztabelle gespeichert. Diese Tabelle ist für Clientrollen nicht
direkt lesbar oder beschreibbar; ein rollenprüfender Lookup gibt ausschließlich
aktive Profil-IDs für die angefragten Identitäten zurück. Mehrdeutige
Crosswalk-Treffer bleiben mehrdeutig und müssen manuell geklärt werden. Es
werden keine Profilstammdaten verändert. Die Produktionsmetadaten bestätigen
die optionalen Profilspalten; das Replay-Schema kann sie auslassen und wird
schema-aware behandelt.

Manuelle Profilzuordnungen gelten innerhalb eines Import-Batches für dieselbe
Quellidentität: zuerst exakt `Namespace + externe Beteiligten-ID`, andernfalls
Namespace, normalisierter Quellname und derselbe Kategorie-/Klassifikations-/
Sportkontext. Ein exakter Profilname oder Alias hebt diese Kontextgrenze nicht
automatisch auf. Die UI bietet dafür eine zusätzliche, standardmäßig deaktivierte
Bestätigung, mit der der Trainer die angezeigten Vorkommen desselben Quellnamens
über mehrere Kontexte ausdrücklich als eine Person verbinden kann. Bei
widersprüchlichen Serververknüpfungen bleibt diese Verbindung gesperrt.
Wiederholt sich ein Name ohne externe ID in mehreren Positionen derselben
Staffel/Teamzeile, erhält jede Position eine eigene manuelle Zuordnung; solche
Namensprovenienz wird nicht als bestätigter Alias wiederverwendet.
Mehrfachzuordnung desselben Profils in einer Ergebniszeile blockiert weiterhin
den Import.
Widersprüchliche serverbestätigte Profilkandidaten blockieren die Zuordnung;
ein einzelner bestätigter Crosswalk- oder exakter externer Profil-ID-Treffer wird
wiederverwendet und als bestätigte Importprovenienz gespeichert. Eine manuelle
Korrektur ersetzt die Zuordnung für alle Vorkommen derselben bestätigten Batch-Identität.
Explizit abgewählte Zeilen bleiben bei solchen Korrekturen abgewählt.

Die Identity-Wrapper-RPC prüft kanonische Identitätsfelder vor dem Aufruf der
bestehenden Ergebnis-RPC und weist Überlängen zurück, statt sie stillschweigend
abzuschneiden. Bei erneutem Quellschlüssel führen abweichende bestätigte
Beteiligtenidentitäten ebenfalls zu einem Konflikt. Quellnamespaces sind exakt
auf kleingeschriebene ASCII-IDs aus `a-z`, `0-9`, `_` und `-` mit maximal
50 Zeichen begrenzt; UI und RPC lehnen andere Werte ab, statt sie zu ersetzen
oder abzuschneiden. `generic_csv` ist nur für generierte Fingerabdrücke ohne
externe IDs zulässig. Externe Ergebnis-, Ereignis- und Beteiligten-IDs
verlangen einen spezifischen Namespace aus der Quelldatei; die UI weist leere
oder generische Werte zeilenweise zurück und die RPC erzwingt dieselbe Grenze.
Die externe Ergebnis-ID bleibt separat in der Importprovenienz erhalten. Jede
importierte Zeile muss eine eindeutige positive Zeilennummer haben. Bestätigte
externe IDs und Alias-/Kontextschlüssel werden
vor jeglicher Importpersistenz in stabil sortierter Reihenfolge transaktional
gesperrt; konkurrierende widersprüchliche Zuordnungen rollen vollständig zurück.

Die RPC `import_competition_results_batch` prüft Anmeldung, aktiven Benutzer,
Rolle, aktive Beteiligtenprofile, Eingabegrenzen und Werte serverseitig erneut.
Transaktions-Advisory-Locks und ein partieller Unique-Index schützen auch
gleichzeitige Importe. Die neue Batch-Audit-Tabelle hat eine restriktive
SELECT-RLS-Policy; bestehende RLS-Policies werden nicht verändert.

Die Workspace-Integration beschränkt sich auf Import und Ergebnisverwaltung.
Das kanonische View-Model ist eine lesende Projektion; dieser MVP fügt keine
Meldungs-, Broadcast- oder sonstigen Ausgabe-Workflows hinzu und kopiert
Ergebnisfakten nicht in ausgabespezifische Editierfelder.
Die Importansicht zeigt eine kompakte Bereitschafts-/Problemeübersicht; die
vollständige Spaltenzuordnung ist standardmäßig eingeklappt und öffnet sich
automatisch, wenn erforderliche Zuordnungen fehlen oder kollidieren. Datei und
Tabellen-Paste verwenden dieselbe lokale Analyse- und Vorschau-Pipeline.

## Technische Grenzen des MVP

- XLSX wird im Browser über die vorhandenen Tabellenhilfen gelesen. Es wird
  höchstens das erste Tabellenblatt importiert; `.xls` wird abgewiesen.
- Dateien und Tabellen-Paste sind auf 15 MB und maximal 1.000 Datenzeilen
  beschränkt.
- Profilnamen werden nicht automatisch abgeglichen. Der Import zeigt nur aktive
  Profile, die über die bestehende Datenbank-Policy lesbar sind.
- Profil-/Quell-ID und bestätigtes Alias-Matching nutzen die genannten
  optionalen Metadaten und die separate, geschützte Import-Provenienz.
  Mehrdeutigkeiten blockieren die automatische Zuordnung; fuzzy Treffer bleiben
  Vorschläge.
- Der Import ist bewusst kein sportartspezifischer Parser. Zeitwerte bleiben als
  Rohtext erhalten; ein normalisierter Zahlenwert wird nur übernommen, wenn die
  Spalte einen eindeutigen Zahlenwert enthält.
- Das lesende View-Model gibt kanonische Ergebniswerte und Beteiligte mit
  derselben Ergebnis-ID aus. Es ist kein Renderer oder Meldungsgenerator.
- Fingerabdrücke ohne externe Quell-ID sind bei inhaltlich veränderten Zeilen
  neue Schlüssel. Wenn die Quelle verlässliche IDs bietet, sollten diese
  zugeordnet werden, damit geänderte Datensätze als Konflikt statt als neuer
  Datensatz erkannt werden.
- Die synthetische D-Cup-Fixture weist explizit den Quellnamespace
  `dcup-fixture` aus und prüft 500 m, 1500 m und 3000 m Einzelresultate,
  Mixed Relay Junioren A/B mit zwei Beteiligten, DNS, unbekannte Person, exakte
  Quelldublette und eine korrigierte Quelle mit unveränderter Quell-ID. Sie
  enthält keine realen Personen- oder Wettkampfdaten.
- Der Importdialog wird zusätzlich mit Chromium über einen lokalen, isolierten
  E2E-Test ausgeführt. Die Regressionstests decken gültige ausgewählte Zeilen
  neben ungültigen Zeilen, Auswahl nach manueller Profilbestätigung sowie eine
  wählbare Kopfzeile nach einer Titelzeile mit unbekannten Spaltennamen ab.

## Lokale Prüfung

Aus dem Repository-Root ausführen:

```sh
npm run test:result-import
npm run test:lenex-matcher
node --check slzb-v3/features/events/result-import-universal.js
node --check slzb-v3/features/events/competition-result-view-model.js
node --check slzb-v3/features/events/workspace.js
node --check slzb-v3/features/events/competition-management.js
node --check slzb-v3/backend.js
git diff --check
npm run test:e2e:result-import
```

Die Verhaltenstests treiben den Importer in einem Browser-kompatiblen
JavaScript-Kontext und decken Mapping, manuelle Namenszuordnung, Matchingstatus,
Auswahl/Preview, Quellwiederholung, Konflikt und einen atomaren simulierten
RPC-Fehler ab; ein Browserfall prüft zudem, dass externe IDs ohne expliziten
Quellnamespace keine Vorschau auslösen. Der PostgreSQL-16-Test verwendet die echte Identity-Wrapper- und
Lookup-RPC sowie die echte Persistenz. Er prüft bestätigte externe ID und
Quellalias, mehrdeutige IDs, abweichende Identitätsprovenienz und Zurückweisung
überlanger Auszeichnungslabels/Quellklassifikationen. Er muss gegen eine
**isolierte, netzwerklose Testdatenbank** laufen, auf der die aktuellen beiden
SPORT-IMPORT-002-Migrationen und das vorhandene Replay-Schema bereits installiert
sind:

```sh
SPORT_IMPORT_TEST_CONTAINER=<isolierter-postgres-16-container> \
  npm run test:result-import:postgres
```

Der separate LENEX-Regressionstest prüft den unveränderten Matcher mit
Bestandsprofilfeldern, LENEX-ID- und Alias-/Geburtsjahr-Treffern und weist nach,
dass der bestehende Pfad keine neue RPC benötigt.

Der Runner verweigert den Test, wenn der Docker-Container nicht läuft, nicht
PostgreSQL 16 verwendet oder nicht `NetworkMode=none` hat. Der SQL-Test prüft
Dry-Run inklusive `NULL`-Ablehnung, JSON-Komponenten, Insert, unveränderte
Wiederholung, Konflikt, doppelte Schlüssel/Zeilennummern, generische Namespaces
mit externen IDs, ungültige Namespaces und atomaren Rollback. Zusätzlich hält ein PostgreSQL-Session eine
bestätigte Quell-ID-Sperre, während eine zweite echte Session denselben
Quellschlüssel für ein anderes Profil importiert. Der Test beobachtet deren
Advisory-Lock-Wartezustand, löst die erste Transaktion, erwartet den Konflikt
und prüft, dass nur das erste Ergebnis persistiert wurde. Der SQL-Verhaltenstest
läuft innerhalb einer Transaktion und rollt seine Testdaten sowie den eigens
erzeugten Fehlertrigger zurück; die separate Konkurrenzfixture wird im Runner
explizit bereinigt. Die Migration wird vom Runner nicht angewendet.
Diese Prüfung darf nicht gegen Staging oder Produktion ausgeführt werden.

Die Repository-Prüfung `scripts/dev/verify.ps1` ist zusätzlich auf einer
Windows-/PowerShell-Umgebung auszuführen.

## Staging-Retest (noch nicht ausgeführt)

Beide Migrationen wurden nur auf einer frischen, netzwerkisolierten lokalen
PostgreSQL-16-Testdatenbank mit Replay-Schema angewendet. Sie wurden **nicht**
auf Staging oder Produktion angewendet; dort wurden keine Daten geschrieben.
Vor einem Staging-Retest muss
die Datei
`supabase/migrations/20261213210000_sport_import_002_universal_results.sql`
und `supabase/migrations/20261213223000_sport_import_002_participant_identity.sql`
gemäß dem normalen menschlichen Migrationsfreigabeprozess geprüft und
angewendet werden. Vorher anhand des tatsächlichen Staging-Schemas insbesondere
Spaltentypen, Tabellen-/Rollennamen, vorhandene Quellschlüssel-Duplikate,
Trigger/Fremdschlüssel und die bestehenden `competition_results`-Policies
prüfen. Die Migration kann beim Erzeugen des Unique-Indexes abbrechen, falls im
Staging bereits gleichschlüssige SPORT-IMPORT-002-Zeilen existieren.

Nach Freigabe und Anwendung:

1. Mit einem aktiven Konto je zulässiger Rolle den Workspace einer
   **synthetischen** Veranstaltung öffnen; unberechtigte und inaktive Konten
   müssen beim RPC abgewiesen werden.
2. `tests/fixtures/sport-import-d-cup.tsv` laden. Die Profilzuordnungen für die
   synthetischen Testnamen manuell bestätigen und prüfen: Junioren B über
   500 m, weitere Distanzen, DNS ohne Wert und Mixed Relay mit zwei Beteiligten
   und Auszeichnung NJR. Die unbekannte Person bleibt unzugeordnet und wird
   abgewählt.
3. Die Servervorschau muss neue Zeilen melden und noch keine Änderungen
   schreiben. Abbrechen; Datenbankzustand und Ergebnis-/Beteiligtenzahlen
   müssen unverändert sein.
4. Import bestätigen. Für jedes neue Ergebnis müssen Ergebnis und Beteiligte
   vorhanden sein; der Veröffentlichungsstatus muss vorläufig sein. DNS muss im
   Importstatus erscheinen und darf nicht als Veröffentlichungsstatus
   gespeichert sein.
5. Dieselbe Datei erneut prüfen und importieren: identische Schlüssel/Daten
   müssen unverändert sein. Eine kontrollierte Änderung mit identischer
   externer Quell-ID muss als Konflikt erscheinen und den existierenden
   Datensatz unverändert lassen. Die identische doppelte Quellzeile muss als
   Dublette erkennbar sein und darf nur einmal gespeichert werden; abweichende
   Daten mit derselben Quell-ID müssen einen Konflikt anzeigen.
6. Einen Aufruf mit nicht aktiver Rolle, inaktivem Profil, ungültigem Status,
   übergroßer Komponentenliste und unbekannter Zielveranstaltung
   serverseitig testen. Alle ungültigen Batch-Schreibversuche müssen atomar
   zurückrollen.
7. Browser-Konsole und Netzwerkaufrufe prüfen; insbesondere dürfen beim
   Einlesen keine Profiländerungen und keine RPC-Aufrufe vor der Vorschau
   erfolgen. Nach Abschluss synthetische Staging-Daten nach dem lokalen
   Staging-Prozess bereinigen.

Ein Staging-Ergebnis oder eine erfolgreiche Migration wird erst nach einem
separaten autorisierten Retest dokumentiert.
