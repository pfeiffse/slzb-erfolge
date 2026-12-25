# OUTPUT-007B.1 – Unabhängige Sicherheits- und Integrationsprüfung

## 1. Prüfgrundlage

- Repository: `pfeiffse/slzb-erfolge`
- Geprüfter Implementierungsbranch: `origin/agent/OUTPUT-007B1-negative-list-matching`
- Verbindlicher Prüfcommit: `f3b0375ceec31d19352d45da4af2b7f5cf07b294`
- Tatsächlicher Commit des Prüfstands: `f3b0375ceec31d19352d45da4af2b7f5cf07b294`
- Isolierter Auditbranch: `agent/OUTPUT-007B1-independent-security-review`
- Basis und Arbeitszustand: Das bestehende Report-Commit auf dem Auditbranch wurde mit dem verifizierten Implementierungscommit zusammengeführt. Keine Produktmigration, kein produktiver Datenbankzugriff und keine automatische Veröffentlichung wurden ausgeführt.

Die Identität wurde mit `git ls-remote --heads origin agent/OUTPUT-007B1-negative-list-matching` und `git show -s f3b0375ceec31d19352d45da4af2b7f5cf07b294` verifiziert. Der Commit hat `3aa92771b2cac09fa591bab942f35cd36c56a5b4` als Eltern-Commit.

## 2. Prüfmatrix

| Prüfbereich | Status | Ergebnis |
|---|---|---|
| Verbindliche Branch-/Commit-Identität | PASS | Branch zeigt auf den verbindlichen Commit. |
| A – Negativlisten-Matching | FAIL | Mehrere sichere Codepfade fehlen; siehe Befunde 3–6. |
| B – Datenschutzzustände und Fail-Closed | FAIL | Fehlender Matcher, Stale-Entscheidungen und Cache-Risiko können Freigaben umgehen. |
| C – Redaktionelle Berechtigungen und Audit | FAIL | Browserberechtigung plus RLS sind nicht durchgängig; direkte Statusänderung und Unsicherheitslogik gefunden. |
| D – Broadcast und Manifest | FAIL | Manifeste werden aus manipulierbarem Local Storage vertrauenswürdig geladen, ohne erneute Server-/Listenprüfung. |
| E – Integration und Regression | PASS | Gezielte Podium-, Medien-, Sports-Story-, Import- und Privacy-Suites bestanden. |
| Datenbank und vorbereitete Migration | FAIL | Entscheidungen erlauben nullable Hash-/Versionswerte und keinen kanalbezogenen Datensatzbezug. |
| Technische Sperre bei Listenfehler | PASS | Liste nicht erreichbar wird im geladenen Privacy-Pfad als `BLOCKED` behandelt. |
| Leere erfolgreich geladene Liste | PASS | Leere Liste wird als erfolgreiches Ergebnis behandelt und nicht mit einem Ladefehler verwechselt. |
| Unberechtigte Entscheidungsschreibzugriffe | PASS (RLS) | Migration begrenzt Insert auf eigene `created_by`-ID und aktive Rollen. |
| Bekannter OUTPUT-006B-Pixelreferenzfehler | NOT_RUN | Kein unveränderter Plattform-Pixelvergleich durchgeführt; keine neue Regression daraus abgeleitet. |
| Live-Datenbank und Live-API | NOT_RUN | Keine produktiven Daten oder Migrationen verwendet. |

## 3. Eigenständig ausgeführte Tests

Alle synthetischen Fixtures und Negativtests verwenden keine echten Personen.

| Prüfung | Ergebnis |
|---|---|
| `npm run test:privacy-matching` | PASS, 10/10 |
| `node --test tests/privacy/output007b1-independent-negative.test.mjs` | 11 PASS / 3 FAIL |
| `npm run test:podium-output` | PASS, 24/24 |
| `npm run test:result-import` | PASS, 35/35 |
| `node --test tests/output/result-media.test.mjs tests/output/sports-story-output.test.mjs` | PASS, 32/32 |
| JavaScript-Syntaxcheck aller `slzb-v3/**/*.js`-Dateien | PASS |
| Statisches Matching- und Datenfluss-Routing | PASS beziehungsweise reproduzierbare Befunde |

## 4. Sicherheitsbefunde

### 1. 🔴 CRITICAL – Direkte API-Statusänderung kann personenbezogene Sperre umgehen

**Ursache:** Die Sperrprüfung befindet sich in `slzb-v3/backend.js:684-714` als Browser-/Backend-Helfer, aber nicht in einer Datenbank-RPC oder einem Trigger. Die RLS-Regel `achievements_update` erlaubt dem eigenen Reporter und redaktionellen Rollen, Status direkt zu ändern; die Anon-Policies `widget_public_read` und `widget_participants_read` veröffentlichen Meldungen beziehungsweise Teilnehmer bei Status `Freigegeben` oder `Veröffentlicht`.

