# OUTPUT-001 – Zielkonzept Unified Output Engine

**Status:** Designentwurf – `HUMAN_DECISION_NEEDED` vor Implementierung
**Branch:** `agent/OUTPUT-001-design`
**Basis:** `main` mit SPORT-IMPORT-002 (`9b018583`)
**Umfang:** ausschließlich Architektur-, Fach-, Redaktions- und Designkonzept. Keine Code-, Schema-, Staging- oder Produktionsänderung.

## Kurzfassung

Die Plattform soll Ausgaben als unterschiedliche Projektionen derselben
ausgewählten Inhalte behandeln. `competition_results` bleibt der einzige
kanonische Anker für sportliche Fakten; `competition_result_participants`
liefert Einzel-, Team-, Paar- und Staffelbesetzungen. Ein Output View Model
liest diese Fakten, verbindet sie mit redaktionellem Kontext und übergibt sie
an eine gemeinsame Templatefamilie. Format, Theme und optional Motion bestimmen
die Darstellung, niemals eine zweite Ergebnisquelle.

Die vorhandenen Canvas-Poster, Spezialausgaben und Broadcast-Seiten werden
während der Migration weiterbetrieben. Zuerst werden Datenadapter und
Formatregeln vereinheitlicht, danach zentrale Templatefamilien eingeführt.
Renderer werden erst nach funktionaler und visueller Parität abgelöst.

**Wichtige Verifikationslücke:** Im Repository-Stand enthält der Schema-Dump
`supabase/migrations/20261130154835_remote_schema.sql` keine Spalte
`achievements.result_id`; auch die gefundenen Anwendungspfade verwenden keine
solche Verknüpfung. Die Aufgabenbeschreibung nennt sie als vorhanden. Vor einer
Implementierung muss die Abweichung anhand des autoritativen Schemas geklärt
werden. Dieses Konzept nimmt eine optionale Ergebnisverknüpfung fachlich an,
erfordert dafür aber keine Migration.

## 1. Bestand und Inventar der Ausgabewege

Der Stand unter `slzb-v3/` lädt die meisten Output-Module gemeinsam über
`index.html`. Es bestehen zwei Daten- und Laufzeitpfade:

1. **Meldungs-/Posterpfad:** `achievements` und das bestehende
   Meldungsobjekt werden in Canvas-Renderern für Social, Druck und
   Veranstaltungsübersichten dargestellt. Der Output-Pfad ist überwiegend
   manuell gestartet; Vorschau und Export liegen in spezialisierten
   Funktionsgruppen.
2. **Veranstaltungs-/Broadcastpfad:** `broadcast-studio.js` liest
   Veranstaltungsdaten und Resultat-/Teilnehmerdaten für Monitore und
   dynamische Ausgaben. `sports-broadcast.html` stellt HTML/CSS-Szenen,
   Sequenzen und Videoexport bereit. Dieser Pfad hat eigene Auswahl- und
   Ausgabefunktionen.

`competition-result-view-model.js` ist seit SPORT-IMPORT-002 eine lesende
Projektion kanonischer Ergebnisse. Es gibt bereits Ergebnis-ID,
Wettkampfkontext, Familie, Ergebnisart, Disziplin, Platzierung, Wert, Status,
Beteiligte, Komponenten und Provenienz aus. Das View Model ist weder
Output-Definition noch Renderer. Die Importdokumentation bestätigt, dass der
Import keine Meldungs- oder Broadcast-Workflows ergänzt und Ergebniswerte
nicht in ausgabespezifische Editierfelder kopiert.

### 1.1 Klassifikation

Legende: **A** direkt fachlich/visuell wiederverwendbar (nicht zwingend
unverändert weiterbetreiben); **B** über Adapter integrierbar; **C** funktional
überlappend/redundant; **D** historisch bzw. strukturell veraltet; **E**
mittelfristig durch den gemeinsamen Builder ablösbar. Die Kategorien können
überlappen: Ein Renderer kann visuell A und technisch B/C sein.

