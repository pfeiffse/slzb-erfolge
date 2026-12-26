# OUTPUT-007B.1 - Unabhaengiger Staging-Security-Review

## Gesamtstatus

**FIXES_REQUIRED**

Der verifizierte Architekturstand ist nicht fuer die Abnahme vorbereitet.
Sichere lokale und isolierte PostgreSQL-Pruefungen bestehen teilweise, jedoch
werden zwei zentralisierte Trust-Boundary-Regeln weiterhin durch
vertrauenswuerdige serverseitige Daten ersetzt: caller-supplied Namen koennen
eine Freigabe beeinflussen, und bestehende Authorizations werden von
Sperrlisten-/Fakt-Aenderungen nicht automatisch endgueltig invaldiert.
Zusaetzlich fehlt eine Staging-Umgebung und die Live-Monitor-, Race- und
Replay-Nachweise sind nicht ausfuehrbar.

## 1. Verifizierte Grundlage

- Repository: `pfeiffse/slzb-erfolge`
- Architekturbranch:
  `agent/OUTPUT-007B1-architecture-completion`
- Remote-HEAD des Architekturbranch: `7b3b3e68a23bcb5c333a1ad60af3ef959ff2f059`
- Tatsächlicher Implementierungscommit:
  `c69c47620fed55142344d425fccf5057062a71c9`
- Basiscommit: `d45fc9ce5c712b6e875fbafaad41885b551fa67b`
- Auditbranch:
  `agent/OUTPUT-007B1-independent-staging-review`
- Verifizierter Basisnachweis: Implementierungscommit ist direkter Nachfolger
  des Basiscommits; Prüfcommit ist direkter Nachfolger des Implementierungscommits.

Der Architekturbranch war auf dem verifizierten Remote-HEAD vorhanden. Der
Auditbranch wurde ausschliesslich von diesem Prüfcommit erstellt. Es wurden
keine produktiven Migrationen, no-ops in Produktionsdaten, Releases oder
Veröffentlichungen ausgeführt.

## 2. Staging-Umgebung

**NOT_RUN - keine verifizierte isolierte Staging-Verbindung**

Geprüft wurde, ob die Umgebungsvariablen
`STAGING_SUPABASE_URL`, `STAGING_SUPABASE_REF`,
`STAGING_SUPABASE_ANON_KEY`, `STAGING_DATABASE_URL`,
`STAGING_E2E_*` und die Fixture-Gates gesetzt sind. Alle waren in dieser
Pruefsitzung `UNSET`. Der freigegebene Projekt-Ref aus dem Repository wurde
nicht als gelebte Datenbankverbindung ohne Autorisierung und Zugangsdaten
angenommen. Daher wurden keine Datenbankmigrationen oder Live-APIs ausgeführt.

Die isolierte PostgreSQL-Pruefung lief dagegen in einem eigenen Docker-Container
mit synthetischen Daten und Netzwerk `none`.

## 3. Architektur- und Datenflussbewertung

Die Architektur besitzt serverseitige Tabellen fuer Fakten, Authorizations,
Delivery-Tokens und Revocations. `datenschutz_pruefe_ausgabe` fail-schliesst
bei fehlender Aktivprofilrolle, unbekanntem Kanal oder unerreichbarer Liste.
Der zentrale Delivery-Pfad prüft Token, Monitor-ID, Content-Hash,
Authorization und Listen-Version.

Nicht sicher ist, dass die Ausgabepfade die canonicalen personenbezogenen Daten
aus Datenbankzeilen beziehen und dass jede Datensatz-/Listen-/Faktänderung
bestehende Freigaben atomar invalidiert. Die direkten Frontend-Exporte binden
keine zentrale Authorization oder einen Delivery-Token.

## 4. Prüfmatrix

