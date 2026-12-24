# OUTPUT-006B.7c.1 – Untersuchungsstand

Status: `OUTPUT_006B7C1_INCOMPLETE`. Keine Produktionsfreigabe.

## Git und Umgebung

- Basis: `agent/OUTPUT-006B7c-final-output-qa` bei
  `36d89e3d36db2642266baccaf2e42a579c5c859c`; Remote-SHA vor der Arbeit
  verifiziert. Der Zielbranch existierte dort nicht.
- Ziel: `agent/OUTPUT-006B7c1-podium-e2e-fixes`.
- Isolierter Checkout unter Linux; Node 26.13.1, Playwright 1.66.0 und
  Playwright-Chromium 160. Die Windows-Befunde sind Nutzereingaben und wurden
  hier nicht auf Windows erneut ausgeführt.
- Dieser Zwischenstand ändert nur diesen Bericht. Kein Produktcode, keine
  Tests, Datenbank, Migration, RLS oder Datenschutzlogik wurden geändert.

## Zehn Fehler

Die Fehlerstellen beziehen sich auf den Basiscommit. Ein PASS auf Linux belegt
nicht die Ursache eines abweichenden Windows-Ergebnisses.

| Nr. | Test und Fehlerstelle | Reproduktion, Ursache und Klassifikation | Korrektur / Regression / Status |
|---|---|---|---|
| 1 | `output-layout-polish.spec.mjs:196`, Assertion 572: `social, reel and A3 output layouts render without clipping` | Windows: `outro` erwartet, `place-2`, Timeout. Linux: zweimal PASS. Der Test beschleunigt Szenenzeiten durch String-Ersetzung und beobachtet Cover/Hold/Reveal in Echtzeit; die genaue Ursache des Windows-Rennens ist nicht nachgewiesen. | Keine Änderung. Szenenfolge und Wipe liefen in beiden Linux-Durchläufen durch; Windows offen. |
| 2 | `output-layout-polish.spec.mjs:723`, 913: `event previews, monitor HTML and result broadcast reuse the same layouts` | FAIL reproduziert. Das iframe-/DOM-Ziel fehlt, weil die Seite `Originalausgabe hat ein ungültiges Format.` meldet. `loadTargetAthleteMode` rendert für `events` 1920×1080; `renderOriginalAthleteOutput` akzeptiert dies nur für den Broadcast-Modus `result`, nicht für die Athleten-URL. Produktfehler; zusätzlich erwartet der Test später noch die alten 1080×1350. | Ein provisorisch erweiterter Format-Guard ließ Full, Split und Story erscheinen und den erweiterten Test bestehen; er wurde **zurückgenommen**, da die Story-Ansicht Überlagerungen zeigte und ein synthetischer DNF mit Platzierung/Medaille erschien. Korrektur und Regression offen. |
| 3 | `output-layout-polish.spec.mjs:922`, 1045: `full, split, and reel stages reuse the original athlete PNG without overlays` | Windows: 49.047 Baseline-Pixel abweichend, Wiederverwendung 0 abweichend. Linux: zweimal PASS einschließlich `baselineDifferingPixels: 0` und `differingPixels: 0`. Referenz `tests/output/fixtures/athlete-006b1b-reference.png` stammt aus Commit `562ff5aaf867e95a49e4e7f74309d0c1279b35ef`. Die Windows-Ursache, insbesondere Font-/Browser-Einfluss, ist nicht nachgewiesen. | Keine Baseline- oder Assertionsänderung. Linux-Pixelvergleich bestanden, Windows offen. |
| 4 | `podium-workspace.spec.mjs:8`: `full-screen motion respects reduced-motion changes` | Windows: Kontext-Teardown überschritt 30 s; ob dort alle Assertions beendet waren, ist unbekannt. Linux: zweimal PASS einschließlich Wechsel reduce → no-preference → reduce. Eine konkrete Teardown-Ursache ist nicht nachgewiesen. | Kein Timeout erhöht und keine Motion-Funktion entfernt. Windows offen. |
| 5 | `podium-workspace.spec.mjs:226`, 315: `multiformat previews, downloads and print use the canonical podium` | FAIL reproduziert: 6 `.scene` erwartet, 1 vorhanden. Der tatsächliche iframe lädt `sports-broadcast.html?mode=manifest`; sein PODIUM-Modell besteht aus Intro plus drei absteigend sortierten Platzszenen, während der aktuelle Renderer jeweils eine Szene in `#root` zeichnet. Die alte `createPodiumScreenHtml`-Implementierung erzeugt dagegen sechs Reel-Szenen. Veraltete DOM-/Modellannahme; ob der Modell-/Designunterschied fachlich korrekt ist, bleibt ungeklärt. | Erwartung nicht pauschal reduziert. Echte Szenenfolge, Originaldesign und Standalone müssen vor einer Testkorrektur fachlich geklärt und geprüft werden. Offen. |
| 6 | `podium-workspace.spec.mjs:586`, 680: `PODIUM standalone download embeds branding and remains asset-independent` | FAIL reproduziert: `.screen` fehlt. Derselbe Broadcast-iframe zeigt stattdessen eine echte Platzszene; der frühere `.screen`-Selektor gehört zum anderen Renderer. Damit sind Branding und Offline-Download im abgebrochenen Test nicht nachgewiesen. | Kein Dummy-Element und keine abgeschwächte Assertion. Neu prüfen gegen tatsächliche Vorschau, alle Szenen, Branding und offline geöffneten Download. Offen. |
| 7 | `podium-workspace.spec.mjs:911`, 1067: Trainer, Desktop | FAIL reproduziert: `.screen` fehlt nach dem realen Workspace-Klickpfad. Gemeinsame Ursache mit Nr. 6: Erwartung eines anderen DOM/Renderers. | Kein viewport-spezifischer Workaround. Responsive Inhalt, Branding und Download bleiben offen. |
| 8 | Gleicher Test, Kleiner Desktop | Derselbe FAIL reproduziert, gleiche DOM-Ursache wie Nr. 7. | Keine Änderung; responsive Prüfung offen. |
| 9 | Gleicher Test, Mobil | Derselbe FAIL reproduziert, gleiche DOM-Ursache wie Nr. 7. | Keine Änderung; responsive Prüfung offen. |
| 10 | `podium-workspace.spec.mjs:1823`, 1885: `single-result overflow and conflicting categories block sports-story exports` | FAIL reproduziert: Staffel `4 × 100 m` mit 24 Beteiligten wird für `single-result` gewählt; der dynamische Validator lehnt sie korrekt als nicht eindeutig individuell ab. Außerdem zweigt Monitor-`single-result` heute zum dynamischen Broadcast statt zum später erwarteten `.reference-result`-iframe ab. Ungültige Fixture und veraltete Pfadannahme. Der spätere Konflikt-Test wird deshalb nicht erreicht. | Keine Validierung entfernt und kein Überlauftest gestrichen. Ein gültiger individueller Überlauffall muss für den tatsächlichen Pfad gefunden und die Staffelablehnung separat geprüft werden. Offen. |

