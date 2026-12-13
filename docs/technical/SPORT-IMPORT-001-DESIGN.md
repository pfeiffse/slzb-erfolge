# SPORT-IMPORT-001 – Sportartenübergreifender Ergebnisimport und Ausgaben

**Status:** Konzept / keine Umsetzung freigegeben  
**Stand:** 2026-12-13

## Ziel und Grenzen

Ein sportartenneutrales Ergebnis wird einmal importiert, geprüft und einer Veranstaltung sowie Athletinnen/Athleten oder Teams zugeordnet. Poster, Veranstaltungsbilanz, Social-Ausgabe, Broadcast und Meldung greifen anschließend auf dieselbe sportliche Tatsache zu. Ausgabe-spezifische Texte, Bilder und Layouts bleiben redaktionelle Ergänzungen; sie dürfen Ergebniswerte nicht erneut erfassen oder eine zweite Ergebnisquelle bilden.

Dieses Dokument ist ein Daten- und UX-Konzept. Es ändert weder Tabellen noch Code oder Produktionsdaten und genehmigt keine Migration. Die vorhandenen Tabellen und Renderer sind Ausgangslage, nicht automatisch die vorgeschlagene Zielstruktur.

## Ausgangslage und Annahmen

- `competition_results` hält bereits Veranstaltung, Typ (`individual`, `relay`, `team`, `match`, `ranking`, `summary`), Datum, Sportart/Disziplin, Platzierung, Medaille, numerischen und textuellen Ergebniswert, Status sowie Quell-ID und `source_data`. `competition_result_participants` ordnet Profile mit Rolle, Position und Reservekennzeichen zu. `competition_entries` und `competition_entry_participants` modellieren Meldungen/Starts separat.
- Der Ergebnisimport in `slzb-v3/features/events/result-import.js` analysiert LENEX/XML, zeigt Einzel- und Staffelresultate, gleicht LENEX-Athleten mit Profilen ab und importiert Ergebnis samt Beteiligten über `import_competition_results_with_participants`. Die Formaterkennung nennt weitere Endungen, aber daraus folgt keine Unterstützung entsprechender Ergebnisparser.
- `slzb-v3/features/events/start-import.js` deckt einen anderen Schritt ab: Starts/Entries, darunter SpeedskatingNews und generischen Text. Ein Startimport ist kein Ergebnisimport.
- `achievements` ist die redaktionelle Meldung, nicht das führende sportliche Ergebnisobjekt. Eine Meldung kann über `result_id` auf ein `competition_results`-Ergebnis verweisen. Es gibt bereits Ergebnis-/Meldungsrenderer und getrennte Poster-, Social- und Broadcast-Oberflächen.
- Die D-Cup-Referenz im Repository ist die Eisschnelllauf-Veranstaltung „1. Deutschland-Cup“ im Terminbestand. Ein D-Cup-Ergebnisprotokoll bzw. Beispieldatensatz ist dort nicht enthalten. Die D-Cup-Fälle unten sind darum fachliche Testfälle und keine Behauptung über konkrete Resultate.

**Folgerung:** Nicht eine neue universelle Ergebnistabelle erfinden. `competition_results` ist der natürliche bestehende Anker; Lücken sind vor allem standardisierte Semantik, sichere Identitätszuordnung, Import-Provenienz/Idempotenz und ein gemeinsamer Ausgabevertrag. Zielmodell-Erweiterungen sind erst nach Schemaabgleich und separater Freigabe zu planen.

## 1. Kanonisches Ergebnis-Datenmodell

Ein kanonisches Ergebnis besteht fachlich aus drei getrennten Teilen:

| Teil | Inhalt | Zuordnung im Bestand / Konzept |
|---|---|---|
| Veranstaltungskontext | Veranstaltung, Ort, Zeitraum, Sportart, ggf. Saison | `competitions` referenziert; importierte Veranstaltung nicht stillschweigend neu anlegen |
| Ergebnisfakt | Ergebnisfamilie, Disziplin/Ereignis, Runde, Datum, Rang, Mess-/Punktwert, Status | eine kanonische `competition_results`-Identität; keine Kopie pro Ausgabe |
| Beteiligte und Herkunft | Athlet/Team/Staffel, Rollen und Reihenfolge, Quelle und Originaldaten | `competition_result_participants` plus unveränderliche Import-Provenienz / Rohdaten |