| Prüfbereich | Status | Ergebnis |
|---|---|---|
| Verbindliche Branch-/Commit-Identität | PASS | Remote-HEAD und Commit-Ancestry verifiziert |
| Bestehende Privacy-Matchingtests | PASS | 33/33 beim vollständigen privacy-Verzeichnis |
| Bestehende Matchingtests | PASS | 11/11 |
| Eigenständige negative/Manipulationstests | FAIL | Drei zentrale Vertrauensgrenzen und ein Proxy-Allowlist-Problem |
| RLS- und RPC-Security | FAIL | Live-Supabase-Nachweis NOT_RUN; isolierte Trigger-/Privilege-Prüfung teilweise pass |
| Race-Conditions | NOT_RUN | Keine autorisierte parallele Live-Supabase-Datenbank |
| Manifest-/Replay-Sicherheit | FAIL | Centraler Pfad teilweise vorhanden; Export-/Caller-ID-Gaps nicht neutralisiert |
| Live-Monitorwiderruf | NOT_RUN | Keine verbundenen Monitor-/Staging-Zugangsdaten |
| PODIUM Mehrfachergebnisse | PASS | Unit-/Browser-Tests prüfen alle ID(s) |
| Sports-Story | PASS | 35/35 relevante Integrationstests plus Browser-Suite |
| Social-Media-/Druckexport | FAIL | Keine Authorization-/Token-Bindung nachgewiesen |
| Schulemonitor/Broadcast | NOT_RUN | Live-Monitor- und Supabase-Test nicht verfügbar |
| Ergebnisimport/fachliche Bestätigung | PASS | 35/35 Importtests |
| Meldungsfreigaben | PASS | 87/87 relevante Privacy-/Output-/Submissiontests |
| Bildfreigaben/Kanäle | PASS | statische/Unit-Prüfungen; Live-RLS NOT_RUN |
| OUTPUT-006B-Layouts/Originalbilder | PASS | Keine Änderung des Layout-/Bildpfads |
| Windows-Pixelvergleich | NOT_RUN | Bekannter separater Plattformpunkt |
| Automatische Veröffentlichung | PASS | Browser- und Unit-Guards deaktiviert |
| Produktive Migration/Veröffentlichung | NOT_RUN | Verbotsgemäß nicht ausgeführt |

## 5. Unabhängige Befunde

### 1. HIGH - Caller-supplied Namen beeinflussen die zentrale Freigabe

- Betroffene Datei:
  `supabase/migrations/20261226070000_output007b1_architecture_completion.sql`,
  Funktion `output_request_publication`, Zeilen 408-498.
- Reproduktion: Aktiven `redaktion`-Nutzer und aktive fachliche/redaktionelle
  Fakten fuer eine synthetic source anlegen. Einen Negativlisteneintrag für
  eine andere Person setzen. `output_request_publication` mit dieser dummy
  source-ID und einem nicht gesperrten Namen aufrufen.
- Erwartet: Server resolves the real persons and source rows; `BLOCKED`,
  `REVIEW_REQUIRED` oder `TECHNICAL_BLOCK`.
- Tatsächlich: Der RPC prüft die vom Caller gelieferten `p_names` und erzeugt
  bei keinen Treffern eine `CLEAR`-Authorization.
- Auswirkung: Eine berechtigte Rolle kann eine Autorisierung fuer eine
  fremde oder falsch beschriftete Quelle erstellen.
- Korrektur: Namen, Fotos, Source-IDs und Datensatzinhalt ausschließlich aus
  canonicalen Datenbanktabellen auflösen und Authorization-/Content-Hash
  serverseitig berechnen.

### 2. HIGH - Alte Authorizations überleben Fakt- oder Listenänderungen

- Betroffene Datei: dieselbe Migration, Triggerfunktionen und
  `output_007b1_authorized_*`-Funktionen, Zeilen 642-731.
- Reproduktion: Gültige Fakt- und Listenautorisierung erstellen. Fakt
  superseded setzen oder Negativlisteneintrag ändern. Bestehenden Status
  gleichzeitig erneut auf veröffentlicht setzen.
- Erwartet: Alte Authorization ist ungültig; Statuswechsel wird abgelehnt.
- Tatsächlich: Trigger prüfen nur Existenz von `CLEAR`, Ablauf und
  Widerruf. Der aktuelle Negativlisten-Hash und aktive Fakten werden nicht
  revalidiert.
- Auswirkung: Race oder Zustandsänderung kann eine bereits erteilte
  Freigabe ungeachtet neuer Sperren weiterverwenden.
