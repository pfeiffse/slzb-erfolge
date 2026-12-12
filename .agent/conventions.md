# SLZB Development Conventions

## Änderungen

Kleine, nachvollziehbare Änderungen bevorzugen.

Bestehende Funktionalität nicht duplizieren.

Vorhandene Module zuerst untersuchen.


## Sicherheit

Keine Mutation produktiver Daten für Tests.

Keine Migration ohne Freigabe.

Keine Secrets in Dateien oder Logs.


## Git

Ein Task = ein Branch.

Branchformat:

agent/TASK-YYYY-NNN-kurzname

Ein funktionaler Task möglichst als ein zusammenhängender Commit
oder kleine logisch getrennte Commits.


## Tests

Vor Übergabe immer:

scripts/dev/verify.ps1

ausführen.


## Browser

Technische Tests ersetzen keine Browserprüfung.

Bei UI-Änderungen konkrete manuelle Tests dokumentieren.


## Status

Mögliche Task-Status:

PLANNED
ARCHITECTURE_APPROVED
IMPLEMENTING
REVIEW
TESTING
READY_FOR_HUMAN_REVIEW
BLOCKED
DONE