| Bestand | Kategorie | Befund und Ziel |
|---|---|---|
| `social-poster-renderer.js` | A, B | Wichtigste visuelle Ausgangsbasis; Canvas, Montserrat, SLZB-Branding und Bild-/No-Bild-Pfade wiederverwenden. Der heutige Eingabevertrag erwartet ein Legacy-Meldungsobjekt, nicht das kanonische Ergebnis-View-Model. Über Adapter integrieren. |
| `a3-print-renderer.js` | A, B, C | Druckränder, A3-Typografie und Foto-/No-Foto-Layouts sind wiederverwendbar. Überschneidet sich bei Layoutvarianten mit `a3-layout-renderers.js`; langfristig in gemeinsame Print-Formatregeln überführen. |
| `standard-poster-renderer.js` | A, B, C | Etabliertes Bild-, Text- und No-Foto-Poster. Überlappt mit dem Social-Renderer; zuerst als visuelle Referenz und Übergangsadapter halten, keine parallele Ergebnislogik weiterentwickeln. |
| `screen-landscape-renderer.js` | A, B | Querformat-Komposition und Bildausschnitt sind für Monitorstillbilder brauchbar. Über einen Formatadapter statt als unabhängige Familie anbinden. |
| `multi-image-renderers.js` | A, B | 2-/4-Bild-Komposition ist als Media-Layout nutzbar; Auswahl und Reihenfolge der Bilder müssen im gemeinsamen Media-Kontext liegen. |
| `a3-layout-renderers.js` | A, B, C | Split- und Vollbild-Layouts ergänzen A3-Visuals. Layoutteile übernehmen, als eigenständige Auswahlvarianten nach Parität zusammenführen. |
| `achievement-layout-renderers.js` | A, B, C | Tabellen-, Mehrfacherfolg-, Infografik- und Portraitkompositionen sind visuelle Vorläufer der RESULTS-/ATHLETE-Familien. Alte Meldungsdatenform nicht als Quelle übernehmen. |
| `a3-general-renderer.js` | A, B | Allgemeiner A3-Renderer eignet sich besonders als redaktioneller, nicht sportgebundener Baustein. Ausgabe auf gemeinsame Format-/Theme-Regeln adapterisieren. |
| `nachwuchswahl-renderer.js` | A, B | Fachlich eigenständiger Abstimmungsoutput; nicht in Ergebnisfamilien pressen. Als eigener Inhaltstyp mit denselben Format-/Theme-Primitiven weiterführen. |
| `countdown-renderer.js` | A, B | Countdown ist ein eigenständiger dynamischer/zeitabhängiger Inhalt. Wiederverwendbare visuelle Bausteine und Konfiguration integrieren, Countdown-Semantik getrennt halten. |
| `nachwuchs-sieger-renderer.js` | A, B | Spezialoutput der Nachwuchswahl; Kandidaten-/Siegerdaten bleiben Abstimmungsquelle. Format- und Brandingregeln anbinden. |
| `features/athletes/athlete-renderers.js` | A, B, C | Personenbezogene Darstellungen; in ATHLETE/HERO adapterisieren und nicht unabhängig Resultate aggregieren lassen. |
| `photo-carousel-renderer.js` | A, B | Deckblatt und Einzelfolie als wiederverwendbare Karussell-Layouts. Eine Ergebnisfolie muss dieselben View-Model-IDs verwenden. |
| `event-poster.js` | A, B, C | Veranstaltungsbilanz mit A4/A3-PDF und Quer-/Hochformat ist fachlich wertvoll. Verbindet aktuell Meldungen zu einem Output; in EVENT/RESULTS und gemeinsame Exportformate überführen. |
| `poster-editor.js` | E | Erlaubt Eingaben für Titel, Personen, Wettbewerb, Platz, Medaille, Sportart und Datum; diese können sportliche Fakten der Vorschau überschreiben. Künftig nur redaktionelle Ergänzungen und Darstellungsparameter editieren. Bestehende Entwürfe während der Übergangszeit lesbar halten. |
| `poster-media.js` | A, B | Upload, Vorschau und Ersatzbildmodus wiederverwenden; Medienauswahl und Rechteprüfung in gemeinsame Media-Logik überführen. |
| `highlights.js` | B, E | Monatliche Highlight-Auswahl und Karussell-Workflow ist ein Einstiegspunkt, kein kanonischer Ergebnisrenderer. Als Output-Builder-Vorlage adaptieren. |
| `nachwuchswahl.js` | B | Kandidaten-/Abstimmungsworkflow bleibt fachlich eigenständig; Ausgaben an gemeinsame Formate anbinden. |
| `countdown.js` | B | Countdown-Eingabe und Zeitlogik bleiben eigenständig; Bild-/Webausgaben teilen künftig Format- und Theme-Konfiguration. |
| `pages.js` | B, E | Navigation für Highlights, Nachwuchswahl und Countdown. Mittelfristig durch eine nutzerorientierte Output-Auswahl ergänzen/ersetzen, Spezialseiten nicht abrupt entfernen. |
| `jubilaeum.js` | B | Redaktioneller Anlass ohne Ergebnisbezug. Inhalt und Zeitlogik erhalten, gemeinsame Format-/Designschicht nutzen. |
| `foto-karussell.js` | A, B, C | Bildauswahl, Reihenfolge, Crop-Einstellungen, Vorschau und ZIP-Download sind nützlich. Mit `photo-carousel-renderer.js` konsolidieren; Ergebnisse als mögliche Folienquelle ergänzen. |
| `schulnachrichten.js` | B | Redaktionelle Meldungen bleiben eigenständige Content-Objekte; gemeinsamen NEWS-Vertrag und Formatadapter nutzen. |
| `wochenvorschau.js` | A, B | Eventlisten und Storykarten zeigen wiederverwendbare Sequenz- und Formatmuster. Auf den gemeinsamen Format-/Theme-Vertrag umstellen. |
| `voting-output.js` | B | Abstimmungsergebnisse und Kandidaten sind eine eigene Quelle; nur Format, Theme und Export vereinheitlichen. Nie als `competition_results` modellieren. |
| `jtfo.js` | C, E | Eigenständige Aufruf-/Exportpfade für A3, Bildschirm und Social überlappen mit allgemeinen Renderern. Als Kompatibilitätsadapter erhalten, nach Parität abbauen. |
| `output-pages.js` | B, E | Bestehender Einstieg zu Meldungs-, Event- und Social-Ausgaben; als Migrationsanker und später als Oberfläche des Output Builders verwenden. |
| `broadcast-studio.js` | A, B | Zentrale bestehende Broadcast-Oberfläche mit Event-, Athleten-, Ergebnis-, Medien- und Team-Auswahl. Während der Migration erhalten; kanonische Resultate und neue Templates inkrementell adapterisieren. |
| `sports-broadcast.html` | A, B, E | Eigenständige HTML/CSS-Szenen, Sequenzen, Formate und Videoexport. Wertvoller dynamischer Referenzpfad; Ergebnis- und Achievement-Payloads sowie Layoutlogik noch getrennt. Gemeinsame View Models zuerst anbinden. |
| `slzb-splitscreen-broadcast.html`, `splitscreen.html`, `diashow.html` | B, E | Eigenständige Monitor-/Diashowseiten. Als bestehende Ziele weiterbetreiben und über Output-Konfiguration bzw. Adapter anbinden; Ablösung erst nach Parität. |
| `poster.js`, `archive/legacy-root-app/` | D | Historische Sammel-/Legacy-Pfade und archivierte App-Kopien sind keine Vorlage für neue Architektur. Nur noch bei konkreten Abhängigkeiten lesen, nicht erneut ausbauen. |

### 1.2 Redundanzen und Wiederverwendung

- Mehrere Posterfamilien zeichnen dieselben Felder mit unterschiedlichen
  Canvas-Layouts; besonders Social-/Standard-Poster und A3-Druck-/A3-Varianten
  teilen Ergebnissemantik, Bildbehandlung und Branding.
- `foto-karussell.js` und `photo-carousel-renderer.js` trennen Workflow und
  Zeichnung, was eine gemeinsame Sequenz-/Media-Konfiguration nahelegt.
- `jtfo.js` stellt mehrere Exportvarianten bereit, die in anderen Modulen
  bereits existieren.
- `sports-broadcast.html` erkennt Templatearten unter anderem über freie
  Textmuster und Medaille/Platzierung. Solche Heuristik darf in der Zielarchitektur
  nur Vorschläge erzeugen, nicht Daten semantisch klassifizieren oder
  Fakten rekonstruieren.
