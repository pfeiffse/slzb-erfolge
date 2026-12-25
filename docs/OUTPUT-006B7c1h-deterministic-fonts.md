# OUTPUT-006B.7c.1h: Font-Befund und Design-Stop

**Status: BLOCKED.** Das Freigabebild verwendet unter den hier reproduzierten
Linux-Bedingungen keinen geladenen Montserrat. Ein kontrollierter Test mit
gültigem Montserrat verändert es. Deshalb wurde die Produktänderung gemäß
Auftrag gestoppt; weder die Referenz noch produktiver Code wurden verändert.
Das Experiment ist keine produktionsreife Font-Einbindung.

## Vorhandene Dateien

Die Metadaten wurden mit fontTools und Fontconfig aus den Dateien gelesen:

| Datei | Tatsächlicher Inhalt | Befund |
|---|---|---|
| `Montserrat-Regular.woff2` | Montserrat Thin Regular, Gewicht 400, normal | Gültige WOFF2 |
| `Montserrat-Bold.woff2` | Montserrat Thin Bold, Gewicht 700, normal | Gültige WOFF2 |
| `Montserrat-Black.woff2` | Montserrat Thin ExtraLight, Gewicht 250, normal | Gültige WOFF2, falsch benannt und als 900 deklariert |
| `Montserrat-ExtraBold.woff2` | HTML-404-Seite | Keine Schrift |
| `Montserrat-BoldItalic.woff2` | HTML-404-Seite | Keine Schrift |

