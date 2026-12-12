# EPIC-2026-001-D Repair Run

Status: EPIC_READY_FOR_HUMAN_REVIEW

## Reparatur und Veröffentlichung

- Ausgangsstand des veröffentlichten Integrationsbranches:
  `6dadcd55e3231f7a83f74c3b7c98165408587edf`.
- Der aktive `competitionWorkspaceOpen`-Router rief nach der Konsolidierung
  `competitionWorkspaceEnsureCompetition` auf, obwohl der Helper entfernt war.
- Der kanonische Helper wurde wiederhergestellt. Er normalisiert IDs zu Strings,
  verwendet vorhandene Verwaltungsdaten, lädt fehlenden Zustand mit
  `ladeCompetitionVerwaltung` nach und sucht anschließend ausschließlich über
  `competition.id`.
- Loaderfehler werden im Router protokolliert und mit einer sichtbaren Meldung
  behandelt. Unbekannte Wettbewerbe enden kontrolliert mit `null`.
- Es wurde keine parallele Legacy-Router-Architektur wiederhergestellt.
- Workspace-Routing-Selbsttests decken alle zehn aktiven Bereiche sowie
  geladenen Zustand, Nachladen, stabile ID-Suche, unbekannte Wettbewerbe und
  Loaderfehler ab.
- Nur der Workspace-Cache-Buster wurde auf `workspaceA39` erhöht. `app.js` und
  `competition-management.js` wurden nicht geändert.
- `slzb-reviewer`: APPROVED.
- Reparatur-Commit: `e2f56e176f6c9705b5fde39dd8dd4c8cd28f6e9c`.
- Auf `epic/EPIC-2026-001-integration` veröffentlicht und Remote-HEAD geprüft.
- Kein Merge nach `main`.

## Verifikation

- `node scripts/dev/verify.mjs`: PASS.
- Task-Graph-CLI und alle Task-Graph-Selftests: PASS.
- Workspace-Routing- und Storage-Selftests: PASS (17 Tests insgesamt).
- `npm run test:e2e`: PASS (1/1 sicherer Public-Smoke-Test).

## Browser-Abnahme

Der aktualisierte manuelle Browser-Abnahmeplan steht in
`browser-acceptance.md`. Die authentifizierte menschliche Abnahme wurde in
dieser Runde nicht erneut ausgeführt; der Plan deckt Anmeldung, Öffnen und
Schließen der geforderten Workspace-Aktionen sowie die Browser-Konsole ab.

Der dokumentierte Icon-404-Nebenbefund bleibt außerhalb dieser Reparaturrunde.