- Alle Renderwege dürfen weiter individuelle Formatlayouts besitzen. Redundant
  ist die doppelte Pflege von Fakten, Auswahl-/Ergebnislogik und visuellen
  Tokens, nicht die formatgerechte Anordnung selbst.

## 2. Unified Output Architecture

```text
Kanonische Inhalte
  competition_results / Teilnehmer / Medien
  achievements / redaktionelle Inhalte / Medien
  Kalender, Abstimmung, Countdown und weitere Nicht-Ergebnisquellen
          ↓
Content Selection + redaktionelle Ergänzungen
          ↓
Canonical Output View Model (lesend, faktengebunden)
          ↓
Output Definition: Familie + Format + Theme + Media + Motion + Ziel
          ↓
Eine Templatefamilie mit Formatlayouts und optionaler Zeitachse
          ↓
Static: PNG/JPG/PDF/Print/Social
Dynamic: HTML/CSS/JS/Monitor/Story/Loop/Sequenz
Responsive: Website/Embed
          ↓
Vorschau → manuelle Freigabe/Export/Publikation
```

Statisch und dynamisch sind Renderer derselben Familie. Sie teilen
Informationshierarchie, Text-/Zahlenbindung, Branding, Theme und Media-Regeln.
Das Format liefert Layoutparameter; Motion bestimmt lediglich Reihenfolge,
Zeit und Übergang.

### 2.1 Verantwortungsgrenzen

- **Quelle:** fachliche Fakten und Freigabe-/Datenschutzinformationen.
- **Output View Model:** normalisierte, lesende Präsentationsprojektion,
  gebunden an stabile IDs; keine Persistenz und keine Rückschreibung.
- **Output Definition:** Auswahl, Format, Familie, Theme, Media-Präferenz,
  Motionparameter, redaktionelle Ergänzungen und Ziel.
- **Familie:** welche Inhalte in welcher Hierarchie gezeigt werden.
- **Formatlayout:** Raster, Seitenverhältnis, Safe Areas, Typogrößen,
  Druckauflösung und Textdichte.
- **Renderer:** Ausgabe des View Models in Canvas/PNG/PDF oder HTML/CSS.
- **Freigabe/Publikation:** separater Nutzerentscheid. Ein Vorschlag oder
  Renderlauf veröffentlicht niemals von selbst.

## 3. Canonical Output View Model

Das View Model ist ein fachlich-technischer Vertrag, zunächst keine
Datenbankmigration. Ergebniswerte werden bei jedem Rendern aus den
kanonischen Quellen neu projiziert. Der Output speichert Referenzen und
Darstellungsentscheidungen, nicht kopierte Sportwerte.

### 3.1 Beispielvertrag

```js
{
  version: 1,
  content: {
    resultIds: ["<competition_results.id>"],
    achievementIds: ["<achievements.id>"],
    competitionId: "<competitions.id-or-null>",
    athleteIds: ["<athleten_profile.id>"],
    editorial: {
      headline: "Redaktionelle Überschrift",
      intro: "Optionaler redaktioneller Vorspann",
      body: "Optionaler Text",
      attribution: null
    }
  },
  template: { family: "podium", variant: "default" },
  format: { id: "feed-4x5", width: 1080, height: 1350 },
  theme: { id: "slzb-default" },
  media: { mode: "event", selectedMediaIds: [], cropByMediaId: {} },
  motion: {
    enabled: false,
    sequence: "rank-ascending",
    durationMs: 4500,
    transition: "fade"
  },
  target: { id: "download-png" }
}
```

Der Vertrag ist illustrativ, keine fertige API. Für Ergebnisse enthält die
Projektion mindestens:

- stabile Result-ID, Wettbewerb-ID und Kontext (Name, Ort, Datum),
- Familie/Ergebnisart, Disziplin, Runde, Kategorie und Quellklassifikation,
- Wert als Rohtext sowie optional numerischer Wert/Einheit,
- Platzierung, Medaille und strukturierte Auszeichnung (z. B. NJR/PB),
- sportlichen Ergebnisstatus und getrennten Veröffentlichungsstatus,
- geordnete Teilnehmende mit Profil-ID, Rolle, Position und Reservekennzeichen,
- Komponenten und Provenienz, soweit für die Darstellung erforderlich.

Diese Felder entsprechen dem lesenden Muster in
`competition-result-view-model.js`; dortige Defaults für fehlende Werte dürfen
nicht als erfundene sportliche Fakten interpretiert werden. Quellen-/Import-
Provenienz wird nicht ohne redaktionellen Grund in eine öffentliche Grafik
gedruckt.

### 3.2 Regel für redaktionelle Inhalte

Headline, Vorspann, Beschreibung, Bildunterschrift, Call-to-Action, Reihenfolge
und Tonalität bleiben redaktionell bearbeitbar. Die Output Definition referenziert
sie separat von Ergebnisfakten. Bei verknüpften Meldungen kommen Platzierung,
Wert, Einheit, Beteiligte, Status und Ergebnis-Auszeichnung aus dem
Ergebnis-View-Model. Ein abweichender alter Meldungswert wird nicht still
gemischt: anzeigen, Quelle kenntlich machen und redaktionell klären.

## 4. Templatefamilien und Prioritäten

