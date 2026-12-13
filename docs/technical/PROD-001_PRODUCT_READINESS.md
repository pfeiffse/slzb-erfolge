# Executive Summary

Prüfstand: `main` bei `ae5456848578866cb65b8f2c245379d517848b3d`.
Der Audit ist lesend; das Dokument ist die einzige beabsichtigte Änderung.
Der Kernnutzen — schulische Veranstaltungen von Teilnehmenden über Starts
und Ergebnisse bis zu Meldungen und Ausgaben begleiten — ist vorhanden.
Die menschlich bestätigten Staging-Tests bestehen, beweisen aber nicht den
gesamten Bedien- und Speicherweg. Konkrete Kernworkflow- und
Datenverlustrisiken sowie ungeklärte Sicherheitsrechte verhindern die
Freigabe. Die endgültige Entscheidung erteilt ein Mensch.

# Release Recommendation

**NO_GO.** Product Owner, UX, Visual Design und technisches Review wurden
durch den Release Manager konsolidiert. B-01 und B-02 sind lokal mit
synthetischen Daten reproduziert; weitere Blocker sind vorhandene
Code-/Schema-Risiken oder vor Freigabe zu klärende Live-Konfigurationen.
Eine erfolgreiche Prüfung kann einen nur vermuteten Live-Befund entkräften;
das Repository-Schema allein beweist nicht, dass die Live-Policies identisch
sind. Die 7/7 Staging-PASS bleiben gültige Evidence innerhalb ihrer Abdeckung.

Die UX-Prüfung betrachtete Trainer, Redaktion, Öffentlichkeitsarbeit und
Administration anhand des Codes; nur die öffentliche Login-Shell wurde in
diesem Audit auf drei Viewports im Browser geprüft. Das Visual Review
betrachtete Typografie, Farben, Karten, Buttons, Modals, Tabellen, Abstände,
Badges und Hierarchie anhand von Code und teilweise synthetischem HTML. Eine
authentifizierte responsive oder reale Großbildschirm-Abnahme erfolgte nicht.
Auth, Rollen, RLS, Secrets, Trennung, Speicher, Fehlerbehandlung, Cache und
Deployment wurden anhand des Repositorys geprüft, nicht anhand produktiver
Daten oder einer Live-Konfiguration.

# BLOCKER

### B-01 — Sportliche Kernaktionen fehlen im Veranstaltungs-Workspace

- **Nutzerwirkung:** Trainer können Teilnehmende, Starts und Ergebniserfassung
  nicht aus der geöffneten Veranstaltungsübersicht ansteuern; der vorgesehene
  kontexttreue Kernworkflow ist damit nicht durchgängig bedienbar.
- **Ursache/Evidence:** Veranstaltungskarten öffnen das Dashboard
  (`slzb-v3/features/events/competition-management.js:475–485`). Dessen
  Kennzahlen und „Nächste Schritte“ sind keine Aktionen; direkte Buttons
  rufen nur Meldung und Ausgaben auf (`workspace.js:2209–2226,2302–2332,
  2680–2771,2786–2802`). Das wurde mit synthetischen Daten lokal reproduziert.
  Die bestandenen E2Es umgehen diese Lücke durch direkte JavaScript-Aufrufe
  (`tests/e2e/staging-helpers.mjs:149–165`).
- **Workflow:** Veranstaltung → Teilnehmende → Starts → Ergebnis.
- **Kleinste Behebung:** Vorhandene Router-Aktionen an sichtbare, beschriftete
  Steuerelemente der Übersicht anbinden; keine neuen Workflows entwickeln.
- **Retests:** In isoliertem Staging alle drei Bereiche ausschließlich per
  sichtbarer Bedienung öffnen und mit derselben Veranstaltung zurückkehren;
  E2E entsprechend ohne programmatischen Router-Aufruf ausführen.

### B-02 — Startbearbeitung kann Zuordnungen verlieren

- **Nutzerwirkung:** Nach einem Fehler beim Speichern fehlen die zugeordneten
  Personen; auch Status und Importmetadaten können unbeabsichtigt zurückgesetzt
  werden.
