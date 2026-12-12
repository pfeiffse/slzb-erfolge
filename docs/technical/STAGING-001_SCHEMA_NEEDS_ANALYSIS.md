# STAGING-001 – Schema- und Staging-Implementierungsplan

**Status: HUMAN_DECISION_NEEDED**
**Stand: 2026-12-12**
**Umfang:** Dokumentation auf Basis der zwei Human-approved Metadatendateien
und des aktiven Frontendpfads. Keine Supabase-, Datenbank-, Auth-, RLS-,
Storage-, Secret-, CI- oder Produktivdatenänderung.

## Autoritative Grundlage und Sicherheitsgrenze

Für bestätigte Produktionsstruktur gelten ausschließlich:

- `.agent/human-input/STAGING-001-production-schema-metadata.md`
- `.agent/human-input/STAGING-001-production-schema-metadata-phase2.md`

Beide Dateien enthalten genehmigte Strukturmetadaten, keine Produktivdatensätze
oder Secrets. Diese Analyse liest keine Produktivdaten und ergänzt keine
fehlenden Produktionsdetails aus Repository-Migrationen, historischen SQL-
Dateien oder Annahmen. Der aktive UI-Pfad wird nur zur Bestimmung der tatsächlich
benötigten E2E-Abhängigkeiten herangezogen.

## Bestätigte Produktionsstruktur

Phase 1 bestätigt Spalten, Schlüssel, Foreign Keys und RLS-Policies für
`competition_entries`, `competition_participants`, `competition_results` und
`competition_result_participants`. Phase 2 ergänzt `competitions`, `sports`,
`profiles`, `athleten_profile`, `competition_entry_participants`, `achievements`
und `achievement_participants`, einschließlich der in Phase 2 ausdrücklich
genannten Constraints und Policies.

Für den Minimalumfang außerdem bestätigt:

- RLS ist auf allen genannten E2E-Tabellen aktiviert.
- `app_role` enthält `trainer`, `redaktion`, `oea`, `datenschutz`, `admin`,
  `mitarbeiter`, `schueler`.
- Definitionen, Eigentümer, relevante Eigenschaften und Grants von
  `current_user_role()`, `slzb_has_role(...)`, `slzb_user_active()`,
  `create_competition_result_with_participants(...)` und
  `next_achievement_no()` sind in Phase 2 beschrieben.
- Die Abfrage der Provisionierungs-Trigger ergab keine Trigger für
  `profiles`/`auth.users`; eine automatische `profiles`-Anlage darf nicht
  angenommen werden.
- `profiles.user_id` verweist auf `auth.users(id)`. Lesen ist auf Selbst/Admin
  begrenzt; INSERT/UPDATE sind Admin-Pfaden vorbehalten.
- `achievement_participants.student_id` ist nullable und hat einen
  bestätigten Foreign Key auf `students(id)`.
- Die bestätigten zusammengesetzten UNIQUE-Constraints für
  `competition_participants` und `competition_result_participants` sind
  aufgelöst; die vorherigen Kandidaten sind keine offenen Punkte mehr.

## Auflösung der zuvor offenen E2E-Punkte

### Achievement-Berechtigungsfunktionen

Die `achievement_participants`-Policies rufen
`slzb_can_view_achievement(...)` und `slzb_can_edit_achievement(...)` auf.
Phase 2 bestätigt diese Abhängigkeit, liefert aber nicht die Funktions-
definitionen oder EXECUTE-Grants. Beide bleiben notwendige, offene
Strukturmetadaten. Ohne sie sind Achievement-Lese-/Schreibpfade nicht für
Staging freigegeben.

### `achievement_status`

Der Typ wird von `achievements.status` verwendet, aber Phase 2 enthält nicht
seine vollständigen Enum-Labels. Repository-Dateien ersetzen keine genehmigte
Produktionsbestätigung. Vor Staging-Aufbau müssen die exakten Labels bestätigt
sein; keine Labels ableiten oder ergänzen.

### `achievement_no_seq` und `erfolg_seq`

Die bestätigte Produktionsmetadatenlage enthält eine Abweichung:

- Der Default von `achievements.achievement_no` verweist auf
  `achievement_no_seq`.
- `next_achievement_no()` erzeugt die Nummer über `erfolg_seq`.

Diese Abweichung wird weder stillschweigend korrigiert noch vereinheitlicht.
Der aktive Frontendpfad `DB.erstelleErfolg()` ruft zunächst
`DB.naechsteErfolgNr()` und damit `next_achievement_no()` auf. Danach schreibt
er die erhaltene Nummer explizit als `achievement_no`; damit wird der
Spalten-Default bei diesem Schreibpfad nicht benutzt. Der aktive Pfad ist
somit an `erfolg_seq` gebunden. Der Default-Pfad bleibt dennoch eine bestätigte
Produktionsabhängigkeit und muss für Produktionsäquivalenz erhalten bleiben.

