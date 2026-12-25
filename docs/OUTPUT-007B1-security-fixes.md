# OUTPUT-007B.1 – Sicherheitskorrekturen

## Status und Prüfgrundlage

**Gesamtstatus: `BLOCKED`**

Der geprüfte Auditstand war verfügbar und vollständig:

- Repository: `pfeiffse/slzb-erfolge`
- Audit-Branch: `agent/OUTPUT-007B1-independent-security-review`
- Tatsächlicher Audit-HEAD und Basiscommit: `139808655a8c535b140ec1a605e458e4bb4d7851`
- Genannter Implementierungscommit: `f3b0375ceec31d19352d45da4af2b7f5cf07b294`
- Der Audit-HEAD liegt drei Commits nach dem Implementierungscommit; der Merge-Base ist exakt der genannte Implementierungscommit.
- Der Auditbericht und die unabhängigen Negativtests waren im Audit-HEAD vorhanden: `docs/OUTPUT-007B1-independent-security-review.md` (216 Zeilen) und `tests/privacy/output007b1-independent-negative.test.mjs` (265 Zeilen).
- Korrekturbranch: `agent/OUTPUT-007B1-security-fixes`
- Implementierungscommit: `60f02e1181948f21022617356fca239ec34134dd`

Die Negativ-Liste `datenschutz_widerspruch` bleibt die maßgebliche Liste; es wurde keine Positiv-Liste eingeführt. Es wurden weder eine Datenbankverbindung noch Produktivdaten verwendet. Die SQL-Migration wurde ausschließlich vorbereitet und **nicht ausgeführt**.

`BLOCKED` ist erforderlich: Die Datenbank-RPCs für Ausgabe und Statuswechsel sind absichtlich fail-closed und liefern derzeit immer `false`. Das schließt Veröffentlichungswege sicher, bietet aber noch keinen atomaren, serverseitig geprüften Freigabepfad. Broadcast-Manifeste und die öffentliche Sport-Broadcast-Seite bleiben bis dahin deaktiviert. Ein Status `READY_FOR_INDEPENDENT_RETEST` wäre daher irreführend.

## Auditbefunde und Korrekturen