- **Ursache/Evidence:** `slzb-v3/features/events/start-management.js:1670–1671,
  1708–1712,1722–1745,1791–1801` aktualisiert zunächst den Start, löscht
  anschließend Teilnehmerzeilen und fügt sie separat wieder ein. Ein lokaler
  VM-Test mit rein synthetischem In-Memory-Backend bestätigte bei simuliertem
  Insert-Fehler leere Zuordnungen und zurückgesetzte Metadaten; die Oberfläche
  meldet den Fehler, stellt den Altstand aber nicht wieder her.
- **Workflow:** Trainer bearbeitet einen bestehenden Start.
- **Kleinste Behebung:** Start und Zuordnungen transaktional speichern und
  nicht bearbeitete Status- und Importfelder erhalten.
- **Retests:** Importierten Start ändern und neuladen; Einfüge- und
  Netzwerkfehler zwischen den Schritten simulieren und unveränderten Altstand
  sowie verständliche Fehlermeldung prüfen.

### B-03 — Anonyme Abfragen können interne Meldungsspalten offenlegen

- **Nutzerwirkung:** Interne Notizen, Entwurfs- und Einwilligungsinformationen
  freigegebener Meldungen können bei entsprechender Live-Konfiguration extern
  abrufbar sein.
- **Ursache/Evidence:** Die Repository-Migration erteilt `anon` SELECT auf die
  gesamte Tabelle `achievements`; die Widget-RLS beschränkt Zeilen, nicht
  Spalten (`supabase/migrations/20261130154835_remote_schema.sql:335–361,
  2236–2242,2586–2590`). Live-Grants und -Policies wurden nicht abgefragt;
  die tatsächliche Produktionskonfiguration ist deshalb nicht bestätigt.
- **Workflow:** Öffentliche Ausgabe freigegebener Meldungen und Datenschutz.
- **Kleinste Behebung:** Vor Freigabe Live-Grants/-Policies durch Berechtigte
  prüfen; falls betroffen, öffentliche Daten auf freigegebene Spalten
  begrenzen. Keine Änderungen im Rahmen dieses Audits.
- **Retests:** In isoliertem Staging anonym interne Spalten abfragen: kein
  Zugriff; freigegebene öffentliche Ausgabe bleibt funktionsfähig.

### B-04 — Deaktiviertes Konto kann mit gültiger Sitzung Profildaten lesen

- **Nutzerwirkung:** Nach Deaktivierung können personenbezogene
  Athletenprofile einschließlich Klasse und Notizen weiterhin zugänglich
  sein, solange eine bestehende Sitzung gültig ist.
- **Ursache/Evidence:** Die Repository-Policy `ap_select` akzeptiert jedes
  `authenticated`-JWT ohne Prüfung auf `profiles.active`; eigene Datensätze
  können ebenfalls geändert werden
  (`supabase/migrations/20261130154835_remote_schema.sql:397–412,1855–1865`).
  Ob diese Policies produktiv gelten, ist nicht geprüft.
- **Workflow:** Administration deaktiviert ein Konto; Zugriff auf Profile.
- **Kleinste Behebung:** Live-Konfiguration durch Berechtigte prüfen und,
  falls betroffen, Zugriff deaktivierter Konten serverseitig unterbinden.
- **Retests:** In isoliertem Staging ein Testkonto bei gültiger Sitzung
  deaktivieren; Lesen und Ändern personenbezogener Profile muss scheitern.

### B-05 — Teilnehmende fremder Starts können zugeordnet werden

- **Nutzerwirkung:** Eine andere berechtigte Person kann Startaufstellungen
  verändern, obwohl sie den Start selbst nicht bearbeiten darf.
- **Ursache/Evidence:** Die Repository-Policy für
  `competition_entry_participants` prüft beim Einfügen den Ersteller der
  Zuordnungszeile, nicht die Berechtigung am zugehörigen Start
  (`supabase/migrations/20261201090000_workspace_schema_replay.sql:137–161`).
  Die tatsächlichen Live-Policies sind nicht verifiziert.
