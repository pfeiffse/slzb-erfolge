# Administrative Skripte

## `audit/`

Werkzeuge zur Analyse der Repository-Struktur.

### `repository-audit.ps1`

Erzeugt:
- Dateiübersicht
- SHA-256-Hashes
- Duplikaterkennung
- Größenanalyse
- Markdown- und CSV-Bericht

## `vplan/`

Werkzeuge für den Vertretungsplan-Workflow.

### `upload_vplan.ps1`

Überträgt exportierte Vertretungsplan-Dateien per GitHub API nach:

- `slzb-v3/vplan-heute.html`
- `slzb-v3/vplan-morgen.html`
- `slzb-v3/vplan-index.html`

### `vplan_upload.bat`

Beispiel für den automatisierten Aufruf unter Windows bzw. aus AccessSchule.

## `agent/`

### `task-graph.mjs`

Liest ein Epic im JSON-Format, prüft Task-IDs und
Abhängigkeiten und gibt abgeschlossene, ausführbare und
parallel ausführbare Tasks aus:

```sh
node scripts/agent/task-graph.mjs .agent/epics/TASK-2026-003.json
node scripts/agent/task-graph.mjs .agent/epics/TASK-2026-003.json \
  --completed TASK-2026-003-A --json
```

### `agent-state.mjs`

Der Run-State unter `.agent/runs/<TASK-ID>/state.json`
kann mit `update <TASK-ID> '<JSON-Objekt>'` um
Epic-, Task-, Checkpoint-, Review-, Test-, Remote- und
Human-Review-Informationen ergänzt werden. Siehe
`.agent/epics/README.md` für zulässige Felder.

## Browser-E2E

Das Playwright-Grundgerüst prüft ohne Login die Weiterleitung
und öffentliche Login-Seite:

```sh
npm install
npx playwright install chromium
npm run test:e2e
```

Weitere authentifizierte Flows und Testgrenzen stehen in
`tests/e2e/README.md`.

## Sicherheit

GitHub-Tokens oder andere Zugangsdaten dürfen nicht in dieses Repository committed werden.
