# STAGING-001 – Schema- und Staging-Bedarf

**Status: HUMAN_DECISION_NEEDED**
**Stand: 2026-12-12**
**Umfang:** Aktualisierte Dokumentationsanalyse. Keine Implementierungs-,
Datenbank-, Auth-, RLS-, Storage-, Secret-, CI- oder Supabase-Änderung.

## Jetzt `PRODUCTION_SCHEMA_CONFIRMED` Elemente

Die nach Human Approval veröffentlichte Datei
`.agent/human-input/STAGING-001-production-schema-metadata.md` ist für die
darin dokumentierten Elemente autoritativ. Sie enthält Strukturmetadaten, keine
Produktivdatensätze oder Secrets.

| Tabelle | Bestätigte Spalten (Typen) | Schlüssel und Beziehungen |
|---|---|---|
| `competition_entries` | `id` uuid, `competition_id` text, `athlete_profile_id` uuid, `discipline` text, `round` text, `starts_at` timestamptz, `start_number` text, `status` text, `notiz` text, `created_by` uuid, `created_at`/`updated_at` timestamptz, `entry_type` text, `section_label`/`heat_label`/`lane_label`/`group_label` text, `sequence_number` int4, `source_type`/`source_url`/`source_event_id`/`source_external_id`/`source_key` text, `source_data` jsonb, `imported_at` timestamptz, `start_date` date | PK `id`; FK zu `competitions.id`, `athleten_profile.id`, Auth-User-Referenz für `created_by` (konkretes FK-Ziel nicht ausgewiesen). |
| `competition_participants` | `id` uuid, `competition_id` text, `athlete_profile_id` uuid, `status` text, `klasse`/`kader`/`notiz` text, `created_by` uuid, `created_at`/`updated_at` timestamptz | PK `id`; FK zu `competitions.id`, `athleten_profile.id`, Auth-User-Referenz für `created_by` (konkretes FK-Ziel nicht ausgewiesen). |
| `competition_result_participants` | `id` uuid, `result_id` uuid, `athlete_profile_id` uuid, `participant_role` text, `position` int4, `is_reserve` bool, `created_at` timestamptz | PK `id`; FK zu `competition_results.id` und `athleten_profile.id`. |
| `competition_results` | `id` uuid, `competition_id` text, `entry_id` uuid, `athlete_profile_id` uuid, `result_type` text, `competition_name` text, `event_date` date, `location` text, `sport_id` text, `discipline`/`round`/`medal`/`result_unit`/`result_text`/`title`/`short_info`/`source_url`/`status`/`source_type`/`source_external_id` text, `placement` int4, `result_value` numeric, `created_by` uuid, `created_at`/`updated_at` timestamptz, `source_data` jsonb | PK `id`; FK zu `competitions.id`, `competition_entries.id`, `athleten_profile.id`, `sports.id` sowie Auth-User-Referenz für `created_by` (konkretes FK-Ziel nicht ausgewiesen). |

Die vollständigen Nullbarkeiten und Defaults stehen in der autoritativen
Human-Input-Datei; sie gelten ebenfalls als bestätigt. Für alle vier Tabellen
ist RLS aktiviert. Bestätigte Policies (jeweils für `authenticated`):

| Tabelle | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `competition_entries` | `slzb_user_active()` | aktiv, `created_by = auth.uid()`, Rolle aus `trainer`, `mitarbeiter`, `schueler`, `redaktion`, `oea`, `admin` | aktiv und eigener Datensatz oder Rolle `redaktion`, `oea`, `admin`; gleiches `USING`/`WITH CHECK` | aktiv und eigener Datensatz oder Rolle `redaktion`, `oea`, `admin` |
| `competition_participants` | `slzb_user_active()` | aktiv, `created_by = auth.uid()`, gleiche Einfügerollen wie oben | aktiv und eigener Datensatz oder Rolle `redaktion`, `oea`, `admin`; gleiches `USING`/`WITH CHECK` | aktiv und eigener Datensatz oder Rolle `redaktion`, `oea`, `admin` |
| `competition_results` | `slzb_user_active()` | aktiv, `created_by = auth.uid()`, gleiche Einfügerollen wie oben | aktiv und eigener Datensatz oder Rolle `redaktion`, `oea`, `admin`; gleiches `USING`/`WITH CHECK` | aktiv und Rolle `redaktion`, `oea`, `admin` |
| `competition_result_participants` | `slzb_user_active()` | aktiv und zugehöriges Ergebnis wurde vom aktuellen User erstellt oder User hat Rolle `redaktion`, `oea`, `admin` | dieselbe Eltern-Ergebnis-Bedingung für `USING` und `WITH CHECK` | aktiv und dieselbe Eltern-Ergebnis-Bedingung |

