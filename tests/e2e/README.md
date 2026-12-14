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

`npm run test:e2e:podium` prüft den lokalen Veranstaltungs- und
Ausgabenweg mit ausschließlich synthetischen Daten und ohne Staging-Zugriff.

## Isolierter Staging-Proxy

`npm run test:e2e:staging-proxy` verwendet einen eigenen Server auf
`127.0.0.1:4174`, blockiert Service Worker und ersetzt `config.js` nur im
Browser. Auth- und REST-Aufrufe gehen über einen Playwright-Same-Origin-Proxy
an das exakt validierte Staging-Ziel. Andere Origins und WebSockets werden
blockiert; Upstream-Redirects werden nicht verfolgt. Der Server darf nicht
bereits laufen. Es gelten dieselben Staging-Gates und Zugangsdaten wie oben;
ohne diese werden die authentifizierten Workspace-Tests übersprungen.

Der Proxy erhält `Authorization`, `apikey`, `Content-Type`, `Accept`,
`Prefer`, `Range` und `X-Client-Info` unverändert; Hop-by-hop-Header und
Cookies werden entfernt. Der Upstream-Status, Body und End-to-End-Header
werden zurückgegeben, Redirects abgewiesen. Die Konfiguration akzeptiert
ausschließlich das freigegebene Staging-Projekt und einen öffentlichen Key.
Ein lokaler Test prüft die Header und Antworten zusätzlich mit dem echten
Playwright-Transport und einem synthetischen Loopback-Upstream.
Ein Trainer-Test ruft nach frischem Login den lesenden RPC
`result_import_profile_identity_metadata` mit leerer ID-Liste auf und prüft
zusätzlich, dass derselbe anonyme Aufruf abgewiesen wird. Token werden nicht
ausgegeben; ohne Staging-Gates wird dieser Test übersprungen.

Der gemeldete Vorschau-Blocker liegt vor dem Netzwerkaufruf: `Auth` wird in
`backend.js` als globales `const` definiert, der Universalimport prüft aber
`window.Auth`. Daher kann die Vorschau trotz eingeloggtem Trainer schon vor
dem RPC „Anmeldung erforderlich“ melden. Die bestehenden Browser-Importtests
verdecken dies mit einem `window.Auth`-Mock. Ein verlorener Authorization-Header
ist dafür nicht nachgewiesen; die bisherige Proxy-Filterung behielt ihn bei.
Die notwendige Änderung im Universalimport liegt außerhalb des Proxy-Auftrags.

Diese Konfiguration enthält noch keinen mutierenden Universalimport-
Acceptance-Test. Der vorhandene Trainer darf `competition_results` nicht
löschen; vor einem solchen Test muss ein gezielter Bereinigungsweg für dessen
synthetische Ergebnisse bereitgestellt und überprüft werden. Die gemeinsame
STAGING-002-Fixture darf dafür nicht zurückgesetzt werden.
