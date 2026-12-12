# STAGING-001 – Schema- und Staging-Bedarf

**Status: HUMAN_DECISION_NEEDED**

**Stand: 2026-12-12**
**Umfang dieses Dokuments:** Repository-Analyse und Vorschlag; keine Datenbank-, Auth-, RLS-, Secret-, CI- oder Supabase-Infrastrukturänderung.

## Entscheidungsgrundlage und Statussemantik

Der übermittelte Auftrag enthält anstelle der vier angekündigten produktiven
Metadatenausgaben den Platzhalter `[HIER DIE VIER AUSGABEN EINFÜGEN]`. Damit
liegen in dieser Bearbeitung **keine produktiven Metadaten** vor. Kein Element
kann deshalb als `PRODUCTION_SCHEMA_CONFIRMED` markiert werden. Aussagen unten
zu Repository-Definitionen beruhen auf den eingecheckten Quellen, insbesondere
`supabase/migrations/20261130154835_remote_schema.sql`,
`supabase/migrations/20261210081500_competition_result_media.sql`,
`supabase/migrations/20261210084500_competition_result_storage.sql` und den
Workspace-Modulen unter `slzb-v3/features/`.

Die Statuswerte bezeichnen den Beleg für die Definition, nicht die
Produktionsfreigabe:

- `REPOSITORY_CONFIRMED`: eine Definition ist im Repository vorhanden.
- `PRODUCTION_SCHEMA_CONFIRMED`: die Definition wurde durch die bereitgestellten
  produktiven Metadaten bestätigt. Derzeit für kein Element belegt.
- `NEEDS_PRODUCTION_SCHEMA_CONFIRMATION`: eine weitere strukturelle
  Produktionsinventur ist nötig; im Code wurde dafür keine konkrete fehlende
  Definition gefunden.
- `CODE_REFERENCED_SCHEMA_MISSING`: Code oder Policies referenzieren das
  Element, aber weder Repository noch gelieferte produktive Metadaten belegen
  seine Definition.

Repository-Definitionen sind keine Bestätigung, dass der aktuelle
Produktionsstand damit übereinstimmt. Die gleichnamige Datei
`docs/technical/STAGING-001_SCHEMA_NEEDS_ANALYSIS.md` war im untersuchten
Repository-Stand noch nicht vorhanden; dieses Dokument legt die Analyse neu an.

## Schemaelemente und Status