**Auswirkung:** Ein authentifizierter Nutzer kann die browserseitige Freigabebedingung umgehen und eine bestätigte Sperre direkt als veröffentlichten Datensatz anlegen.

**Reproduktion:** Mit synthetischem Account direkt `achievements.update({ status: 'Freigegeben' }).eq('id', syntheticId)` ausführen. Danach wird der Datensatz durch die vorhandene öffentliche Widget-Policy sichtbar.

**Empfohlene Korrektur:** Eine serverseitige RPC für autorisierte Statusübergänge implementieren; Sperrliste, Listenversion und Freigabestatus atomar prüfen und nur bei Erfolg publizieren.

### 2. 🟠 HIGH – Mehrwortige Nachnamen werden als fehlende Übereinstimmung behandelt

**Fundstelle:** `slzb-v3/features/privacy/privacy-matching.js:25-38`

**Ursache:** Der Parser setzt den letzten Namenstoken als Nachnamen und alle vorherigen Token als Vornamen. Für `Anna van der Meer` gegen Nachname `van der Meer` entsteht kein zusammenhängender Nachnamensvergleich.

**Auswirkung:** Eine geschützte Person kann als `none` klassifiziert und `CLEAR` werden.

**Reproduktion:** `datenschutzVergleicheNamen('Anna van der Meer', {vorname:'Anna', nachname:'van der Meer'})` ergibt `none`.

**Empfohlene Korrektur:** Mehrere plausible Vor-/Nachnamenpartitionen bewerten und jede Mehrdeutigkeit als `REVIEW_REQUIRED` behandeln.

### 3. 🟠 HIGH – Fehlender Matcher führt automatisch zu CLEAR

**Fundstellen:** `slzb-v3/features/privacy/privacy.js:684-687`, `:719-806`

**Ursache:** Wenn `window.DSMatching.datenschutzFindeTreffer` fehlt, wird eine leere Trefferliste zurückgegeben. Damit wird der Name wie eine erfolgreiche leere Negativliste behandelt.

**Auswirkung:** Bei Ladefehler, fehlendem Skript oder Browserstörung kann eine gesperrte Person als `CLEAR` veröffentlicht werden.

**Reproduktion:** `DSMatching` gezielt entfernen und mit einem vorhandenen Sperreintrag `pruefeDatenschutzKanal(...)` aufrufen.

**Empfohlene Korrektur:** Fehlende Matcher-/Listenvalidierung als technische Sperre behandeln. Kein Matching-Code darf implizit als keine Sperre interpretiert werden.

### 4. 🟠 HIGH – Redaktionelle Entscheidung kann andere Sperrtreffer aufheben

**Fundstellen:** `slzb-v3/features/privacy/privacy.js:719-768`

**Ursache:** Eine `different`-Entscheidung löscht die Sperren aller Treffer für diesen Namen. Eine `identical`-Entscheidung verwendet stattdessen einen unsicheren Treffer und ignoriert die ausgewählte negative `entry.id`.

**Auswirkung:** Eine nicht eindeutige Identität kann einen unabhängigen, eindeutigen Sperreintrag aufheben oder nur einen Teil der Mehrfachtreffer auswerten.

**Reproduktion:** Ein exact blocked Match und ein uncertain match für denselben Namen mit einer `different`-Entscheidung prüfen. Der Pfad kann `CLEAR` zurückgeben.

**Empfohlene Korrektur:** Entscheidung auf `sourceType/sourceId/resultName/negativeEntryId/channel` beziehen und alle verbleibenden Sperren in einer Fail-Closed-Aggregation kombinieren.

### 5. 🟠 HIGH – Stale oder unversionierte Entscheidungen bleiben gültig

**Fundstellen:** `slzb-v3/features/privacy/privacy-matching.js:212-216`; `supabase/migrations/20261225140000_output_007b1_negative_list_matching.sql:16-17`

**Ursache:** Wenn `list_version` oder `source_hash` fehlt, verlangt die Gültigkeitsprüfung keinen Vergleich. Die Migration erlaubt beide Felder als NULL.

**Auswirkung:** Eine `different`- oder `identical`-Entscheidung kann nach Listen- oder Datensatzänderungen weiterwirken.

**Reproduktion:** `datenschutzEntscheidungGilt({decision_type:'different', list_version:null, source_hash:null}, 'v1', 'h1')` ergibt `true`.

**Empfohlene Korrektur:** Hash und Listenversion in der Tabelle NOT NULL machen und bei fehlender oder fehlgeschlagener Listenprüfung niemals eine Entscheidung speichern oder zulassen.

