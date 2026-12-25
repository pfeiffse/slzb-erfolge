# OUTPUT-006B7c1e Abschlussbericht

## Status

- Arbeitsbranch: `agent/OUTPUT-006B7c1e-windows-suite-isolation`
- Verbindlicher Ausgangscommit: `df0e63aa8dc0cea67306dff4d07510a28b123e55`
- Implementierungs-Commit: `f42fe2602cd60791b154c63563952e518020d425`
- Linux-Gesamtsuite: dreimal nacheinander `18/18` bestanden.
- Linux-Pixelvergleich: `differingPixels: 0`, `baselineDifferingPixels: 0`, `sourceMatches: true`.
- Echter Windows-Runner war in dieser Umgebung nicht verfügbar. Eine Windows-Abnahme wird daher nicht als bestanden gemeldet.

## Root-Cause-Analyse

Die auf dem Ausgangsstand gemeldeten Windows-Gesamtfehler sind nicht auf einen gemeinsamen Speicher- oder Browserzustand zurückzuführen. Der Ausgangscommit enthält bereits die produktiven PODIUM-, Athleten- und Windows-Harness-Korrekturen aus den Vorgängercommits. Auf Linux reproduzieren der alte Modell-, DOM- und Fixture-Fehlerzustand nicht mehr:

- Dynamische PODIUM-Vorschauen verwenden das manifeste Szenenmodell und die Sequenz `intro`, `place-3`, `place-2`, `place-1`, `podium`.
- Athletenausgaben verwenden den festen Original-PNG-Pfad und erzeugen keine zusätzliche Überlagerung.
- Sports-Story-Validierungen lehnen nicht eindeutig individuelle Überlauf-/Konfliktfälle weiterhin ab.
- Der Browser- und Testserverpfad ist für einen Worker ohne gemeinsame Portnutzung ausgelegt.
- Der Windows-Diagnoser blockiert Service Worker und führt Browser- sowie iframe-Prüfungen getrennt aus.

Die folgenden gemeldeten Windows-Symptome wurden im aktuellen Stand auf Linux nicht reproduziert:

| Symptom | Klassifikation |
|---|---|
| `phases === undefined` | Infrastruktur-/alten-Renderer-Annahme; im aktuellen PODIUM-Manifest reproduziert und geprüft |
| `logoLoaded === false` | Kein aktueller Produktfehler; Logo und Fallback werden in Desktop-, Mobile- und isolierten Standalone-Pfaden geprüft |
| Fehlendes `#original-athlete-output` | Produktfehler des alten Athleten-/Formatpfads; durch den Ausgangscommit korrigiert |
| Deaktivierter Sports-Story-Erstellen-Button | Gültige Fixtures und Validierungslogik bestehen Linux; keine pauschale Assertion abgeschwächt |
| „Die dynamische Szenenprüfung ist nicht verfügbar“ | Veraltete Prüfannahme beziehungsweise fehlende Initialisierung des alten Standes; aktueller Browser- und iframe-Harness liefert das Szenenmodell |
| `place-1` statt `place-3` | Animation-/Timing- oder alte-Sequenz-Annahme; aktuelle Reduced-Motion- und Sequenztests bestehen dreimal |

## Pixelbaseline

Die Baseline wurde nicht ersetzt. Der Linux-Test vergleicht das tatsächlich gerenderte 1080 x 1350-PNG mit dem unveränderten Original-Renderer-PNG und mit der gespeicherten Referenz:

- Wiederverwendung gegenüber dem Renderer: `differingPixels: 0`
- Renderer gegenüber Referenz: `baselineDifferingPixels: 0`
- Quelle: `sourceMatches: true`

Für jeden Lauf erzeugt der Test:

- `pixel-actual-athlete-1080x1350.png`
- `pixel-reference-athlete-1080x1350.png`
- `pixel-difference-athlete-1080x1350.png`
- `pixel-difference-documentation.json`

Die gespeicherten Artefakte liegen unter `test-results/` und werden nicht committed. Die Differenzdatei markiert Abweichungen magenta und hat bei übereinstimmenden Linux-Pixeln keine Abweichungsrechtecke. Browser-Canvas, Skalierung und die Data-URL-Wiederverwendung bleiben unverändert geprüft.

Die gemeldeten Windows-49.047-Pixel dürfen nicht als reine Font-/OS-Abweichung klassifiziert werden, solange kein echter Windows-Lauf vorliegt. Eine Baselineänderung ist deshalb nicht vorgenommen.

## Geänderte Dateien

- `tests/e2e/output-layout-polish.spec.mjs`: erzeugt Vergleichs-, Referenz-, Differenz- und Dokumentationsartefakte für den Athleten-PNG-Vergleich.
- `scripts/diagnostics/windows-e2e.mjs`: erweitert den Windows-Diagnoselauf um die vollständige PODIUM-Projekt-Suite und aktualisiert Basis/Target für diesen Branch.
- `scripts/windows-e2e-diagnostics.ps1`: prüft den verbindlichen Ausgangscommit.
- `docs/windows-e2e-diagnostics.md`: enthält den direkten PowerShell-Suite- und Diagnoselauf.

## Verifikation

- Drei aufeinanderfolgende Gesamtläufe unter Linux: jeweils `18/18`.
- Athleten-Pixeltest dreimal: jeweils `0` Wiederverwendungs-, `0` Baseline-Abweichungen.
- Browser-/Konsolenfehler: keine neuen Fehler in den PODIUM-Suiten.
- Windows-Gesamtsuite: nicht ausgeführt.
- Isolierte Windows-Diagnose: nicht ausgeführt.

## Verbleibende Risiken

- Windows-Chromium kann Betriebssystem-, Font-, Farbprofil- oder Geräte-Skalierungsunterschiede zeigen. Das ist ohne Windows-Runner nicht validierbar.
- Der Windows-Diagnoselauf prüft die vollständige PODIUM-Suite, isolierte Fälle und einen Browser-/Manifest-Probe.
- Lokale Teststände und `.diagnostics/` werden nicht committed.

## Exakter Windows-PowerShell-Abnahmeablauf

```powershell
cd C:\Pfad\Zum\Checkout\slzb-erfolge
git fetch origin
git switch --track -c agent/OUTPUT-006B7c1e-windows-suite-isolation origin/agent/OUTPUT-006B7c1e-windows-suite-isolation
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run test:e2e:podium
npm.cmd run diagnose:windows-e2e
```

Nach dem Checkout sind `.diagnostics/windows-e2e/diagnostics-summary.json` und `diagnostics-report.md` sowie die Playwright-Traces maßgeblich. Die Gesamtsuite muss `18/18` zeigen; der Pixeltest darf keine ungeklärten Abweichungen melden.