| Familie | Inhaltliche Hierarchie | MVP-Empfehlung |
|---|---|---|
| **HERO** | Eine herausragende Person/Leistung; ein Ergebnis ist der Fokus. | Als Ein-Ergebnis-Variante von ATHLETE/RESULTS mitführen, kein getrenntes Datenmodell. |
| **PODIUM** | Disziplin/Wettkampf, dann Platz 1–3 mit Namen und Resultat. | **MVP 1.** Priorität, weil Podium aus derselben Auswahl zuverlässig für Print, Social und Monitor nutzbar ist. |
| **RESULTS** | Disziplin- oder Veranstaltungsübersicht; mehrere Resultate, klare Gruppierung und Status. | **MVP 2.** Essentiell für Veranstaltung und D-Cup-Bilanz; Layout muss Dichte begrenzen und auf Sequenz umschalten können. |
| **ATHLETE** | Eine Person, mehrere ausgewählte Resultate, Rekord-/Mehrfachsieg-Hinweis. | **MVP 3.** Deckt Personenposter und Alexandra-Beispiel ab; Einzelresultat wird HERO-artig. |
| **TEAM** | Team, Paar oder Staffel mit allen Beteiligten/Rollen und gemeinsamem Resultat. | **MVP 4.** Für Mixed Relay unverzichtbar; niemals nur den ersten Teilnehmer darstellen. |
| **EVENT** | Bilanz nach Veranstaltung, Sportart oder Disziplin; Überblick plus ausgewählte Highlights. | Post-MVP; zunächst über RESULTS mit Gruppen und Zusammenfassung. |
| **SCORE** | Direktvergleich mit Teams, Ergebnisstand und Perioden/Sätzen. | Post-MVP nach sportartspezifischer Datenprüfung; derzeitige Match-Familie allein garantiert keine vollständigen Satz-/Periodendaten. |
| **RECORD** | Rekord/Bestleistung/Qualifikation als auffälliger Badge plus belegte Resultatwerte. | Zunächst als strukturierter Badge über PODIUM/RESULTS/ATHLETE; eigene Familie später. |
| **NEWS** | Redaktionelle Nachricht ohne zwingenden Ergebnisbezug. | Baseline über gemeinsame Formate und redaktionelle Felder; eigene aufwendige Varianten später. |

Die vier MVP-Familien teilen Datenbindungen und Komponenten (Titel,
Teilnehmerliste, Ergebniszeile, Badge, Footer). Sportliche Sonderfälle werden
als belegte Badges oder Familienvarianten ergänzt, nicht als neues Zahlenfeld
pro Layout.

## 5. Formatfamilien und Exporte

Format ist unabhängig von Familie und Ausgaberenderer. Jeder Formatdatensatz
definiert Verhältnis/Abmessung, Safe Areas, minimale Schriftgröße,
Textdichte-Regeln, Crop-Modus und gegebenenfalls Druckauflösung.

| Format-ID (Vorschlag) | Ziel und Hinweise |
|---|---|
| `print-a3-portrait`, `print-a3-landscape` | A3 Hoch-/Querformat; Druckränder, DPI und Beschnitt-/Safe-Area getrennt vom Pixelraster. |
| `print-a4` | Redaktionelle und Veranstaltungsübersicht; PDF bevorzugt, PNG-Vorschau. |
| `feed-4x5` | MVP-Social-Standard 1080×1350; visuelle Priorität aus dem bestehenden SLZB-Instagram-Design ableiten. |
| `feed-square` | 1:1 optional; anbieten, wenn Informationsdichte und Crop sinnvoll bleiben. Bestehender Social-Renderer hat 1080×1080, deshalb kein neues Template nötig. |
| `story-9x16` | 1080×1920; Interface-Safe-Areas oben/unten, kürzere Textblöcke und ggf. Sequenz. |
| `screen-16x9` | Monitor und Broadcast; statisches PNG/JPG sowie dynamisches HTML. |
| `responsive-web` | Responsive HTML-Komponente/Embed, freie Breite und barrierearme Textreihenfolge. |

Static-MVP: A3, Feed 4:5, Story 9:16. Formate erzeugen Vorschau und
PNG/JPG; A3/A4 ermöglichen PDF. Ein Monitorstillbild ist eine weitere
Formatkonfiguration derselben Familie, kein eigener fachlicher Renderer.

Dynamic-MVP: HTML/CSS/JS für 16:9-Monitor und 9:16-Story/Sequenz. Website und
Embed nutzen dieselbe strukturierte Projektion responsiv. MP4/WebM bleibt
Post-MVP: `sports-broadcast.html` enthält bereits einen spezialisierten
Browser-Videoexport mit MediaRecorder/FFmpeg; daraus folgt noch kein
einheitlicher, robuster Videoexport für alle Familien.

## 6. Static, Dynamic und Motion

Ein Template besitzt eine Informationshierarchie und formatabhängige Layouts.
Dynamic berechnet keine Sportwerte neu und erhält keine eigene fachliche
Datenstruktur. Die Sequenz bindet dieselben ausgewählten View Models wie Static.

Beispiel PODIUM:

- **Static:** Wettkampf/Disziplin → Platz 1, 2, 3 in einer Komposition.
- **Dynamic:** Wettkampf → Disziplin → Platz 3 → Platz 2 → Platz 1 →
  Abschlussbild. Für andere Formate kann die Leserichtung konfiguriert werden,
  die Platz-/Resultatbindung bleibt dieselbe.

Beispiel ATHLETE:

- **Static:** Person → ausgewählte Erfolge → Rekordbadge.
- **Dynamic:** Name/Foto → Erfolg 1 → Erfolg 2 → Erfolg 3 → Rekord →
  Abschlussbild.

Motion-Konfiguration (Dauer, Pause, Übergang, Reihenfolge, Loop,
Bedienbarkeit, reduzierte Bewegung) gehört zu Familie/Format, nicht zu
Resultaten. Keine Animation soll Ergebniswerte als Literale in JavaScript
enthalten. Dynamische Ausgabe muss bei deaktiviertem Motion einen nutzbaren
statischen Inhalt zeigen und Bedienung/Lesbarkeit ohne Ton gewährleisten.

## 7. Media- und Fotologik

Medien bleiben optional. `competition_result_media`,
`achievement_media`, Profilbilder und redaktionell gewählte Veranstaltungsbilder
sind mögliche Quellen; Freigabe, Storage-Bucket, URL-Typ und Nutzungsrechte
müssen beim Laden erhalten bleiben. Das Vorhandensein eines Datensatzes allein
ist keine Freigabe zur Verwendung.

| Fall | Darstellungsregel |
|---|---|
| Profilfoto vorhanden | Nur mit für Zielkanal gültiger Einwilligung/Nutzungsfreigabe. Zuschneiden über wiederverwendbare Crop-Einstellungen. |
| Veranstaltungsfoto vorhanden | Als Eventbild verwenden, sofern Bildrechte und Personenfreigaben für alle erkennbaren Personen geprüft sind. |
| Mehrere Profile mit Bildern | Team-/Podiumsgrid oder Collage; Namen stets über die Ergebnisbeteiligten, Reihenfolge stabil aus `position`. |
| Teilweise Bilder vorhanden | Vorhandene erlaubte Bilder nutzen; fehlende Slots mit typografischem Teilnehmer-/Team-Badge auffüllen, keine leeren Bildrahmen. |
| Kein Bild | Hochwertige Typografie, SLZB-Farbflächen, Sportart-/Disziplinmuster, Ergebnisfokus und Teambadge. |