### 6. 🟠 HIGH – Fünf-Minuten-Cache und nicht atomare Ausgabe

**Fundstellen:** `slzb-v3/features/privacy/privacy.js:243-272`, `:637-641`

**Ursache:** Erfolgreich geladene Listen werden fünf Minuten wiederverwendet. `forceListReload` wird nur von einigen Aufrufen verwendet. Listenprüfung und Veröffentlichung sind nicht atomar.

**Auswirkung:** Nach einer neuen Sperre kann eine Ausgabe während der Cache-Laufzeit oder wegen eines gleichzeitigen Listenwechsels freigegeben werden.

**Reproduktion:** Sperreintrag setzen, danach einen nicht erzwungenen Kanalcheck ausführen; innerhalb von fünf Minuten kann ein veraltetes `CLEAR` bleiben. Erzwingung lädt die Liste aktuell.

**Empfohlene Korrektur:** Keine lokale Cache-Freigabe als langjähriger Trust Boundary; Listenversion unmittelbar vor Delivery prüfen und serverseitig atomisch sperren.

### 7. 🟠 HIGH – Manipulierbares oder veraltetes Broadcast-Manifest

**Fundstellen:** `slzb-v3/sports-broadcast.html:1965-2002`

**Ursache:** Der Monitor lädt den Manifestinhalt direkt aus `localStorage` und entfernt ihn. Es erfolgt keine erneute Datenschutzprüfung oder Server-/Listenvalidierung.

**Auswirkung:** Ein manipulierbares oder altes Manifest kann gesperrte Namen, Fotos oder Ergebnisse umgehen. Bereits angezeigte Inhalte werden nicht bei Listenänderung aktiv entfernt.

**Reproduktion:** Ein synthetisches Manifest mit zuvor gesperrter Person in `localStorage[manifestId]` speichern und den Monitor mit derselben Manifest-ID öffnen.

**Empfohlene Korrektur:** Manifestinhalt mit serverseitiger Signatur/versionierter Sperrentscheidung absichern, beim Load erneut prüfen und bestehende Monitorinstanzen auf Listenänderung widerrufen.

### 8. 🟡 MEDIUM – Entscheidungen fehlen kanalbezogene Reuse-Grenze

**Fundstellen:** `slzb-v3/features/privacy/privacy.js:677-681`; `supabase/migrations/20261225140000_output_007b1_negative_list_matching.sql:6-19`

**Ursache:** Der Source-Hash enthält Datenart, Datensatz-ID und Namen, aber keinen Ausgabekanal. Die Datenbank speichert ebenfalls kein Kanalfeld.

**Auswirkung:** Eine Entscheidung kann zwischen Social, Homepage oder anderen Ausgabekanälen wiederverwendet werden, obwohl Namens- und Fotosperren kanalabhängig sind.

**Empfohlene Korrektur:** Kanal in Source-Hash und Entscheidungsschema aufnehmen und Lookup nach Kanal einschränken.

### 9. 🟡 MEDIUM – Redaktionelle Rollen nicht konsistent

**Fundstelle:** `slzb-v3/features/privacy/privacy.js:588-600`, `:860-875`

**Ursache:** Die UI erlaubt `bearbeiten` und `freigeben` für redaktionelle Datenschutzentscheidungen. Die serverseitige RLS erlaubt nur `redaktion`, `oea`, `datenschutz` und `admin`.

**Auswirkung:** Die UI erzeugt für unberechtigte Rollen Fehlversuche statt eines konsistenten serverseitig geprüften Ablaufs. Diese Migration verhindert direkten Erfolg durch RLS, aber die Inkonsistenz erschwert sichere Bedienung.

**Empfohlene Korrektur:** Dieselbe Rollenmenge in UI und Server verwenden und eine zentrale serverseitige Entscheidungsfunktion bereitstellen.

## 5. Namensmatching-Matrix

Die geforderten Kerntests wurden in `tests/privacy/output007b1-independent-negative.test.mjs` reproduziert:

| Fall | Ergebnis |
|---|---|
| Anna Müller / Müller, Anna | PASS – normalisiert exact |
| Anna Maria Müller / Anna Müller | PASS – possible/review |
| Max Paul Schneider / Max Schneider | PASS – possible/review |
| Sophie Neumann / Sofie Neumann | PASS – uncertain/review |
| Leon Schmidt / Leon Schmitt | PASS – uncertain/review |
| Marie-Luise Weber / Marie Luise Weber | PASS – exact |
| Anna Müller / Anna Müller und Anna Maria Müller | PASS – Mehrdeutigkeit wird review/blocked behandelt |
| Max Müller / Max Meier | PASS – keine Zuordnung |
| Mehrere Mittelnamen, Initialen, umlaut-/akzentierte Namen | PASS beziehungsweise REVIEW |
| Vertauschte Reihenfolge / ungewöhnliche Leerzeichen | PASS – keine unsichere exact-Zuordnung |
| Leere und beschädigte Eingaben | PASS – keine exact-Zuordnung |
| Sehr lange Eingaben | PASS – kein Absturz, keine exact-Zuordnung |
| Mehrwortiger Nachname | FAIL – keine secure match partition |