- Korrektur: Listen-/Quellenänderungen atomar widerrufen oder Trigger gegen
  aktuellen Listen-/Fakthash prüfen.

### 3. HIGH - PODIUM/Sports-Story/Druck haben keinen widerrufbaren Export

- Betroffene Dateien:
  `slzb-v3/features/privacy/privacy.js:877-907`,
  `slzb-v3/features/output/podium-output.js:1247-1286`,
  `slzb-v3/features/output/sports-story-output.js:1592-1611`.
- Reproduktion: PODIUM oder Sports-Story auslösen, lokalen RPC-CLEAR erhalten,
  exportieren, anschließend `output_revoke_authorization` aufrufen.
- Erwartet: Export ist an Authorization/Token gebunden und neue Ausgaben
  werden gesperrt.
- Tatsächlich: Es werden nur `datenschutz_pruefe_*`-RPCs verwendet; keine
  `output_request_publication`, kein Delivery-Token und kein servergebundener
  Export-Widerruf.
- Auswirkung: Kann keine laufende Datei technisch zurückziehen und bietet
  keinen serverseitigen Widerruf nach der Exportentscheidung.
- Korrektur: Exportpfad mit centraler Authorization und Content-Hash
  verpflichtend binden.

### 4. MEDIUM - Staging-Proxy leitet Storage-Pfade weiter

- Betroffene Datei: `tests/e2e/staging-proxy.mjs:17-30`.
- Reproduktion: `stagingProxyTarget(
  "http://127.0.0.1:4174/__staging/storage/v1/object",
  "http://127.0.0.1:4174",
  approved-gates)`
- Erwartet: Pfad wird außerhalb des dokumentierten Auth-/REST-Allowlists
  verworfen.
- Tatsächlich: Pfad wird zum genehmigten Staging-Host weitergeleitet.
- Auswirkung: Unerwarteter Storage-Zugriff kann die Staging-Proxy-Grenze
  erweitern.
- Korrektur: Regex auf die dokumentierten `/auth/v1` und `/rest/v1`-Pfade
  beschränken und Storage separat erlauben/verifizieren.

## 6. RLS-, RPC- und Rollenprüfung

Die Migration entzieht in der neuen Tabelle `PUBLIC`, `anon` und
`authenticated` pauschal Schreibrechte. Privacy-Prüf- und Delivery-RPCs sind
explizit zurückgenommen und nur für `authenticated` freigegeben, wobei
Listenprüfung und Delivery-Validation serverseitig rechnen.

Live-Supabase-Rollen konnten nicht geprüft werden, da alle notwendigen
Staging-Zugänge und Gates fehlten. Der isolierte PostgreSQL-Test prüfte
synthetische privilegierte/nichtprivilegierte Zugriffe und passierte.
Ein Live-Nachweis fuer Rollen, Auth-Profiles, vorhandene Policies und
PostgREST-Methoden liegt nicht vor.

## 7. Race-Condition- und Replay-Pruefung

Keine echte parallele Live-Transaktion wurde ausgeführt:

- Freigabe vs. Negativlisteneintrag: NOT_RUN
- Freigabe vs. Widerruf: NOT_RUN
- Zwei parallele Redaktionsentscheidungen: NOT_RUN
- Sportergebnisänderung waehrend Freigabe: NOT_RUN
- Fotorecht waehrend Export: NOT_RUN
- Idempotente Mehrfachfreigabe: NOT_RUN
- veraltete Entscheidung wiederverwenden: NOT_RUN
- Delivery vs. Sperrung: NOT_RUN

Replay- und Manipulationstests sind wegen fehlendem Live-Tokenpfad nur teilweise
ausführbar; der Monitor verwirft lokale Manifeste und prüft serverseitige
Token in statischen/Unit-Prüfungen. Ein echter Manipulations-/Replay-Nachweis
fehlt.

## 8. Live-Monitorwiderruf

Nicht ausgeführt. Es liegen keine Staging-Backend-, Browser-Credentials,
Monitor-Verbindung oder Genehmigungsgates vor.

