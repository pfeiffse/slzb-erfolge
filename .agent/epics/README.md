# Epic-Format (JSON)

Epics werden als UTF-8-JSON unter `.agent/epics/<EPIC-ID>.json`
gespeichert. Jede Aufgabe hat eine eindeutige `id` und ein Array
`dependsOn`; dort stehen ausschließlich IDs anderer Tasks desselben
Epics. Leere Abhängigkeiten werden als `[]` angegeben.

## Pflichtfelder

- Epic: `id`, `title`, `goal`, `nonGoals`, `acceptanceCriteria`,
  `tasks`, `parallelizationGroups`, `integrationStatus`, `humanGate`
- Task: `id`, `title`, `dependsOn`
- Parallelisierungsgruppe: `id`, `taskIds`

`tasks[].status` ist optional und kann mit `done` oder `completed`
eine bereits abgeschlossene Aufgabe markieren. Alternativ kann der
CLI-Aufruf eine oder mehrere `--completed`-Listen übergeben. Ein Task
ist ausführbar, wenn er noch nicht abgeschlossen ist und alle seine
Abhängigkeiten abgeschlossen sind. Alle ausführbaren Tasks bilden
gemeinsam die aktuelle Parallelisierungsgruppe; bestehende
`parallelizationGroups` dokumentieren zusätzlich beabsichtigte
Arbeitswellen.

Der Task-Graph prüft doppelte IDs, ungültige oder fehlende
Abhängigkeiten sowie Zyklen. Ungültige Graphen werden mit einem
Fehlerstatus beendet. Der CLI-Ausgang ist standardmäßig lesbar; mit
`--json` wird eine maschinenlesbare Zusammenfassung ausgegeben.

## Run-State 2.1

`scripts/agent/agent-state.mjs update <TASK-ID> '<JSON-Objekt>'`
aktualisiert die angegebenen Top-Level-Felder.
Unbekannte Felder werden abgewiesen. Beispiel:

```sh
node scripts/agent/agent-state.mjs update TASK-2026-003 \
  '{"epicId":"TASK-2026-003","epicStatus":"IMPLEMENTING","taskStatus":"REVIEW","lastCheckpoint":"workpackages-a-d","review":"pending","tests":"pending","remotePublished":false,"humanReview":"pending"}'
```

Felder: `epicId`, `epicStatus`, `taskStatus`, `branch`,
`lastCheckpoint`, `implementation`, `review`, `tests`,
`remotePublished` und `humanReview`. Das bestehende `task`-Feld
bleibt die Task-ID. `status` bleibt aus Kompatibilitätsgründen
erhalten und wird bei Änderungen über `taskStatus` synchronisiert.
Ältere States mit `schemaVersion: 2` werden beim Schreiben auf 2.1
angehoben.

## Beispiel

Siehe [`TASK-2026-003.json`](./TASK-2026-003.json).