- **Workflow:** Trainer verwaltet Teilnehmende und Starts.
- **Kleinste Behebung:** Autorisierung an der übergeordneten Startberechtigung
  ausrichten, sofern menschlich bestätigte Rollenregeln dies verlangen.
- **Retests:** In isoliertem Staging zwei Trainerkonten verwenden; fremden
  Start und dessen Zuordnungen unberechtigt nicht verändern können,
  berechtigte Bearbeitung weiterhin ermöglichen.

### B-06 — Löschen einer Abstimmung kann nur teilweise erfolgen

- **Nutzerwirkung:** Wenn die bestehende Abstimmungsfunktion zugänglich ist,
  kann die Redaktion Kandidaten und deren Stimmen verlieren, obwohl die
  Kampagne bestehen bleibt und die Oberfläche Erfolg meldet.
- **Ursache/Evidence:** Der Client löscht Stimmen, Kandidaten und Kampagne
  getrennt und prüft nur den letzten Fehler
  (`slzb-v3/features/voting/voting-output.js:8–19`). Laut Repository-Schema
  darf Redaktion Kandidaten, aber nicht die Kampagne löschen; Stimmen hängen
  mit `ON DELETE CASCADE` an Kandidaten
  (`supabase/migrations/20261130154835_remote_schema.sql:1721–1732,
  2169–2171,2194–2196`). Ein In-Memory-Mock dieser Rechte und Kaskade
  reproduzierte verbleibende Kampagne, gelöschte Stimmen und Erfolgsmeldung;
  Live-Policies sind nicht geprüft.
- **Workflow:** Redaktion/Öffentlichkeitsarbeit löscht eine Abstimmung.
- **Kleinste Behebung:** Für V1 die Funktion nachweislich unzugänglich halten
  oder autorisierte Löschung atomar und mit überprüftem Ergebnis ausführen.
- **Retests:** Mit synthetischen Stimmen als Redaktion und Admin löschen;
  entweder vollständige autorisierte Löschung oder unveränderter Altbestand,
  niemals Teillöschung oder falsche Erfolgsmeldung.

### B-07 — Anonyme Funktion gibt Login-E-Mail-Adressen aus

- **Nutzerwirkung:** Bei entsprechender Live-Konfiguration können zu bekannten
  oder geratenen aktiven Benutzernamen E-Mail-Adressen ermittelt werden.
- **Ursache/Evidence:** `email_for_username` ist als `SECURITY DEFINER`
  implementiert und an `anon` vergeben
  (`supabase/migrations/20261130154835_remote_schema.sql:117–120,2489–2492`).
  Eine produktive Abfrage fand nicht statt.
- **Workflow:** Öffentlicher Login und Schutz von Kontaktdaten.
- **Kleinste Behebung:** Live-Grant und zulässiges Login-Verfahren durch
  Berechtigte prüfen; falls betroffen, Adressausgabe an Unberechtigte
  unterbinden, ohne den Login ausfallen zu lassen.
- **Retests:** In isoliertem Staging einen anonymen RPC-Aufruf mit
  synthetischem Konto testen; keine Adresse zurückgeben und freigegebenen
  Login-Ablauf erneut prüfen.

### B-08 — Öffentliche Abstimmungsrechte sind nicht ausreichend begrenzt

- **Nutzerwirkung:** Bei entsprechender Live-Konfiguration sind
  Abstimmungsentwürfe und Kandidaten anonym lesbar; Stimmen können auch
  außerhalb der beabsichtigten Regeln abgegeben und Ergebnisse manipuliert
  werden.
- **Ursache/Evidence:** Unbeschränkte SELECT-Policies übersteuern die engeren
  Widget-Policies; `voting_votes_insert` erlaubt anonyme Inserts ohne
  Statusprüfung (`supabase/migrations/20261130154835_remote_schema.sql:
  2181,2206,2219–2223,2246–2252`). Live nicht verifiziert.