Kein Renderer darf wegen eines fehlenden, abgelaufenen oder gesperrten Fotos
scheitern. Wenn ein Bild nicht geladen werden kann, kontrolliert in den
No-Foto-Modus wechseln; Fehler weder mit einem anderen privaten Bild noch mit
einer öffentlichen Profil-URL umgehen. Das aktuelle Social-Poster hat ein
Datenschutz-Gate für Personenbilder und bricht bei fehlender zentraler Prüfung
geschlossen ab. Dieses Prinzip bleibt bestehen und wird auf Story, Monitor,
Website und Video konsistent ausgeweitet. Der Zielkanal bestimmt die
erforderliche Einwilligung, nicht das Renderer-Modul.

## 8. SLZB-Instagram-Design und visuelles System

Die bestehende Instagram-Sprache bleibt Ausgangsbasis, nicht ein Anlass für
einen Redesign-Neustart. Im Bestand sind unter anderem ein dunkelblaues
SLZB-Primärblau, Rot als Akzent, Gold/Orange, kräftige Montserrat-Typografie,
SLZB-Logo/Footer und Sportart-Farben angelegt (`slzb-v3/style.css`,
`social-poster-renderer.js`, `standard-poster-renderer.js`).

**Was bleibt:** Wiedererkennbare SLZB-Farben, Montserrat und markante
Überschriften; sportlicher Kontrast; Logo/Branding; deutliche Platzierung;
starke Event- oder Personenbilder, wenn freigegeben; klare Typo-Layouts ohne
Foto.

**Was wird verbessert und warum:**

- **Typografie und Informationshierarchie:** einheitliche Skala für Event,
  Disziplin, Person/Team, Ergebnis und Begleittext. Ergebniszahl wird auf
  Mobilgeräten zuerst erfasst; lange Namen bleiben vollständig lesbar und
  dürfen nicht bloß abgeschnitten werden.
- **Raster:** feste Außenränder, Spalten, Baseline/Abstände und Format-Safe-
  Areas für 4:5, 1:1, 9:16, A3 und 16:9. So bleibt die Marke erkennbar, auch
  wenn Layouts wegen anderer Fläche neu fließen.
- **Bildnutzung:** einheitlicher Crop-/Focal-Point-Vertrag. Bild ist
  unterstützend, nie Voraussetzung; Resultat und Lesbarkeit haben Vorrang.
- **Ergebnisdarstellung:** eine Komponente für Platz, Wert/Einheit, Status und
  strukturierte Auszeichnung. Keine Renderer-spezifischen Varianten des
  Ergebnisses.
- **Medaillen/Rekorde/Badges:** Gold/Silber/Bronze nur bei belegter
  Platzierung/Auszeichnung; PB/NJR/NR als Textlabel plus Symbol/Umrandung,
  nicht ausschließlich Farbe. Auszeichnung nicht aus Titeltext erraten.
- **Sportartfarbe:** als sekundärer Akzent/Orientierung, nicht als Ersatz für
  SLZB-Branding oder alleinigen Bedeutungsindikator.
- **Static/Dynamic:** identische Typo-, Farbe-, Foto- und Badge-Regeln; Motion
  bringt zeitliche Offenlegung hinzu, keine neue Bildsprache.
- **Reduktion statt Austausch:** alte Varianten nicht alle neu zeichnen.
  Tokens und Komponenten zuerst angleichen, Layout erst dann ändern, wenn
  Lesbarkeit, Beschnitt oder Ergebnisgewichtung es erfordern.

Die Social-Vorlage unterstützt derzeit 1:1 und 9:16, während ein
Veranstaltungsposter bereits 4:5 und 16:9 kennt. Der MVP standardisiert 4:5
als bevorzugten Feed, erhält 1:1 als optionale Formatvariante und überträgt
Layoutregeln auf dynamische Ansichten.

## 9. Sports-Editor-Regeln

Die Aufgaben der Rolle `slzb-sports-editor` werden als fachliche Prüfliste
festgehalten. Ein entsprechender spezialisierter Agent ist im geprüften
Repository nicht vorhanden; diese Regeln sind daher Konzeptanforderungen,
keine behauptete Agentenfreigabe.

Der Sports Editor empfiehlt kommunikative Gewichtung auf Basis belegter
Resultate:

- Titel/Gold/Platz 1 und Podium,
- strukturierte Rekorde, persönliche Bestleistungen oder Qualifikation,
- Mehrfachsieg einer Person,
- vollständiges SLZB-Podium innerhalb derselben Disziplin,
- Team-/Paar-/Staffelerfolg samt allen Beteiligten.

Regeln sind nachvollziehbar und erklären, welche Ergebnis-IDs den Vorschlag
auslösen. Beispiel: drei bestätigte erste Plätze derselben Person → ATHLETE
vorschlagen; Platz 1–3 derselben Disziplin → PODIUM; NJR-Auszeichnung →
RECORD-Badge vorschlagen. Unvollständige oder vorläufige Resultate werden als
solche markiert und nicht als bestätigter Titel ausgegeben.

**Grenze:** Der Agent empfiehlt nur. Nutzer entscheidet über Auswahl,
Darstellung und Veröffentlichung. Keine Regel darf Fakten ergänzen, Werte
normalisieren, fehlende Beteiligte erraten oder automatisch publizieren.

## 10. Sports-Data-Anforderungen

Die Aufgaben der Rolle `slzb-sports-data-expert` werden auf vorhandene
SLZB-Sportarten, Ergebnisfamilien und Importmodelle begrenzt. Ein entsprechender
spezialisierter Agent ist im Repository nicht vorhanden; die folgende
Prüfliste ist eine fachliche Designanforderung.

