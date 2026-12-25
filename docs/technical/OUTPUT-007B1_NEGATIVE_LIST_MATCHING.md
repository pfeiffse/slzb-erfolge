# OUTPUT-007B.1 – Intelligenter Datenschutzabgleich

## Basis

- Repository: `pfeiffse/slzb-erfolge`
- Basiscommit: `3aa92771b2cac09fa591bab942f35cd36c56a5b4`
- Branch: `agent/OUTPUT-007B1-negative-list-matching`

## Bestandsarchitektur

Die bestehende personenbezogene Sperrquelle ist unverändert `public.datenschutz_widerspruch`.
Die Tabelle enthält Vorname, Nachname, Klasse, Schuljahr, Sportart sowie Namens- und Fotosperren für Print, Presse, Homepage, Events und Social Media.

Verwendete bestehende Funktionen:

- `ladeDatenschutzListe()` / bestehende Negativlistenanzeige
- `pruefeDatenschutzKanal()`
- `datenschutzKanalFelder()`
- `DB.statusWechsel()`
- Redaktionsoberfläche und Broadcast-Ausgaben

Die Berechtigungen werden über `Auth.canDo()` und die bestehenden Supabase-RLS-Regeln für `redaktion`, `oea`, `datenschutz` und `admin` geprüft.

## Implementierung

- Neues browserseitiges Matching-Modul:
  `slzb-v3/features/privacy/privacy-matching.js`
- Mehrstufiger Abgleich für Groß-/Kleinschreibung, Umlaute, Namensreihenfolge, Leerzeichen,
  Bindestriche, zweite Vornamen, Abkürzungen, zusammengesetzte Nachnamen und Tippfehler.
- Drei Zustände:
  - `CLEAR`: eindeutig kein relevanter Sperrhinweis
  - `REVIEW_REQUIRED`: unsichere oder mögliche Identität
  - `BLOCKED`: eindeutige Sperre oder technische Sperre
- Fehlende oder nicht erreichbare Negativliste verhindert die Freigabe und wird als technische Sperre gekennzeichnet.
- Redaktionelle Entscheidungen werden referenziert zu Meldung, Ergebnis oder Veranstaltung protokolliert.
- Listen- und Datensatz-Hashes machen frühere Entscheidungen ungültig, wenn zugrunde liegende Daten oder die Liste wechseln.
- Die bestehende Namens- und Fototrennung bleibt kanalbezogen erhalten.

## Geänderte Dateien

- `slzb-v3/features/privacy/privacy-matching.js`
- `slzb-v3/features/privacy/privacy.js`
- `slzb-v3/features/editorial/achievement-detail.js`
- `slzb-v3/features/editorial/overview.js`
- `slzb-v3/features/output/broadcast-studio.js`
- `slzb-v3/features/output/podium-output.js`
- `slzb-v3/backend.js`
- `slzb-v3/index.html`
- `package.json`
- `tests/privacy/negative-list-matching.test.mjs`

## Vorbereitung der Datenbankmigration

Vorbereitet, aber nicht ausgeführt:

- `supabase/migrations/20261225140000_output_007b1_negative_list_matching.sql`

Die Migration legt `datenschutz_abgleich_entscheidungen` mit RLS, Autorisierung und
einem Schutz gegen die Aufhebung bestätigter Identitätsentscheidungen an.
Keine produktiven Datenbankänderungen wurden ausgeführt.

## Tests

Bestanden:

- 10 fokussierte Privacy-Matching-Tests
- 35 Ergebnisimport-Tests
- 24 Podium-/Broadcast-Ausgabe-Tests
- 51 Agent-/Workspace-/Staging-Selbsttests
- JavaScript-Syntaxchecks aller geänderten Dateien
- `git diff --check`
- Repository-Smoke-Test mit 104 geprüften lokalen Ressourcen

Keine öffentlichen APIs oder Broadcast-Manifeste erhalten personenbezogene Sperrlisteninhalte.

## Entscheidungsbeispiele

- `Anna Müller` / `Müller, Anna` -> `CLEAR` ohne Sperre oder `BLOCKED` bei kanalspezifischer Sperre.
- `Anna Maria Müller` / `Anna Müller` -> `REVIEW_REQUIRED`.
- `Sophie Neumann` / `Sofie Neumann` -> `REVIEW_REQUIRED`.
- `Leon Schmidt` / `Leon Schmitt` -> `REVIEW_REQUIRED`.
- Nicht erreichbare Negativliste -> technisch bedingtes `BLOCKED`.

## Offene Risiken

- Die neue Entscheidungstabelle muss vor Produktivbetrieb migriert werden.
- Zusätzliche Merkmale wie Schüler-ID, Klasse oder Geburtsdatum werden nur dort verwendet, wo
  sie bereits rechtmäßig im Datenmodell vorhanden sind; für die Basisklasse ist der Name die Datenquelle.
- Die redaktionelle Identitätsentscheidung benötigt menschliche Begründungen und eine eindeutige Zuordnung.
- Browserseitige Checks sind nicht allein als Datenbanksicherheitsgrenze geeignet; die vorbereitete RLS-Migration
  begrenzt Entscheidungsschreibzugriffe serverseitig.

## Status

`READY_FOR_REVIEW` – Migration muss in einem autorisierten Staging-/Produktionsprozess separat angewendet werden.