| Schemaelement | Status | Repository-Beleg / offene Prüfung |
|---|---|---|
| `competitions` | `REPOSITORY_CONFIRMED` | Tabelle mit `id`, `name`, `organizer`, `location`, `starts_on`, `ends_on`, `level`, `sport_id`; `competitions`-Lese-Policy ist dokumentiert. Produktionsspalten, Constraints und Policies abgleichen. |
| `athleten_profile` | `REPOSITORY_CONFIRMED` | Tabelle und RLS sind in der Schema-Migration enthalten. Lokale Dateien zeigen unterschiedliche historische Spalten-/Policyvarianten (`aktiv`, `name`, `storage_bucket`); Produktionsdefinition und aktive Policies exakt abgleichen. |
| `sports` | `REPOSITORY_CONFIRMED` | DDL mit `id`, `name`, `code`, `category`, `active`, `disciplines`; Lese-Policy vorhanden. Produktionsdatenwerte sind nicht Bestandteil dieser Analyse und dürfen nicht als Fixture übernommen werden. |
| `profiles` | `REPOSITORY_CONFIRMED` | Tabelle mit `user_id`, `username`, `display_name`, `role`, `active`, `created_at`; Policies beschränken Fremdprofile auf Admin. Produktions-FK/Trigger-Beziehung zu Auth prüfen. |
| `app_role` | `REPOSITORY_CONFIRMED` | Enum im Repository: `trainer`, `redaktion`, `oea`, `datenschutz`, `admin`, `mitarbeiter`, `schueler`. Produktionslabels und Reihenfolge noch strukturell bestätigen. |
| `slzb_user_active()` | `REPOSITORY_CONFIRMED` | Repository-Body prüft `profiles.user_id = auth.uid()` und `active = true`. Produktions-Body, Owner, `search_path` und EXECUTE-Rechte fehlen. |
| `slzb_has_role(app_role[])` | `REPOSITORY_CONFIRMED` | Repository-Body vergleicht `current_user_role()` mit erlaubten Enumwerten. Produktions-Body, Owner, `search_path` und EXECUTE-Rechte fehlen. |
| `current_user_role()` | `REPOSITORY_CONFIRMED` | Repository-Body liest die aktive Rolle aus `profiles`. Produktionsdefinition und EXECUTE-Rechte fehlen. |
| `auth.uid()` / `auth.users` | `CODE_REFERENCED_SCHEMA_MISSING` | In Policies und FKs referenziert; Supabase-plattformverwaltet und nicht als eigenes Repository-DDL enthalten. Produktions-/Staging-Auth-Verhalten und FK-Ziele strukturell bestätigen. |
| `achievements` | `REPOSITORY_CONFIRMED` | Tabelle, Enum `achievement_status`, RLS und FK-Bezüge zu Veranstaltung, Sportart und Athletenprofil im lokalen Snapshot. Produktionsschema sowie verwendete Statusübergänge bestätigen. |
| `achievement_participants` | `REPOSITORY_CONFIRMED` | Tabelle und Policies im lokalen Snapshot; vom Meldungsworkflow verwendet. |
| `achievement_media` | `REPOSITORY_CONFIRMED` | Tabelle/Policies im lokalen Snapshot. Für reine Ausgaben ohne Upload nicht zwingend; erforderlich, falls der ausgewählte E2E-Ausgabepfad Medien lädt oder anlegt. |
| `competition_participants` | `CODE_REFERENCED_SCHEMA_MISSING` | Workspace und Veranstaltungsverwaltung lesen/verwenden die Tabelle; keine DDL-Definition in den erfassten Repository-Migrationen. |
| `competition_entries` | `CODE_REFERENCED_SCHEMA_MISSING` | Startverwaltung, Workspace und Broadcast lesen bzw. schreiben Starts; keine DDL-Definition in den erfassten Repository-Migrationen. |
| `competition_entry_participants` | `CODE_REFERENCED_SCHEMA_MISSING` | Startverwaltung verwendet die Relation für Teilnehmer eines Starts; keine DDL-Definition im Repository gefunden. Spalten und Kardinalität bestätigen. |
| `competition_results` | `CODE_REFERENCED_SCHEMA_MISSING` | Workspace, Ergebnis-UI und Veranstaltungsverwaltung referenzieren die Tabelle; keine DDL-Definition im Repository gefunden. |
| `competition_result_participants` | `CODE_REFERENCED_SCHEMA_MISSING` | Ergebnis-UI und Profilansicht referenzieren die Relation; keine DDL-Definition im Repository gefunden. |
| `create_competition_result_with_participants(...)` RPC | `CODE_REFERENCED_SCHEMA_MISSING` | Ergebnis-UI ruft diese RPC auf; Implementierung, Signatur, Transaktionsverhalten und Grants fehlen im Repository. |
| `competition_result_media` | `REPOSITORY_CONFIRMED` | DDL, Constraints, Indizes und Tabellen-RLS im Migrationsskript vom 2026-12-10. Produktionsstand separat bestätigen. |
| Storage-Bucket `achievement-media` | `CODE_REFERENCED_SCHEMA_MISSING` | Tabellen-/Storage-Policies referenzieren den Bucket, ein Bucket-Setup ist nicht als ausführbare Definition vorhanden. Bucket-Einstellungen und tatsächliche Policies fehlen. |
| `storage.objects`, `storage.foldername(name)` | `CODE_REFERENCED_SCHEMA_MISSING` | Supabase-Storage-Objekte und -Funktion werden in der lokalen Policy-Migration benutzt, sind aber plattformverwaltet. Staging-Version, Policy-DDL und Grants bestätigen. |
| `veranstaltungs_workspace` | `REPOSITORY_CONFIRMED` | Lokale Schema-Migration enthält Tabelle und Policies. Die aktuellen sechs Flows arbeiten hauptsächlich mit der stabilen `competitions.id`; Notwendigkeit dieser separaten Legacy-Ausgabetabelle für E2E noch klären. |
| Relevante Views | `NEEDS_PRODUCTION_SCHEMA_CONFIRMATION` | Für die sechs Flows wurde in den betrachteten Frontend-Modulen kein direkter View-Aufruf gefunden. Produktionsinventur muss Views und deren Abhängigkeiten dennoch erfassen, damit verborgene Abhängigkeiten nicht übersehen werden. |
| Weitere Workspace-RPCs/Enums | `NEEDS_PRODUCTION_SCHEMA_CONFIRMATION` | Neben den konkret genannten RPCs ist eine Produktionsinventur der RPCs/Enums nötig. `achievement_status` ist lokal definiert; weitere für die sechs Flows benötigte Enums sind im Repository nicht belegt. |