SPORT-IMPORT-002 kennt bereits Ergebnisfamilien Zeit/Geschwindigkeit,
Messwert, Punkte/Wertung, Rangliste, Match, Team/Staffel, Mehrkampf und
Teilnahme. Der Vertrag enthält Rohtext, optional Zahl/Einheit, Komponenten,
Ergebnis-/Veröffentlichungsstatus, Auszeichnung und geordnete Beteiligte.
Das ist ein belastbarer universeller Anker, aber noch kein vollständiges
fachspezifisches Schema für alle Sportwerte.

| Beispiel aus vorhandener Sportpalette | Für korrekte Ausgabe erforderlich |
|---|---|
| Sprint/Lauf | Ergebniszeit mit unverändertem offiziellen Text, Einheit/Präzision; Wind, wenn die Disziplin/Quelle ihn liefert und er für die Wertung relevant ist. |
| Schwimmen | Zeit, Disziplin/Strecke, Status (z. B. DQ/DNS) und PB/Rekord als strukturierte Auszeichnung, sofern Quelle vorhanden. |
| Turnen/Mehrkampf | Gerät/Disziplin sowie Teil- und Gesamtwertung; die Quellenkomponenten dürfen nicht zu einem einzigen ungekennzeichneten Gesamtwert kollabieren. |
| Spielsport | beteiligte Teams, Endstand sowie Perioden/Sätze, wenn von der Quelle geliefert. Die Match-Familie allein erzeugt keine Satzdaten. |
| Staffel/Paar/Team | alle geordneten Personen, Rolle, Reservekennzeichen und ein gemeinsames Resultat. Mixed Relay braucht beide Beteiligten. |

Neue Quellen, LENEX-/Tabellenimporte oder sportartspezifische Formate können
später Komponenten, Wind, Sätze/Perioden, Segmentzeiten, Gerätewertungen,
Qualifikationsnormen oder Statuscodes ergänzen. Solche Werte werden zunächst
quellgetreu in Komponenten/Provenienz gehalten und fachlich typisiert, sobald
mehrere reale Quellen die Semantik belegen. Keine globale Migration nur für
ein Renderer-Layout; keine Ableitung aus unstrukturiertem `result_text`, falls
die Quelle die Information nicht strukturiert liefert.

## 11. Social-Media-Anforderungen

Die Aufgaben der Rolle `slzb-social-media-editor` sind als Output- und
Abnahmekriterien festgehalten. Ein entsprechender Agent ist im Repository
nicht vorhanden; dies ist keine externe Social-Media-Freigabe.

- **Feed 4:5:** auf dem Mobilgerät zuerst Ergebnis und Person/Team, dann
  Disziplin und Event; Bildunterschrift/Long Copy nicht in die Grafik
  zwängen.
- **Square 1:1:** optional bei geringer Informationsdichte oder vorhandener
  Weiterverwendung; keine abgeschnittenen Teilnehmerlisten erzwingen.
- **Story/Reel 9:16:** Ober-/Unter-Safe-Areas und kurzer Text; für mehrere
  Ergebnisse Kartenfolge statt unlesbarer Mini-Tabelle.
- **Monitor 16:9:** aus größerer Entfernung lesbar, längere Verweildauer,
  ruhiger Loop und klare Gruppenüberschriften.
- **Dynamik:** Einstieg (Wettkampf/Disziplin), Einzelresultate in
  nachvollziehbarer Reihenfolge, Abschlussbild; gleichwertige Fakten zur
  statischen Variante.
- **Einzelhighlight vs. Sammelpost:** Titel/Podium als eigenes Highlight;
  viele Ergebnisse als kuratierte RESULTS-Bilanz bzw. Karussell, nicht als
  überladene Einzelgrafik.
- **Wiedererkennung:** SLZB-Branding, Hierarchie und Badge-Sprache über
  Kanäle bewahren; Caption und Freigabe bleiben redaktionell.

## 12. Everyday-User-UX

Die Rollen `slzb-everyday-user` ist im geprüften Repository nicht vorhanden.
Die Persona wird deshalb hier als konkreter Usability-Test beschrieben, nicht
als behauptete Agentensitzung. Sichtbare Begriffe sind ausschließlich
alltagsnah:

1. Nutzer öffnet „Ausgabe erstellen“ und wählt „Highlight“, „Podium“,
   „Person“, „Team“, „Veranstaltung“, „Mehrere Ergebnisse“ oder „Freie Auswahl“.
2. Nutzer wählt Veranstaltung und Resultate aus einer lesbaren Liste mit
   Disziplin, Personen/Team, Platz, Ergebnis und Freigabestatus. Technische
   IDs und JSON bleiben verborgen.
3. Das System schlägt z. B. „Podium“ oder „Person mit mehreren Erfolgen“ vor
   und erklärt den Grund. Der Vorschlag ist ignorierbar.
4. Nutzer wählt „Aushang“, „Instagram Feed“, „Story“, „Schulmonitor“ oder
   „Website“. System empfiehlt ein passendes Layout und zeigt Seitenverhältnis
   in Vorschau, nicht als Fachentscheidung.
5. Nutzer wählt ein verfügbares Foto oder „Ohne Foto“, prüft Redaktionstext
   und Vorschau.
6. „Erstellen“ erzeugt einen neuen Output-Entwurf/Export. Es überschreibt
   weder Ergebnis noch Meldung; vor einer Publikation gibt es eine getrennte
   explizite Freigabe.

Erforderliche UX-Regeln: wenige Pflichtentscheidungen, sichere Voreinstellungen,
deutliche Anzeige der verwendeten Quelle und Änderungen, sichtbarer Entwurf/
Freigabestatus, keine DB-/Renderer-/Template-ID-Begriffe, Vorschau vor Export,
Undo/Neuer Entwurf statt überschreiben, verständliche Warnung bei fehlenden
fachlichen Werten oder Datenschutzfreigaben.

## 13. Vorschläge ohne automatische Veröffentlichung

Ein regelbasiertes Empfehlungssystem genügt für den Einstieg. Jede Empfehlung
enthält Familie, kurze Begründung und die zugrunde liegenden Ergebnis-IDs.
Beispiele:

- drei Siege derselben Person → ATHLETE,
- 1.–3. Platz derselben Disziplin → PODIUM,
- viele Resultate einer Veranstaltung → RESULTS/EVENT,
- strukturierte NJR-Auszeichnung → RECORD-Badge,
- alle drei Podiumsplätze mit SLZB-Teilnehmenden → „SLZB-Podium“.