| Befund | Korrektur / Fundstelle |
|---|---|
| **1 – CRITICAL: direkter Statuswechsel umging die Browserprüfung.** | `DB.statusWechsel` verwendet für Veröffentlichungsstatus ausschließlich `datenschutz_gepruefter_statuswechsel` (`slzb-v3/backend.js:681-739`). Die vorbereitete Migration blockiert Insert/Update veröffentlichter Status, entzieht `anon`-Leserechte und widerruft den alten `change_achievement_status`-RPC (`supabase/migrations/20261225211000_output_007b1_security_fixes.sql:114-143, 195-217`). Die neuen RPC-Platzhalter verweigern derzeit jede Freigabe (`:146-179`). |
| **2 – HIGH: mehrteilige Nachnamen konnten als kein Treffer gelten.** | Namenspartitionen berücksichtigen mehrere Vor-/Nachnamen, Initialen, Bindestriche und umgekehrte Reihenfolge. Umgekehrte oder unscharfe Zuordnungen bleiben `possible`/`uncertain`, nie `exact` (`slzb-v3/features/privacy/privacy-matching.js:25-53, 145-181`). Lange Eingaben sind begrenzt. |
| **3 – HIGH: fehlender Matcher konnte `CLEAR` ergeben.** | Liste wird bei jeder Prüfung frisch geladen; fehlende/ungültige Daten, Matcher oder kryptografische Hashfunktion führen zu `BLOCKED`. Eine erfolgreiche leere Liste bleibt von einem Abfragefehler unterscheidbar (`slzb-v3/features/privacy/privacy.js:230-296, 601-703`). |
| **4 – HIGH: redaktionelle Entscheidungen konnten unabhängige Treffer aufheben.** | Entscheidungen sind an konkrete Negativlisten-ID, Datensatz, Quell-Hash, Listen-Version und Kanal gebunden. `different` wirkt nur auf den konkret geprüften unsicheren Eintrag; exakte Treffer bleiben bestehen. Entscheidungen können nicht aktualisiert oder gelöscht werden; bestätigte `identical`-Entscheidungen können nicht durch `different` überschrieben werden (`privacy.js:520-599, 704-835`; Migration `:43-112`). |
| **5 – HIGH: veraltete/unversionierte Entscheidungen blieben gültig.** | Listen- und Quellfingerprints verwenden SHA-256; Gültigkeit verlangt nichtleere, exakt übereinstimmende Version, Quell-Hash und Kanal (`privacy.js:272-288, 520-558`; `privacy-matching.js:226-241`). Die Migration verlangt nicht-null Werte und hält vor manueller Prüfung vorhandener Altentscheidungen an (`supabase/migrations/20261225211000_output_007b1_security_fixes.sql:8-34`). |
| **6 – HIGH: Cache und Listen-/Lieferungs-Race.** | Der fünfminütige Freigabe-Cache wurde entfernt. Zusätzlich muss jeder lokale `CLEAR` die serverseitige RPC erfolgreich passieren; die RPC ist derzeit fail-closed (`privacy.js:230-296, 601-930`; Migration `:146-179`). Damit wird aktuell keine Race-anfällige Freigabe erteilt. Ein atomarer erfolgreicher Pfad und Live-Race-Tests fehlen noch und sind Aktivierungsvoraussetzung. |
| **7 – HIGH: manipulierbares oder altes Broadcast-Manifest.** | Manifest-Inhalt wird auf der Monitor-Seite nicht mehr gelesen, geparst oder gerendert; bekannte Broadcast-Manifest-Schlüssel werden verworfen. Manifest-Erzeugung und die öffentliche Broadcast-Seite sind gesperrt (`slzb-v3/sports-broadcast.html:1965-1974, 4052-4060`; `features/output/broadcast-studio.js:2878-2880, 3235-3237, 3702-3704`). Anonyme Tabellenzugriffe werden zusätzlich in der vorbereiteten Migration blockiert (`:195-217`). |
| **8 – MEDIUM: Entscheidungen waren nicht kanalgebunden.** | Kanal ist Bestandteil von Quell-Hash, Lookup und Speicherung (`privacy.js:520-599, 704-713`); die Migration ergänzt Kanalspalte und zulässige Kanalwerte (`supabase/migrations/20261225211000_output_007b1_security_fixes.sql:8-34`). |
| **9 – MEDIUM: redaktionelle Rollen waren inkonsistent.** | Client prüft dieselbe Rollenmenge wie die vorbereitete RLS-Regel (`redaktion`, `oea`, `datenschutz`, `admin`); Inserts binden `created_by` an `auth.uid()`. Audit-Zeitpunkt, Bearbeiter, Entscheidung und Begründung bleiben unveränderlich erhalten (`privacy.js:564-599`; Migration `:43-112`). Live-Rollentests sind noch offen. |
| **XSS / sensible Details.** | Personenwerte werden nicht mehr in ausführbare `onclick`-Ausdrücke interpoliert, sondern HTML-escaped als `data-*` transportiert und validiert (`features/editorial/achievement-detail.js:458-466`; `privacy.js:1078-1117`). Sperrfehler sind generisch und enthalten keine Negativlistenwerte (`privacy.js:1193-1200`; `backend.js:710-739`). Broadcast-Manifeste werden nicht in Browserlogs geschrieben. |

## Geänderte Dateien

- `slzb-v3/features/privacy/privacy-matching.js` – sichere Namenspartitionen, unsichere Treffer und vollständige Frischeprüfung.
- `slzb-v3/features/privacy/privacy.js` – frisches Fail-Closed-Laden, SHA-256-Versionen, Quell-/Kanalbindung, begrenzte redaktionelle Entscheidungen und serverseitiger Ausgabepunkt.
- `slzb-v3/backend.js` – Statusfreigabe über serverseitige RPC; Fehler bleiben generisch und gesperrt.
- `slzb-v3/features/editorial/achievement-detail.js` – Personenwerte aus ausführbaren Attributen entfernt.
- `slzb-v3/features/output/broadcast-studio.js` – personenbezogene Meldungsausgabe prüft serverseitig; Manifest-Erzeugung ist bis zur sicheren RPC deaktiviert.
- `slzb-v3/features/output/sports-story-output.js` – Export benötigt eine erfolgreiche Datenschutzprüfung.
- `slzb-v3/features/output/jtfo.js` – fehlende Personendaten führen nicht mehr zu automatischer Freigabe.
- `slzb-v3/features/athletes/profiles.js` – Posterexport prüft vor dem Download.
- `slzb-v3/sports-broadcast.html` – Manifest- und automatische öffentliche Ausgabe deaktiviert.
- `supabase/migrations/20261225211000_output_007b1_security_fixes.sql` – vorbereitete Fail-Closed-RLS-/Berechtigungs- und Trigger-Korrekturen.
- `tests/privacy/negative-list-matching.test.mjs` – zusätzliche Fälle für mehrere Vornamen, Namensreihenfolge, Initialen und zusammengesetzte Nachnamen.
- `tests/privacy/output007b1-independent-negative.test.mjs` – unabhängige Negativtests auf erwartete sichere Eigenschaften aktualisiert und um API-, Manifest-, XSS-, Cache- und Leckageprüfungen ergänzt; keine Tests übersprungen oder abgeschwächt.
- `docs/OUTPUT-007B1-security-fixes.md` – dieser Abschlussbericht.