**Kanonische Felder und Regeln**

- Identität: interne stabile Ergebnis-ID; Veranstaltungs-ID; optional `entry_id`; `result_type` und `discipline`/Ereignis; Runde oder Lauf/Heat, falls geliefert.
- Ergebnis: Platzierung als positive Ganzzahl oder `null`; Rohwert als quellgetreuer Text (z. B. Zeit `1:23,45`, Weite `6,12 m`, Tore `3:2`); optional normalisierter Zahlenwert plus Einheit und Wertart. Rohwert bleibt erhalten, auch wenn Normalisierung nicht möglich ist. Rang, Messwert, Punkte und Medaille sind verschiedene Dinge.
- Status: sportliche Wertung bzw. Nichtwertung getrennt von Veröffentlichungsfreigabe. DNS, DNF, DSQ, zurückgezogen, vorläufig und bestätigt bleiben darstellbar, auch ohne Platz oder Messwert. Quellstatus und interner Freigabestatus sind nicht dasselbe.
- Beteiligte: null oder mehrere Profile, je mit Rolle, Position/Reihenfolge und Reserve-Markierung. Einzelresultate verwenden dieselbe Beteiligtenrelation wie Staffel-/Teamresultate; das bisherige Einzel-Profilfeld kann für Rückwärtskompatibilität mitlaufen. Ein Team ist fachlich eine Beteiligten-/Teamidentität und nicht der Name eines Einzelathleten.
- Herkunft: Quellsystem/Format, Quelldatensatz-ID, Quellveranstaltungs-/Ereignis-ID, Importbatch, Importzeitpunkt, Mapping-Version und Originaldatensatz. `source_data` bewahrt quellenspezifische Details; daraus werden keine sportartspezifischen Spalten für jedes Attribut abgeleitet.
- Mehrteilige Leistungen: Zwischenzeiten, Runden, Einzelabschnitte, Geräte-/Teilwertungen und Mehrkampf-Teilergebnisse werden als geordnete Komponenten mit Wert, Einheit, Status und optionaler Person gespeichert. Das Gesamtergebnis bleibt ein eigenes Ergebnisobjekt; Komponenten ersetzen es nicht.
- Ergebniswert und Redaktion bleiben getrennt: Artikeltext, Headline, Bildauswahl und Freigabe leben bei Meldung/Ausgabe. Ein Rendern darf weder Ergebnisstatus noch Rohdaten verändern.

**Eisschnelllauf-D-Cup-Beispiel:** Jede Strecke/jeder Lauf ist ein einzelnes Ergebnis pro startender Person. Disziplin (z. B. Distanz), Lauf/Runde, Zeit, Rang, Disqualifikations-/Nichtstarterstatus und gegebenenfalls Rundenzeiten bleiben getrennt. Die Mehrkampf-/Cup-Gesamtwertung ist ein separates `ranking`/Gesamtergebnis mit nachvollziehbaren Teilresultaten, nicht ein überschreibender „bestes Ergebnis“-Wert. Staffel-/Teamresultate haben eine Ergebnisidentität und geordnete Profile. Ein für alle Ausgaben wiederverwendbarer Import muss diese Struktur vollständig speichern, bevor eine Ausgabe erstellt wird.

## 2. Ergebnisfamilien

Familien beschreiben Auswertungs- und Darstellungsregeln, nicht neue Tabellen je Sportart:

| Familie | Beispiele | Primäre Kennzahlen / Besonderheiten |
|---|---|---|
| Zeit / Geschwindigkeit | Eisschnelllauf, Schwimmen, Lauf | Zeit als formatierter Rohwert, optional normalisierte Dauer; Rang und Zwischenzeiten separat |
| Messweite / Höhe / Distanz | Leichtathletik, Sprung, Wurf | Dezimalwert plus Einheit; Versuchsergebnisse optional geordnet |
| Punkte / Wertung | Turnen, Mehrkampf, Kampfrichterwertung | Gesamtpunkte und Teilwertungen; Dezimalstellen/Skala quellengetreu |
| Platzierung / Rangliste | Cup, Meisterschaft, Saisonwertung | Rang, Kategorie/Gruppe und zugrundeliegende Wertung; nicht auf Einzelmesswert reduzieren |
| Match / direkter Vergleich | Spielsport, Duell | Gegner/Teams, Ergebnis je Seite/Periode, Sieger/Unentschieden; eigener Spielstatus |
| Team / Staffel / Paar | Staffel, Mannschaft, Doppel | ein gemeinsames Resultat mit geordneten Personen, Rollen und ggf. Teamnamen |
| Mehrkampf / zusammengesetzt | Cup-Gesamtwertung, Mehrkampf | Gesamtergebnis plus referenzierte Einzelresultate/Komponenten und deren Ordnung |
| Teilnahme / kein gültiges Resultat | DNS, DNF, DSQ, abgebrochen | Ergebnisstatus ohne erzwungenen Zahlenwert/Rang; Ausschlussgrund und Quelle erhalten |

Ein Importprofil wählt zunächst eine Familie und mappt dann konkrete Spalten/Quellfelder auf die Kernfelder sowie optionale Komponenten. Neue Sportarten sollen durch Mapping und Darstellungskonfiguration ergänzt werden können, nicht durch duplizierte Ergebnis- oder Ausgabeabläufe.

## 3. Universelles Import-Mapping

**Ablauf im Workspace**

1. Nutzer öffnet die Veranstaltung und wählt Datei, URL/API-Quelle oder gespeichertes Importprofil. Format wird anhand Inhalt und Nutzerbestätigung erkannt, nicht nur anhand Dateiendung.
2. Parser liest lokal/isoliert, zeigt Datei, Quelle, erkannte Veranstaltung, Zeitspanne, Sportart, Zeilenanzahl und Parserwarnungen. Vor dem Schreiben bleiben Originalzeilen unverändert.
3. System schlägt ein versioniertes Mapping vor: Quellspalten → Veranstaltung, Disziplin, Runde, Identität, Ergebniswert/-einheit, Rang, Status, Teilnehmende, Komponenten, externe IDs. Fehlende erforderliche Felder oder mehrdeutige Einheiten stoppen den Import, statt Werte zu erraten.
4. Nutzer bestätigt die Zielveranstaltung, Ergebnisfamilie, Feldzuordnung und Einheiten. Der Import zeigt Vorschau mit Zählung für gültig, unbekannt, Konflikt, Duplikat und nicht zugeordnete Profile/Teams. Ausgeschlossene Zeilen sind begründet und einzeln prüfbar.
5. Nutzer löst Personen-/Teamzuordnungen und Konflikte, kann Zeilen abwählen, dann Import explizit bestätigen. Ergebnis und Beziehungen werden atomar gespeichert; Fehler werden je Zeile/Bündel sichtbar, nie als Erfolg kaschiert.
6. Importabschluss zeigt neu, unverändert/dupliziert, aktualisiert, übersprungen und fehlgeschlagen inklusive Link zum Batch und den Ergebnissen. Ein Import kann sicher erneut ausgeführt werden.

**Mapping-Vertrag**

- Pflicht: Veranstaltung oder bestätigte Zuordnung, Ergebnisfamilie, Disziplin/Ereignis, mindestens eine identifizierbare Beteiligung oder explizit team-/veranstaltungsbezogener Datensatz sowie ein Ergebniswert oder ein aussagekräftiger Status.
- Optionale Werte werden als `null` abgebildet; leere Zeichenketten gelten nicht als Zahlen. Locale-Dezimaltrennzeichen, Zeitnotation, Zeitzone/Datum und Einheiten werden explizit interpretiert und originalgetreu protokolliert.
- Importprofile sind pro Quellformat/-anbieter und Version wiederverwendbar. Nutzer können einmalig gemappte Header später bestätigen; unbekannte/neue Header erfordern Vorschau und Bestätigung.
- Adapter normalisieren Formate in denselben kanonischen Vertrag. LENEX bleibt ein Adapter; generisches CSV/Text, SpeedskatingNews-Ergebnisse und weitere Formate kommen stufenweise hinzu. Der vorhandene SpeedskatingNews-Startimport wird nicht als Ergebnisparser umetikettiert.
- Datenschutz: nur erforderliche Quelldaten speichern; Geburtsdatum/Lizenznummer/weitere personenbezogene Quellattribute nicht ohne Zweck/Policy persistieren. Rohdatenzugriff und Export sind rollen- und Aufbewahrungsregeln unterworfen.