Die in der Schema-Migration enthaltenen RLS-Definitionen sind
Repository-Belege, keine produktiven Policy-Metadaten. Besonders für die
zentralen Tabellen `competition_participants`, `competition_entries` und
`competition_results` fehlt im Repository die Policy-Definition.

## Staging-Abhängigkeitsmatrix

Die Matrix bildet die im Code erkennbaren Mindestabhängigkeiten ab. Nicht
belegte Tabellenfelder, Grants und Policybedingungen bleiben bis zum
Metadatenabgleich offen.

| Flow | Daten-/Schemaabhängigkeiten | Kritische Lücke vor Staging |
|---|---|---|
| E2E-01 Anmeldung → Veranstaltung → Workspace | Supabase Auth (`auth.users`, `auth.uid()`), `profiles`, `app_role`, `slzb_user_active()`, `slzb_has_role(...)`, `current_user_role()`, `competitions`, `sports`; Workspace-Kontext verwendet `competitionId`. | Auth-/Profileinrichtung, Rollen- und Lesepolicies sowie echte `competitions`-Spalten bestätigen. |
| E2E-02 Workspace → Teilnehmende → zurück | `competitions`, `competition_participants`, `athleten_profile`; `sports` für Sportkontext. | DDL, FK, Statuswerte und SELECT-Policies für `competition_participants` bestätigen. |
| E2E-03 Workspace → Starts → zurück | `competition_entries`, `competition_entry_participants`, `competition_participants`, `athleten_profile`, `sports`. | DDL, Relationen, Constraints, Schreib-/Lesepolicies und Startstatuswerte bestätigen. |
| E2E-04 Workspace → Ergebnis erfassen → zurück | `competitions`, `sports`, `athleten_profile`, `competition_results`, `competition_result_participants`, RPC `create_competition_result_with_participants(...)`; ggf. `competition_entries` zur Verknüpfung eines Ergebnisses mit einem Start. | RPC-Body, genaue Signatur, Grants, Fehler-/Rollback-Verhalten und Policies fehlen. Ohne diese ist weder reproduzierbare Fixture-Erzeugung noch minimaler Rollenentscheid möglich. |
| E2E-05 Workspace → Meldung erstellen → zurück | `achievements`, `achievement_participants`, `achievement_status`, `profiles`, `app_role`, `auth.uid()`, `slzb_user_active()`, `slzb_has_role(...)`, `current_user_role()`, ggf. RPC `next_achievement_no()`, sowie `competitions`/`sports` für den Vorbezug. | Lokale DDL und Policies vorhanden, aber Produktionsschema/-Policy und aktive Statusübergänge müssen übereinstimmend bestätigt werden. |
| E2E-06 Workspace → Ausgaben/Broadcast → zurück | `competitions`, `competition_entries`, `competition_participants`, `athleten_profile`, `competition_results`, `competition_result_participants`; je nach Ausgabe zusätzlich `achievements`, `achievement_participants`, `achievement_media`, `competition_result_media` und Storage. | Festlegen, ob der Test nur generierte Ausgabe rendert oder auch Dateien lädt/hochlädt. Für Upload sind Bucket, Storage-Policies und Rolle zwingend. |

`competition_result_media` ist lokal dokumentiert; die aktive Storage-Policy
erlaubt Insert/Update/Delete nur aktiven Konten mit Rolle `redaktion`, `oea`
oder `admin` im Bucket `achievement-media` und unter dem Pfadpräfix
`competition-results`. Das ist für die minimalen sechs Flows vermeidbar, wenn
E2E-06 ausschließlich synthetische Ergebnisdaten rendert und keinen
Medien-Upload testet.

Direkt aufgerufene oder durch Policies notwendige Funktionen/Typen:

- `slzb_user_active()` und `slzb_has_role(ARRAY[...]::app_role[])` sind im
  Repository definiert und mehrfach in RLS-Policies benutzt.
- `app_role` ist ein Enum; Array-Casts in Policies hängen von den produktiven
  Labels ab.
- `auth.uid()` liefert den Auth-User-Kontext für RLS und Autoren-/User-IDs.
  Es ist Supabase-plattformverwaltet; in Staging muss die Auth-Integration
  denselben Kontext wie im echten Login setzen.
- `current_user_role()` ist die Repository-Abhängigkeit, die
  `slzb_has_role(...)` nutzt.
- `create_competition_result_with_participants(...)` ist eine explizite
  Ergebnis-RPC-Referenz ohne Repository-Implementierung.
- `next_achievement_no()` ist im lokalen Snapshot definiert und wird vom
  Meldungscode verwendet; Produktionsverfügbarkeit und Rechte prüfen.
- Für die sechs Flows wurde kein direkter View- oder zusätzlicher Enum-Aufruf
  identifiziert. Diese Abwesenheit ersetzt keine Produktionsinventur.

## Noch benötigte Schema-Metadaten

Vor einem reproduzierbaren Aufbau sind ausschließlich strukturelle
Metadaten erforderlich, keine Produktionsdatensätze:

1. **Die vier im Auftrag angekündigten Ausgaben erneut bereitstellen** oder
   die SQL-Ergebnisse als schema-only Export übermitteln. Die derzeitige
   Nachricht enthält nur den Platzhalter.
2. Für `competitions`, `athleten_profile`, `sports`,
   `competition_participants`, `competition_entries`,
   `competition_entry_participants`, `competition_results` und
   `competition_result_participants`: Spaltenreihenfolge, Typen,
   Nullbarkeit, Defaults, PK, FK und Constraints; RLS-Status, Policies und
   Grants.
3. Die mehrfachen Zeilen einer `information_schema`-Ausgabe für ein
   zusammengesetztes UNIQUE **nicht** als mehrere Einzel-UNIQUEs zählen.
   Constraints über Constraint-Name und `ordinal_position` der beteiligten
   Spalten gruppieren und mit `pg_constraint`/Indexmetadaten gegenprüfen.
   Wenn die Ausgabe das nicht erlaubt, diese UNIQUE-Struktur bis zum
   strukturellen Abgleich offen lassen.
4. Benutzer-/Rollenmodell: `profiles`-Spalten, Constraints/FK zu
   `auth.users`, Trigger/Provisionierung, Profil-Lese-/Schreibpolicies,
   `app_role`-Labels, Funktions-Owner, `SECURITY DEFINER`, `search_path`,
   Funktionssignaturen und EXECUTE-Grants von `slzb_user_active()`,
   `slzb_has_role(...)`, `current_user_role()` und `auth.uid()`.
5. Für alle im UI aufgerufenen E2E-RPCs, mindestens
   `create_competition_result_with_participants(...)` und
   `next_achievement_no()`: exakte Signatur, Argument-/Rückgabetypen,
   Definition, abhängige Objekte, Rechte und Transaktionsverhalten.
6. Produktionsinventar der relevanten Views sowie aller Funktionen/Enums,
   die von diesen Tabellen-Policies oder RPCs mittelbar aufgerufen werden.
7. Storage: Bucket-ID, `public`/private, erlaubte MIME-Typen und Größenlimits,
   tatsächliche Storage-Policies (`storage.objects`), Pfadkonventionen,
   `storage.foldername`-Abhängigkeit sowie Zugriff für Signed URLs.
8. Für das Schema-Replay erforderliche Extensions, Sequenzen, Trigger und
   Publikations-/Realtime-Abhängigkeiten nur dann erfassen, wenn die
   bestätigten sechs Flows sie tatsächlich benötigen. Realtime ist für die
   beschriebenen Roundtrips derzeit keine belegte Voraussetzung.

## Synthetischer Fixture-Plan

Die Fixtures sind ausschließlich künstlich und werden erst nach
Schemaabgleich in einer getrennten Staging-Instanz erstellt. Keine
Produktiv-IDs, Namen, Bilder, Freitexte, Disziplinen oder sonstige
Produktinhalte übernehmen.