## 6. Rollen- und Berechtigungsprüfung

**Serverseitig geprüft, aber nicht live ausgeführt:** Die vorbereitete Migration begrenzt `SELECT` und `INSERT` auf authentifizierte aktive Rollen. `INSERT` verlangt außerdem `created_by = auth.uid()`. Keine `UPDATE`-/`DELETE`-Policy ist in der Migration vorhanden, daher werden diese Operationen für authentifizierte Nutzer nicht ausdrücklich zugelassen.

**Browserseitig gefunden:** Eine Meldungsfreigabe nutzt `Backend.client` direkt und prüft nur browserseitig. Dadurch ist die Statusänderung nicht an die Sperrprüfung gebunden. `bearbeiten` und `freigeben` werden für die redaktionelle UI zugelassen, während RLS eine engere Rollenmenge verlangt.

**Audit:** Die Migration protokolliert Bearbeiter-ID, Zeitpunkt, Entscheidung, Begründung und Datenbezug. Das Feld `reason` ist notwendig. `result_name` enthält personenbezogene Daten und sollte nur berechtigten Rollen zugänglich sein; die Select-Policy erfüllt das für Rollen, nicht für anon.

## 7. Datenschutz- und Broadcast-Integration

Negativ- und technische Sperren werden im geladenen Kanalpfad fail-closed behandelt. Unsichere Treffer erzeugen zunächst `REVIEW_REQUIRED` und werden nur bei einer nicht passenden redaktionellen Entscheidung freigegeben. Die bestehenden Löcher – direktes API-Statusupdate, fehlender Matcher, stale Cache und manipulable Manifeste – verhindern jedoch eine eindeutige Freigabe für das gesamte System.

Eine automatische Sportergebnisveröffentlichung wurde in der verifizierten Codebasis nicht als aktiver Scheduler gefunden; keine Veröffentlichung wurde ausgeführt.

## 8. Datenbank- und Migrationsrisiken

- Die Migration ist vorbereitet und wurde nicht ausgeführt.
- RLS und Insert-Policy sind vorhanden.
- `list_version` und `source_hash` sind nullable, entgegen der Safe-Gültigkeitsanforderung.
- Kein Kanalfeld und kein eindeutiger Kanalbezug.
- Keine Update-/Delete-Policy in der Migration; diese Operationen sind ohne bestehende Table-Policies nicht als freigegeben anzusehen.
- Keine Live-Race-Tests mit parallelen Listenänderungen ausgeführt.

## 9. Priorisierte Korrekturempfehlungen

1. CRITICAL: Serverseitige Publikations-RPC mit Sperrprüfung und atomarem Statusübergang einführen.
2. HIGH: Fehlenden Matcher, Mehrwort-Nachnamen und alle Kandidaten/Mehrfachtreffer fail-closed korrigieren.
3. HIGH: Stale Cache, Manifest-Revalidierung und Listen-/Lieferungs-Race beheben.
4. HIGH: Redaktionelle Entscheidungen nach Entry-ID und Kanal binden; `different` darf keine unabhängigen exact blockiert-Treffer aufheben.
5. MEDIUM: NOT NULL für `list_version` und `source_hash`, Kanalspalte und konsistente Rollen.

## 10. Regression und Nicht ausführbare Prüfungen

PASS: Privacy-Matching, Ergebnisimport, Podium-/Broadcast-Ausgabe, Medien-/Sports-Story-Regressionen und JavaScript-Syntax.

NOT_RUN:
- Live-Supabase-RLS und API-Rollentests.
- Parallelitäts- und Listenwechsel-Race mit echter Datenbank.
- Browser-/Playwright-End-to-End-Flow.
- bereits angezeigte Inhalte bei Sperrlistenänderung live widerrufen.
- Live-Manipulation öffentlicher Monitor-Manifeste.
- Bekannter OUTPUT-006B-Pixelreferenzfehler (separat).

## 11. Gesamtstatus

# `FIXES_REQUIRED`

Mehrere nachgewiesene HIGH/CRITICAL-Schwachstellen verhindern eine sichere Freigabe für 007B.2. Insbesondere direkter Datenbank-Statuswechsel, fehlender Matcher-Fail-Closed, Mehrwort-Nachnamen, stale Entscheidungen und veraltete/manipulierbare Broadcast-Manifeste müssen korrigiert oder durch serverseitige Kontrollpunkte neutralisiert werden.
