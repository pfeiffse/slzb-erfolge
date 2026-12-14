# OUTPUT-002 – PODIUM-Vertikalscheibe

## Output Definition und View Model

Die Ausgabe bleibt transient. Die Definition enthält `family: "podium"`,
die drei kanonischen `resultIds`, das Format (`feed-4x5`,
`screen-16x9`, `screen-split`, `reel-9x16` oder
`print-a3-landscape`), Theme, Foto-Modus und Motion-Option.
Sie wird pro Vorschau aus `competition_results`, `competition_result_participants` und
`competition-result-view-model.js` in ein lesendes Output View Model
projiziert. Das Modell bewahrt Quelltext, Zahlenwert/Einheit, Status,
strukturierte Auszeichnung sowie alle geordneten Beteiligten und Profil-IDs.
Keine sportlichen Fakten werden gespeichert, bearbeitet oder aus Freitext
abgeleitet.

Ein Podium wird nur aus einer Veranstaltung, derselben Disziplin/Kategorie/
Runde, je einem eindeutigen Platz 1–3 und darstellbaren Beteiligungen
gebildet. Fehlende Plätze und unzulässige Status wie DNS, DNF oder DSQ
blockieren die Ausgabe; es werden keine Resultate ergänzt. Ergebnistext hat
bei der Darstellung Vorrang vor einem zusätzlichen Zahlenwert; der Zahlenwert
und die Einheit bleiben getrennt im View Model erhalten. Strukturierte
Auszeichnungen kommen ausschließlich aus `source_data._import.achievement`.

## Wiederverwendung und Gestaltung

Der Einstieg sitzt im Detail der bestehenden Veranstaltung. Wiederverwendet
werden das kanonische Competition Result View Model, die SLZB-Palette,
Montserrat, die vorhandene Logo-Ladefunktion, die Logo-Proportionen und
Canvas-Helfer aus `poster.js`. Der neue Canvas-Adapter erstellt ein eigenes
4:5-Raster für drei Ergebnisse und verwendet keine manuell editierbaren
Ergebnisfelder. Monitor und Reel verwenden eine gemeinsame HTML/CSS/JS-Bühne
mit formatabhängigem Layout; A3 verwendet eine statische Druckvorlage.
Alle erhalten dieselbe geordnete Auswahl und dasselbe View Model.

Das Feed-Layout setzt Veranstaltung/Disziplin als Kontext, macht Platz 1
größer und zeigt danach Platz, Beteiligte, vorhandene Leistung und
quellengebundene Badges. Der Monitor zeigt zuerst den Wettbewerb und staffelt
anschließend Platz 3, 2, 1 sowie das Abschluss-Podium. Motion ändert nur die
Abfolge; ohne Motion bleibt die vollständige Abschlussansicht stehen. Die
Ausgabe erstellt einen PNG-Download oder eine eigenständige Monitor-HTML-Datei,
veröffentlicht aber nichts automatisch.

Die 8:9- und 16:9-Monitorsequenz dauert 18 Sekunden: Intro 2 s, Platz 3 und 2
je 3 s, Platz 1 4 s und Gesamtpodium 6 s. Die letzten 350 ms jeder Szene
bilden den gestaffelten Exit; anschließend erscheinen Akzent, Platz, Name,
Ergebnis und Foto zeitversetzt. Das Gesamtpodium baut die Zeilen 3 → 2 → 1
auf und bleibt danach lesbar stehen. Vorschau und eigenständiges HTML teilen
dieselbe CSS-/JS-Logik ohne externe Animationsbibliothek. Bei Motion-off oder
`prefers-reduced-motion` steht unmittelbar das vollständige Gesamtpodium;
Änderungen der Systemeinstellung werden auch während der Wiedergabe beachtet.

Das 9:16-Reel nutzt dieselbe Reihenfolge, ein viersekündiges Gesamtpodium und
ein zweisekündiges SLZB-Outro. Es wird als animierte, eigenständige HTML-Datei
heruntergeladen; ein Videoexport ist nicht enthalten. Die 4:5-Ausgabe wird als
PNG gespeichert. A3 quer wird über die Druckvorschau und den Browser-Dialog
gedruckt oder als PDF gespeichert; ein QR-Code wird nicht erzeugt. Wenn die
Angaben nicht vollständig in die Druckvorschau passen, wird der Druck
blockiert und ein Hinweis angezeigt. Das eingebettete Logo benötigt keinen
Zugriff auf App-Assets; gegebenenfalls verwendete Profilfoto-URLs bleiben
externe Ressourcen und können bei fehlendem Zugriff durch Typografie ersetzt
werden.