| Menge | Synthetisches Objekt | Plan |
|---:|---|---|
| 1 | Veranstaltung | Ein generischer Testwettkampf mit neutralem Ort, synthetischem Datum und einer bestätigten Test-Sportart bzw. einer eigens freigegebenen synthetischen Sportart. DB-IDs durch Staging-Defaults erzeugen lassen. |
| 4 | Athletenprofile | Namen ausschließlich `E2E Athlet Alpha`, `E2E Athlet Bravo`, `E2E Athlet Charlie`, `E2E Athlet Delta`; keine Bilder, private Notizen oder realen Schul-/Kaderdaten. |
| 6 | Starts/Entries | Zuordnung 2/2/1/1 zu den vier synthetischen Profilen; Disziplin, Datum, Startzeit und optionale Bahn/Gruppe neutral und synthetisch. Link-Zeilen in `competition_entry_participants` anlegen, sofern die bestätigte Kardinalität diese Relation erfordert. |
| 3 | Ergebnisse | Drei synthetische Ergebnisdatensätze, an Veranstaltung und passende Starts/Profiles gebunden; Werte und Platzierungen plausibel, aber ausdrücklich fiktiv. |
| passend | Ergebnisbeteiligte | Für jedes Ergebnis passende `competition_result_participants`; z. B. je ein Link für zwei Einzelergebnisse und zwei Links für ein fiktives Team-/Staffelergebnis, sofern DDL und Ergebnistyp dies zulassen. |
| mindestens 1 | Meldung | Eine künstliche `achievement`-Meldung an die Testveranstaltung und mindestens eine passende `achievement_participants`-Zeile, falls sie für Workspace-Ausgaben nötig ist. Separater E2E-05-Test erstellt zusätzlich eine neue Meldung. |

Dies ist ein logischer Plan, noch kein ausführbares SQL. Tabellenfelder,
Pflichtbeziehungen, gültige Statuswerte und Erzeugungsreihenfolge müssen aus
den bestätigten Staging-Definitionen abgeleitet werden. Die Fixture-Erzeugung
muss idempotent sein und darf ausschließlich die dedizierte Staging-Instanz
adressieren.

## Minimale Rolle für das dedizierte E2E-Konto

**Vorschlag: `trainer` als minimale Kandidatenrolle; noch nicht freigegeben.**

Begründung aus den eingecheckten Policies:

- Die Repository-Policy für `achievements` erlaubt aktiven Trainern, eine
  Meldung mit eigener `reporter_id = auth.uid()` anzulegen. Trainer dürfen
  außerdem eigene Meldungen im Rahmen der Policy bearbeiten.
- `athleten_profile`-Insert ist an `erstellt_von = auth.uid()` gebunden;
  Lesen ist für authentifizierte Konten gemäß Repository-Policies möglich.
- `competitions` und `sports` besitzen lokale Policies zum Lesen durch
  authentifizierte Konten.
- Die lokalen Policies für `competition_participants`,
  `competition_entries`, `competition_results` und der Ergebnis-RPC fehlen.
  Daher lässt sich nicht belegen, ob `trainer` diese Flows tatsächlich lesen
  und schreiben darf.
- `competition_result_media`-Insert und die zugehörigen Storage-Schreibrechte
  setzen `redaktion`, `oea` oder `admin` voraus. Medien-Upload ist kein
  notwendiger Teil der sechs beschriebenen Tests und sollte nicht in den
  Mindestumfang gezogen werden.

`redaktion` oder `oea` wären nach den bekannten Policies unnötig weitergehend;
`admin` ist ausdrücklich nicht die Minimalrolle. `mitarbeiter` ist im
`app_role`-Enum vorhanden und für bestimmte Achievement-Policies zugelassen,
aber die breiteren Workspace-Policies fehlen. Deshalb wird keine dieser Rollen
als Ersatz empfohlen. Ist `trainer` für eine notwendige Ergebnis-RPC oder
Tabelle nicht autorisiert, muss die Human-Entscheidung den notwendigen
Funktionsumfang/Rollenzuschnitt festlegen; keine Rolle oder Policy wird
eigenmächtig ergänzt.

## Authentifizierter Playwright-Plan

