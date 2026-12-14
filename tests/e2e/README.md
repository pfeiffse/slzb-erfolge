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

## Authentifizierte Staging-Flows

Sechs Workspace-E2Es und eine Playwright auth setup sind jetzt vorbereitet.
Sie laufen ausschließlich bei vollständig gesetztem Staging-Ziel,
staging-only trainer credentials, expliziter menschlicher Freigabe und
bestätigter Schema-/Fixture-Bereitschaft. Ohne diese Gates melden sie SKIP
oder BLOCKED; es gibt keinen Produktions-Fallback. `config.js` wird für diese
Tests lokal mit `STAGING_SUPABASE_URL` und
`STAGING_SUPABASE_ANON_KEY` ersetzt. Der Browser erhält keinen Service-Role
Key, und sein Storage State unter `.auth/` wird nicht versioniert.

Die Auth-Flows failen bei `pageerror` und unerwartetem `console.error`.
Netzwerkzugriffe werden auf den lokalen E2E-Server und den exakt validierten
Staging-Origin beschränkt.

Siehe [`docs/technical/STAGING-002_STAGING_E2E_FOUNDATION.md`](../../docs/technical/STAGING-002_STAGING_E2E_FOUNDATION.md)
für Variablen, manuelle Account-Provisionierung, Fixture-Gates und die
bekannte fehlende authoritative Workspace-Schemadefinition. Aktuell bleiben
die Auth-Flows deshalb BLOCKED. Einmalig Chromium installieren und laufen
lassen:

```sh
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e:public` führt nur den anonymen Smoke-Test aus.

## Isolierter Staging-Proxy

`npm run test:e2e:staging-proxy` verwendet einen eigenen Server auf
`127.0.0.1:4174`, blockiert Service Worker und ersetzt `config.js` nur im
Browser. Auth- und REST-Aufrufe gehen über einen Playwright-Same-Origin-Proxy
an das exakt validierte Staging-Ziel. Andere Origins und WebSockets werden
blockiert; Upstream-Redirects werden nicht verfolgt. Der Server darf nicht
bereits laufen. Es gelten dieselben Staging-Gates und Zugangsdaten wie oben;
ohne diese werden die authentifizierten Workspace-Tests übersprungen.

Diese Konfiguration enthält noch keinen mutierenden Universalimport-
Acceptance-Test. Der vorhandene Trainer darf `competition_results` nicht
löschen; vor einem solchen Test muss ein gezielter Bereinigungsweg für dessen
synthetische Ergebnisse bereitgestellt und überprüft werden. Die gemeinsame
STAGING-002-Fixture darf dafür nicht zurückgesetzt werden.
