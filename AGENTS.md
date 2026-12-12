# SLZB Sport-Erfolge – Agent Instructions

## Mission

Die Anwendung unterstützt das Schul- und Leistungssportzentrum Berlin
bei Veranstaltungen, Teilnehmenden, Starts, Ergebnissen, Meldungen,
Medien und Ausgaben.

Frontend:
- HTML
- CSS
- Vanilla JavaScript

Backend:
- Supabase

Deployment:
- GitHub Pages


## Grundprinzip

Vor jeder Änderung zuerst vorhandene Architektur untersuchen.

Keine Funktion, Tabelle, Spalte, ID oder API erfinden,
wenn bereits eine Implementierung existieren könnte.

Bestehende Module wiederverwenden.


## Veranstaltungsmodell

Die Veranstaltung ist der zentrale Arbeitskontext.

Sportlicher Workflow:

Teilnehmende
-> Starts
-> Ergebnisse

Kommunikation:

Ergebnisse
-> Medien & Meldungen
-> Ausgaben

Ergebnis bedeutet sportliche Tatsache.

Meldung bedeutet redaktionelle Kommunikation über
ein oder mehrere Ergebnisse beziehungsweise Ereignisse.

Meldungen sind keine Voraussetzung für die sportliche
Vollständigkeit einer Veranstaltung.


## Bekannte Kernbereiche

Vor Nutzung tatsächliches Schema und vorhandene Zugriffe prüfen.

Bekannte Tabellen:

- competitions
- competition_participants
- competition_entries
- competition_results
- competition_result_participants
- competition_result_media
- achievements
- achievement_participants
- achievement_media
- athleten_profile
- sports


## Datenschutz und Produktion

Ohne ausdrückliche menschliche Freigabe verboten:

- produktive Daten löschen
- Supabase-Migrationen ausführen
- Tabellen oder Spalten löschen
- RLS verändern
- Auth-Regeln verändern
- Datenschutzlogik abschwächen
- Secrets committen
- personenbezogene Daten exportieren
- force push
- Merge nach main


## Git-Regeln

Agenten arbeiten standardmäßig auf einem eigenen Branch:

agent/<task-id>-<kurzname>

Nicht automatisch nach main mergen.

Bestehende Änderungen des Nutzers niemals verwerfen.

Verboten ohne ausdrücklichen Auftrag:

git reset --hard
git clean -fd
git push --force


## Encoding

Textdateien als UTF-8 behandeln.

Deutsche Zeichen korrekt verwenden:

ä ö ü Ä Ö Ü ß

Keine globale Encoding-Konvertierung ohne nachgewiesenen Bedarf.


## JavaScript

Bestehende Funktionsnamen und Strukturen möglichst erhalten.

Vor Implementierung relevante Module durchsuchen.

Für jede geänderte JavaScript-Datei:

node --check <datei>

ausführen.


## Cache-Buster

Bei geänderten, über index.html geladenen Frontend-Dateien prüfen,
ob ein Cache-Buster erforderlich ist.

Änderungen robust durchführen und danach verifizieren.


## Pflichtprüfungen

Vor Freigabe:

1. Syntaxcheck aller geänderten JS-Dateien
2. git diff --check
3. scripts/audit/smoke-test.ps1
4. scripts/dev/verify.ps1

Fehlgeschlagene Pflichtprüfungen müssen korrigiert werden.

Keine Erfolgsmeldung bei fehlgeschlagenem Pflichtcheck.


## UX-Prinzipien

Zielgruppen sind insbesondere:

- Trainer
- Redaktion
- Administration

Nutzer sollen technische Module nicht kennen müssen.

Bevorzugtes mentales Modell:

Veranstaltung öffnen
-> dort weiterarbeiten.

Handlungsorientierte Hinweise bevorzugen.

Gut:
"21 Starts ohne genaue Uhrzeit"

Weniger hilfreich:
"Datenqualität 82 %"


## Agentenrollen

Details stehen unter .agent/roles/.

Orchestrator:
plant und koordiniert.

Developer:
implementiert.

Reviewer:
prüft Änderungen unabhängig.

Tester:
prüft reproduzierbar.


## Abschlussbericht

Jede Entwicklungsaufgabe endet mit:

### Geändert
Dateien und Funktionen.

### Prüfungen
Syntaxcheck, Diff-Check und Smoke-Test.

### Review
Offene Risiken und technische Schulden.

### Manuell zu testen
Konkrete Browser-Workflows.

### Nicht verändert
Hinweis zu Datenbank, Produktivdaten und Datenschutz.