Die Policies bestätigen eine Abhängigkeit von `slzb_user_active()`,
`slzb_has_role(...)`, `app_role` und `auth.uid()`, nicht aber deren
Definitionen, Grants oder Produktionskonfiguration.

**Zusammengesetzte UNIQUE-Constraints sind nicht bestätigt.** Die gelieferte
`information_schema`-Ausgabe enthält duplizierte Zeilen. Die Kandidaten
`competition_participants(competition_id, athlete_profile_id)` und
`competition_result_participants(result_id, athlete_profile_id)` bleiben
offene Kandidaten, nicht zwei bestätigte Constraints und nicht Teil des
Fixture- oder Replay-Vertrags. Nur die einzeln ausgewiesenen Primärschlüssel
gelten hier als bestätigt.

## Verbleibende offene Schema-Metadaten

- **`competitions`, `athleten_profile`, `sports`:** vollständige Produktions-
  Spalten, Typen, Defaults, PK/FK/Constraints, RLS, Policies und benötigte
  Grants. Die bisherige Repository-Definition bestätigt nicht den
  Produktionsstand.
- **Benutzer-/Rollenmodell:** `profiles`-Spalten und Auth-FK/Provisionierung,
  Trigger, Policies, `app_role`-Labels sowie produktive Definitionen,
  Owner, `SECURITY DEFINER`, `search_path` und EXECUTE-Rechte von
  `slzb_user_active()`, `slzb_has_role(...)` und deren Abhängigkeit
  `current_user_role()`. Die Auth-User-FK-Ziele für `created_by` und das
  Staging-Verhalten von `auth.uid()` sind nicht ausgewiesen.
- **Start-Teilnehmerrelation:** `competition_entry_participants` wird im
  Start-Workflow gelesen, angelegt und gelöscht; Tabelle, Spalten,
  Kardinalität, Constraints und Policies fehlen in den Produktionsmetadaten.
  Sie ist nicht mit der bestätigten Tabelle
  `competition_result_participants` gleichzusetzen.
- **Weitere E2E-Tabellen:** Produktionsschema und Policies von `achievements`
  und `achievement_participants` sind für den Meldungs-Flow offen.
- **Tatsächlich aufgerufene RPCs:** `create_competition_result_with_participants`
  wird im Ergebnisformular aufgerufen; `next_achievement_no()` wird vom
  Meldungsworkflow aufgerufen. Signaturen, Definitionen, Abhängigkeiten,
  Rechte und Transaktionsverhalten sind unbestätigt. Der Import-RPC
  `import_competition_results_with_participants` gehört nicht zu den sechs
  geplanten Roundtrip-Flows und ist nur aufzunehmen, falls ein Import-E2E
  ausdrücklich Teil des Umfangs wird.
- **Views:** In den für die sechs Flows untersuchten UI-Zugriffen ist kein
  direkter View-Aufruf identifiziert. Die Zugriffe verwenden Tabellen und
  verschachtelte PostgREST-Beziehungen. Views sind nur dann erforderlich,
  wenn eine der bestätigten RPC-/Policy-Abhängigkeiten sie tatsächlich
  aufruft.
- **Medien/Storage:** Der normale Broadcast-/Ausgabepfad kann ohne
  Profilbilder und Ergebnisbilder mit synthetischen Datensätzen ohne
  Bildpfade getestet werden; dann ist kein Bucket für den E2E-Mindestumfang
  erforderlich. Die optionale Funktion „Wettkampfbilder verwalten“ liest
  `competition_result_media`; Upload/Löschen nutzt den Bucket
  `achievement-media` und den Pfadpräfix `competition-results/`. Existenz
  und Schema der Tabelle, Bucket-Einstellungen, Storage-Policies,
  `storage.foldername`-Abhängigkeit und Grants sind produktiv nicht
  bestätigt. Medien-E2E bleibt deshalb außerhalb des Mindestumfangs.

## Aktualisierte Staging-Abhängigkeitsmatrix

