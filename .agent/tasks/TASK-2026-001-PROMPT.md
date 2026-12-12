# TASK-2026-001 Start Prompt

Bearbeite TASK-2026-001 als SLZB Orchestrator.

Lies zuerst:

AGENTS.md
.agent/architecture.md
.agent/conventions.md
.agent/tasks/TASK-2026-001-workspace-a35.md

Arbeite nach dem definierten Multi-Agent-Prozess.

Nutze die spezialisierten Rollen:

- slzb-developer
- slzb-reviewer
- slzb-tester

Arbeite nicht auf main.

Erstelle oder verwende:

agent/TASK-2026-001-workspace-a35

Iteriere bei CHANGES_REQUIRED oder TEST_FAILED.

Maximal drei Reparaturschleifen.

Keine produktiven Datenänderungen.
Keine Supabase-Migration.
Keine RLS-Änderung.
Kein Merge nach main.

Stoppe bei:

READY_FOR_HUMAN_REVIEW

oder:

BLOCKED

Erstelle zum Abschluss einen Bericht mit:

- Änderungen
- Review
- automatischen Tests
- manuellen Browser-Tests
- offenen Risiken