- **Workflow:** Öffentliche Abstimmung und Datenschutz der Kandidaten.
- **Kleinste Behebung:** Live-Rechte prüfen und bei Abweichung vom gewünschten
  Schutz einschränken oder die Endpunkte nachweislich unzugänglich halten.
  Ein bloßer Scope-Ausschluss deaktiviert keine öffentlich erreichbare API.
- **Retests:** In isoliertem Staging anonyme Entwurfsabfragen und unzulässige
  bzw. verspätete Stimmen zurückweisen; freigegebene Abstimmung prüfen.

### B-09 — Benachrichtigungsfunktion vertraut Aufruferdaten

- **Nutzerwirkung:** Wenn der Endpunkt erreichbar ist, können Unberechtigte
  gefälschte Benachrichtigungen auslösen; ungeprüfte Eingaben gelangen in
  E-Mail-HTML.
- **Ursache/Evidence:** `supabase/functions/notify-new-meldung/index.ts:11–25,
  62–84,100–113` verwendet Service-Role-Zugriff, ohne im Funktionscode
  Aufruferrolle oder Meldungsberechtigung zu prüfen. Deployment und
  vorgelagerte JWT-Prüfung sind unbekannt.
- **Workflow:** Einreichung und redaktionelle Benachrichtigung.
- **Kleinste Behebung:** Erreichbarkeit und Gateway-Schutz durch Berechtigte
  prüfen; falls aktiv, serverseitig Aufrufer und Meldungsberechtigung prüfen
  und Eingaben sicher behandeln oder Funktion nachweislich deaktivieren.
- **Retests:** In isoliertem Staging anonyme und unberechtigte manipulierte
  Aufrufe abweisen; berechtigte Benachrichtigung mit synthetischen Daten prüfen.

### B-10 — Vorstellungs-Speicher meldet Erfolg trotz Speicherfehler

- **Nutzerwirkung:** In der vorhandenen Athletenvorstellung kann eine
  Veranstaltung als gespeichert erscheinen, obwohl weder lokaler noch
  serverseitiger Speicher erfolgreich war; lokale Einträge können beim späteren
  Serverabruf aus der Anzeige verschwinden.
- **Ursache/Evidence:** `slzb-v3/features/events/workspace.js:52–80,83–108,
  178–179` ignoriert das lokale Speicherergebnis, protokolliert Serverfehler
  nur und zeigt anschließend Erfolg. Dies ist der Spezialbereich
  Athletenvorstellung, nicht die Competition-Verwaltung.
- **Workflow:** Athletenvorstellung speichern und erneut öffnen.
- **Kleinste Behebung:** Falls der Bereich vor V1 angeboten wird, Speicherfehler
  sichtbar machen und ausstehende lokale Einträge nicht überschreiben;
  andernfalls ihn nachweislich nicht als nutzbaren Speicherweg anbieten.
- **Retests:** In isolierter Umgebung lokale Speicherung und Netzwerk einzeln
  und gemeinsam ausfallen lassen, anschließend erneut laden; keine falsche
  Erfolgsmeldung und kein Verlust eines gemeldeten Speicherstands.

# SHOULD_FIX_BEFORE_1_0

### S-01 — Meldungsübersicht ordnet Spalten falsch zu

Für Trainer und Administration stehen in „Meine Meldungen“ sechs
Überschriften über acht Datenzellen; auf dem Smartphone fehlen außerdem
Zellbeschriftungen (`slzb-v3/features/editorial/overview.js:26–40`,
`slzb-v3/style.css:1065–1118`). Spalten und mobile Labels angleichen;
befüllte und leere Listen auf Desktop und Smartphone mit beiden Rollen prüfen.

### S-02 — Veranstaltungsphase ignoriert die gespeicherten Datumsfelder

Der Workspace wertet andere Feldnamen aus als die Verwaltung speichert
(`slzb-v3/features/events/workspace.js:2353–2423`,
`slzb-v3/features/events/competition-management.js:25–35,1782–1783`).
Ein synthetischer vergangener Wettkampf ohne Ergebnisse erschien lokal als
„Vorbereitung“. `starts_on`/`ends_on` berücksichtigen und vergangene, laufende
und zukünftige Veranstaltungen testen.