## Gemeinsame Befunde und Risiken

- Die PODIUM-Vorschau verwendet den dynamischen Manifest-Pfad; die Tests
  erwarten überwiegend das ältere Standalone-DOM. `teamScenes` enthält dort
  Intro und Platzszenen, nicht die sechs Szenen des älteren Reel-Renderers.
  Es ist nicht belegt, dass dieser Unterschied das geforderte PODIUM-Originaldesign,
  Branding oder die fachlich vorgesehene Schlusssequenz erhält.
- Der Athleten-Produktfehler ist nicht durch fehlende URL-Parameter oder einen
  fehlenden Renderer erklärt. Der kurzzeitig getestete Guard allein ist wegen
  überlagerter Story-Texte und der DNF-Darstellung keine sichere Korrektur.
- Der Originalbild-Pixelvergleich ist auf diesem Linux-System tatsächlich
  identisch; daraus folgt keine Pixelidentität unter Windows.
- Es wurden keine Assertions entfernt, keine Szenenzahlen reduziert und keine
  produktiven Validierungen abgeschwächt.

## Prüfungen

- Vom Nutzer gemeldet: Windows 8 PASS / 10 FAIL.
- Linux auf unverändertem Basiscode: vollständiges `npm run test:e2e:podium`
  **11 PASS / 7 FAIL / 0 SKIP**, ein Worker. Die sieben verbleibenden Fehler
  sind Nr. 2, 5, 6, 7, 8, 9 und 10. Der vollständige Lauf dauerte ca. 2,7 min.
- Fokus: 89 Nicht-Browser-Outputtests PASS, darunter Ergebnisvalidierung,
  Originalrenderer, Medien, Datenschutz, Crop und Standalone-Adapter.
- `node scripts/dev/verify.mjs`: PASS, 51 Workspace-Selftests. Der Node-Smoketest
  und `npm run test:e2e:public`: PASS, letzterer 1/1.
- Ein breiter `node --test tests/output/*.mjs`-Lauf wurde ohne den isolierten
  Browserpfad gestartet, meldete einen Browser-Testfehler und blieb danach
  hängen; er wurde abgebrochen und ist **nicht bestanden**. Der anschließende
  gezielte Nicht-Browser-Lauf ist oben separat ausgewiesen.
- Die Windows-PowerShell-Wrapper wurden auf Linux nicht ausgeführt; die
  Node-Äquivalente wurden verwendet. Koordinierte Review-, CodeQL- und
  Secret-Scanning-Werkzeuge standen in dieser Sitzung nicht zur Verfügung.
- Die erfolgreichen E2E-Fälle decken u. a. A3/Social, Transitionen, Reduced
  Motion, Crops, Medienauswahl, Manifest-Handshake und repräsentative
  Sports-Story-Standalone-Pfade ab. Sie beweisen keine vollständige
  PODIUM-Standalone-, Originaldesign-, Medien- oder Datenschutzparität.
- Provisorische Athleten-Screenshots wurden visuell geprüft; die erforderliche
  vollständige Sichtprüfung für PODIUM Desktop, kleinen Desktop, Mobil,
  Standalone, Fotos und Crops ist nicht abgeschlossen. Keine Screenshots werden
  committed. Eine vollständige Formatmatrix wurde nicht erneut bearbeitet.

## Nächster erforderlicher Schritt

PODIUM-Szenenmodell und Originaldesign gegen die fachliche Soll-Semantik klären;
danach echte Vorschau und offline geöffneten Standalone-Export mit Branding und
allen Ergebnisdaten testen. Den Athletenpfad nur zusammen mit korrekter
Statuszuordnung und überlagerungsfreier Formatdarstellung reparieren. Den
Überlauf mit einer gültigen individuellen Fixture am aktuellen Pfad prüfen und
Windows-Timing sowie Windows-Pixelabweichung dort reproduzierbar untersuchen.