| Flow | Produktionsbestätigte Abhängigkeiten | Noch erforderliche Bestätigung / Begrenzung |
|---|---|---|
| E2E-01 Anmeldung → Veranstaltung → Workspace | Keine der hier erforderlichen Basistabellen `competitions`, `sports`, `profiles` ist durch diese Human-Eingabe bestätigt. | Auth- und Profilmodell, `app_role`/Hilfsfunktionen sowie `competitions`- und `sports`-Schema/Policies. |
| E2E-02 Workspace → Teilnehmende → zurück | `competition_participants`: Spalten, PK/FKs und RLS-Policies bestätigt; soll vier synthetische Profile prüfen. | `competitions`, `athleten_profile` und deren Policies; aktive Nutzeridentität und Funktion `slzb_user_active()`. |
| E2E-03 Workspace → Starts → zurück | `competition_entries`: Spalten, PK/FKs und RLS-Policies bestätigt; `competition_participants` ebenfalls bestätigt; soll sechs synthetische Starts prüfen. | `competition_entry_participants`, `athleten_profile`, `competitions`/`sports` sowie deren tatsächliche Schreib-/Lesepolicies. |
| E2E-04 Workspace → Ergebnis erfassen → zurück | `competition_results` und `competition_result_participants`: Spalten, PK/FKs und RLS-Policies bestätigt. | Ein weiteres synthetisches Ergebnis über `create_competition_result_with_participants(...)` speichern; RPC-Rechte/Transaktion sowie `competitions`, `sports` und `athleten_profile` bestätigen. Die Trainer-Policy erlaubt eigene Resultate und deren Beteiligte, nicht aber Resultat-Löschung. |
| E2E-05 Workspace → Meldung erstellen → zurück | Keine hier benötigte Achievement-Tabelle oder -Policy bestätigt. | Eine neue synthetische Meldung anlegen; `achievements`, `achievement_participants`, `next_achievement_no()`, Benutzer-/Rollenmodell und Policies bestätigen. |
| E2E-06 Workspace → Ausgabe/Broadcast → zurück | Lesbare Start-/Ergebnis-Tabellen sind oben bestätigt. | Synthetische Veranstaltung/Ergebnisse rendern und zurücknavigieren; `competitions`, `athleten_profile`, `sports` sowie Profil-/Achievement-Daten nur soweit der ausgewählte Pfad sie abfragt. Synthetische Fixtures ohne Bildpfade halten Storage aus dem Umfang. Medienverwaltung ist separat und optional. |

## Aktualisierter synthetischer Fixture-Plan

Erst nach Schema- und Rollenabgleich in einer getrennten Staging-Instanz
umsetzen. Ausschließlich künstliche Inhalte verwenden; keine Produktions-IDs,
-Namen, -Bilder, -Freitexte, Disziplinwerte oder sonstige Produktdaten
übernehmen.

| Menge | Synthetisches Objekt | Geplanter Zweck und Grenzen |
|---:|---|---|
| 1 | Veranstaltung | Generischer E2E-Wettkampf mit synthetischem Datum und neutralem Ort; `competitions.id`-Typ und Pflichtfelder erst nach Metadatenbestätigung verwenden. |
| 1 | Sportart | Nur falls der UI-Pfad eine Sportart benötigt: eigene synthetische Staging-Referenz, keine aus Produktion kopierten Werte. |
| 4 | Athletenprofile | `E2E Athlet Alpha` bis `E2E Athlet Delta`; Felder und Insert-Policy erst nach Bestätigung von `athleten_profile` bestimmen. Keine persönlichen Daten oder Bilder. |
| 6 | Starts | Synthetische Starts im Verhältnis 2/2/1/1 für die vier Profile; Felder/Status aus bestätigtem Schema ableiten. Teilnehmer-Link-Zeilen nur gemäß bestätigter `competition_entry_participants`-Kardinalität. |
| 3 | Ergebnisse | Fiktive Werte und Platzierungen an Testveranstaltung/Profile/Starts binden; optional zwei Einzel- und ein Team-/Staffelergebnis nur, falls bestätigte Typen und Beziehungen dies erlauben. Keine Annahme über offene UNIQUE-Kandidaten. |
| passend | Ergebnisbeteiligte | Verknüpfungen zu den drei Ergebnissen ausschließlich nach bestätigter `competition_result_participants`-Struktur; für Inserts muss die Testrolle das jeweilige Eltern-Ergebnis erstellt haben. |
| 1+ | Meldung und Beteiligte | Eine künstliche bestehende Meldung für Ausgabe und eine neue Meldung im E2E-05; erst nach Bestätigung der Achievement-Tabellen, Statuswerte und RPC. |

Die Auth-Testidentität sowie Profil-/Rollenanlage bleiben bis zur Bestätigung
des Benutzer-/Rollenmodells offen. Staging-IDs durch Staging-Defaults
generieren lassen. Ein späterer Seed muss idempotent und ausschließlich auf
die explizit freigegebene Staging-Instanz begrenzt sein. Keine Bilder
hochladen; falls Medien-E2E später freigegeben wird, benötigt es eine separate
Fixture- und Storage-Policy-Freigabe.