### S-03 — Rückweg nach gespeicherter Meldung verliert den Kontext

Nach dem Speichern öffnet sich die Detailseite, deren Zurück-Button zur
Redaktion oder zu „Meine Meldungen“ führt
(`slzb-v3/features/submissions/persistence.js:192`,
`slzb-v3/features/editorial/achievement-detail.js:44–58`). Den bestehenden
Veranstaltungskontext bis zum Rückweg erhalten; in isoliertem Staging Meldung
speichern, Detail öffnen und zur selben Veranstaltung zurückkehren.

### S-04 — Login-Touchziele sind zu klein

Passwortfeld und Anmeldebutton maßen lokal 22 bzw. 33 px Höhe bei 375 px
Breite; das Passwortfeld fehlt in den Formular- und Touch-Selektoren
(`slzb-v3/index.html:103–111`, `slzb-v3/style.css:253–257,299–300,917–922`).
Bestehende Regeln um das Passwortfeld und eine ausreichende Button-Mindesthöhe
ergänzen; Login auf Smartphone und Touch-Tablet prüfen.

### S-05 — Aktionen überdecken die mobile Nutzerverwaltung

Bei 375 px können die absolut positionierten Aktionen den Benutzernamen
überlagern (`slzb-v3/style.css:1155–1165`, `slzb-v3/user-admin.js:111–144`).
Der Befund beruht auf synthetischem HTML mit Original-CSS; Aktionen im
Kartenfluss unterbringen und mit langen Namen und Touch auf Smartphone testen.

### S-06 — Einzelne Status- und Warnfarben sind schwer lesbar

Für Warnbutton sowie Gelöscht- und Gold-Badges wurden Kontraste unter 4,5:1
gemessen (`slzb-v3/style.css:270,348,353`). Farben gezielt anpassen und die
betroffenen Zustände messen; keine generelle visuelle Neugestaltung.

### S-07 — Cache kann beim Deployment gemischte Versionen laden

HTML wird Network-first geladen, statische Ressourcen Cache-first mit
Hintergrundaktualisierung (`slzb-v3/sw.js:267–296,342–375`); bei unveränderter
Asset-URL kann beim ersten Aufruf nach einem Deployment altes JavaScript mit
neuem HTML zusammenkommen. Geänderte Assets gezielt versionieren und beim
Release ein Upgrade aus einem vorbefüllten alten Cache testen. Ein konkreter
aktueller Runtime-Fehler ist dadurch nicht nachgewiesen.

# LATER

### L-01 — Touch-Umweg im Redaktions-Kanban

Statusaktionen sind in der Detailansicht vorhanden, das Verschieben im Kanban
ist auf Drag-and-drop ausgelegt (`slzb-v3/features/editorial/overview.js:146–204`,
`slzb-v3/features/editorial/achievement-detail.js:103–119`). Direkte Aktionen
auf Karten erst nach V1 erwägen; Touch und Tastatur dabei erneut prüfen.

### L-02 — Schriftgröße der Broadcast-Collage

Namen sind auf 15 px begrenzt (`slzb-v3/sports-broadcast.html:74–87,776–788`).
Reale Lesbarkeit auf 1080p und 4K aus Betrachtungsabstand zunächst menschlich
prüfen; eine Skalierung nur bei Bedarf nach V1 vornehmen.

### L-03 — LENEX-Profilzuordnung braucht einen geklärten Schemavertrag

Der optionale Import schreibt `external_ids` und `name_aliases`
(`slzb-v3/features/events/result-import.js:307–330,360–369`), die in der
Repository-Definition von `athleten_profile` nicht enthalten sind
(`supabase/migrations/20261130154835_remote_schema.sql:397–413`). Live-Schema
unbekannt. LENEX ist für diese V1-Empfehlung nicht freigegeben; vor späterer
Nutzung den Vertrag in isoliertem Staging prüfen und einen synthetischen
Import samt erneutem Laden testen.

# DO_NOT_BUILD

