# SLZB-Erfolge

Webplattform des Schul- und Leistungssportzentrums Berlin zur Erfassung, redaktionellen Bearbeitung und Veröffentlichung sportlicher Erfolge und weiterer schulischer Meldungen.

## Verbindliche Projektstruktur

### `slzb-v3/`
**Produktive Webanwendung.**

Neue Frontend-Entwicklung findet ausschließlich hier statt.

Enthält unter anderem:
- Meldungserfassung
- Redaktion und Freigaben
- Poster und Social Media
- Kalender
- Datenschutz
- Voting
- Diashow und Splitscreen
- PWA

### `supabase/`
**Produktives Backend und verbindliche Datenbankhistorie.**

- `migrations/` – aktuelle Supabase-Migrationen
- `functions/` – aktive Edge Functions

Historische Einzel-SQL-Dateien im Archiv dürfen nicht erneut gegen die Produktivdatenbank ausgeführt werden.

### `docs/`
Dokumentation.

- `user/` – Trainer-, Redaktions- und Einführungsmaterialien
- `technical/` – technische Dokumentation und Deployment
- `audit/` – Repository- und Systemanalysen
- `data/` – dokumentarische Datenbestände

### `scripts/`
Administrative Hilfswerkzeuge.

- `audit/` – Repository-Analyse
- `vplan/` – Vertretungsplan-Upload

### `archive/`
**Nicht produktiver Legacy-Bestand.**

Dieser Ordner dient ausschließlich der historischen Nachvollziehbarkeit.

Code oder SQL-Dateien aus `archive/` dürfen nicht als Grundlage neuer Entwicklung oder für produktive Deployments verwendet werden.

## Produktiver Einstieg

GitHub Pages:

https://pfeiffse.github.io/slzb-erfolge/

Die Root-Seite leitet auf:

`slzb-v3/`

weiter.

## Backend

Backend: Supabase

Die aktuelle Datenbankstruktur wird ausschließlich über Migrationen unter:

`supabase/migrations/`

weiterentwickelt.

## Entwicklungsregel

Vor Änderungen:

1. `main` aktualisieren.
2. Eigenen Feature-/Chore-Branch anlegen.
3. Änderungen lokal testen.
4. Commit und Push auf den Branch.
5. Erst nach Prüfung nach `main` übernehmen.

Direkte umfangreiche Änderungen auf `main` sollen vermieden werden.

## Wichtige Branches

- `main` – produktiver Stand
- `feature/permanente-wahlausweise` – geparkte Weiterentwicklung des Voting-Systems
- `chore/repository-konsolidierung` – strukturelle Bereinigung des Repositories

## Sicherheit

Der produktive Zustand von Code und Supabase wurde vor der Konsolidierung über Git-Tags gesichert:

- `v3.0.0-production-baseline`
- `v3.0.0-supabase-baseline`

Legacy-Datenbankstrukturen wurden gegen anonymen Zugriff abgesichert.
