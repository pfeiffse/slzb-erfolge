# Decision

**CONDITIONAL_GO**

Die vorgelegte, menschlich bestätigte Evidence erfüllt das Release Gate für
SLZB Erfolge 1.0. Es bleibt kein konkreter, nicht akzeptierter Blocker.
Die Bedingungen betreffen ausschließlich die noch ausstehende, ausdrücklich
menschlich freizugebende Produktionsausführung und deren Verifikation. Diese
Datei führt keine Produktionsaktion aus.

Release-Kandidat: `main` bei `7411376` (`Merge PROD-003 release blocker fixes`).
Der Branch `agent/PROD-004-final-release-gate` enthält ausschließlich dieses
Release-Runbook und ist nicht Teil des Runtime-Deployments.

# Evidence Accepted

Die folgenden Ergebnisse werden als vom Menschen bestätigte Evidence
übernommen; sie wurden in PROD-004 nicht erneut ausgeführt:

- Lokal auf `main` (`7411376`): `node scripts/dev/verify.mjs` mit 51/51
  bestandenen Tests, Smoke-Test mit 97/97 bestandenen referenzierten
  Ressourcen und sauberem Working Tree.
- Separates Supabase-Staging `mvowwpuitmtnvqvbknhm`: Die versionierte
  Migration `supabase/migrations/20261213130000_prod003_release_blockers.sql`
  wurde angewendet; Local = Remote ist PASS.
- B-03: `anon` hat kein `SELECT` auf `ai_draft`, `consent_checked` und
  `duplicate_note`.
- B-04: Athlete-Profile-Policies verlangen `slzb_user_active()`; es gibt
  keine permissive authentifizierte `USING true`-Policy.
- B-05: `INSERT`, `UPDATE` und `DELETE` für
  `competition_entry_participants` prüfen die Berechtigung am Parent
  `competition_entries`.
- B-07: `email_for_username` ist für `anon` und `authenticated` nicht
  ausführbar.
- B-08: `voter_token` ist für `anon` nicht lesbar; `campaign_id` und
  `candidate_id` sind lesbar, und anonyme Stimmen können eingefügt werden.
- `notify-new-meldung` ist auf Staging ACTIVE und wurde ohne
  `--no-verify-jwt` deployed. Der Repository-Code prüft Bearer Token,
  Supabase-User, aktives Profil, erlaubte Rolle, Achievement-Eigentümerschaft
  und Status „Eingereicht“, lädt Meldungsdaten serverseitig und escaped
  HTML-Ausgaben.
- Authentifizierter Workspace-Staginglauf: Auth Setup PASS und E2E-01 bis
  E2E-06 PASS (insgesamt 7/7). Participants, Starts und Result Entry wurden
  über sichtbare Workspace-Controls bedient, nicht über interne Router-
  Shortcuts.
- Das Voting wurde mit einer synthetischen Kampagne und zwei synthetischen
  Kandidaten auf Staging im echten Browser geprüft: Kampagne und Kandidaten
  öffentlich sichtbar, anonyme Stimme erfolgreich, Candidate 01 erhielt eine
  Stimme und die lokale Bestätigung funktionierte. `campaign_id` und
  `candidate_id` waren öffentlich, `voter_token` nicht.
- Das Löschen der synthetischen Parent-Campaign entfernte in einem DELETE
  atomar Campaign, Candidates und Votes (jeweils 0 verbleibend).

# Remaining Accepted Risks

- **B-02 – Startimport:** Der nicht-atomare Startimport bleibt für V1
  fail-closed eingeschränkt. Es wird keine neue Importarchitektur vor V1
  eingeführt. Die Einschränkung wird anhand des bestätigten V1-Scopes
  akzeptiert; sie ist kein Release-Blocker für die getesteten Workspace-,
  Participants-, Starts- und Result-Entry-Abläufe.
- **Voting – eine Stimme pro Gerät:** Die clientseitige Gerätekennung könnte
  von technisch versierten Nutzern manipuliert werden. Das bestehende Modell
  ist für die schulische, nicht rechtsverbindliche Abstimmung ausdrücklich
  akzeptiert. Personenbezogene Wähleridentität und serverseitig ausgegebene,
  manipulationsresistente Abstimmungsberechtigungen sind nicht Bestandteil
  von V1. Dieser bekannte Medium-Befund ist kein NO_GO-Grund.

# Human Actions Before Production

1. Die verantwortliche Person erteilt die separate Produktionsfreigabe und
   bestätigt das richtige Produktionsprojekt. Die Staging-Referenz
   `mvowwpuitmtnvqvbknhm` darf nicht als Produktionsziel verwendet werden.
2. Vor dem Rollout den aktuell produktiv verwendeten App-Commit und den
   tatsächlich verfügbaren vorherigen stabilen Rollback-Commit festhalten.
   Einen Rollback-Pfad für Anwendung und Edge Function bestätigen und die
   verfügbare Datenbank-Wiederherstellung benennen.
3. Bestätigen, dass die zu veröffentlichende Anwendung exakt den bereits
   integrierten und auf Staging geprüften PROD-003-Stand `7411376` enthält.
   Den PROD-004-Dokumentationsbranch nicht als Runtime-Artefakt deployen.
4. Die unten aufgeführten Produktionsschritte einzeln freigeben. Bei
   fehlgeschlagener Migration, abweichenden Berechtigungen oder nicht
   erfolgreichem Edge-Function-Deployment stoppen; nicht mit dem nächsten
   Schritt fortfahren.

# Exact Production Deployment Plan