## Aktualisierte Empfehlung für die minimale E2E-Rolle

**`trainer` bleibt die geeignete E2E-Kandidatenrolle; noch keine Freigabe
zur Kontoanlage oder Staging-Bereitstellung.** Die bestätigten Policies
belegen allerdings keine eindeutige Rangfolge der Rollen: Auch `schueler`
steht in denselben Einfüge-Role-Arrays. Aus diesen Policies allein lässt sich
`trainer` daher nicht als einzig mögliche least-privilege-Rolle beweisen.

Die bestätigten Insert-Policies erlauben `trainer` für eigene
`competition_entries`, `competition_participants` und `competition_results`,
wenn das Konto aktiv ist und `created_by = auth.uid()` gilt. Die Policies für
`competition_result_participants` erlauben dem aktiven Ersteller eines
Ergebnisses dessen Beteiligte anzulegen, zu ändern und zu löschen. So kann
`trainer` die E2E-Schreibpfade mit eigenen synthetischen Datensätzen abdecken.
Entries und Wettbewerbsteilnahmen darf der eigene Ersteller auch ändern und
löschen.

Begrenzung: `competition_results` dürfen laut bestätigter DELETE-Policy nur
`redaktion`, `oea` oder `admin` löschen. `trainer` kann daher nicht alle
Result-Fixtures selbst per RLS bereinigen; der reproduzierbare Reset muss
stagingseitig außerhalb dieses E2E-Kontos vorgesehen oder als separates
Human-Entscheidungsdetail festgelegt werden. `redaktion`, `oea` und `admin`
wären für die normalen Test-Inserts unnötig weitergehend. Ob `trainer` oder
`schueler` für alle Testschritte minimal ausreicht, bleibt vorbehaltlich der
noch offenen Policies der Basis- und Achievement-Tabellen sowie der
RPC-Rechte und Profil-/Auth-Einrichtung.
Medien-Upload ist ausgeschlossen; dafür ist keine erhöhte Rolle abzuleiten.

## Kleinstmögliche nächste Human-Metadatenabfrage

Vor einem reproduzierbaren Staging-Aufbau ist eine einzelne, begrenzte,
read-only **Schema-Metadatenabfrage ohne Zeilen-/Produktdaten** erforderlich.
Sie soll nur die noch unbestätigten Objekte der sechs geplanten Flows
ausgeben:

- Tabellen `competitions`, `athleten_profile`, `sports`, `profiles`,
  `competition_entry_participants`, `achievements` und
  `achievement_participants`; je Objekt Spalten in Reihenfolge, Typen,
  Nullbarkeit, Defaults, PK/FK/UNIQUE/CHECK mit Constraint-Namen und
  Spalten-Ordinalpositionen, RLS-Status, Policies und benötigte Grants.
- Zusätzlich nur die noch unbestätigten Constraint-Details der bereits
  bestätigten `competition_participants` und
  `competition_result_participants` (zur Auflösung der beiden UNIQUE-
  Kandidaten) sowie die konkreten FK-Ziele der `created_by`-Spalten in
  `competition_entries`, `competition_participants` und
  `competition_results`.
- `app_role`-Labels; Profil-Auth-FK/Provisionierungs-Trigger; Definition,
  Owner, `SECURITY DEFINER`, `search_path` und EXECUTE-Grants von
  `slzb_user_active()`, `slzb_has_role(...)`, `current_user_role()`,
  `create_competition_result_with_participants(...)` und
  `next_achievement_no()`, einschließlich ihrer direkt aufgerufenen
  Funktionen/Views und Signaturen.
- Für zusammengesetzte Constraints die tatsächliche Definition aus
  Constraint-/Indexmetadaten, gruppiert nach Constraint und
  `ordinal_position` der Key-Spalten. Duplizierte `information_schema`-Zeilen
  nicht als mehrere Constraints zählen.

`competition_result_media`, Storage-Bucket/-Policies und
`import_competition_results_with_participants` nur ergänzen, falls Human
Approval den optionalen Medien- oder Import-E2E ausdrücklich in den
Staging-Mindestumfang aufnimmt. Andernfalls bleiben diese Abhängigkeiten
außerhalb des reproduzierbaren Minimalaufbaus. Kein Datenexport, keine
Migration und keine Änderung an Produktion ist Bestandteil dieser Abfrage
oder dieses Tasks.

**Stopp:** `HUMAN_DECISION_NEEDED`. Noch keine Staging-Umgebung aufbauen oder
Schema-, Auth-, RLS-, Storage-, Secret- oder CI-Änderungen vornehmen.