Empfehlungen nutzen nur vorhandene, berechtigte Daten. Sie dürfen ignoriert
werden, verändern keine Inhalte und lösen keinen Export oder Veröffentlichung
aus. Fehlende Daten führen zu keiner Empfehlung, nicht zu einem geschätzten
Wert. KI ist keine Voraussetzung.

## 14. Achievements und redaktionelle Meldungen

Achievements bleiben redaktionelle Objekte mit eigener Meldungsnummer,
Freigabeprozess, Überschrift, Texten, Beteiligten, Medien und Datenschutz.
Schulnachrichten, Countdown, Wochenvorschau, Jubiläum, Nachwuchswahl,
Abstimmung und andere nicht sportbezogene Inhalte werden als eigene
Content-Quellen eingebunden; sie müssen keine Ergebnis-IDs angeben.

Bei einer bestätigten Verknüpfung hat der Output-Adapter eine klare
Prioritätsregel: sportliche Fakten aus `competition_results` und
`competition_result_participants`, redaktioneller Kontext aus `achievements`.
Legacy-Felder wie `placement`, `result_text`, `result_value` und
`result_unit` dürfen bei einer verknüpften Meldung nicht wieder zu einer
zweiten Faktenquelle werden. Widersprüche sind sichtbar zu machen und
redaktionell zu klären. Unverknüpfte Meldungen verwenden ihre eigenen
redaktionellen Daten und werden nicht als kanonische Importresultate
ausgegeben.

Im heutigen `poster-editor.js` können Meldungstitel, Person, Platzierung,
Medaille, Sportart, Datum und Wettbewerb nur für den Output überschrieben
werden. Dieses Verhalten ist für gekoppelte Ergebnisse fachlich unsicher.
Die spätere Bearbeitung erlaubt Überschrift, Intro, Text, Caption, Auswahl,
Media-Crop, Theme und Format; sportliche Werte werden nur angezeigt und
quellengebunden. Ein bewusst redaktionell formulierter Slogan darf Ergebnis-
werte nicht als alternative Faktendarstellung speichern.

### 14.1 Schema-Abweichung (vor Implementierung zu klären)

Die Aufgabenbeschreibung nennt `achievements.result_id` als bestehende
Verknüpfung. Im geprüften Commit:

- zeigt `20261130154835_remote_schema.sql` für `achievements` u. a.
  `competition_id`, `profil_id`, `placement`, `result_value`,
  `result_unit` und `result_text`, aber keine `result_id`-Spalte;
- enthalten die untersuchten Repository-Migrationen keine Ergänzung dieser
  Spalte;
- nutzen die gefundenen `features/editorial`, `features/output` und
  Ergebnis-View-Model-Aufrufe keine `achievements.result_id`-Verknüpfung.

Das beweist nicht, dass die Live-Datenbank die Spalte nicht besitzt. Vor dem
Implementieren ist anhand des autoritativen Schema-/Migrationsstands zu klären,
ob das Feld tatsächlich existiert, welcher Typ/Constraint gilt und ob
Mehrfachverknüpfungen fachlich möglich sein sollen. Dieses Design legt keine
Migration fest und schreibt weder Daten noch Schema.

## 15. Migration ohne Produktionsbruch

1. **Output View Model:** Lesende Projektion und Quellenpriorität
   spezifizieren; Ergebnis-IDs, Teilnehmer, Auszeichnungen, Status und
   Provenienz unverändert durchreichen. Keine bestehenden Renderer ändern.
2. **Format-/Theme-Vertrag:** zentrale Definition für Seitenverhältnisse,
   Safe Areas, Schrift-/Druckparameter, SLZB-Tokens und Media-Fallbacks.
3. **Kompatibilitätsadapter:** Output View Model in bestehende Meldungs-
   Renderer-Payloads übersetzen, aber kanonische Fakten für Renderer-Edits
   sperren. Alte Aufrufsignaturen bleiben bestehen.
4. **Paritätsnachweis:** dieselbe ausgewählte Ergebnis-ID durch Social/A3 und
   Monitor/Broadcast rendern; Datenschutz, Teilnehmer und fehlende Bilder
   prüfen.
5. **Gemeinsame Familien:** PODIUM, RESULTS, ATHLETE/HERO und TEAM mit
   bestehenden Canvas- und HTML-Renderwegen nacheinander integrieren.
6. **Neuer Output Builder:** ein Einstieg für Meldungs- und
   veranstaltungsbezogene Inhalte; alte `output-pages`-/Broadcast-Einstiege
   bleiben bis zur UX- und Featureparität verfügbar.
7. **Ablösung:** redundante Renderer/Flows erst entfernen, wenn gleiche
   Formate, Daten, Foto-/No-Foto-Fälle, Datenschutz, Export, Vorschau und
   Produktionsfunktion nachgewiesen sind. `broadcast-studio.js` bleibt bis
   einschließlich dieser Freigabe funktionsfähig.

Kein Big-Bang-Rollout, kein Schema-Rollback, kein automatisches Umwandeln
gespeicherter Posterentwürfe in Faktendaten. Migrationen und Produktions-
veröffentlichungen benötigen die bestehenden menschlichen Freigaben.

## 16. Realistischer MVP

**Umfang**

- ein lesendes Output View Model über kanonische Ergebnis-IDs,
  Meldungsreferenzen und redaktionelle Ergänzungen;
- gemeinsame Formatdefinitionen und SLZB-Default-Theme;
- Adapter für vorhandene Canvas- und HTML-Renderer statt Renderer-Neuschrift;
- vier Familien: PODIUM, RESULTS, ATHLETE (inklusive HERO-Einzelvariante),
  TEAM;
- Static: Feed 4:5, Story 9:16, A3; PNG/JPG und A3-PDF;
- Dynamic: Monitor 16:9 und Story 9:16 als HTML/CSS/JS;
- Vorschau, manuelle Auswahl/Freigabe und expliziter Export;
- Fotopfade sowie hochwertige Ausgabe ohne Foto;
- Ergebniswerte niemals erneut in einem Rendererformular eingeben.

