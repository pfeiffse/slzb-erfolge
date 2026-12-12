# TASK-2026-002

## Titel

Nicht implementierte Poster-Sammelaktion bereinigen

## Ziel

Im Veranstaltungsbereich darf die Aktion
"Alle Poster erstellen" nicht als verfügbare
Funktion angeboten werden, solange sie lediglich
einen Platzhalter-/"kommt bald"-Hinweis ausführt.

## Vorgehen

Bestehende Implementierung zuerst untersuchen.

Bevorzugte Lösung:

Die nicht funktionsfähige Aktion aus der sichtbaren
produktiven UI entfernen.

Keine neue Poster-Sammelfunktion im Rahmen dieses
Tasks entwickeln.

## Akzeptanzkriterien

- [ ] Platzhalteraktion wurde identifiziert.
- [ ] Nicht implementierte Aktion wird produktiv nicht mehr angeboten.
- [ ] Bestehende funktionierende Posteraktionen bleiben erhalten.
- [ ] Keine Änderung an Datenbank, RLS oder Auth.
- [ ] Keine produktiven Datenänderungen.
- [ ] node scripts/dev/verify.mjs ist erfolgreich.

## Browser-Test

Veranstaltungsbereich öffnen.

Die bisherige Platzhalteraktion
"Alle Poster erstellen" darf nicht mehr
als funktionsfähige Aktion erscheinen.

Andere vorhandene Poster-/Ausgabeaktionen
müssen weiterhin erreichbar sein.

## Branch

agent/TASK-2026-002-poster-placeholder

## V2 Resume-Test

Dieser Task wird absichtlich über zwei
getrennte Agent-Sessions bearbeitet.

Session 1 endet nach:

- Implementierung
- erfolgreichem Verify
- Commit
- Push des Agent-Branches
- Status REVIEW

Session 1 darf noch KEIN Review durchführen.

Session 2 muss anhand des persistenten
Run-State bei REVIEW fortsetzen.

## Status

PLANNED