### D-01 — Keine neuen Sonderausgaben oder parallelen Workflows

Vor V1 keine weiteren Spezialformate, parallelen Veranstaltungs- oder
Meldungswege, neue Architektur oder kosmetische Neugestaltung entwickeln.
Bestehende Kernaktionen zuverlässig benutzbar machen und abnehmen.

# Verified Working

- **Menschlich bestätigte Vorgabe:** STAGING-002 COMPLETE; authentifizierter
  Staging-Lauf mit Auth Setup und E2E-01 bis E2E-06 7/7 PASS. Dieser Audit
  hat den Lauf nicht erneut ausgeführt und keine Staging-Fixtures verändert.
  Nach Testdefinition umfasst dies Trainer-Login, Öffnen der synthetischen
  Veranstaltungsübersicht, Teilnehmer- und Startansicht, Route zur
  Ergebniserfassung, verknüpftes Meldungsformular sowie Route zu Ausgaben,
  jeweils mit den im Test definierten Rückweg- und Fehlerprüfungen.
- **Lokal erneut geprüft:** `node scripts/dev/verify.mjs` PASS, darunter
  30/30 Selftests und 97/97 referenzierte lokale Ressourcen; `git diff
  --check` PASS. Node.js v26.13.0 unter Linux.
- 137 versionierte JS-/MJS-Dateien außerhalb von `slzb-v3/vendor/` bestehen
  `node --check`.
- Öffentlicher Playwright-Smoke PASS: Weiterleitung und Login-Shell im lokalen
  Chromium, ohne Zugangsdaten; externe Browser-Anfragen werden blockiert.
- Die isolierte Login-Shell zeigte bei 1440 × 900, 768 × 1024 und
  375 × 812 Pixeln keine horizontale Dokumentüberbreite. Dies ist keine
  responsive Abnahme der authentifizierten Anwendung.
- Offline-Prüfungen von Staging-Zielvalidierung, Schema-Replay und synthetischen
  Fixtures PASS; kein Datenbankzugriff. Das PWA-Manifest ist valides JSON.
- Die Dashboard-Ausgabe wurde zusätzlich rein lokal mit synthetischen Daten
  ausgewertet: Als Aktionsrouten erscheinen `message-new` und `outputs`.

**Abdeckung:** Die bestätigten Staging-Tests verwenden die Rolle Trainer.
Teilnehmende, Starts und Ergebniserfassung werden dabei programmatisch über
`window.competitionWorkspaceOpen` geöffnet, nicht über sichtbare Schaltflächen;
auch Rückwege werden überwiegend programmatisch ausgelöst
(`tests/e2e/staging-helpers.mjs:149–171`). Die Tests belegen allein weder
durchgängige Bedienbarkeit noch Speichern und Wiederladen aller Eingaben,
andere Rollen, Live-RLS, echte Ausgabegeräte oder produktive Konfiguration.
Der Testcode steht in `tests/e2e/auth.setup.mjs` und
`tests/e2e/workspace-auth.spec.mjs`.
Ältere BLOCKED-Angaben in `.agent/runs/STAGING-002/` und `tests/e2e/README.md`
sind historische bzw. nicht aktualisierte Repository-Einträge; die für diesen
Audit vorgegebene spätere menschliche Bestätigung wird nicht als erneuter,
unabhängig beobachteter Lauf ausgegeben.

# Version 1.0 Scope

Vorgeschlagener Mindestumfang nach Behebung und Abnahme:

- Anmeldung und rollengerechter Zugriff für Trainer, Redaktion,
  Öffentlichkeitsarbeit und Administration.
- Veranstaltung öffnen, Teilnehmende und Starts verwalten, Ergebnisse
  erfassen und gespeicherte Änderungen wiederfinden.
- Veranstaltungsbezogene Meldung erstellen, redaktionell bearbeiten und
  freigeben; Meldung und sportliches Ergebnis bleiben getrennte Konzepte.
- Die für diesen Ablauf benötigten bestehenden Ausgaben einschließlich
  Broadcast öffnen und nach fachlicher Freigabe verwenden.