## 4. Athleten- und Teamabgleich

**Reihenfolge der Zuordnung**

1. eindeutige bekannte externe ID innerhalb ihres Quellsystems (z. B. LENEX-Athleten-ID, Lizenz-ID),
2. bestätigte Alias-/Quell-ID-Zuordnung am Profil,
3. normalisierter Name zusammen mit Sportart, Geburtsjahr oder weiterer zulässiger Kontext,
4. unscharfe Namensähnlichkeit nur als Vorschlag, niemals als stiller Identitätsentscheid.

Namensnormalisierung vereinheitlicht Unicode, Groß-/Kleinschreibung, Leerzeichen und bekannte Schreibvarianten; sie löscht keine Umlaute oder Namensteile aus gespeicherten Werten. Name allein genügt nicht zur automatischen Zuordnung. Externe IDs sind im jeweiligen Quell-Namespace eindeutig, nicht global.

**UX und Schutz vor falscher Zuordnung**

- Trefferzustände: eindeutig, Vorschlag, mehrdeutig, kein Treffer. Nur eindeutig bestätigte Zuordnungen gehen ohne Eingriff weiter; mehrdeutige Fälle bleiben ungebunden und blockieren Veröffentlichung für betroffene Zeile.
- Vergleichszeile zeigt Quellname, Quelle-ID, erlaubten Kontext (z. B. Altersklasse/Geburtsjahr) und Kandidatenprofile. Trainer/Administration können zuordnen, ablehnen oder „nicht SLZB-Profil“ festhalten.
- Zuordnungsentscheidung darf Profilstammdaten nicht überschreiben. Bestätigte Quell-ID/Alias-Zuordnung wird nur mit Berechtigung und sichtbarer Bestätigung am Profil gespeichert; Korrekturen bleiben nachvollziehbar.
- Teamabgleich nutzt externe Team-ID, Sportart und normalisierten Teamnamen. Vereins-/Schulname ist kein Personenersatz. Im MVP kann ein Team als Resultatname mit geordneten Mitgliedern abgebildet werden; persistente Teamstammdaten sind Post-MVP.
- Ein Profil kann in derselben Veranstaltung mehrere Resultate haben (z. B. mehrere D-Cup-Distanzen). Das ist kein Duplikat, wenn Ereignis/Runde verschieden ist.

## 5. Duplikat- und Idempotenzkonzept

- Primärer Schlüssel: `(competition_id, source_system, source_event_id, source_result_id)` bzw. stabiler Quelldatensatzschlüssel. Die Quelle-ID ist innerhalb ihres Namespaces zu interpretieren.
- Fehlt eine stabile ID, bildet ein deterministischer Fingerprint aus Veranstaltung, Disziplin/Ereignis, Runde, Beteiligten-Quell-IDs, Datum und normalisiertem Resultatwert den Wiedererkennungsschlüssel. Rang/Name allein sind ungeeignet; der Algorithmus und seine Version werden protokolliert.
- Gleicher Schlüssel + gleiche kanonische Nutzdaten = unveränderte Dublette: keine neue Ergebnis-ID, keine doppelten Teilnehmer, keine zweite Meldung; Batch zählt sie als unverändert.
- Gleicher Schlüssel + geänderte Nutzdaten = Quellkorrektur. Änderungen zeigen vorher/nachher und Quelle/Zeit; veröffentlichte oder bestätigte Datensätze werden nicht still überschrieben. Berechtigte Nutzer entscheiden „Korrektur übernehmen“ oder „Konflikt behalten“. Vorheriger Stand bleibt auditierbar.
- Fehlende Quell-ID + gleicher Fingerprint ist ein vorsichtiger Dublettenhinweis und braucht Vorschau/Bestätigung. Abweichender Status oder Teilnehmer kann eine legitime Korrektur sein, kein automatisches zweites Resultat.
- Ergebnis und Teilnehmerrelationen werden transaktional und idempotent upserted; eindeutige DB-Constraints/Transaktionssperren sind in einer späteren technischen Lösung zu prüfen. Batch-Wiederholung nach Timeout liefert dasselbe Resultat und eine nachvollziehbare Mengenbilanz.
- Ein Import löscht keine Ergebnisse, wenn eine Zeile in der nächsten Quelldatei fehlt. Löschung/Zurückziehung ist ein expliziter, freigabepflichtiger Vorgang.

