# OUTPUT-006B.7c.1f Finale Pixelprüfung und visuelle Abnahme

## Status

- Status: `BLOCKED`
- Branch: `agent/OUTPUT-006B7c1f-final-pixel-validation`
- Ausgangsbranch: `agent/OUTPUT-006B7c1e-windows-suite-isolation`
- Ausgangscommit: `8a7db47defc95da6528a08823abeea3fce012391`
- Windows: nicht ausgeführt; in dieser Umgebung steht kein Windows-Runner zur Verfügung.

Die geforderte Windows-Abnahme `18/18` ist damit offen. Es wird weder eine Windows-Freigabe
noch eine Behebung der 49.047 Windows-Abweichungen behauptet.

## Befund zum Pixelvergleich

Der Vergleich in `tests/e2e/output-layout-polish.spec.mjs` prüft drei Dinge getrennt:

- `differingPixels`: decodierte PNG-Ausgabe gegen den aktuellen direkten Canvas-Render.
- `baselineDifferingPixels`: aktueller direkter Canvas-Render gegen die gespeicherte Fixture.
- `sourceMatches`: ob das für die Ausgabe verwendete `img.src` exakt die aktuelle
  `athletAusgabeAlsBild(...).dataUrl` ist.

Damit bezeichnen `sourceMatches: true` und `differingPixels: 0` die unveränderte
Wiederverwendung des Renderer-PNGs. Die 49.047 gemeldeten Pixel gehören ausschließlich
zum zusätzlichen Vergleich des aktuellen Canvas-Renders mit der gespeicherten Baseline.
Sie belegen weder ein Overlay noch eine Abweichung im Full-/Split-/Reel-Ausgabepfad.

Die Referenz `tests/output/fixtures/athlete-006b1b-reference.png` wurde in Commit
`562ff5aaf867e95a49e4e7f74309d0c1279b35ef` zusammen mit dem ursprünglichen Pixeltest
hinzugefügt. Sie ist 1080 x 1350, 8-bit RGB, nicht interlaced und enthält keine
iCCP-/sRGB-/gAMA-Farbprofilchunks. Der Test decodiert sie als PNG und liest die Pixel aus
einem gleich großen Canvas ohne CSS-Skalierung. Im Repository fehlen jedoch Metadaten dazu,
auf welchem Betriebssystem, Chromium-Build und Grafikbackend
die Fixture erzeugt wurde. Daher lässt sich nicht belegen, dass ihre Erzeugung unter
demselben Browser-/Plattform-Rendering wie der fehlgeschlagene Windows-Lauf erfolgte.

Linux-Prüfung mit dem aktuellen Chromium:

| Metrik | Ergebnis |
|---|---:|
| Auflösung | 1080 x 1350 |
| Wiederverwendung `differingPixels` | 0 |
| Renderer gegen Referenz `baselineDifferingPixels` | 0 |
| `sourceMatches` | `true` |
| Visuelle Differenz / Begrenzungsrahmen | 0 Pixel / keiner |

Vorher-/Nachher-Kontext:

| Prüfkontext | Renderer gegen Baseline | Ausgabe gegen Renderer | Quelle |
|---|---:|---:|---|
| Gemeldeter Windows-Lauf vor dieser Änderung | 49.047 | 0 | passt |
| Aktueller Linux-Lauf nach dieser Änderung | 0 | 0 | passt |

Die Windows-Zeile ist die vom Auftrag gelieferte Messung und wurde hier nicht reproduziert.
Der Linux-Wert ist keine Windows-Nachmessung und löst den plattformübergreifenden Befund
nicht auf.

Die Linux-Bilder sind visuell identisch. Für die gemeldeten Windows-Pixel existieren in
dieser Sitzung keine Windows-Bilddaten; Abweichungsbereiche und sichtbare Wirkung unter
Windows sind deshalb nicht feststellbar. Chromium-, Plattform-, Skalierungs-, Farb- oder
Dekodierungsunterschiede bleiben Hypothesen und wurden nicht als Ursache festgeschrieben.

## Änderung und Abgrenzung

- `tests/e2e/output-layout-polish.spec.mjs`: speichert jetzt vor der strikten Assertion
  das decodierte aktuelle Ausgabebild, die unveränderte Referenz, ein magenta markiertes
  Differenzbild sowie Pixelzahl und Begrenzungsrahmen. Ein Windows-Fehlschlag hinterlässt
  damit die Belege, die zuvor wegen der vorzeitigen Assertion fehlten. Assertions und
  Pixel-Toleranz bleiben unverändert.
- `scripts/diagnostics/windows-e2e.mjs` und `scripts/windows-e2e-diagnostics.ps1`: prüfen
  den geforderten Basiscommit `8a7db47...` und dokumentieren den neuen Zielbranch.
- `docs/windows-e2e-diagnostics.md`: enthält die PowerShell-Befehle für drei komplette
  PODIUM-Läufe und den detaillierten Diagnoselauf.

Die Baseline, Original-Athletenbilder, freigegebenen Layouts, produktiven Daten und
Datenschutzprüfungen wurden nicht geändert. Die Baseline wurde mangels Nachweis eines
Referenzfehlers nicht ersetzt. Es wurden keine Tests entfernt, übersprungen oder
abgeschwächt.

## Artefakte

Der gezielte Linux-Lauf schreibt die vier Pixeldateien nach:

```text
test-results/output-layout-polish-full--f42de-thlete-PNG-without-overlays-podium-workspace/
  pixel-actual-athlete-1080x1350.png
  pixel-reference-athlete-1080x1350.png
  pixel-difference-athlete-1080x1350.png
  pixel-difference-documentation.json
```

Diese Playwright-Ausgaben sind lokal/gitignored. Unter Windows legt das Diagnoseskript
dieselben Artefaktnamen im jeweiligen Lauf unter
`.diagnostics/windows-e2e/runs/<runId>/playwright/` ab. Beim bestätigten Linux-Lauf ist
das Differenzbild vollständig transparent (keine magenta Pixel); die JSON-Bounds sind
`null`. Ein Windows-Differenzbild kann erst nach dem Windows-Lauf beschrieben werden.

## Windows-Abnahme

Nach Push dieses Branches in PowerShell 5.1 ausführen:

```powershell
cd C:\Pfad\Zum\Checkout\slzb-erfolge
git fetch origin
git switch --track -c agent/OUTPUT-006B7c1f-final-pixel-validation origin/agent/OUTPUT-006B7c1f-final-pixel-validation
npm.cmd ci
npx.cmd playwright install chromium
1..3 | ForEach-Object {
    Write-Host "PODIUM E2E run $_ of 3"
    npm.cmd run test:e2e:podium
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
npm.cmd run diagnose:windows-e2e
```

Die Abnahme ist erst erfüllt, wenn die drei vollständigen Läufe jeweils `18/18` zeigen,
der Pixeltest auf Windows keine ungeklärten Abweichungen mehr meldet und die
Differenzartefakte visuell geprüft wurden. Bis dahin bleibt der Status `BLOCKED`.

## Linux-Verifikation dieser Änderung

- PODIUM-E2E-Suite: drei aufeinanderfolgende Läufe mit jeweils `18/18` bestanden.
- Pixeltest gezielt: bestanden; `0` Wiederverwendungs- und `0` Baseline-Abweichungen.
- `node --check` für beide geänderten JavaScript-Dateien und `git diff --check`: bestanden.
- Windows PowerShell und Windows Chromium wurden in dieser Umgebung nicht ausgeführt.