Die Zielmessung wäre für fünf unabhängige Durchläufe: End-to-End von
Serverwiderruf bis Entfernen der personenbezogenen Anzeige, höchstens 60
Sekunden. Alle Durchläufe bleiben NOT_RUN. Ein verfuegbares Polling von
30 Sekunden ist nur ein statischer Architekturhinweis und kein gemessener
Widerrufsnachweis.

Extern erzeugte oder bereits heruntergeladene Dateien können nicht
zurückgerufen werden.

## 9. Reproduzierbare Tests

Ausgeführt:

- `npm run test:privacy-matching`: 11/11 PASS
- vollständige `tests/privacy/*.test.mjs`: 33/33 PASS
- `npm run test:podium-output`: 24/24 PASS
- `npm run test:result-import`: 35/35 PASS
- relevante Output-/Submission-Suites: 87/87 PASS
- isoliertes PostgreSQL-Containment: PASS
- PODIUM-/Broadcast-Playwright: 14/14 PASS
- public Playwright smoke: 1/1 PASS
- staging safety: 15/16 PASS; Storage-Allowlist-Negativtest FAIL
- unabhängiges Audit-Testartefakt:
  `tests/privacy/output007b1-independent-staging-audit.test.mjs`

Nicht ausgeführt:

- Live-Supabase-Migration und API
- Live-RLS/Rollen
- echte Race-Transactions
- echte fünf Monitor-Widerrufe
- authentifizierter Staging-Browser
- Windows-Pixelvergleich

## 10. Fünf bekannte PODIUM-/Broadcast-Regressionen

| Nr. | Status | Nachweis |
|---|---|---|
| 1 - Manipuliertes Broadcast-Manifest | PASS | Browser-/Unit-Tests verwerfen lokale Manifeste und benötigen Server-Validation |
| 2 - Desktop-Trainer-Fixture | PASS | 14/14 PODIUM-Playwright, kein `Auth.canDo`-Fehler |
| 3 - kleiner Desktop-Trainer-Fixture | PASS | viewport-spezifischer 3/3-Trainerblock pass |
| 4 - Mobile-Trainer-Fixture | PASS | viewport-spezifischer 3/3-Trainerblock pass |
| 5 - Broadcast-Freigabe ohne Datenschutzgate | PASS | Broadcast Studio blockiert unapproved/conflicting Reports |

Keine der bekannten Regressionsursachen ist als neue Produktänderung
geschlossen; die Automatik bleibt im verifizierten Stand deaktiviert.

## 11. Verbleibende Risiken

1. Kein verifiziertes, autorisiertes Staging-Backend.
2. Caller-supplied Namen können zentrale Authorizations verfälschen.
3. Alte Authorizations invalidieren nicht automatisch bei Listen-/Faktänderung.
4. Exportpfade sind nicht widerrufbar zentral gebunden.
5. Der Staging-Proxy erlaubt Storage trotz dokumentierter Auth-/REST-Grenze.
6. Live-Race-, Replay- und Browser-Widerrufsdaten fehlen.
7. Externe Dateien sind technisch nicht rückwirkend zurückrufbar.

## 12. Priorisierte Korrekturempfehlungen

1. Alle Person-, Name-, Foto- und Source-Daten für einen Request aus
   serverseitigen Tabellen ableiten.
2. Negative Listen-, Fakt- und Decision-Änderungen atomar in Authorizations
   und Triggern revalidieren bzw. widerrufen.
3. PODIUM, Sports-Story, Social, Druck und Broadcast an eine central
   erteilte Authorization plus Delivery-Token binden.
4. Proxy-Allowlist auf das dokumentierte Staging-Profil korrigieren.
5. Isolierte echte Race-, Replay-, Live-RLS- und 60-Sekunden-Monitorpruefungen
   vor Aktivierung ausführen.

## 13. Abschließender Status

**FIXES_REQUIRED**

Die Architektur ist nicht für `READY_FOR_007B2` abnahmefähig. Keine
CRITICAL-Befundklasse wurde für personenbezogene Auslieferung nachgewiesen,
aber konkrete HIGH-Trust-Boundary-Befunde und das fehlende Live-Staging
verhindern eine positive Abnahme. Die automatische Sportergebnisveröffentlichung
bleibt im verifizierten Architekturstand deaktiviert.