## Foto-Fallback und Datenschutz

Profilmedien werden nur übernommen, wenn die vorhandene kanalbezogene
Datenschutzprüfung Name und Foto erlaubt. Eine Fotobeschränkung entfernt das
Foto, blockiert aber nicht automatisch einen ansonsten erlaubten Namen; eine
Namenssperre blockiert die Ausgabe. Da die vorhandene Prüfung nach Namen
entscheidet, werden Fotos für gleichnamige Beteiligte mit unterschiedlichen
Profil-IDs fail-closed ausgelassen. Fehlende oder nicht ladbare Bilder führen
zur Typografie-/Form-Fallbackdarstellung. Der View-Model- und Renderpfad
unterstützt keine, alle oder teilweise verfügbare Profilfotos.

## Tests und bewusste Grenzen

`npm run test:podium-output` prüft kanonische Bindung, Formatparität,
eindeutige Platzierungen, gemeinsame Veranstaltung/Disziplin,
DNS/DNF/DSQ-Blockierung, Team-/Mixed-Beteiligungen, Badges,
Quelltreue der Werte, Foto-Fälle, mehrdeutige Profilfreigaben, lange
Teamresultate sowie Canvas- und HTML-Ausgabe einschließlich Motion-off. Die
bestehenden Output- und Broadcast-Renderer bleiben unverändert.

Nicht unterstützt werden persistente Output-Definitionen, neue Tabellen,
Achievement-Erstellung, weitere Templatefamilien, manuelle Sportfakten,
automatische Veröffentlichung, frei editierbare Headlines und
sportartspezifische Wertungsrekonstruktion. Die Feed-Vorschau ist ein neuer
Podium-Renderer statt eines bloßen Beschnitts eines anderen Layouts.

## Fach-, Redaktions-, Design- und UX-Prüfung

- **Sports Data:** PASS – Plätze, Werte, Einheit, Status und strukturierte
  Auszeichnung bleiben quellengebunden; ungültige Status und fehlende
  Resultate blockieren, Mixed-/Teamteilnehmende bleiben geordnet erhalten.
- **Sports Editor:** PASS – die Darstellung hebt die drei belegten Plätze
  hervor und leitet weder Titel noch Rekord-/Bestleistungsbadges aus Freitext
  oder Messwerten ab.
- **Social Media:** PASS – das 1080×1350-Feed-Layout setzt Platz 1 stärker,
  hält Namen/Leistungen prominent und verwendet ein eigenes 4:5-Raster.
  Der Review-Blocker zu gleichnamigen Profilen wurde fail-closed behoben und
  durch einen Regressionstest abgesichert.
- **Visual Design:** PASS – 4:5-Canvas und 16:9-HTML wurden mit synthetischen
  Daten im Browser gerendert; Blau/Rot/Gold, kontrastreiche Typografie und
  Foto-/No-Foto-Fallback sind vorhanden. Der Review-Blocker für lange
  Teamnamen wurde durch inhaltsabhängige Kartenhöhen und einen
  Regressionstest abgesichert.
- **Everyday User:** PASS – Einstieg im Veranstaltungsdetail mit
  „Ausgaben erstellen“, Disziplin, „Instagram-Beitrag“ bzw. „Schulmonitor“,
  Vorschau und Erstellen; technische IDs/Formate erscheinen nicht im
  Standardworkflow.

Diese Prüfungen beziehen sich ausschließlich auf die PODIUM-Scheibe und
ersetzen keine redaktionelle Freigabe oder spätere manuelle
Staging-Abnahme.

## Staging-Retestplan

Erst nach separater menschlicher Staging-Freigabe eine synthetische
Veranstaltung `OUTPUT-002 Synthetic D-Cup` mit drei 500-m-Ergebnissen
einrichten. Im Veranstaltungsdetail „Podium erstellen“ öffnen, Feed-Vorschau
prüfen und PNG exportieren; danach ohne Änderung der Auswahl den Schulmonitor
wählen, Vorschau/HTML-Datei prüfen und Motion deaktivieren. Wiederholen mit
keinen, allen und teilweise erlaubten Profilfotos sowie mit unvollständigem
Podium und DNS/DNF/DSQ. Vor Freigabe Name, Rang, Wert, Einheit, strukturierte
Badges und Datenschutzentscheidungen gegen die kanonischen Resultate
vergleichen. Dieser Retestplan führt selbst keine Staging- oder
Produktionsmutation aus.
