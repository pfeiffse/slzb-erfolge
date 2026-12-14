# OUTPUT-005A – Sports Story Discovery

Stand: `origin/main` **24718dc** („Add multiformat podium broadcast outputs“).
Dies ist eine Architektur- und Datenanalyse, keine Implementierung. Untersucht
wurden Repository-Schema, Anwendung und Tests; es wurden keine Live-Daten,
Vollständigkeitsquoten oder Produktionskonfigurationen abgefragt. Fünf
unabhängige Perspektiven: Daten/Domäne, Redaktion, Output/UX, Architektur und
Datenintegrität. Aus vorhandenem Schema folgt weder, dass Felder befüllt sind,
noch dass die Daten fachlich vollständig oder veröffentlicht werden dürfen.

## 1. Tatsächliche Datenbasis

| Quelle | Tatsächliche Struktur und Bedeutung | Grenze |
|---|---|---|
| [`competitions`](../../supabase/migrations/20261130154835_remote_schema.sql#L444) | Veranstaltung mit ID, Name, Veranstalter, Ort, Zeitraum, Ebene und Sportart. | Ein Name ist keine eindeutige ID; Meisterschaft ist keine nachgewiesene eigene Hierarchie. |
| [`competition_participants`, `competition_entries`, `competition_entry_participants`](../../supabase/migrations/20261201090000_workspace_schema_replay.sql#L5) | Teilnehmerliste und separate Starts mit Wettbewerb, optional Profil, Disziplin, Runde, Startzeit/-nummer, Typ und Status; zusätzliche Beteiligte mit Rollen/Positionen. | Teilnehmer, Meldung, tatsächlicher Start und Ergebnis sind verschiedene Mengen. Eine Teilnehmerliste belegt keine tatsächlich absolvierten Starts. |
| [`competition_results`, `competition_result_participants`](../../supabase/migrations/20261201090000_workspace_schema_replay.sql#L165) | Ergebnis mit optionaler Veranstaltungs- und Startreferenz, Typ, Disziplin/Runde, Platz, Medaille, Text-/Zahlenwert, Status, Quelle und mehreren Beteiligten. | Ein Ergebnis kann die Veranstaltungsreferenz verlieren und nur einen Namen als Snapshot behalten. Keine Zuordnung allein per Name. Einzel- und Teamergebnis sind unterschiedlich zu zählen. |
| [Universalimport](../../slzb-v3/features/events/result-import-universal.js#L1397), [RPC und Quellschlüssel](../../supabase/migrations/20261213210000_sport_import_002_universal_results.sql#L22) | Ausgewählte Zielveranstaltung, Quellidentität, validierte Zeilen und Beteiligte; Vorschau/Commit und Duplikatschutz für bestimmte stabile Import-Quellschlüssel. | Auswahl, erfolgreiche Vorschau und Import beweisen **keine** vollständige offizielle Ergebnisliste. Verschiedene Quellen/IDs können dasselbe Resultat enthalten. |
| [`athleten_profile`](../../supabase/migrations/20261130154835_remote_schema.sql#L397), [Profilansicht](../../slzb-v3/features/athletes/profiles.js#L174) | Profil-ID, Namen, Sportart, Klasse/Kader und Bild-/Storagefelder; Profilansicht liest Ergebnisse und Beteiligte. | Namensgleichheit ist keine Identität; IDs und tatsächliche Beteiligung verwenden. Profilfoto ist nicht automatisch kanalbezogen freigegeben. |
| [Ergebnis-View-Model](../../slzb-v3/features/events/competition-result-view-model.js#L49), [Import-Auszeichnungen](../../slzb-v3/features/events/result-import-universal.js#L198) | Anzeige von Ergebniswerten/Beteiligten; sportlicher Status und strukturierte Quell-Labels wie PB, SB, NR, NJR, SR, CR, OTHER. | Verarbeitungsstatus (`vorlaeufig`, `bestaetigt` usw.) ist nicht DNS/DNF/DSQ. Quell-Label ist keine unabhängig bestätigte Bestleistung oder Rekordanerkennung. Keine Qualifikations- oder Titelprüfung belegt. |
| [`achievements`, Beteiligte und Medien](../../supabase/migrations/20261130154835_remote_schema.sql#L264), [Ergebnismedien](../../supabase/migrations/20261210081500_competition_result_media.sql#L3) | Separates redaktionelles Meldungsmodell mit Titel, Disziplin, Resultat, Status und optionaler Veranstaltung; eigener Medienpfad neben Ergebnismedien. | Meldungen sind keine vollständige Ergebnisliste; eine Meldung kann mehrere Resultate beschreiben. Meldungsanzahl ist keine Ergebnisanzahl. |
| [Sammelmeldung](../../slzb-v3/features/submissions/event-summary.js#L155), [Chronik](../../slzb-v3/features/chronicle/chronicle.js#L94), [Highlights](../../slzb-v3/features/output/highlights.js#L354) | Sammelmeldung enthält mehrere Personen/Resultate; Chronik filtert freigegebene, veröffentlichte und archivierte Meldungen, zählt Meldungs-Medaillen. Monats-Highlights wählen höchstens zehn passende Meldungen. | Die Medaille der Sammelmeldung kann die beste Platzierung repräsentieren; Chronikzählungen sind **kein** Medaillenspiegel oder vollständiges Event-Aggregat. Highlights sind kein belegtes sportliches Ranking. |
| [PODIUM](../../slzb-v3/features/output/podium-output.js#L5), [Broadcast Studio](../../slzb-v3/features/output/broadcast-studio.js#L3984), [Posterentwürfe](../../slzb-v3/features/output/poster-editor.js#L184) | Podium-Output mit fünf Formaten, Studio-Einstieg und eigenen Vorschau-/Exportpfaden; davon getrennter Posterentwurfsspeicher. | Keine allgemeine Story-/Formatplattform und kein belegter einheitlicher kanalübergreifender Freigabe- oder Publikationsworkflow. |

Ein allgemeines `teams`-Modell existiert, aber die untersuchten Start- und
Ergebnisdefinitionen belegen keine stabile Team-FK dorthin. Rollen, Positionen
und Reserve müssen bei Teambeteiligungen erhalten bleiben. Eine Person in einem
Teamresultat ist nicht automatisch eine für sie einzeln zu zählende Medaille.
Für sportliche Tatsachen sind Ergebnisse die Grundlage; `achievements` liefern
redaktionellen Kontext, nicht den Vollständigkeitsnachweis.

## 2. Aggregationsebenen und Perspektiven

1. **Ein Ergebnis:** eine Ergebnis-ID, vorhandene Beteiligte und Quellfakten.
2. **Person × Veranstaltung:** eindeutige Profil-ID über direkte und
   Beteiligtenbeziehung; mehrere Ergebnis-IDs derselben `competition_id`.
3. **Team × Veranstaltung:** nur mit belastbarer Teamidentität, Besetzung und
   Wertungsregeln; sonst ausgewähltes Teamresultat statt Team-Gesamtbilanz.
4. **Mehrere Personen × Veranstaltung:** explizite Auswahl von Ergebnissen;
   Beteiligte pro Ergebnis erhalten, nicht aus Namen deduplizieren.
5. **SLZB × Veranstaltung/Meisterschaft:** klar definierter offizieller
   Event-Scope und SLZB-Zugehörigkeit; vollständige Gesamtaussagen nur mit
   unten beschriebenem Gate.
6. **Mehrere Veranstaltungen/Saison/Zeitraum:** aktuell keine belastbare
   Vollständigkeit, historische Identität, Saison-/Wertungsdefinition oder
   Meisterschaftshierarchie belegt. Nur kuratierte Auswahl empfehlen, keine
   automatische Gesamtbilanz.

**Athletenperspektive** fragt nach belegten Ergebnissen einer Profil-ID; ein
`AthleteEventRecapStory` bewahrt diese Identität und weist Mannschaftsresultate
separat aus. **Eventperspektive** gruppiert Ergebnis-IDs und Beteiligte im
definierten Veranstaltungs-/SLZB-Scope; ein `EventRecapStory` darf Teamresultate
nicht je Person vervielfachen. Beide benutzen dieselben kanonischen Resultate,
aber unterschiedliche Projektionen, Zählregeln und Vollständigkeitsnachweise.

## 3. Safety und Completeness

- **A – SAFE AUTOMATIC:** ausschließlich bereits kanonisch zugeordnete, in
  der Quelle belegte Einzel-Fakten oder ausdrücklich als Auswahl bezeichnete
  Fakten ohne Vollständigkeitsbehauptung; Identität, Status, Korrekturen und
  kanalbezogene Datenschutzprüfung müssen bestanden sein. A bedeutet
  **automatische Entwurfserstellung, nicht Freigabe oder Veröffentlichung**.
- **B – SAFE WITH COMPLETENESS GATE:** Gesamt- oder Vergleichsaussage nur bei
  nachgewiesener Vollständigkeit des genau bezeichneten Scopes und passenden
  sportfachlichen Regeln. Fehlt der Nachweis, blockieren oder ausdrücklich
  begrenzte Auswahl ohne Total-/Superlativbehauptung anzeigen.
- **C – REQUIRES EDITORIAL CONFIRMATION:** Bedeutung, Auswahl, offizielle
  Auszeichnung oder unsicherer Sachverhalt benötigt überprüfbare Quelle und
  redaktionelle Bestätigung; Bestätigung ersetzt kein fehlendes B-Gate.
- **D – NOT SAFE TO INFER:** Aussage nicht aus vorhandenen Daten ableiten.
  Allenfalls ein gesondert offiziell belegter, bestätigter Fakt kann als C
  dargestellt werden; nicht durch bloßes Umbenennen automatisch erzeugen.

Klassen beziehen sich auf die **stärkste Aussage des genannten Storytyps**.
Einzelne ausgewählte Fakten einer B-/C-Story können als A-Auswahl darstellbar
sein, ohne die B-/C-Aussage zu rechtfertigen. Veröffentlichung bleibt immer
ein expliziter redaktioneller Schritt nach bestehenden Berechtigungs- und
Datenschutzregeln. Der heutige direkte Export ist nicht als allgemeines
Freigabesystem zu verstehen.

### Notwendige Gates für vollständige Bilanzen

Ein belastbares Gate ist derzeit im Code nicht nachgewiesen. Vor einer
Gesamtaussage müssen mindestens alle folgenden Nachweise vorliegen:

1. **Scope:** stabile Veranstaltungs-ID(s), Zeitraum, Meisterschaft,
   Kategorien/Disziplinen/Runden, Einzel/Team und SLZB-Definition explizit;
   keine automatische Gleichsetzung ähnlich benannter Veranstaltungen.
2. **Quelle und Abdeckung:** verbindliche offizielle Start-/Ergebnisquelle,
   Importversion und Stichtag; Abgleich gegen vollständige offizielle Listen
   für genau diesen Scope, inklusive ausgeschlossener/unzugeordneter Zeilen
   und weiterer relevanter Quellen. Ein Importerfolg oder eine leere
   Fehlerliste genügt nicht.
3. **Identität und Deduplizierung:** eindeutige Profile, Team-/Verbands- und
   SLZB-Zugehörigkeit zum relevanten Zeitpunkt; stabile Ergebnis-/Start-IDs,
   Cross-Source-Duplikate geklärt, Vorlauf/Finale als unterschiedliche Runden
   und korrigierte/ersetzte Datensätze nicht doppelt gezählt.
4. **Fachstatus und Wertung:** offizielle, aktuelle Ergebnisse und
   Korrekturen; DNS/DNF/DSQ getrennt behandeln, keine Medaille/Platzierung
   allein aus widersprüchlichem Datensatz erzeugen. Regeln für Gleichstände,
   Kategorien, Platz- und Medaillenvergabe, Team/Staffel und Reserven müssen
   zur jeweiligen Sportart und Meisterschaft belegt sein.
5. **Kennzahl-spezifisch:** Teilnehmende = eindeutig bestätigte Personen im
   definierten Scope; Starts = nachgewiesene tatsächliche Starts nach
   Fachregel, nicht Teilnehmer, Einträge oder Resultate; Ergebnisse =
   eindeutige gültige Ergebnisdatensätze; Medaillen = offiziell vergebene
   Auszeichnungen nach expliziter Zähleinheit (Teamereignis vs. Person),
   keinesfalls pauschal Rang 1–3. Für Tabellen auch alle Vergleichsgruppen,
   Regeln und vollständige Resultate nachweisen.
6. **Freigabe:** jede Veröffentlichung nach geltenden Kanal-, Personen- und
   Fotorechten sowie menschlicher redaktioneller Entscheidung; Gate-Nachweis
   mit Stichtag und Herkunft muss prüfbar sein. Wie ein solcher Nachweis
   künftig gespeichert wird, ist offen; im heutigen Stand nicht behaupten.

Es darf insbesondere keine automatische Veröffentlichung von unvollständigen
SLZB-/Team-/Athleten-Gesamtbilanzen, Gesamtzahlen, Medaillenspiegeln,
Vergleichen oder Superlativen erfolgen. „Erfolgreichster Athlet“, „beste
Leistung“, Titel, Rekord, persönliche/Saisonbestleistung und Qualifikation
werden nicht aus zufällig vorhandenen Resultaten, Rang oder Freitext geraten.
Auch die Aussage „3 Medaillen“ braucht eindeutige, offiziell belegte
Auszeichnungen und geklärte Teamzählung; „insgesamt 3“ zusätzlich das
Vollständigkeitsgate. Eine unvollständige Auswahl darf nur als solche benannt
werden und darf keine Vollständigkeit suggerieren.

## 4. Story-Taxonomie, Formatmatrix und Priorität

Eine Story ist fachlicher Inhalt, nicht das Format. Tabelle: **S** = Split
8:9, **F** = Full 16:9, **R** = Reel/Story 9:16, **So** = Social 4:5,
**A3** = Druck quer, **W** = Website/Chronik; ✓ sinnvoll, △ nur gekürzt,
sequenziert oder redaktionell ausgewählt, – nicht empfohlen. Eignung ist ein
Zielvorschlag, keine Behauptung vorhandener Implementierung. **M** = bewegte
Sequenz möglich, **St** = statisch; reduzierte Bewegung immer berücksichtigen.
Dichte: niedrig / mittel / hoch. Priorität bewertet Nutzen **und** Machbarkeit,
nicht eine Erlaubnis zur Veröffentlichung.

| Storytyp | Zweck; Ebene; benötigte Daten | Klasse | S | F | R | So | A3 | W | Bewegung / Dichte | Prio |
|---|---|---|---|---|---|---|---|---|---|---|---|
| SINGLE RESULT | Ein belegtes Ergebnis; L1; ID, Kontext, Person/Team, Wert/Status | A | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig | P0 |
| PODIUM | Plätze 1–3 eines Wettbewerbs; L1/4; drei eindeutige kompatible Resultate | A | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, mittel | P0 |
| ATHLETE MULTI-RESULT | Ausgewählte Ergebnisse einer Person; L2; Profil-ID, Event-ID, Ergebnis-IDs | A | ✓ | ✓ | △ | △ | ✓ | ✓ | M/St, mittel | P0 |
| ATHLETE EVENT RECAP | Vollständige Person-Event-Bilanz; L2; alle Resultate, Identität, Scope und Nachweis | B | △ | ✓ | △ | △ | ✓ | ✓ | M/St, mittel–hoch | P0 |
| ATHLETE CHAMPIONSHIP RECAP | Vollständige Meisterschaftsbilanz einer Person; L2/6; zusätzlich Meisterschaftszuordnung | B | △ | ✓ | △ | △ | ✓ | ✓ | M/St, mittel–hoch | P1 |
| TEAM RESULT | Ein Team-/Staffelresultat; L1/3; Ergebnis-ID, Teilnehmer/Rollen, Status | A | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig–mittel | P1 |
| TEAM EVENT RECAP | Gesamte Team-Event-Bilanz; L3; stabile Teamidentität, Ergebnis- und Wertungsumfang | B | △ | ✓ | △ | △ | ✓ | ✓ | M/St, hoch | P2 |
| MULTI-ATHLETE HIGHLIGHTS | Redaktionell gewählte belegte Ergebnisse; L4; Ergebnis-IDs und Auswahlbegründung | C | △ | ✓ | ✓ | ✓ | △ | ✓ | M/St, mittel | P1 |
| EVENT RESULTS BOARD | Als Auswahl gekennzeichnete Ergebnisliste; L4/5; Event-ID und Ergebnis-IDs | A | △ | ✓ | △ | △ | ✓ | ✓ | M/St, hoch | P1 |
| CHAMPIONSHIP RECAP | Vollständige Meisterschaftsbilanz; L5/6; Meisterschafts-Scope, Resultate und Gates | B | △ | ✓ | △ | △ | ✓ | ✓ | M/St, hoch | P2 |
| SLZB EVENT RECAP | Gesamter SLZB-Auftritt; L5; Zugehörigkeit, Ergebnisse, Teamregeln und Gates | B | △ | ✓ | △ | △ | ✓ | ✓ | M/St, hoch | P1 |
| MEDAL SUMMARY | Offizielle Gesamtmedaillen nach Zähleinheit; L2/3/5; Auszeichnungen, Scope, Gate | B | △ | ✓ | △ | ✓ | ✓ | ✓ | M/St, mittel | P1 |
| MEDAL TABLE | Vollständiger Vergleich aller relevanten Gruppen; L5/6; offizielle Teilnehmer-/Medaillendaten und Regeln | B | – | △ | – | △ | ✓ | ✓ | St, hoch | P3 |
| TITLE / CHAMPION | Offiziell bestätigter Titel; L1/2/3; Titelquelle, Kategorie, Identität | C | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig | P1 |
| RECORD | Offiziell bestätigter Rekord; L1; Quelle, Rekordart, Geltungsbereich | C | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig | P2 |
| PERSONAL BEST | Bestätigte persönliche Bestleistung; L1/2; Profil, Fachdisziplin, offizieller Nachweis | C | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig | P2 |
| SEASON BEST | Bestätigte Saisonbestleistung; L1/2; Saison, Profil, fachlicher Nachweis | C | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig | P2 |
| QUALIFICATION | Bestätigte Qualifikation; L1/2/3; Ziel, Regel, offizielle Bestätigung | C | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig | P2 |
| FINAL / MILESTONE | Belegter Finaleinzug bzw. redaktionell bestätigter Meilenstein; L1/2; Runde/Quelle | C | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, niedrig | P2 |
| MULTIPLE TITLES | Mehrere offiziell bestätigte Titel; L2/3/5; Titelquellen, Deduplizierung | C | △ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, mittel | P2 |
| MULTIPLE MEDALS | Mehrere belegte offizielle Medaillen; L2/3/5; Auszeichnungen und Zähleinheit | C | △ | ✓ | ✓ | ✓ | ✓ | ✓ | M/St, mittel | P1 |
| EVENT HERO STORY | Redaktionell gewählter Ereignisschwerpunkt; L1–5; belegte Fakten, Kontext und Auswahl | C | ✓ | ✓ | ✓ | ✓ | △ | ✓ | M/St, niedrig–mittel | P2 |
| SELECTED EVENT RESULTS | Explizit ausgewählter Ausschnitt, ohne Gesamtanspruch; L4/5; Event- und Ergebnis-IDs | A | △ | ✓ | △ | △ | ✓ | ✓ | M/St, mittel–hoch | P0 |
| SEASON / PERIOD RECAP | Saison-/Zeitraum-Gesamtbilanz; L6; vollständige Scopes, historische Identitäten, Fachregeln | B | – | △ | △ | △ | ✓ | ✓ | M/St, hoch | P3 |
| SUPERLATIVE / RANKED HERO | „Erfolgreichste“, „beste Leistung“; L2–6; fachübergreifende Vergleichsregeln fehlen | D | – | – | – | – | – | – | nicht automatisch | P3 |

Bei MULTIPLE MEDALS sind einzelne ausdrücklich ausgewählte, offiziell belegte
Medaillen als begrenzte A-Auswahl darstellbar; „insgesamt“ ist B. Analog sind
belegte Finalrunden als A-Fakt darstellbar, während die Bedeutung
„Meilenstein“ C ist. `PODIUM` A betrifft nur das derzeit unterstützte explizit
ausgewählte, gültige 1–3-Set; es ist **keine** pauschale Behauptung, dass alle
offiziellen Podest-/Medaillenfälle inklusive Gleichständen erfasst sind.
Medaillenspiegel nur bei B-Gate; eine aus den vorhandenen SLZB-Meldungen
geratene Vergleichstabelle ist D.

## 5. Detail: Athlete Event Recap

Das Zielbild „2× Gold, 1× Silber; 100 m, 200 m, 4×100 m; optional Foto“ ist
nur eine Gesamtbilanz, wenn die Gates für Person, Event, Quelle, Medaillen und
Teamwertung erfüllt sind. Für 005B stattdessen **„Ausgewählte Ergebnisse“**
mit sichtbarem Auswahlumfang und ohne implizite Gesamt-/Medaillenbilanz.

- Event-Zugehörigkeit nur über dieselbe gültige `competition_id`; fehlende
  oder abweichende IDs nicht per Name/Datum still zusammenführen.
- Profil-ID sowohl im direkten Ergebnisfeld als auch in
  `competition_result_participants` beachten; Ergebnis-ID deduplizieren,
  falls beide Pfade dasselbe Resultat zurückliefern. Mehrdeutige oder fehlende
  Identität blockieren bzw. zur Klärung vorlegen.
- Team-/Staffelergebnis einmal mit allen Beteiligten, Rollen und eigener
  Teamkennzeichnung zeigen. Nicht automatisch persönliche Medaillen für
  sämtliche Beteiligte inklusive Reserven annehmen.
- Unveränderte Quellidentität kann Importduplikate verhindern; identische
  Ergebnis-IDs deduplizieren, quellenübergreifende Zweifelsfälle sichtbar
  machen und nicht per Name/Disziplin/Platz automatisch verschmelzen.
  Unterschiedliche Runden bleiben unterschiedliche Ergebnisse.
- DNS/DNF/DSQ dürfen nicht als Platz/Medaillenerfolg erscheinen. Status
  separat sichtbar machen oder mit explizitem Hinweis aus einer Erfolgsansicht
  ausschließen; widersprüchliche Daten blockieren. `vorlaeufig` ist nicht DNS.
  Originaltext vor zusätzlichem Zahlenwert, keine erfundenen Messwerte.
- Foto nur nach bestehender kanalbezogener Namens-/Fotoprüfung; bei
  Mehrdeutigkeit oder nicht ladbarem Bild sicherer typografischer Fallback.
  Namenssperre darf nicht durch Fallback umgangen werden.

## 6. Detail: Championship / SLZB Event Recap

Ein Event-Board kann eine ausdrücklich ausgewählte Liste belegter Resultate
zeigen; „alle Ergebnisse“, „alle Starts“, „SLZB holte insgesamt …“ oder eine
Gesamtzahl der Athleten erfordern dagegen die Gates aus Abschnitt 3. Eine
Meisterschaft kann mehrere Kategorien und gegebenenfalls mehrere
Veranstaltungsdatensätze umfassen; diese Zusammengehörigkeit ist nicht aus
ähnlichen Namen abzuleiten. Für jede Kennzahl separat Herkunft, Einheit,
Bereich, Stichtag, Ausschlüsse und fachliche Zählregel dokumentieren.
Beispiele: Ein Staffelresultat ist ein Ergebnis, aber mehrere Beteiligte;
DNS ist kein nachgewiesener absolvierter Start; eine Platzierung ist nicht
automatisch eine offiziell vergebene Medaille. Teilresultate, Vorläufe,
Finals, Korrekturen und Gleichstände dürfen nicht blind summiert werden.

## 7. Automatische Vorschläge – niemals Autopublikation

Vorschläge sind lesende, temporäre Entwürfe mit nachvollziehbaren
Quell-IDs, Scope, Anzahl **gefundener** statt vollständiger Resultate und
konkreten Blockern. Sie passieren weiterhin Redaktion, kanalbezogene
Datenschutzprüfung und bestehende manuelle Ausgabe-/Freigabewege:

- Mindestens drei unterschiedliche Ergebnis-IDs einer bestätigten Profil-ID
  und Event-ID → „3 Ergebnisse gefunden – Auswahl für Athletenansicht
  prüfen“, nicht „alle drei Ergebnisse“.
- Zwölf unterschiedliche Ergebnis-IDs mit gleicher Event-ID → „12 Ergebnisse
  gefunden – Ergebnisübersicht prüfen“, nicht Event-Gesamtbilanz.
- Drei kompatible Resultate mit eindeutig belegten Plätzen 1–3, Beteiligten
  und gültigem Status → bestehenden PODIUM-Vorschlag anbieten; fehlende,
  doppelte oder widersprüchliche Plätze bleiben Blocker.
- Strukturierter PB-/SB-/Rekord-Quellcode oder mögliche Team-/Titelgeschichte
  → höchstens redaktionellen Prüfhinweis mit Quelle, kein bestätigtes Badge.
- Ein Vollständigkeitsgate kann künftig einen Gesamtbilanz-Entwurf erlauben,
  ersetzt aber weder Freigabe noch kanalbezogene Datenschutzprüfung.

Schwellen sind Vorschläge für UX und keine Vollständigkeitsindikatoren.

## 8. Konkrete Zielarchitektur und OUTPUT-004

```text
competition_results + Beteiligte + competition + Profile
  -> kanonische Fakten / Herkunft / Identität / Status
  -> Story-Adapter + story-spezifische Validierung + ggf. Completeness Gate
  -> SportsStoryModel (diskriminierte Storyart, Scope, Quell-IDs,
     Fakten, Beteiligte, optionale belegte Kennzahlen, Warnungen)
  -> Format-Capabilities + Layout-Primitiven + Datenschutz je Kanal
  -> HTML-Bühne / Canvas / Print -> Vorschau und manueller Export
```

Zunächst nur `SingleResultStory`, bestehende `PodiumStory`,
`AthleteSelectedResultsStory` und `SelectedEventResultsStory` konkretisieren.
Spätere `AthleteEventRecapStory` und `EventRecapStory` tragen zusätzlich
Scope-/Gate-Nachweis; ein gemeinsames Basismodell darf nicht deren
unterschiedliche Zählregeln verwischen. Auszeichnungen nur als quellengebundene
Fakten, keine freien impliziten Behauptungen. Der Renderer bekommt ein bereits
validiertes, datenschutzgeprüftes Modell; keine Datenbeschaffung, Aggregation
oder Titelentscheidung im Renderer.

**Wiederverwendbar nach gezielter Extraktion:** Formatmaße und
Capability-Definitionen; Branding/Logo, Typografie und Canvas-Bausteine;
Preview/Download-/Standalone-Hülle; Foto-Laden, kanalbezogene Prüfung und
Fallback; HTML-Bühne mit Reduced Motion und zeitlicher Szenensteuerung;
A3-Druckvorschau mit Überlaufblocker; Canvas-Export und CORS-Fehlerbehandlung.
Dabei sind Logik und Verhalten zu übernehmen, nicht eine bereits existierende
generische API zu unterstellen. Monitor-Split/Full und Reel sind HTML,
Feed ist PNG, A3 Browser-Druck/PDF; Podium-Reel ist **kein Videoexport**.
Safe Areas sind bei neuen Layouts explizit zu prüfen; ihre allgemeine
Wiederverwendbarkeit ist nicht als vorhandene eigenständige Engine belegt.
Das separate Sports-Broadcast-Modul hat einen eigenen Videoexport; dessen
Existenz macht den Podium-HTML-Export nicht zum Video.

**Aktuell PODIUM-spezifisch:** `family: podium`, Gruppierung und Validierung
von genau drei eindeutigen Plätzen, 3→2→1-Szenenfolge, Podium-Karten und
2-1-3-Drucklayout, Formatdefinitionen und Motion-CSS im Podium-Modul,
Podium-View-Model und Teile von Studio/Preview/Export. Das Broadcast Studio
und der Posterentwurfsspeicher sind parallele Pfade, kein nachgewiesener
gemeinsamer Story-Host.

**Keine Storytyp×Format-Explosion:** Wenige semantische Präsentationsmuster
wie Hero, Ergebnisliste und Podium nutzen formatabhängige Layout-Tokens,
Kapazitäten und Szenen; HTML, Canvas und Print bleiben bei Bedarf getrennte
technische Renderer. Podium-spezifische sportliche Regeln bleiben im
Podium-Adapter. Bei zu vielen Zeilen explizit paginieren/selektieren oder
blockieren, nicht Fakten still abschneiden. Kein generisches Framework für
nicht belegte zukünftige Typen vorab bauen.

## 9. Empfohlenes zusammenhängendes Paket OUTPUT-005B

1. **Story-Scope:** SINGLE RESULT und explizit ausgewählte ATHLETE
   MULTI-RESULTS aus einer Veranstaltung; bestehendes PODIUM unverändert
   funktionsgleich halten. Optional ausgewählte EVENT RESULTS nur, wenn
   dieselben Listenkonstrukte ohne Scope-Ausweitung wiederverwendbar sind.
   Keine automatische Gesamtbilanz, Meisterschaftshierarchie, Titel- oder
   Medaillenableitung. Im UI Auswahlcharakter kenntlich machen.
2. **Gemeinsamer Kern:** kleinste nötige Format-/Branding-/Export- und
   datenschutzgeprüfte Foto-Helfer aus OUTPUT-004 lösen; Story-Adapter,
   Quell-IDs, Scope, Status und klare Warnungen vor Renderern. Erst
   konkrete gemeinsame Präsentationsmuster für Hero/Ergebnisliste.
   Einzelne Medien können unterschiedlich implementiert bleiben.
3. **Integrität:** Event-ID und Profil-ID erzwingen; Ergebnis-IDs nach
   direkter und Beteiligtenzuordnung deduplizieren; Team- und Reservekontext
   erhalten; DNS/DNF/DSQ und widersprüchliche Felder behandeln;
   quellenübergreifende Mehrdeutigkeit nicht still auflösen. Für
   ausgewählte Fakten kein fiktives Event-Completeness-Gate behaupten;
   Gesamtkennzahlen bis zum belastbaren Gate blockieren.
4. **Formate:** Monitor Split/Full, Reel-HTML, Social-PNG und A3 für die
   gewählten Storys, soweit Inhalte passen; identische Fakten und IDs, aber
   geeignete Dichte/Sequenz je Format. Kein Videoexport versprechen.
   Website/Chronik-Integration nicht automatisch mit Veröffentlichung
   gleichsetzen und nicht in 005B voraussetzen.
5. **Tests:** Ergebnis-/Profil-/Event-Identität, doppelte Joinpfade und
   Cross-Source-Konflikte, mehrere Runden und Korrekturen, Team-/Mixed-/
   Reservefälle, DNS/DNF/DSQ, fehlende/widersprüchliche Status, keine
   erfundenen Medaillen/Titel und keine Gesamtbehauptung bei Teilmenge;
   kanalbezogene Namens-/Foto-Freigabe, Namensgleichheit und CORS-Fallback;
   Formatparität der Fakten, dynamisch/statisch und Reduced Motion,
   Überlauf/Print sowie Preview→manueller Export. Bestehende Podium-Tests
   und Browserpfade als Regression ausführen.

**Datenbankänderung für diesen begrenzten 005B-Scope:** nach Analyse des
Repositorys voraussichtlich **nicht notwendig**, sofern benötigte bestehende
Felder/Zugriffe und Datenschutzfreigaben tatsächlich verfügbar sind.
Für dauerhaft überprüfbare Event-/Meisterschafts-Vollständigkeitsnachweise,
Teamidentität oder offizielle Auszeichnungen kann später eine Erweiterung
nötig werden; das ist gesondert zu prüfen, keine hier behauptete Migration.
Kein Live-Schema und keine Vollständigkeit produktiver Daten verifiziert.

## 10. Offene Datenlücken

- Kein nachgewiesener, dauerhafter Scope-/Abdeckungsnachweis gegenüber
  offiziellen Ergebnis- und Startlisten; keine belastbare Meisterschafts-
  oder Saisonhierarchie für L6.
- Keine eindeutig nachgewiesene Team-FK im Ergebnisweg, historische
  SLZB-Zugehörigkeit oder sportartspezifische Regeln für Reserven,
  Teammedaillen, Gleichstände und tatsächlich absolvierte Starts.
- Cross-Source-Duplikate, ersetzte Korrekturen und mehrdeutige
  Profilidentitäten benötigen überprüfbare Klärung.
- Offizielle Titel, Rekordanerkennung, PB/SB, Qualifikation und
  Vergleichs-/Rankingregeln sind nicht aus bloßen Labels oder Platzierungen
  nachgewiesen; Foto- und Namensrechte bleiben kanalabhängig.
- Kein belegter universeller Freigabe-/Publikationsstatus für alle Outputs;
  vorhandene Chronikstatus und manuelle Exporte nicht gleichsetzen.

**Ergebnis:** Zuerst belegte, sichtbar ausgewählte Fakten ausgeben; vollständige
Aggregationen und Superlative erst mit jeweils angemessenen Nachweisen, niemals
aus zufällig vorhandenen Meldungen automatisch veröffentlichen.