Die exakten Sequenzdefinitionen (unter anderem Start/Parameter und
Berechtigungen) sind noch nicht geliefert. Vor der Bereitstellung müssen beide
bestätigten Sequenzen separat und produktionsäquivalent berücksichtigt werden.
Ein E2E darf den RPC-Aufruf nicht durch den vorhandenen Timestamp-Fallback der
Frontend-Persistenz als erfolgreich fehlinterpretieren; die Ausführung des
RPCs muss im Testpfad nachweisbar sein.

### `students` und `achievement_participants.student_id`

Der aktive Meldungspfad verwendet Freitextbeteiligte. Bei vorhandener
Athletenangabe erzeugt `speichereErfolg()` eine Beteiligung mit
`schuelerId: null`; `DB.erstelleErfolg()` persistiert diese als
`student_id: null` und schreibt den Namen in `participant_role`. Die
`Einzelerfolg`-Form markiert die Athletenangabe als Pflichtfeld, benötigt aber
keine Studenten-ID; der Submit-Handler lässt eine leere Angabe nach
Warnbestätigung zu. Der aktive Pfad führt hierfür weder eine Studenten-Suche
noch einen Zugriff auf `students`-Datensätze aus.

Folgerung für E2E-05: keine `students`-Testdatensätze, keine Student-ID und
kein zusätzlicher Studenten-Seed. Die bestätigte FK-Definition
`student_id -> students.id` bleibt Bestandteil der autoritativen
Produktionsstruktur; `students` ist damit allenfalls eine Schema-Abhängigkeit
zum Erhalt dieses FK, nicht ein Laufzeit-/Fixture-Bedarf des aktiven E2E-Pfads.
Es werden keine `students`-Spalten oder sonstige Tabellenstruktur erfunden.
Ein nicht-null `student_id`-Pfad ist nicht Teil der sechs minimalen E2E-Flows.

### Explizite Auth- und Profil-Provisionierung

Es gibt keinen bestätigten automatischen Profil-Trigger. Ein dediziertes
Staging-Auth-Konto muss daher explizit über einen genehmigten
Staging-Administrationspfad angelegt werden. Danach ist separat eine
`profiles`-Zeile mit derselben Auth-UUID, eindeutigem synthetischem
`username`, neutralem `display_name`, `role = trainer` und `active = true`
anzulegen. Das darf nicht über den normalen Trainer-Client versucht werden,
weil der bestätigte INSERT-Pfad Admin-Rechte verlangt.

Die Provisionierung erfolgt ausschließlich auf dem ausdrücklich genehmigten
Staging-Projekt und durch einen vertrauenswürdigen Operator/Admin-Pfad.
Anmeldegeheimnisse bleiben außerhalb von Git und Testartefakten. Kein
Service-Role-Key darf in Browser-Konfiguration, Playwright-Storage-State oder
Frontend-CI gelangen. Die Testidentität selbst verwendet ausschließlich den
normalen `authenticated`-Clientpfad.

## Aktiver E2E-Umfang und verbleibende Voraussetzungen

| Flow | Aktive Nutzung / bestätigte Struktur | Vor Umsetzung noch offen |
|---|---|---|
| E2E-01 Anmeldung → Veranstaltung → Workspace | `competitions`, `sports`, `profiles` und Rollenmodell sind durch Phase 2 bestätigt. | Noch offene Funktions-/Enum-/Sequenzmetadaten und genehmigte Auth-/Profil-Provisionierung. |
| E2E-02 Workspace → Teilnehmende → zurück | `competition_participants` und Athletenprofil-Relation sind strukturell bestätigt. | Noch offene Metadaten wie oben; synthetische `athleten_profile`-Fixtures müssen RLS-konform erzeugt werden. |
| E2E-03 Workspace → Starts → zurück | `competition_entries`, `competition_entry_participants` und deren zentrale Beziehungen/Policies sind bestätigt. | Noch offene Metadaten wie oben; keine Annahme außerhalb der bestätigten Start-/Teilnehmerrelation. |
| E2E-04 Workspace → Ergebnis erfassen → zurück | Ergebnis und Beteiligte sind bestätigt; die bestätigte RPC legt Ergebnis und Beteiligte mit `auth.uid()` an. | Noch offene Metadaten wie oben. `trainer` darf eigene Resultate nicht löschen; Fixture-Reset braucht einen getrennten stagingseitigen Admin-Pfad. |
| E2E-05 Workspace → Meldung erstellen → zurück | `achievements`, `achievement_participants` und die Nummern-RPC sind strukturell teilweise bestätigt. Freitext wird ohne `students`-Datensatz persistiert. | `slzb_can_view_achievement(...)`, `slzb_can_edit_achievement(...)`, exakte `achievement_status`-Labels und beide Sequenzdefinitionen. Außerdem genehmigte Auth-/Profil-Provisionierung. |
| E2E-06 Workspace → Ausgabe/Broadcast → zurück | Synthetische Wettbewerbs-/Ergebnisdaten und die bestätigten Tabellen reichen für den gewählten bildfreien Pfad. | Noch offene Metadaten wie oben; keine Bildpfade oder Medienverwaltung im Minimalumfang. |

