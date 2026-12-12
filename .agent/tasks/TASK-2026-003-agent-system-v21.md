# TASK-2026-003

## Titel

Agent System V2.1: Epics, Task-Graph und E2E-Grundgerüst

## Ziel

Das bestehende Agent System V2 um Unterstützung für
größere Entwicklungsziele erweitern.

V2.1 verändert keine fachliche SLZB-Anwendungslogik.

## Ausgangslage

V2 besitzt bereits:

- spezialisierte Agentprofile
- plattformunabhängiges verify.mjs
- plattformunabhängigen Smoke-Test
- persistenten Run-State
- Checkpoint-Regeln
- Resume über getrennte Sessions
- Human Gate vor main

Der Resume-Workflow wurde mit TASK-2026-002 praktisch bewiesen.

## Arbeitspaket A: Epic-Modell

Unter .agent/epics muss ein dokumentiertes Epic-Format entstehen.

Ein Epic enthält mindestens:

- ID
- Titel
- Ziel
- Nicht-Ziele
- Akzeptanzkriterien
- Tasks
- Abhängigkeiten
- Parallelisierungsgruppen
- Integrationsstatus
- Human Gate

Ein maschinenlesbares Format ist zu bevorzugen.


## Arbeitspaket B: Task-Graph

Erstelle ein plattformunabhängiges Node-Werkzeug unter:

scripts/agent/

Es soll für ein Epic:

- Tasks lesen
- Abhängigkeiten validieren
- fehlende Abhängigkeiten erkennen
- Zyklen erkennen
- aktuell ausführbare Tasks bestimmen
- parallel ausführbare Tasks ausgeben
- abgeschlossene Tasks berücksichtigen

Keine KI ist für diese Graphlogik erforderlich.


## Arbeitspaket C: Run-/Fortschrittsmodell

Erweitere V2 so, dass bei größeren Abläufen
persistiert werden kann:

- Epic-Status
- Task-Status
- Branch
- letzter Checkpoint
- Review-Ergebnis
- Test-Ergebnis
- Remote-Publikation
- Human Review

Die Daten müssen nach Session-Abbruch wieder lesbar sein.


## Arbeitspaket D: E2E-Grundgerüst

Untersuche die bestehende Repository-Struktur.

Erstelle ein minimales Browser-E2E-Grundgerüst.

Bevorzugt Playwright, sofern dies ohne unnötige
Produktionsabhängigkeiten sinnvoll integrierbar ist.

Noch KEINE echten Zugangsdaten hinterlegen.

Noch KEIN Login mit produktiven Accounts automatisieren.

Zunächst mindestens einen öffentlichen/sicheren Smoke-Test,
zum Beispiel:

- Anwendung startet
- Login-Seite bzw. App-Shell wird geladen
- keine offensichtliche Startseiten-Regression

Dokumentiere außerdem die später benötigten
authentifizierten E2E-Flows:

1. Veranstaltung -> Workspace
2. Workspace -> Teilnehmende -> zurück
3. Workspace -> Starts -> zurück
4. Workspace -> Ergebnis -> zurück
5. Workspace -> Meldung -> zurück
6. Workspace -> Broadcast -> zurück


## Orchestrator-Anforderungen

Nutze:

- AGENTS.md
- .agent/V2.md
- .agent/memory/*
- bestehende Agentprofile

Delegiere Implementierung an slzb-developer.

Delegiere unabhängiges Review an slzb-reviewer.

Für deterministische Tests primär:

node scripts/dev/verify.mjs

verwenden.

slzb-tester nur verwenden, wenn zusätzliche
semantische Bewertung notwendig ist und der Agent
verfügbar ist.

Ein nicht verfügbarer Tester-Agent darf einen ansonsten
deterministisch vollständig geprüften Infrastruktur-Task
nicht automatisch blockieren.


## Branch

agent/TASK-2026-003-agent-system-v21


## Sicherheitsgrenzen

Keine Änderungen an:

- Supabase-Schema
- RLS
- Authentifizierungsregeln
- produktiven Daten
- Secrets

Kein Merge nach main.


## READY_FOR_HUMAN_REVIEW

Nur gemäß .agent/V2.md.

Zusätzlich muss für diesen Task gelten:

- Task-Graph-Selftest erfolgreich
- Zyklenerkennung getestet
- Parallelisierungsberechnung getestet
- E2E-Grundgerüst dokumentiert
- Agent-Branch auf origin veröffentlicht


## Browser-/Human-Test

Der Mensch muss nach Abschluss nur prüfen:

- E2E-Test lässt sich reproduzierbar starten
- kein produktiver Login wird benötigt
- keine Anwendungseigenschaft wurde unbeabsichtigt verändert


## Status

PLANNED