- Ein dediziertes, nicht-produktives Staging-Testkonto mit persönlicher
  synthetischer Identität anlegen. Rolle zunächst `trainer`, vorbehaltlich der
  oben genannten Policy-Prüfung.
- Login, Auth-Requests und API-Zugriffe ausschließlich gegen die freigegebene
  Staging-Supabase-URL richten. Die produktive Projekt-URL muss im
  authentifizierten Testlauf blockiert sein; kein Fallback auf Produktion.
- Einen isolierten Playwright-`storageState` pro Lauf/Testsetup verwenden.
  Datei nur temporär oder in einem bereits ignorierten lokalen Pfad halten,
  nicht committen und nach dem Lauf verwerfen. Ein gemeinsam genutzter,
  dauerhafter Browserzustand ist zu vermeiden.
- Staging-URL, anon/public key und Testkonto-Credentials ausschließlich über
  sichere lokale Umgebungsvariablen bzw. CI-Secrets zuführen; keine Werte in
  Repository, Fixtures, Logs, Screenshots oder Trace-Artefakten speichern.
  Service-Role-Key niemals im Browser/E2E verwenden.
- Im Testsetup jeden `pageerror` als Fehler erfassen und den Test fehlschlagen
  lassen. Jede `console`-Meldung vom Typ `error` ist ebenfalls ein Fehler.
  Eine Allowlist startet leer; eine Ausnahme ist nur nachgewiesen harmlos,
  exakt auf konkrete Meldung/Quelle begrenzt und mit Begründung zulässig.
- Netzwerkanfragen auf lokale Testserver und die explizite Staging-Origin
  begrenzen; produktive Supabase-Origins und unerwartete externe Hosts
  blockieren. Der heutige öffentliche Smoke-Test blockiert externe Requests
  vollständig und braucht für authentifizierte Tests eine gezielte, enge
  Staging-Ausnahme.
- Die bestehende `playwright.config.mjs` richtet derzeit ausschließlich einen
  lokalen öffentlichen Smoke-Test ein. Auth-Setup, `storageState`,
  Staging-Origin und Fehler-Listener sind Plan, keine bereits implementierte
  Funktion.

## Sechs authentifizierte E2E-Tests

1. **E2E-01 Anmeldung → Veranstaltung → Workspace:** Staging-Konto anmelden,
   synthetische Veranstaltung in der Liste öffnen, Workspace-Kontext und
   stabile Veranstaltungs-ID verifizieren.
2. **E2E-02 Workspace → Teilnehmende → zurück:** Teilnehmeransicht öffnen,
   vier synthetische Profile prüfen, zum selben Workspace zurückkehren.
3. **E2E-03 Workspace → Starts → zurück:** Startverwaltung öffnen, die sechs
   synthetischen Starts sehen, zum selben Workspace zurückkehren.
4. **E2E-04 Workspace → Ergebnis erfassen → zurück:** Ergebnisformular öffnen,
   ein weiteres synthetisches Ergebnis über die bestätigte RPC speichern,
   Erfolg und Rücknavigation zum selben Workspace prüfen.
5. **E2E-05 Workspace → Meldung erstellen → zurück:** Meldungsformular im
   Veranstaltungskontext öffnen, synthetische Meldung als eigener Trainer
   speichern, Zuordnung und Rücknavigation prüfen.
6. **E2E-06 Workspace → Ausgaben/Broadcast → zurück:** Ausgabe/Broadcast für
   synthetische Veranstaltung und Ergebnisdaten öffnen, Rendern/Navigation
   prüfen und zurückkehren. Medien-Upload nur nach separater Bestätigung von
   Bucket- und Rollenrechten.

Jeder Test prüft die korrekte Veranstaltungszuordnung, den authentifizierten
Staging-Kontext und die oben genannten `pageerror`-/Console-Regeln. E2E-04/05
schreiben Testdaten nur in Staging; Setup und Wiederholung müssen eindeutige,
synthetische Datensätze verwenden.

## Phasenplan