Die in Phase 2 bestätigten Grants reichen für die beschriebenen normalen
authenticated CRUD-Pfade, jeweils unter RLS. Import-RPC, Medienverwaltung,
`achievement-media`-Bucket, Bilder und optionale Admin-/Redaktionsfunktionen
gehören nicht zum Minimalumfang.

## Finaler Implementierungsplan (nach Human-Freigabe)

1. **Freigabegate schließen:** fehlende, unten benannte Strukturmetadaten
   bereitstellen und das Ziel-Staging-Projekt sowie den sicheren
   Provisionierungspfad explizit freigeben. Bis dahin keine Bereitstellung.
2. **Staging-Struktur aufbauen:** ausschließlich bestätigte
   produktionsäquivalente Tabellen, Typen, Constraints, RLS-Policies,
   Funktionen und Grants für die sechs Flows verwenden. Offene Elemente erst
   nach Bestätigung ergänzen. Beide Sequenzen getrennt erhalten; keine
   Produktionsdaten übernehmen.
3. **Testidentität provisionieren:** dedizierten Auth-Benutzer im Staging
   anlegen und anschließend die dazugehörige aktive `trainer`-Profilzeile
   über den freigegebenen privilegierten Operator/Admin-Pfad anlegen.
   Provisionierung muss explizit scheitern, wenn Projektidentität oder
   Benutzer-/Profilzuordnung nicht stimmen.
4. **Synthetische Fixtures erstellen:** eine Veranstaltung, eine benötigte
   Sportart, vier synthetische Athletenprofile, vier Teilnahmen, sechs Starts,
   drei synthetische Ergebnisse mit Beteiligten sowie nur die für E2E-05
   benötigte künstliche Meldung. Keine echten Namen, IDs, Medien oder
   Produktionsinhalte. Kein `students`-Testdatensatz.
5. **Sechs Browser-Flows ausführen:** normale authentifizierte Sitzung,
   staging-only Credentials, gitignored Staging-Storage-State, keine
   Service-Role-Zugangsdaten. RPC-Ausführung beim Achievement-Nummernpfad
   explizit verifizieren; Browserfehler und unerwartete `console.error`
   schlagen fehl.
6. **Kontrolliert bereinigen:** ausschließlich über einen separaten, gegen
   die freigegebene Staging-Projektidentität abgesicherten Reset-Pfad.
   Resultat-Löschung nicht dem `trainer`-Browserkonto zuweisen.

## Kleinste noch notwendige Human Action

Vor jeder Implementierung ist **eine gebündelte, staging-spezifische
Freigabe** erforderlich:

1. Eine read-only Ergänzung der Produktionsstrukturmetadaten ausschließlich
   für Definitionen und EXECUTE-Grants von
   `slzb_can_view_achievement(...)` und `slzb_can_edit_achievement(...)`, die
   exakten `achievement_status`-Labels sowie Definitionen/Parameter/Grants
   beider Sequenzen (`achievement_no_seq`, `erfolg_seq`). Keine Tabellenzeilen
   oder Produktionsdaten.
2. Die ausdrückliche Benennung/Freigabe des Staging-Projekts und des
   vertrauenswürdigen Operators/Admin-Pfads, der den dedizierten Auth-User
   plus die passende `profiles`-Zeile anlegt.

Die Frage nach `students`-Fixtures ist für den Minimalpfad entschieden:
keine Studenten-Datensätze oder nicht-null `student_id`. Die bestätigte FK-
Struktur bleibt unberührt; falls das Staging-Zielschema `students(id)` nicht
bereits bereitstellt, wird weder eine Tabellenstruktur erfunden noch der FK
entfernt, sondern vor dem Aufbau erneut bei `HUMAN_DECISION_NEEDED` gestoppt.
Es werden keine weiteren Tabellen, Views, Medien- oder Import-Abhängigkeiten
in den E2E-Mindestumfang aufgenommen.

**Stopp: `HUMAN_DECISION_NEEDED`.** Keine Supabase-, Auth-, RLS-, Storage-,
Secret- oder CI-Änderungen und keine Produktivdaten lesen, bis die gebündelte
Freigabe vorliegt.