**Nicht im MVP:** allgemeiner Videoencoder, freier Grafikeditor, beliebige
Drag-and-drop-Seitengestaltung, automatische Veröffentlichung, hunderte
Templates, vollständige Satz-/Wind-/Gerätewertung für jede Sportart,
`achievements.result_id`-Migration ohne Schemaentscheid.

## 17. Post-MVP

- EVENT- und NEWS-Familien sowie SCORE und eigenständige RECORD-Vorlagen;
- Website-/Embed-Builder und stabile öffentliche, datenschutzgeprüfte
  Monitorziele;
- konfigurierbare sequenzielle Storys, Loops, Karussell-Mischung von Foto und
  Ergebnis;
- sportartspezifische Komponentenmodelle nach echten Importquellen und
  fachlicher Validierung;
- MP4/WebM-Erzeugung aus derselben Template-/Sequenzbeschreibung;
- weitere Themes nur bei klarer Produktanforderung; SLZB Default bleibt
  wiedererkennbar.

## 18. Spätere Acceptance-Tests

Die Fälle laufen mit synthetischen Testdaten, nicht gegen Produktion.

1. Ein importiertes `competition_results`-Ergebnis wird als Feed 4:5 und
   Monitor 16:9 angezeigt, ohne Ergebniswert erneut einzugeben; beide
   Ausgaben referenzieren dieselbe Result-ID.
2. D-Cup-Podium 500 m Junioren B zeigt Maria Platz 1, Nele Platz 2, Helena
   Platz 3. Statische und dynamische Ausgabe verwenden dieselben drei
   Result-IDs; dynamische Reihenfolge ist dokumentiert.
3. Das Personenposter für Alexandra sammelt dieselben ausgewählten
   500-m-/1500-m-/3000-m-Resultate mit Platz 1; Änderungen an der Auswahl
   ändern nur die Output Definition.
4. Mixed Relay zeigt Maria und Samuel in stabiler Teilnehmerreihenfolge,
   Platz 2 und die vorhandene strukturierte NJR-Auszeichnung; kein Teilnehmer
   geht bei Team-/Staffelrenderern verloren.
5. NJR erscheint als strukturierter Rekordhinweis aus dem Ergebnis-View-Model,
   nicht durch Textsuche oder redaktionelle Neuerfassung.
6. Ausgabe ohne Foto funktioniert für alle MVP-Familien und Formate mit
   typografischem/Sportart-/Team-Fallback; kein leerer Rahmen und kein
   Renderfehler.
7. Ausgabe mit Profilfoto funktioniert nur bei erlaubtem Zielkanal; sonst
   erscheint der No-Foto-Fallback und die Datenschutzprüfung wird nicht
   umgangen.
8. Änderung einer redaktionellen Headline verändert weder Result-ID noch
   Platzierung, Wert, Status oder Teilnehmer.
9. Dynamic und Static einer Familie enthalten identische sportliche Werte,
   Teilnehmer, Status und Auszeichnungen; nur Zeit-/Übergangsdarstellung
   weicht ab.
10. Ein Regressionstest vergleicht Feed-Ausgabe mit freigegebenen
    SLZB-Referenzbildern: Farben, Logo, Typografie, Badge-Sprache und
    Hierarchie bleiben erkennbar.
11. Während Adapter-/MVP-Rollout bleiben die bestehenden Broadcast-URLs,
    Monitorausgaben und zentrale Studioaktionen funktionsfähig.
12. Ein Trainer ohne technische Kenntnisse erzeugt aus Veranstaltung →
    Podium → Instagram Feed → Vorschau → Download eine Standardausgabe ohne
    Renderer-, JSON-, ID- oder Aspect-Ratio-Begriffe.

Zusätzliche Regressionen: unverknüpfte Redaktionstexte funktionieren ohne
Ergebnis-ID; widersprüchliche Legacy-Ergebnisfelder überschreiben keine
kanonischen Fakten; nur vorgeschlagene Templates sind ignorierbar; kein
Vorschlag publiziert automatisch; Resultatstatus „vorläufig“ bleibt vom
Meldungs-/Publikationsstatus unterscheidbar.

## 19. Offene Entscheidungen

1. **Verknüpfung Meldung ↔ Resultat:** Ist `achievements.result_id` im
   autoritativen Schema vorhanden? Falls ja, Feldtyp, Constraints und
   Kardinalität bestätigen. Der Repository-Stand widerspricht der
   Aufgabenannahme; vor Implementierung erforderlich.
2. **Freigaberegeln je Ziel:** Welche konkreten Status-/Einwilligungsregeln
   gelten für Social, öffentliche Website, Schulmonitor, internen Monitor und
   Video? Bestehende Datenschutzprüfung muss zentral wiederverwendet werden.
3. **Ergebnisabweichungen:** Wie sollen alte Meldungswerte behandelt werden,
   wenn sie von einem verknüpften kanonischen Ergebnis abweichen? Vorschlag:
   Warnung und redaktionelle Klärung, niemals stilles Override.
4. **Öffentlicher Monitorbetrieb:** Welche Authentisierung, Aktualisierung,
   Offline-/Fallback- und Cache-Anforderungen gelten für dynamische Displays?
5. **Medienrechte und Aufbewahrung:** Welche bestehende Einwilligung deckt
   Reels/Videoexport, Karussell und externe Einbettung jeweils ab?
6. **Namentliche Agentenrollen:** Im Repository ist nur
   `.github/agents/slzb-visual-designer.agent.md` unter den fünf genannten
   Spezialisierungen vorhanden. `slzb-sports-editor`,
   `slzb-sports-data-expert`, `slzb-social-media-editor` und
   `slzb-everyday-user` stehen hier nicht als Agentdefinitionen zur Verfügung;
   ihre Aufgaben wurden als explizite Prüfperspektiven dokumentiert, nicht als
   ausgeführte Agentenreviews.

## Review-Empfehlung

**Design reviewfähig mit einer blockierenden fachlich-technischen
Verifikationsfrage:** vor einer Implementierung die tatsächliche
`achievements`-zu-`competition_results`-Verknüpfung anhand des autoritativen
Schemas bestätigen. Architekturentscheidung ist ansonsten: ein Output
View Model, eine Familie pro inhaltlicher Hierarchie, mehrere Formate und
statische/dynamische Renderwege ohne duplizierte Ergebniswerte.