## Vorher-/Nachher-Tests

| Prüfung | Vorher (Auditbasis) | Nachher |
|---|---:|---:|
| Unabhängige Datenschutz-Negativtests | 11/14 bestanden, 3 fehlgeschlagen | 28/28 bestanden (bestehende Matching- plus unabhängige Tests) |
| `npm run test:privacy-matching` | 10/10 bestanden | 11/11 bestanden |
| PODIUM | 24/24 bestanden | 24/24 bestanden |
| Import | 35/35 bestanden | 35/35 bestanden |
| Ergebnis-/Medien-/Sports-Story | 32/32 bestanden | 32/32 bestanden |
| Meldungs-/Submission-Regressionen | Auditbericht: PASS, keine Anzahl ausgewiesen | 33/33 bestanden |
| Syntax aller geänderten JavaScript-Dateien und Inline-JS | PASS im Auditbericht für damaligen Stand | PASS |
| `git diff --check` | – | PASS |
| Lokaler Secret-Muster-Scan geänderter/neu angelegter Dateien | – | PASS, keine Treffer |

Das Meldungsregressionsergebnis stammt aus `node --test tests/submissions/*.test.mjs`. Der unabhängige Testsatz wurde nicht entfernt oder übersprungen; bestehende Assertions, die den vorherigen Fehlerzustand erwarteten, prüfen nun den sicheren Sollzustand.

## NOT_RUN / verbleibende Risiken

- **NOT_RUN:** Live-Supabase-RLS-, Berechtigungs- und API-Tests; es wurde keine Datenbankverbindung hergestellt.
- **NOT_RUN:** parallele Listenänderungs-/Widerrufs-Race-Tests mit PostgreSQL. Die fail-closed RPC gibt derzeit keine Freigabe zurück.
- **NOT_RUN:** Playwright-/Browser-End-to-End-Tests für tatsächliche XSS- und Manifestmanipulation.
- **NOT_RUN:** SQL-Ausführung oder SQL-Parserprüfung (`psql` und `pglast` waren nicht verfügbar).
- **NOT_RUN:** `scripts/audit/smoke-test.ps1` und `scripts/dev/verify.ps1`; `pwsh` war nicht verfügbar.
- **NOT_RUN:** dedizierte `secret_scanning`- und koordinierte `parallel_validation`/CodeQL-Tools waren in dieser Sitzung nicht verfügbar. Ein lokaler Secret-Muster-Scan wurde ausgeführt.
- **NOT_RUN:** OUTPUT-006B-Pixelreferenzvergleich; dieser Auditpunkt bleibt separat.
- **NOT_RUN:** Migration in Staging oder Produktion; dies war ausdrücklich untersagt.

Die kanalgebundene Identität einer Entscheidung ist umgesetzt, aber eine unterschiedliche Rollenberechtigung pro Kanal ist nicht definiert oder durchgesetzt: aktuell gibt es nur die allgemeine Ausgabeberechtigung und eine gemeinsame Rollenliste für redaktionelle Klärungen. Vor Aktivierung muss die fachlich verantwortliche Stelle eine Kanal-Rollenmatrix festlegen und diese serverseitig erzwingen; die Live-Rollen-/Kanaltests sind deshalb ebenfalls `NOT_RUN`.

Die Sicherheitsmigration hält absichtlich an, wenn vorhandene redaktionelle Entscheidungen keine vollständigen Versions-/Quell-Hashes oder keinen Kanal haben. Vor einer Aktivierung sind diese Altentscheidungen manuell und nachvollziehbar zu prüfen; die Migration löscht sie nicht. Danach muss ein unabhängig geprüfter SQL-Matcher samt atomarer RPC für alle Quellen/Kanäle implementiert und in Staging gegen Widerrufe, parallele Listenänderungen, Rollen und direkte API-Aufrufe getestet werden. Erst nach diesen Schritten dürfen die Fail-Closed-Platzhalter ersetzt und die Migration kontrolliert aktiviert werden.

Die automatische Sportergebnisveröffentlichung bleibt in diesem Branch deaktiviert: `broadcastBootstrap` startet weder `load()` noch den fünfminütigen Poller, und die Manifest-Erzeuger beenden sich vor dem Schreiben personenbezogener Inhalte. Das ist lokal und durch Tests belegt; es ist keine Aussage über einen bereits deployten Produktionsstand. Da Datenbankänderungen und Deployment nicht ausgeführt wurden, ist der Auditbefund in einer bereits laufenden Produktionsumgebung durch diesen lokalen Branch noch nicht behoben. Bis Migration und sichere Server-RPC aktiviert sind, bleiben sämtliche personenbezogenen öffentlichen Ausgaben gesperrt.
