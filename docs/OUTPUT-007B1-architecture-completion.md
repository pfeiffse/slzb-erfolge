# OUTPUT-007B.1 – Architecture Completion

## Gesamtstatus

**`BLOCKED`**

Die zentrale Architektur, atomare RPCs, ausgelagerte Freigaben und Monitor-
Widerrufe sind für einen isolierten PostgreSQL-/Browser-Nachweis implementiert.
Der Live-Supabase-Nachweis, der reale Monitorwiderruf und die Live-Rollenprüfung
waren in dieser Sitzung nicht möglich. Deshalb ist kein
`READY_FOR_INDEPENDENT_RETEST` zulässig.

## Verifizierte Basis

- Repository: `pfeiffse/slzb-erfolge`
- Basisbranch: `agent/OUTPUT-007B1-server-security`
- Verifizierter Remote-Basis-HEAD:
  `d45fc9ce5c712b6e875fbafaad41885b551fa67b`
- Vorheriger Sicherheitsstand:
  `73710224bc74f94d94d1317970645bb5b46488f7`
- Arbeitsbranch:
  `agent/OUTPUT-007B1-architecture-completion`
- Neuer vollständiger Implementierungscommit:
  `c69c4763f66b8dc8e6dfb2fe8ca9e85f13b6cbb4`
- Keine produktiven Datenbankmigrationen, kein Push, kein Merge und keine
  automatische Veröffentlichung.

Die Reports
`docs/OUTPUT-007B1-security-fixes.md`,
`docs/OUTPUT-007B1-server-security.md` und
`docs/OUTPUT-007B1-independent-security-review.md` wurden vollständig gelesen.
Die vorhandenen Migrationen, Negativlisten-Matchingtests und Negativfixtures
wurden geprüft. Die SQL-Migration wurde ausschließlich in einem isolierten
PostgreSQL-16-Container mit synthetischen Daten ausgeführt.

## Architektur

```mermaid
flowchart TD
  U[Redaktion / Trainer] -->|Quell-IDs + Kanal| G[Zentrale Veröffentlichungs-RPC]
  G --> L[datenschutz_widerspruch]
  G --> M[Serverseitiges Namensmatching]
  G --> D[Redaktionelle versionsgebundene Entscheidungen]
  G --> F[Fachliche + redaktionelle Fakten]
  L & M & D & F --> S{Entscheidungszustand}
  S -->|CLEAR| A[Zeitlich begrenzte Ausgabeautorisierung]
  S -->|REVIEW_REQUIRED| R[Keine Ausgabe]
  S -->|BLOCKED| B[Keine Ausgabe]
  S -->|TECHNICAL_BLOCK| T[Keine Ausgabe]
  A --> TKN[Kurzer Delivery-Token]
  TKN --> V[Servervalidierung beim Abruf]
  V -->|Listen-/Datensatz-/Widerrufänderung| X[Ausgabe entfernen]
  V -->|gültig| MON[PODIUM / Story / Monitor / Social / Druck]
```

Jede Ausgabe wird an Quelltyp, sämtliche Quell-ID(s), Kanal,
Liste-/Quellversion, Fotorecht und Ablauf gebunden. Ein PODIUM oder eine
Sports-Story prüft alle ausgewählten Ergebnis-ID(s), nicht nur die erste ID.

## Architekturmatrix

| Prüfgegenstand | Nachweis |
|---|---|
| Sportergebnisimport | Fachliche `fachlich_bestaetigt`-Fakten und kanalbezogene `redaktionelle_freigabe` sind getrennt; kein Import veröffentlicht automatisch. |
| Redaktionelle Meldungen | Bestehender Meldungsfreigabeprozess bleibt erhalten; Status-RPC benötigt Serverfreigabe. |
| PODIUM | Alle `vm.results[].id` werden zusammen geprüft. |
| Sports-Story | Alle ausgewählten Ergebnis-ID(s) werden mit Personenliste und Kanal geprüft. |
| Broadcast | Kein Local-Storage-Manifest wird als Autorität akzeptiert; Delivery benötigt Server-Token. |
| Social Media | Kanal `social`/`social_media`, getrennte Namens-/Fotoprüfung. |
| Druck/Downloads | Druckkanal `print`, servergebundene Autorisierung vor Export. |
| Direkte API-/DB-Zugriffe | Direkte veröffentlichte Statusänderungen werden durch Trigger blockiert und nur RPC-autorisierte Änderungen zugelassen. |

## Entscheidungen und Berechtigungen

Die Server-RPCs liefern nur:

- `CLEAR`
- `REVIEW_REQUIRED`
- `BLOCKED`
- `TECHNICAL_BLOCK`

Nur `CLEAR` erfüllt die Datenschutzvoraussetzung. Für eine Veröffentlichung
sind zusätzlich eine aktive fachliche Bestätigung und eine aktive kanalspezifische
redaktionelle Freigabe erforderlich.

| Vorgang | Erlaubte Rollen |
|---|---|
| Datenschutz klären | `redaktion`, `oea`, `datenschutz`, `admin` |
| Veröffentlichung | `redaktion`, `oea`, `datenschutz`, `admin` |
| Widerruf | `redaktion`, `datenschutz`, `admin` |
| Ergebnis-/Meldungsstatus ändern | Bestehende fachliche/Rollen-RLS plus zentrale Server-RPC |
| Trainer | Kein redaktioneller Kanalfreigabe-/Widerrufrecht |

Kanalunabhängige Wiederverwendung ist durch Kanalspalte, Quell-Hash,
Listen-Version und eigene Fakten verhindert.

## Datenbankmechanismen

Neue Migration:
`supabase/migrations/20261226070000_output007b1_architecture_completion.sql`

Enthalten sind:

- `output_publication_facts`
- `output_publication_authorizations`
- `output_delivery_tokens`
- `output_delivery_revocations`
- `output_delivery_audit`
- zentrale Namens- und Listenprüf-RPCs
- atomare Mehrquellprüfung
- tokenisierte Delivery-Prüfung
- kanal-/quellgebundener Widerruf
- `SECURITY DEFINER`-RPCs mit festem `search_path`
- Trigger gegen direkte veröffentlichte Statusänderungen

Die Negativlistenwerte werden nicht in öffentlichen Antworten zurückgegeben.
Negativlistenänderungen ändern die Listen-Version; veraltete Authorizations und
Delivery-Tokens werden bei erneuter Prüfung ungültig.

## Auslieferungs- und Widerrufsstrategie

Auslieferungstokens sind kurzlebig, monitor-, kanal-, content- und
authorizationsgebunden. Ein verbundener Monitor pollt alle 30 Sekunden
`output_validate_delivery`. Damit ist ein Widerruf bei laufender Integration
spätestens nach einem Poll plus Transportzeit innerhalb von 60 Sekunden wirksam,
sofern die 30-Sekunden-Pollkonfiguration aktiv ist.

Sperrlistenänderungen und Autorisationswiderrufe heben die Validierung auf.
Replay wird durch Token-Hash, Monitor-ID, Content-Hash und Ablauf begrenzt.
Alte Browser-Manifeste werden verworfen.

**Noch nicht nachgewiesen:** Live-Widerruf auf einem tatsächlich verbundenen
Monitor. Daher ist die maximale Zeit in Produktivumgebung `NOT_RUN`.
Bereits extern heruntergeladene oder veröffentlichte Dateien können technisch
nicht rückwirkend zurückgerufen werden.

## Fünf bekannte PODIUM-/Broadcast-Regressionen

| Nr. | Reproduzierbarer Fehler | Ursache | Korrektur | Vorher | Nachher |
|---|---|---|---|---|---|
| 1 | Alter Broadcast-Manifestsatz konnte lokale Layoutreferenzen rendern. | Manifest wurde als Browserinhalt statt nur als servergebundener Delivery-Inhalt behandelt. | Manifestzugriff blockiert; Server-Token und Pollprüfung. | Lokale Manifestdaten konnten Zielseite beeinflussen. | Kein Rendering ohne gültigen Delivery-Token. |
| 2–4 | Drei Trainer-Fixtures `Desktop`, `kleiner Desktop`, `Mobil` hatten kein `Auth.canDo`. | Fixturemodell war unvollständig, nicht der Produktions-Code. | Synthetischer Trainer erhält `canDo` für UI-Regressionsprüfung. | `TypeError: Auth.canDo is not a function`. | Alle drei Viewports bestehen. |
| 5 | Broadcast-Studio-Test konnte die freigegebene Sammelmeldung ohne neuen Privacy-Gate aufrufen. | Test setzte keinen server-/datenkonformen Privacy-Rückgabewert. | Test mockt jetzt `CLEAR` und prüft weiterhin Status-/Konfliktregeln. | Button konnte ohne Gate auf Output zugreifen. | Output nur bei synthetischem `CLEAR`, Konflikte bleiben gesperrt. |

Zusätzlich wurden die Browsertests für den alten Manifestlayoutpfad auf die
neue Sperre aktualisiert; das OUTPUT-006B-Layout oder Originalbilder wurden
nicht verändert.