## 6. Ausgabe-Definitionen

Jede Ausgabe ist eine gespeicherte, versionierte **Definition**, die eine gemeinsame Ergebnisprojektion referenziert. Fachlich denkbare Felder: `output_type`, Name, Zielveranstaltung oder Ergebnis-IDs, Filter, Sortierung, Gruppierung, anzuzeigende Kennzahlen, Renderer/Format, Layout- und Textvorlage, Datenschutz-/Freigaberegel, Besitzer, Version und zuletzt gerenderter Stand. Das ist ein logisches Konzept, keine bestehende Tabelle oder Migrationsanweisung.

| Ausgabe | Datenbindung / Verhalten |
|---|---|
| Disziplinposter | Ergebnisfamilie/Disziplin, Rangliste und relevante Werte; mehrere Personen und Statusfälle darstellen |
| Personenposter | ausgewählte Profile und deren Ergebnisbeziehungen über Veranstaltung/Zeitraum; kein manuelles Abschreiben |
| Veranstaltungsbilanz | alle freigegebenen Resultate nach Disziplin/Familie gruppiert; Gesamt- und Beteiligtenzahlen aus derselben Auswahl ableiten |
| Social-Ausgabe | Auswahl + redaktioneller Titel/Kurztext/Bild/Crop; Zahlen und Namen aus Ergebnisprojektion |
| Broadcast | live/aktuelle Auswahl mit Sortierung, Status und automatischer Aktualisierung; keine getrennte Ergebnispflege |
| Meldung | redaktioneller Datensatz mit `result_id`-Bezug; Titel/Text/Medien ergänzen die Sporttatsache, kopieren sie nicht als zweite Quelle |

Renderer erhalten ein einheitliches View-Model mit Veranstaltung, Ergebnisfamilie, Disziplin, Wert/Rang/Status, Teilnehmenden mit Rolle/Reihenfolge und Freigabe. Bestehende Poster-/Broadcast-/Meldungsrenderer werden über Adapter darauf angebunden und schrittweise weitergenutzt. Kein Renderer soll eigenständig aus rohen Importdaten parsen.

UX-Grundsatz: Nach bestätigtem Import führt „Ausgaben erstellen“ zu einer Auswahl bereits importierter Resultate und passenden Ausgabevorlagen. Es gibt kein erneutes Formular für Wettkampf, Athlet, Platz, Zeit oder Medaille. Redaktionsfelder bleiben klar als neue kommunikative Inhalte gekennzeichnet.

## 7. Migrationspfad aus bestehenden Ergebnissen

Nur konzeptionell; keine Migration in diesem Task.

1. **Inventar/Baseline:** Produktionsschema und tatsächliche Nutzung von `competition_results`, `competition_result_participants`, `achievements.result_id`, `competition_entries`, Profil-IDs, Renderer und RLS getrennt verifizieren. Schema- und Inhaltsmigration benötigen eigene Freigabe.
2. **Read-Adapter zuerst:** vorhandene Ergebnisse ohne Änderung in kanonisches View-Model projizieren. Bestehende UUIDs bleiben stabil. `result_text` bleibt die Darstellung, `result_value`/`result_unit` optionale normalisierte Werte; `source_data` bleibt unverändert erhalten.
3. **Qualitätsbericht:** fehlende Veranstaltung, unmappbare Familien, widersprüchliche Einheiten, Profil-/Teamzuordnung, Status und Dubletten erkennen. Keine automatische Löschung, Zusammenführung oder Annahme aus Namen allein.
4. **Meldungen verbinden:** vorhandene `achievements.result_id`-Beziehungen erhalten. Für noch nicht verknüpfte Meldungen nur sichere explizite Matches vorschlagen (gleiche Veranstaltung, Beteiligte, Datum, Disziplin/Wert); übrige Fälle redaktionell prüfen. Meldungen bleiben eigenständige redaktionelle Records.
5. **Ausgaben schrittweise umstellen:** zunächst einen Poster- und einen Broadcast-/Bilanzpfad auf dieselbe Projektion umstellen, dann weitere Renderer. Alte Eingabe-/Ausgabepfade erst nach Parität und Backout-Plan ablösen.
6. **Import-Provenienz ergänzen:** Importbatch, Mapping-Version und stabile Schlüssel zunächst parallel erfassen. Bestehende manuelle Ergebnisse erhalten Herkunft „manuell/unbekannt“, statt fiktive Quelle/ID zu bekommen.
7. **Rückwärtskompatibilität und Rollout:** Alt- und Neuleser über begrenzte Pilotveranstaltung vergleichen; Differenzen sichtbar machen, Berechtigung/Datenschutz prüfen, Rollback ermöglichen. Erst danach weitere Sportarten/Bestände umstellen.

