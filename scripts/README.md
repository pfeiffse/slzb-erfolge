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

## Sicherheit

GitHub-Tokens oder andere Zugangsdaten dürfen nicht in dieses Repository committed werden.