Der Workspace ist der zentrale Kontext; bestehende Funktionen werden
verbunden, nicht durch neue parallele Wege ersetzt. Die Scope-Festlegung ist
keine Behauptung, dass alle genannten Rollen oder Speichervorgänge bereits
vollständig abgenommen sind.

# Out of Scope for 1.0

Abstimmungen, LENEX-Import und Athletenvorstellung als eigener Speicherweg
gehören nicht zum empfohlenen Mindestumfang. Öffentliche oder bereits
angebotene Endpunkte und Funktionen werden durch diese Festlegung allein
**nicht deaktiviert**: B-06 und B-08 bis B-10 bleiben vor Freigabe zu klären
bzw. nachweislich wirksam abzugrenzen. Neue Sonderformate, parallele
Workflows, Architektur- und Design-Neubauten sind ebenfalls ausgeschlossen.

# Remaining Human Actions

1. Release-Verantwortliche akzeptieren den Umfang und priorisieren B-01 bis
   B-10; Live-Konfiguration ist nicht Gegenstand dieses lesenden Audits.
2. Berechtigte prüfen ausschließlich notwendige Konfigurationsmetadaten:
   Produktionsziel, tatsächlich geltende Grants/RLS, Auth-Deaktivierung,
   Edge-Function-Erreichbarkeit, öffentliche Endpunkte und Secret-Verwaltung.
   Keine produktiven Datensätze für diese Prüfung lesen oder verändern.
3. Fachverantwortliche nehmen nach Reparaturen in separatem, ausdrücklich
   freigegebenem Staging mit synthetischen Daten Trainer-, Redaktions-,
   Öffentlichkeitsarbeits- und Admin-Abläufe ab: sichtbare Navigation,
   Speichern, Fehler, Reload, Rückwege und erlaubte bzw. verbotene Aktionen.
4. Desktop, Tablet, Smartphone und Touch sowie Broadcast auf dem vorgesehenen
   realen Bildschirm fachlich prüfen; keine solche vollständige Abnahme ist
   durch den Login-Shell-Test belegt.
5. Verantwortliche dokumentieren letzten **bekannt stabilen** Stand,
   Release-Commit, Wiederherstellbarkeit und DB-Kompatibilität. `ae545684` ist
   der auditierte Stand, nicht automatisch ein nachgewiesen stabiler Rollback.

# Release Gate Checklist

- [x] Auditbasis `ae545684` und dokumentierter separater Audit-Branch.
- [x] Menschlich bestätigte Staging-Evidence 7/7 aufgenommen; Grenzen benannt.
- [x] Lokale Verify-, Syntax-, Smoke- und Offline-Sicherheitsprüfungen
      bestanden.
- [ ] B-01 bis B-10 behoben oder, wo ausdrücklich genannt, durch belegte
      Konfigurationsprüfung bzw. wirksame Ausgrenzung erledigt; Retests
      dokumentiert.
- [ ] S-01 bis S-07 vor Freigabe erledigt oder einzeln durch die
      Release-Verantwortung bewusst akzeptiert.
- [ ] Kernworkflow und Speicher-Roundtrips mit allen benötigten Rollen in
      freigegebenem Staging abgenommen; UI-Tests bedienen sichtbare Kontrollen.
- [ ] Auth/Rollen/RLS, Datenschutz, öffentliche Zugriffe und Secret-Handhabung
      geprüft; keine unberechtigten Zugriffe in synthetischen Negativtests.
- [ ] Produktion und Staging eindeutig getrennt; Deployment und Cache-Upgrade
      gegen den freigegebenen Release-Commit verifiziert.
- [ ] Menschliche Abnahme der relevanten Geräte und der realen Broadcast-Ausgabe
      dokumentiert.
- [ ] Bekannt stabiler Rollback-Commit, Datensicherung, DB-Kompatibilität und
      verantwortliche Person dokumentiert; Rückweg verifiziert. Keine
      Datenbankmigration automatisch zurückrollen.
- [ ] Menschliche Release-Freigabe erteilt; bis dahin **NO_GO**.
