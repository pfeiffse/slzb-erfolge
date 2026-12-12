# SLZB Architektur

## Technologiestack

Frontend:
HTML, CSS, Vanilla JavaScript

Backend:
Supabase

Deployment:
GitHub Pages


## Zentrales Domänenmodell

Eine Veranstaltung bildet den Arbeitskontext.

Wettkampf:

Teilnehmende
-> Starts
-> Ergebnisse

Kommunikation:

Ergebnisse
-> Medien & Meldungen
-> Ausgaben


## Wichtige bestehende Module

features/events/competition-management.js
- Veranstaltungsverwaltung
- strukturiertes Veranstaltungsdetail

features/events/start-management.js
- Startverwaltung

features/events/start-import.js
- sportneutraler Startimport

features/events/start-import-tabular.js
- Tabellen/XLSX-Verarbeitung

features/events/result-import.js
- Ergebnisimport

features/events/workspace.js
- Veranstaltungs-Workspace
- Quality Model
- Workflow-Orchestrierung

features/output/broadcast-studio.js
- Veranstaltungsbezogene Ausgaben

app.js
- globale Navigation


## Bekannte Workspace-Funktionen

competitionWorkspaceQuality()
competitionWorkspaceQualityLoad()
competitionWorkspacePhase()
competitionWorkspaceDashboardTestV3()
competitionWorkspaceOpen()

startsVerwaltungOeffnen()
zeigeCompetitionDetail()
zeigeErgebnisImport()

broadcastTeamVorstellenOeffnen()
broadcastProgrammOeffnen()
broadcastAktuelleErgebnisseOeffnen()


## Architekturziel

Der Veranstaltungs-Workspace entwickelt sich zum primären Einstieg
für veranstaltungsbezogene Arbeit.

Globale Spezialmodule sollen fachlich erreichbar bleiben,
aber technisch hinter der Workspace-Navigation verborgen werden.