Die drei lesbaren Dateien nennen als Copyright die Montserrat Project Authors
und verweisen in ihren Metadaten auf die SIL Open Font License; ein Lizenztext
oder Herkunftsnachweis für diese konkreten Dateien liegt im Repository nicht vor.
Vor einer produktiven Nutzung müssen Quelle, vollständige Lizenz und korrekte
Schnitte verifiziert und beigelegt werden. Die experimentellen Dateien stammen
aus [Google Fonts, fixierter Commit 76fca9f](https://github.com/google/fonts/tree/76fca9fd0bb4ea46583f92e978660f3984ab9442/ofl/montserrat);
dort liegt auch der [OFL-1.1-Lizenztext](https://github.com/google/fonts/blob/76fca9fd0bb4ea46583f92e978660f3984ab9442/ofl/montserrat/OFL.txt).
Diese Dateien wurden ausschließlich für den Vergleich außerhalb des Repositorys
heruntergeladen.

`fonts/montserrat.css` wird weder vom App-Dokument noch vom separaten
Broadcast-Dokument eingebunden. Seine `url('fonts/...')`-Angaben zeigen relativ
zum CSS-Speicherort außerdem auf das nicht vorhandene Verzeichnis `fonts/fonts/`.
`ladeMontserrat()` fängt Ladefehler ab und kann auch bei fehlenden FontFaces
erfolgreich zurückkehren. Die bestehenden 800/900-Italic-Anforderungen haben
keine passenden gültigen lokalen Dateien.

## Pixel- und Fontvergleich

Umgebung: Linux x86_64, Node 26.13.1, Playwright 1.66.0 und Chromium Headless
160.0.8195.19; `fc-match Arial` ergibt Liberation Sans. Die Herkunftsumgebung
der Referenz ist nicht dokumentiert; die Reproduktion beweist nicht, dass sie
ursprünglich unter diesen Bedingungen erzeugt wurde.

Der bestehende Test rendert dasselbe synthetische Athletenmotiv einmal mit dem
unveränderten Broadcast-Kontext und einmal mit zwei explizit geladenen, per
SHA-256 geprüften variablen Montserrat-Dateien (normal und italic, 100–900).
Alle angeforderten Gesichter werden vor dem Rendern geladen; bei Ladefehlern
bricht der Diagnosemodus ab. Es wurden weder Assertions noch Toleranzen geändert.

| Messung | Basis / Fallback | Experiment / Montserrat |
|---|---:|---:|
| Renderer gegen Referenz, abweichende Pixel | 0 | 57.701 |
| Wiederverwendetes PNG gegen Renderer | 0 | 0 |
| `sourceMatches` | true | true |
| `SCHWIMMEN`, Breite | 223,586 px | 246 px |
| `SYNTHETIC`, Breite | 549,698 px | 581 px |
| `#SLZBerlin`, Breite | 237,546 px | 269 px |

Die Testreferenz ist [athlete-006b1b-reference.png](../tests/output/fixtures/athlete-006b1b-reference.png)
(SHA-256 `5a0e150b61d89182ad53e11bff01f85c03cf3a2d7a60f1fb92b514dc6ee68afb`).
Der Basis-Renderer ist dazu pixelidentisch. Das
[Montserrat-Vergleichsbild](assets/OUTPUT-006B7c1h/montserrat-experiment.png)
und das [Differenzbild](assets/OUTPUT-006B7c1h/montserrat-difference.png)
zeigen das synthetische Motiv; Magenta markiert gegenüber der Referenz
abweichende Pixel. Die vollständigen Werte und FontFace-Zustände stehen in
[Basis-Messung](assets/OUTPUT-006B7c1h/baseline-metrics.json) und
[Experiment-Messung](assets/OUTPUT-006B7c1h/montserrat-metrics.json).
Der strikte Experiment-Lauf schlägt erwartungsgemäß fehl. Im visuellen Vergleich
sind insbesondere Name, Sportart und Hashtag deutlich fetter und breiter. Das
belegt eine Gestaltungsänderung für dieses Motiv, nicht deren Akzeptanz oder
Ablehnung durch die Designverantwortlichen. Die Referenz bleibt unverändert.

## Designgetreue Alternative

Statt Montserrat ungeprüft zu erzwingen: die für die freigegebene Referenz
maßgeblichen Schriftdateien und ihre Lizenz verbindlich identifizieren. Ein
möglicher Ausgangspunkt ist die hier verwendete Liberation-Sans-Familie mit
ihren tatsächlich benötigten Schnitten; sie muss anhand der Originalfreigabe
und ihrer Lizenz erst bestätigt werden. Diese explizit unter eigenem Familiennamen
lokal bereitstellen, in beiden Dokumentkontexten registrieren und jedes benötigte
Gewicht sowie jeden Schnitt vor Canvas-Aufrufen laden. Fehlende Faces,
fehlgeschlagene Downloads und nicht erfüllte Glyphenabdeckung müssen explizit
einen Fehler auslösen; keine stille Systemschrift verwenden. Ggf. müssen
echte statt synthetischer Schnitte und deren exakte Fontversion freigegeben
werden. Browser- und plattformabhängige Rasterisierung bleibt separat zu messen;
gleiche Schriftdateien allein garantieren keine Pixelidentität.

Erst nach visueller Designentscheidung und erfolgreichem Linux-/Windows-Vergleich
eine Produktimplementierung und, falls ausdrücklich freigegeben, eine neue
Referenz mit dokumentierter Erzeugungsumgebung vornehmen. Alternativ kann
Montserrat selbst gesondert gestalterisch freigegeben werden. Bis dahin bleibt
der bestehende produktive Fehler ausdrücklich ungelöst.

## Windows: gleiche Messung

PowerShell 5.1, sauberer Checkout, Node.js mindestens 20. Das Experiment lädt
nur öffentliche Schriftdateien in ein temporäres Verzeichnis; der Test prüft
ihre SHA-256-Werte. Die drei vollständigen Suite-Läufe werden auch bei einem
Fehler protokolliert. Keine Referenz ersetzen.

```powershell
$ErrorActionPreference = 'Stop'
Set-Location 'C:\Pfad\zu\slzb-erfolge'
git fetch origin
git switch --track -c agent/OUTPUT-006B7c1h-deterministic-fonts origin/agent/OUTPUT-006B7c1h-deterministic-fonts
if ($LASTEXITCODE -ne 0) { throw 'Branch konnte nicht ausgecheckt werden.' }
npm.cmd ci
if ($LASTEXITCODE -ne 0) { throw 'npm ci fehlgeschlagen.' }
npx.cmd playwright install chromium
if ($LASTEXITCODE -ne 0) { throw 'Chromium-Installation fehlgeschlagen.' }

$artifacts = Join-Path (Get-Location) ('.diagnostics\windows-font-006b7c1h-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory -Force -Path $artifacts | Out-Null
$fontDir = Join-Path $env:TEMP 'slzb-006b7c1h-fonts'
New-Item -ItemType Directory -Force -Path $fontDir | Out-Null
$base = 'https://raw.githubusercontent.com/google/fonts/76fca9fd0bb4ea46583f92e978660f3984ab9442/ofl/montserrat'
Invoke-WebRequest -UseBasicParsing "$base/Montserrat%5Bwght%5D.ttf" -OutFile (Join-Path $fontDir 'Montserrat-variable.ttf')
Invoke-WebRequest -UseBasicParsing "$base/Montserrat-Italic%5Bwght%5D.ttf" -OutFile (Join-Path $fontDir 'Montserrat-italic-variable.ttf')

$env:CI = '1'
Remove-Item Env:PODIUM_FONT_EXPERIMENT_DIR -ErrorAction SilentlyContinue
$grep = 'full, split, and reel stages reuse the original athlete PNG without overlays'
npx.cmd playwright test tests/e2e/output-layout-polish.spec.mjs --project=podium-workspace --grep $grep
$baselineExit = $LASTEXITCODE
Copy-Item -Recurse 'test-results' (Join-Path $artifacts 'baseline')

$suiteExits = @()
for ($run = 1; $run -le 3; $run++) {
    npm.cmd run test:e2e:podium
    $suiteExits += $LASTEXITCODE
    Copy-Item -Recurse 'test-results' (Join-Path $artifacts "suite-$run")
}

$env:PODIUM_FONT_EXPERIMENT_DIR = $fontDir
npx.cmd playwright test tests/e2e/output-layout-polish.spec.mjs --project=podium-workspace --grep $grep
$experimentExit = $LASTEXITCODE
Copy-Item -Recurse 'test-results' (Join-Path $artifacts 'montserrat')
Remove-Item Env:PODIUM_FONT_EXPERIMENT_DIR
Write-Host "Baseline: $baselineExit; suites: $suiteExits; Montserrat experiment: $experimentExit"
Get-ChildItem $artifacts -Recurse -Filter 'pixel-difference-documentation.json' |
    ForEach-Object { Write-Host "`n$($_.FullName)"; Get-Content $_.FullName -Raw }
```

In den jeweiligen Artefaktverzeichnissen Referenz, aktuelles Bild und
Differenzbild visuell prüfen; Pixelzahl, Bounds, `sourceMatches`, geladene
FontFaces und alle `canvasMetrics` mit den Linux-JSON-Dateien vergleichen.
Ein fehlender Report oder ein Lade-/Hashfehler ist kein gültiger Pixelbefund.
Der Experiment-Test darf nicht als bestanden ausgegeben werden, wenn die
strikte Referenzassertion fehlschlägt. Drei erfolgreiche Suite-Läufe und eine
Designfreigabe sind für eine spätere Windows-Abnahme erforderlich.

## Prüfungs- und Änderungsumfang

Der gezielte Linux-Basistest bestand; drei vollständige Linux-PODIUM-Läufe
bestanden jeweils mit 18/18. `node --check`, `git diff --check`, der
PowerShell-Smoke-Test und `scripts/dev/verify.ps1` bestanden unter Linux
(PowerShell 7). Das Montserrat-Experiment scheiterte wie oben dokumentiert an
der unveränderten Pixelassertion. Windows wurde hier nicht ausgeführt. Die
Testdatei ergänzt ausschließlich einen opt-in Diagnosemodus. Keine
Originalbilder, produktiven Datenbanken, Produktivdaten oder Datenschutzregeln
wurden geändert; kein Merge oder Deployment wurde ausgeführt.