## 8. MVP-Scope

- Ein gemeinsamer kanonischer Importvertrag, Mapping-Vorschau und bestätigter Import in eine gewählte bestehende Veranstaltung.
- LENEX als erster konkreter Ergebnisadapter; CSV mit frei zuordenbaren Spalten als generischer zweiter Eingang, sofern Testmaterial vorhanden ist. Keine Behauptung, dass Formaterkennung bereits Parsing-Unterstützung bedeutet.
- Familien: Zeit/Speed, Messwert, Punkte/Rang und Staffel/Team; Status DNS/DNF/DSQ ohne Messwert. Mehrkampf-Gesamtrang und Teilresultate als getrennte Objekte mit einfachen Komponenten.
- Abgleich von Profilen über bekannte Quell-ID/Lizenz und manuell bestätigten Namensvorschlägen; Mehrdeutiges bleibt ungebunden. Teamname und geordnete Beteiligte ohne neue Team-Stammdatentabelle.
- Importbatch mit Quellreferenz, Parser-/Mapping-Version, Ergebniszähler, wiederholbarem Schlüssel und kontrollierter Korrekturvorschau. Rohdaten soweit zweckmäßig und datenschutzkonform sichern.
- Vorhandene Ergebnisidentität und `result_id`-Meldungsbezug nutzen; ein gemeinsames lesendes View-Model/Adapter für mindestens Disziplinposter, Personenposter, Bilanz, Social, Broadcast und Meldung. Die sechs Pfade beziehen Ergebniswerte aus genau derselben persistenten Ergebnis-ID.
- UX: Importieren → prüfen → zuordnen → bestätigen → Ausgaben wählen. Manuelle redaktionelle Ergänzungen bleiben erlaubt und verändern nicht die kanonischen Sportdaten.

## 9. Post-MVP-Scope

- Weitere offizielle Adapter/Protokolle (z. B. DSV-/SpeedskatingNews-Ergebnisquellen, APIs, PDF/OCR), automatische Schemaerkennung und gepflegte Sportverbandsprofile.
- Persistente Team-/Vereinsidentitäten, komplexe Teilnehmerrollen, Teamwechsel, Staffelersatz und Teamresultate mit mehrstufiger Besetzung.
- Beliebige Teilwertungen, Runden-/Versuchs-/Segmentdaten, Mehrkampfregeln, Saison-/Cup-Gesamtwertungen und sportartspezifische Tie-Break-Regeln.
- Revisionshistorie/Quellkorrekturen mit Freigabeworkflow und Vergleich ganzer Importversionen; Benachrichtigung verbundener Ausgaben bei Korrektur.
- Konfigurierbare Output-Definitionsoberfläche, Layoutversionierung, Zeitplanung, Live-Scores/Broadcast-Streams und Aktualisierungsstrategien.
- Bulk-Matching mit kontrollierter Aliaspflege, Admin-Tools zur Auflösung von Kollisionen und messbare Match-Konfidenz ohne automatische Übernahme unsicherer Treffer.
- Historischer Datenabgleich/Massenmigration nur nach Datenqualitätsbericht, Datenschutzprüfung, Freigabe und getesteter Rücksicherung.

## 10. Konkrete Akzeptanztests

