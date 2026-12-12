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

- [ ] Wettkampf und Kommunikation sind visuell getrennt.
- [ ] Teilnehmende sind im Bereich Wettkampf erreichbar.
- [ ] Starts sind im Bereich Wettkampf erreichbar.
- [ ] Ergebnisse sind im Bereich Wettkampf erreichbar.
- [ ] Medien und Meldungen erscheinen unter Kommunikation.
- [ ] Ausgaben erscheinen unter Kommunikation.
- [ ] Meldungen beeinflussen nicht den sportlichen Gesamtstatus.
- [ ] Modale Arbeitsbereiche lassen den Workspace darunter bestehen.
- [ ] Ergebnis erfassen behält den Veranstaltungskontext.
- [ ] Meldung erstellen behält den Veranstaltungskontext.
- [ ] Bei Seitenwechseln ist ein Rückweg zur Veranstaltung erkennbar.
- [ ] Bestehende Funktionen werden wiederverwendet.
- [ ] Keine zweite parallele Veranstaltungslogik.
- [ ] Keine Schemaänderung.
- [ ] Keine RLS-Änderung.
- [ ] Keine produktiven Datenänderungen.
- [ ] scripts/dev/verify.ps1 ist erfolgreich.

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

## Branch

agent/TASK-2026-001-workspace-a35

## Status

PLANNED