| Phase | Ergebnis / Gate |
|---|---|
| **A – Schema-Baseline vervollständigen** | Vier produktive Schema-/Policy-Metadatenausgaben erhalten; Composite-UNIQUE strukturell korrekt gruppieren; Tabellen, RPCs, Rollen, Storage und Abhängigkeiten in diese Analyse einarbeiten. Gate: offene `CODE_REFERENCED_SCHEMA_MISSING`-Einträge entweder durch Metadaten/DDL auflösen oder als bestätigte Staging-Anforderung beschließen. |
| **B – Getrennte Staging-Instanz** | Mensch richtet ein separates Supabase-Projekt bzw. eine anderweitig isolierte Staging-Datenbank ein und bestätigt Region, Version, Auth-/Storage-Bedarf und Zugangspfad. Erst nach Freigabe Schema-Replay gegen Staging entwerfen und dort validieren. Niemals Produktionsprojekt als Ziel verwenden. |
| **C – Synthetische Fixtures** | Idempotenten, ausschließlich synthetischen Seed-/Reset-Plan aus bestätigtem Schema ableiten und die Zielgrößen 1 Veranstaltung, 4 Profile, 6 Starts, 3 Ergebnisse, passende Ergebnisbeteiligte und mindestens 1 Meldung erreichen. |
| **D – Dediziertes E2E-Konto** | Mensch autorisiert Konto in Staging; Rolle `trainer` anhand bestätigter RLS/RPC-Rechte testen. Credentials über sicheren lokalen/CI-Kanal bereitstellen; nicht committen. |
| **E – Authentifiziertes Playwright** | Isoliertes Setup/`storageState`, nur Staging-Netzwerkzugriff, sechs Tests, `pageerror`/Console-Fail-Regeln implementieren und lokal gegen Staging validieren. |
| **F – CI-/Merge-Gates** | Erst nach Human-Freigabe Workflow/Secrets/Branchschutz festlegen. Authentifizierte E2E nur mit gesicherter Staging-Konfiguration laufen lassen; kein stiller Skip als erfolgreicher Test. Fehlende Secrets müssen den authentifizierten Gate-Job als nicht ausführbar/fehlgeschlagen sichtbar machen. |

## Benötigte Human Actions – konkrete Reihenfolge

1. Die vier angekündigten Ausgaben **ohne Produktivdaten** nachreichen.
   Zusammengesetzte UNIQUE-Constraints dabei anhand ihrer Spaltenreihenfolge
   bestätigen lassen.
2. Die fehlenden Definitionsbereiche aus „Noch benötigte Schema-Metadaten“
   für Tabellen, Policies, Funktionen/RPCs, Enum, Benutzer-/Rollenmodell und
   Storage bereitstellen oder die entsprechenden strukturellen Abfragen durch
   eine berechtigte Person ausführen lassen.
3. Diese Analyse und den Abgleich von Produktionsschema gegen Repository
   freigeben; insbesondere die nötige `create_competition_result_with_participants`
   RPC und Rechte für `trainer` entscheiden.
4. Ein getrenntes Staging-Projekt und den ausschließlich dafür zulässigen
   Bereitstellungsweg menschlich einrichten/freigeben.
5. Das minimale `trainer`-Testkonto in Staging anlegen und die dedizierten
   Credentials/URL/anon key über einen sicheren lokalen oder CI-Kanal
   bereitstellen. Keine Produktionscredentials verwenden.
6. Erst danach die Implementierung von Schema-Baseline/Fixtures und
   authentifiziertem E2E sowie später die konkreten CI-/Merge-Gates freigeben.

## Danach agentisch automatisierbar

Nach Schritt 1–3 kann ein Agent die Schemaabweichungen in eine nachvollziehbare
Staging-Baseline und einen reproduzierbaren Aufbauplan überführen, ohne
Produktionsmigrationen auszuführen. Nach Schritt 4 kann er mit ausdrücklicher
Freigabe die Staging-only Schema-Replay- und synthetischen Seed-Artefakte
erstellen und dort verifizieren. Nach Schritt 5 kann er Playwright-Auth-Setup,
isolierten Session-State, Netzwerksperren, Fehler-Listener und die sechs
E2E-Tests implementieren und validieren. CI-Workflow- und Gate-Änderungen sind
erst nach Schritt 6 möglich; Secrets selbst müssen von einer berechtigten
Person sicher eingerichtet werden.

**Stopp:** `HUMAN_DECISION_NEEDED`. Es wurden keine Supabase-/Datenbank-,
Auth-, RLS-, Secret-, GitHub-CI- oder sonstigen Infrastrukturänderungen
ausgeführt.