Keine dieser Aktionen wurde im Rahmen von PROD-004 ausgeführt. Nur die
folgenden bereits versionierten und auf Staging geprüften Änderungen sind
für den Rollout vorgesehen:

1. Das Supabase-Produktionsziel anhand der autorisierten Projektkonfiguration
   verifizieren. Ausschließlich die Migration
   `supabase/migrations/20261213130000_prod003_release_blockers.sql` mit dem
   genehmigten Produktions-Migrationsverfahren anwenden. Keine weiteren,
   nicht freigegebenen Migrationen oder manuellen SQL-Änderungen einschließen.
2. Den bereits auf Staging geprüften Funktionsstand aus
   `supabase/functions/notify-new-meldung/` mit dem genehmigten Supabase-
   Verfahren auf dasselbe verifizierte Produktionsprojekt deployen. JWT-
   Prüfung aktiviert lassen; nicht mit `--no-verify-jwt` deployen.
3. Erst nach erfolgreicher Migration und erfolgreichem Function-Deployment
   den GitHub-Pages-Runtime-Stand `7411376` freigeben, sofern dieser Stand
   nicht bereits produktiv ausgeliefert ist. Keine neue Runtime-Änderung
   erstellen oder aus dem PROD-004-Branch veröffentlichen.
4. Nach jedem Schritt den Erfolg anhand der folgenden Prüfungen bestätigen.
   Keine Testkampagne, Teststimme oder sonstigen synthetischen Datensatz in
   der Produktion anlegen. Das Voting-Schreib- und Cascade-Verhalten wurde
   bereits auf Staging nachgewiesen.

# Post-Deployment Verification

Die verantwortliche Person bestätigt und protokolliert:

- Die Produktions-Migrationshistorie enthält genau
  `20261213130000_prod003_release_blockers.sql`; die Migration ist erfolgreich
  abgeschlossen.
- Die effektiven Produktionsrechte entsprechen den bestätigten
  Staging-Erwartungen für B-03, B-04, B-05, B-07 und B-08. Bei Prüfungen zu
  `voter_token` darf kein Tokenwert ausgelesen oder protokolliert werden.
- `notify-new-meldung` ist im richtigen Produktionsprojekt ACTIVE und
  JWT-Prüfung ist nicht deaktiviert. Den authentifizierten Funktionspfad nur
  mit einer autorisierten Rolle und einem regulären, freigegebenen Ablauf
  prüfen; keine fremden oder produktiven Meldungsdaten exportieren.
- GitHub Pages liefert den freigegebenen Stand `7411376`. Ein berechtigter
  Workspace-Nutzer kann die bestätigten Kernabläufe über die sichtbaren
  Controls ausführen: Veranstaltung/Workspace, Participants, Starts,
  Result Entry, verknüpfte Meldung und Broadcast.
- Die öffentliche Voting-Seite zeigt die freigegebene aktive Kampagne und
  Kandidaten. Keine synthetische Stimme in der Produktion erzeugen; anonymes
  Voting, Token-Privatsphäre und Cascade-Delete bleiben durch den bestätigten
  Staginglauf belegt.
- Keine neuen Runtime-Fehler, Datenzugriffsabweichungen oder unbeabsichtigten
  Produktionsänderungen sind im freigegebenen Beobachtungszeitraum sichtbar.

# Rollback / Stop Conditions

- Vor dem Rollout den aktuell produktiven Commit und den vorherigen stabilen
  App-Commit konkret dokumentieren. Bei App-Fehlern GitHub Pages auf diesen
  bestätigten Commit zurücksetzen.
- Vor dem Edge-Function-Deployment die zuvor produktive Version festhalten.
  Bei Funktionsfehlern diese Version über den genehmigten Supabase-Prozess
  wiederherstellen; JWT-Prüfung dabei aktiviert lassen.
- Die Migration ändert Berechtigungen und Policies. Sie darf nicht
  automatisch oder durch manuelles Löschen von Policies zurückgerollt
  werden. Bei Migrationsfehlern oder unerwarteten Berechtigungen den Rollout
  stoppen, die App nicht weiter freigeben und die zuständige
  Datenbankverantwortung einbeziehen. Wiederherstellung nur über den
  freigegebenen Datenbank-Notfallprozess; keine improvisierte Rückwärts-
  Migration.
- Sofort stoppen bei falschem Projektziel, fehlgeschlagener Migration,
  abweichender RLS-/Grant-Prüfung, nicht ACTIVE-Status der Edge Function,
  deaktivierter JWT-Prüfung oder reproduzierbarem Fehler in einem
  Kernworkflow. Erst nach dokumentierter Ursache und erneuter menschlicher
  Freigabe fortsetzen.

# V1 Scope

V1 umfasst insbesondere den Veranstaltungs-Workspace mit Participants,
Starts, Result Entry, verknüpfter Meldung und Broadcast sowie die
**Sportler-des-Monats-Wahl**. Die Wahl ist verbindlicher V1-Kernumfang und
kein optionales oder nachgelagertes Feature.

Für V1 wird das bestehende Modell „eine Stimme pro Gerät“ mit der oben
dokumentierten Grenze ausdrücklich akzeptiert. Der nicht-atomare Startimport
bleibt eingeschränkt und fail-closed; vor V1 wird keine neue Importarchitektur
eingeführt.

# Post-V1

- Stärkerer, manipulationsresistenter Voting-Schutz, falls der Produktumfang
  später eine belastbarere Abstimmungsberechtigung verlangt.
- Weiterentwicklung des Startimports, insbesondere eine atomare Importlösung,
  wenn sie nach V1 weiterhin benötigt wird.