## Geänderte Dateien

- `supabase/migrations/20261226070000_output007b1_architecture_completion.sql`
- `slzb-v3/features/privacy/privacy.js`
- `slzb-v3/backend.js`
- `slzb-v3/features/output/podium-output.js`
- `slzb-v3/features/output/sports-story-output.js`
- `slzb-v3/features/output/broadcast-studio.js`
- `slzb-v3/sports-broadcast.html`
- `scripts/dev/test-output-007b1-containment.mjs`
- `tests/privacy/server-security-containment-fixture.sql`
- `tests/privacy/server-security-containment.sql`
- `tests/privacy/output007b1-architecture.test.mjs`
- `tests/e2e/output007b1-security.spec.mjs`
- `tests/e2e/podium-workspace.spec.mjs`
- `tests/e2e/output-layout-polish.spec.mjs`

## Tests

| Prüfbereich | Status | Ergebnis |
|---|---|---|
| Namensmatching | PASS | 11/11 Tests |
| Datenschutz-Negativtests | PASS | 28/28 Tests |
| Architektur-/5-Regressionstests | PASS | 5/5 Tests |
| Konsolidierte Node-Suites | PASS | 159/159 Tests |
| Isolierter PostgreSQL-Race-/Containment-Lauf | PASS | PostgreSQL 16, synthetische Daten, Netzwerk `none` |
| Privacy-Browser-E2E | PASS | 2/2 |
| PODIUM-/Broadcast-Browser-E2E | PASS | 14/14 |
| Direkte API-/SQL-Bypässe | PASS (isoliert) | Direkte Status-/Truncate-/Decision-Zugriffe werden getestet blockiert |
| Race Conditions | NOT_RUN | Keine Live-Supabase-Parallelitätsumgebung |
| Live-Rollen-/Kanalprüfung | NOT_RUN | Kein Live-Supabase-Zugriff |
| Live-Widerruf auf verbundenem Monitor | NOT_RUN | Kein produktiver/isolierter Monitorverbund vorhanden |
| Manipulierte Replay-Manifeste | PASS (Browser) + NOT_RUN (Live) | Manipulation verworfen; echte Token-Replays nicht live ausgeführt |
| XSS / sensible Datenlecks | PASS (synthetisch) | Keine ausführbaren Namenattribute und keine Negativlistenwerte in öffentlichen Fehlern |
| Windows-Pixelvergleich | NOT_RUN | Bekannter separater Restpunkt |
| Produktive Migration | NOT_RUN | Nicht ausgeführt |
| Secret-/Review-/CodeQL-Tools | NOT_RUN | Lokale Secretmuster-, Syntax- und Diffprüfung bestanden |

## Infrastrukturvoraussetzungen

- PostgreSQL-Migration in isoliertem Staging ausführen.
- Bestehende `datenschutz_abgleich_entscheidungen` mit unvollständigen
  Versions-/Quell-/Kanalwerten vor Aktivierung fachlich prüfen.
- Alle echten Rollen, Kanalrechte und Profile gegen die Ziel-RLS prüfen.
- `service_role`-Rechte auf die neuen Tabellen prüfen.
- Token- und Broadcast-Monitor-Polling über HTTPS bereitstellen.
- 30-Sekunden-Poll plus 60-Sekunden-Hartgrenze operational überwachen.
- Öffentliche Tabellengriffe und Supabase-REST-Berechtigungen live testen.

## Aktivierung und Rollback

Aktivierung erst in folgender Reihenfolge:

1. Migration im isolierten Staging ausführen und Report-History prüfen.
2. Fachliche Fakten und kanalspezifische redaktionelle Freigaben für Testdatensätze setzen.
3. Rollen-/API-/Replay-/Race-/Widerrufstests bestehen.
4. Monitor-Polling mit tatsächlichem Token aktivieren.
5. Erst nach unabhängiger Freigabe Produktionsmigration autorisieren.

Bei Fehlern:

- Alle Ausgabestationen auf Fehlerzustand setzen.
- Neue RPC-/Delivery-Funktionen deaktivieren oder keine neuen Authorizations erteilen.
- Bestehende Authorizations und Tokens über `output_revoke_authorization` widerrufen.
- Keine alten Trigger-/RLS-Schutzrechte durch pauschalen SQL-Rollback wieder öffnen.
- Externe Downloads und Veröffentlichungen bleiben außerhalb technischer Rücknahme.

Keine neue Positivliste, parallele Datenschutzverwaltung, automatische
Sportergebnisveröffentlichung oder Änderung freigegebener OUTPUT-006B-Layouts
wurde implementiert.
