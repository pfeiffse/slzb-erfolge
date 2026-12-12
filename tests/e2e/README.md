# Browser-E2E

## Öffentlicher Smoke-Test

Voraussetzung ist Node.js 20 oder neuer.

Dieser Test startet einen lokalen, nur an `127.0.0.1` gebundenen
statischen Server und prüft den Einstieg über `index.html` bis zur
öffentlichen Login-Shell in `slzb-v3`. Es werden weder Zugangsdaten
noch produktive Accounts verwendet. Der Test füllt das Formular nicht
aus und sendet keine Authentifizierungsanfrage. Alle Browser-Anfragen
außerhalb des lokalen E2E-Servers werden blockiert.

Einmalig installieren und Chromium bereitstellen:

```sh
npm install
npx playwright install chromium
```

Tests starten mit `npm run test:e2e`. Playwright startet/stoppt den
lokalen Server automatisch. Der Server stellt nur `index.html` und
Dateien unter `slzb-v3/` bereit.

## Vorgesehene authentifizierte Flows

Für spätere Tests sind ausschließlich eigens freigegebene Testkonten
und eine isolierte Testumgebung vorzusehen. Keine Produktions-Zugangsdaten
in Umgebungsdateien, Tests, Logs oder Repository-Dateien speichern.

1. Veranstaltung -> Workspace
2. Workspace -> Teilnehmende -> zurück
3. Workspace -> Starts -> zurück
4. Workspace -> Ergebnis -> zurück
5. Workspace -> Meldung -> zurück
6. Workspace -> Broadcast -> zurück

Diese Flows sind dokumentiert, aber hier noch nicht automatisiert. Vor
einer Automatisierung müssen die zuständige Person, Testumgebung und
zulässige Testdaten explizit bestätigt werden.
