# TASK-2026-001

## Titel

Veranstaltungs-Workspace A3.5

## Auftrag

Den Veranstaltungs-Workspace zum zentralen Arbeitskontext
für Trainer und Redaktion weiterentwickeln.

## Ausgangslage

Der aktuelle Workspace besitzt:

- Qualitätsmodell
- relationalen Quality-Loader
- Veranstaltungsphasen
- interaktives Dashboard
- Action Router
- Competition-State-Nachladen
- Workspace-Kontext
- Modal-Rückkehr

## Fachliches Modell

### Wettkampf

Teilnehmende
-> Starts
-> Ergebnisse

### Kommunikation

Ergebnisse
-> Medien & Meldungen
-> Ausgaben

Ein Ergebnis ist eine sportliche Tatsache.

Eine Meldung ist redaktionelle Kommunikation über
ein oder mehrere Ergebnisse oder Ereignisse.

Fehlende Meldungen dürfen die sportliche Vollständigkeit
der Veranstaltung nicht negativ bewerten.

## Akzeptanzkriterien

- [x] Wettkampf und Kommunikation sind visuell getrennt.
- [x] Teilnehmende sind im Bereich Wettkampf erreichbar.
- [x] Starts sind im Bereich Wettkampf erreichbar.
- [x] Ergebnisse sind im Bereich Wettkampf erreichbar.
- [x] Medien und Meldungen erscheinen unter Kommunikation.
- [x] Ausgaben erscheinen unter Kommunikation.
- [x] Meldungen beeinflussen nicht den sportlichen Gesamtstatus.
- [x] Modale Arbeitsbereiche lassen den Workspace darunter bestehen.
- [x] Ergebnis erfassen behält den Veranstaltungskontext.
- [x] Meldung erstellen behält den Veranstaltungskontext.
- [x] Bei Seitenwechseln ist ein Rückweg zur Veranstaltung erkennbar.
- [x] Bestehende Funktionen werden wiederverwendet.
- [x] Keine zweite parallele Veranstaltungslogik.
- [x] Keine Schemaänderung.
- [x] Keine RLS-Änderung.
- [x] Keine produktiven Datenänderungen.
- [x] scripts/dev/verify.ps1 ist erfolgreich.

## Besonders untersuchen

features/events/workspace.js
features/events/competition-management.js
features/events/start-management.js
features/events/result-update.js
features/results/results.js
features/submissions/forms.js
features/output/broadcast-studio.js
app.js

## Technische Vorgabe

Keine neuen festen Timing-Abhängigkeiten über setTimeout einführen,
wenn sich ein deterministischer Zustand verwenden lässt.

## Architekturentscheidung

- Die bestehende Qualitätsberechnung und der relationale Loader bleiben die
  einzige Datenquelle für den Workspace. Eine kanonische Darstellung trennt
  sichtbar **Wettkampf** (Teilnehmende, Starts, Ergebnisse) von
  **Kommunikation** (Medien/Meldungen, Ausgaben); keine parallele
  Veranstaltungs- oder Qualitätslogik wird eingeführt.
- Meldungen werden ausschließlich anhand der stabilen
  `competition_id`-Beziehung der Veranstaltung zugeordnet. Namen und Titel
  sind keine Zuordnungs-Fallbacks. Meldungen bleiben außerhalb des
  sportlichen Gesamtstatus.
- Bestehende Modal- und Seitenwechselwege sowie ihre
  Veranstaltungskontext-Übergabe werden wiederverwendet. Für die bestehende
  Broadcast-Navigation mit festen `setTimeout`-Werten werden keine weiteren
  zeitabhängigen Tricks ergänzt; eine umfassende Neugestaltung dieser
  Navigation ist nicht Teil dieses Tasks.
- Schema, RLS, Auth und produktive Daten bleiben unverändert.

## Dokumentierte, ausgelagerte technische Schulden

- Der Workspace enthält mehrere historische Dashboard-Renderer und
  -Router-Versionen. A3.5 legt eine kanonische Workspace-Darstellung fest;
  eine weitergehende Bereinigung anderer Veranstaltungs-/Dashboard-Flows
  bleibt außerhalb des Tasks.
- Die Broadcast-Navigation verwendet bereits feste `setTimeout`-Werte.
  Diese bestehende Abhängigkeit ist dokumentiert; A3.5 fügt keine weiteren
  hinzu.
- Der Repository-Audit dokumentiert außerdem doppelte Funktionen und
  Dateien, ungeklärte Dateien im Repository-Root sowie den archivierten
  Legacy-Server (`docs/audit/duplicate-functions.csv`,
  `docs/audit/repository-audit.md`). Diese Bestände werden nicht im Rahmen
  von A3.5 bereinigt.

## Branch

agent/TASK-2026-001-workspace-a35

## Manuelle Browser-Tests vor menschlicher Freigabe

- Veranstaltung öffnen und die Bereiche Wettkampf sowie Kommunikation
  durchgehen; Teilnehmende, Starts, Ergebnisse, Meldungen und Ausgaben öffnen.
- Teilnehmenden- und Startdialog öffnen und prüfen, dass der Workspace
  darunter bestehen bleibt.
- Ergebnis erfassen öffnen und Veranstaltungskontext sowie Rückweg prüfen,
  ohne produktiv zu speichern.
- Meldung erstellen und Meldungsart wechseln; vorausgefüllte
  Veranstaltungszuordnung und Rückweg prüfen, ohne produktiv zu speichern.
- Broadcast/Ausgaben öffnen und die ausgewählte Veranstaltung sowie den
  Rückweg zur Veranstaltung prüfen.
- Mit Testdaten den sportlichen Gesamtstatus mit und ohne verknüpfte Meldung
  vergleichen.

## Status

READY_FOR_HUMAN_REVIEW