1. **D-Cup, mehrere Läufe:** Importiere synthetische Eisschnelllaufdaten mit einer Athletin in zwei Distanzen, je Lauf Zeit/Rang sowie einer DNS-Zeile. Es entstehen zwei getrennte Resultate plus ein Resultat ohne erzwungenen Messwert; Personenprofil zeigt beide Zeiten, Disziplinposter/Bilanz unterscheiden Distanz und Status.
2. **Staffelzuordnung:** Ein LENEX-artiger Staffeldatensatz speichert ein gemeinsames Ergebnis und geordnete Athletenrollen. Wiederholte Athletenrelationen sind nicht doppelt; Reihenfolge und Reserve werden in der Vorschau und Ausgabe erhalten.
3. **Wertfamilien:** CSV-Testdatensätze für Messwert mit Einheit und Punktewertung mit Dezimalstellen behalten Rohtext, normalisierten Wert und Einheit auseinander; kein Wert wird fälschlich als Platz interpretiert.
4. **Abgleich:** Externe ID trifft genau ein Profil → eindeutig; gleiche Namen mit unterschiedlichem zulässigem Kontext → mehrdeutig und nicht automatisch verknüpft; bestätigte manuelle Zuordnung bleibt bei erneutem Import erhalten, Profilstammdaten werden nicht überschrieben.
5. **Mappingfehler:** unbekannter Header, ungültige Zahl/Einheit und fehlende Identität werden in der Vorschau mit Zeilenreferenz angezeigt und nicht still verworfen oder als Erfolg gespeichert.
6. **Idempotenz:** denselben Batch zweimal importieren → identische Ergebnis-IDs und Teilnehmerzahlen, zweiter Lauf als unverändert/Duplikat gezählt. Gleiche Quell-ID mit geänderter Zeit erzeugt einen sichtbaren Korrekturkonflikt statt stiller Überschreibung.
7. **Ausgaben ohne Dateneingabe:** Ein bestätigtes Importresultat wird über Ergebnis-ID jeweils für Disziplinposter, Personenposter, Veranstaltungsbilanz, Social, Broadcast und eine Meldung ausgewählt. Alle zeigen denselben Wert/Rang/Status und Beteiligte; es muss kein Ergebnisfeld erneut eingegeben werden. Änderungen an Ausgabe-Headline/Text ändern das Ergebnis nicht.
8. **Meldungslink:** bestehende verknüpfte Meldung bleibt über `result_id` mit dem Ergebnis verbunden; redaktioneller Text/Medien bleiben unverändert, wenn Ergebnisprojektion gerendert wird. Eine unverknüpfte Meldung wird nicht allein anhand ähnlichen Titels automatisch zusammengeführt.
9. **Korrektur/Status:** DNF/DSQ bleibt sichtbarer Status ohne Zahlenwert; vorläufiges Resultat wird nicht als veröffentlicht dargestellt. Korrektur aktualisiert erst nach expliziter Bestätigung, während vorheriger Stand nachvollziehbar bleibt.
10. **Importabbruch und Berechtigung:** Fehler während Speichern hinterlässt keine teilweise persistierten Teilnehmer/Ergebnisse; Wiederholung ist sicher. Nutzer ohne Schreibberechtigung kann analysieren/vorschauen, aber nicht importieren oder freigeben.
11. **Datenschutz:** optionale persönliche Quelldaten erscheinen nur bei erforderlichem Zweck in der Vorschau; Export/Renderer erhalten keine nicht benötigten Lizenz- oder Geburtsdaten.
12. **Renderer-Parität:** dieselbe Ergebnisprojektion liefert für alle sechs Ausgaben gleiche kanonische Kennzahlen. Nicht unterstützte Familien-/Komponentenlayouts zeigen einen erklärten Fallback/Blocker, nie eine leere oder erfundene Wertung.

## Abhängigkeiten und Entscheidungspunkte für eine spätere Umsetzung

Vor Implementierung sind tatsächliches Produktionsschema, RLS/Schreibpfade, Import-RPC-Verhalten, erlaubte Quellformate und Datenschutzzweck für Identifikatoren zu verifizieren. Zusätzlich ist zu entscheiden, ob ein CSV-Adapter im MVP eingeplant wird und welche konkreten D-Cup-Ergebnisdateien als Testfixture bereitgestellt werden. Diese Punkte ändern nichts an der Produktregel: ein Ergebnisdatensatz wird nur einmal erfasst und ist die gemeinsame Quelle aller Ausgaben.