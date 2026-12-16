# OUTPUT-001 – Zielkonzept Unified Output Engine

**Status:** `READY_FOR_OUTPUT_IMPLEMENTATION`
**Branch:** `agent/OUTPUT-001-design-review`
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

**Schema-Bestätigung:** Das autoritative Production-Schema bestätigt
`public.achievements.result_id` als `uuid` mit dem Constraint
`achievements_result_id_fkey` auf `competition_results.id`. Die aktuelle
Nutzung beträgt `linked_achievements = 0` und `distinct_results = 0`.
Die bestehende FK-Verknüpfung ist für die künftige Architektur verwendbar;
es gibt keine vorhandenen Meldungs-/Ergebnisverknüpfungen zu migrieren.
Die Verifikationsfrage Nr. 1 aus dem ursprünglichen Entwurf ist geschlossen.
Diese Bestätigung ist eine Designgrundlage, keine Aufforderung zu einer
Schemaänderung oder Produktionsabfrage.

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
| **HERO** | Eine herausragende Person/Leistung; ein Ergebnis ist der Fokus. | Darstellungsvariante, keine eigene Inhaltsfamilie. Für die erste Scheibe nicht zusätzlich nötig. |
| **PODIUM** | Disziplin/Wettkampf, dann belegte Plätze 1–3 mit Namen und Resultat. | **OUTPUT-002: einzige neue Familie.** Liefert einen klar begrenzten, Ende-zu-Ende prüfbaren Einstieg. |
| **RESULTS** | Disziplin- oder Veranstaltungsübersicht; mehrere Resultate, klare Gruppierung und Status. | Nächste Ausbaustufe für D-Cup-/Veranstaltungsbilanzen; nicht Voraussetzung für den PODIUM-Pilot. |
| **ATHLETE** | Eine Person, mehrere ausgewählte Resultate, Rekord-/Mehrfachsieg-Hinweis. | Nächste Ausbaustufe für Alexandras drei Siege; keine automatische Aggregation ungeprüfter Auswahl. |
| **TEAM** | Team, Paar oder Staffel mit allen Beteiligten/Rollen und gemeinsamem Resultat. | Nächste Ausbaustufe für Mixed Relay; gleiche Ergebnisbindung, nie nur die erste Person zeigen. |
| **EVENT** | Bilanz nach Veranstaltung, Sportart oder Disziplin; Überblick plus ausgewählte Highlights. | Post-MVP; zunächst über RESULTS mit Gruppen und Zusammenfassung. |
| **SCORE** | Direktvergleich mit Teams, Ergebnisstand und Perioden/Sätzen. | Post-MVP nach sportartspezifischer Datenprüfung; derzeitige Match-Familie allein garantiert keine vollständigen Satz-/Periodendaten. |
| **RECORD** | Rekord/Bestleistung/Qualifikation als auffälliger Badge plus belegte Resultatwerte. | Zunächst als strukturierter Badge über PODIUM/RESULTS/ATHLETE; eigene Familie später. |
| **NEWS** | Redaktionelle Nachricht ohne zwingenden Ergebnisbezug. | Baseline über gemeinsame Formate und redaktionelle Felder; eigene aufwendige Varianten später. |

PODIUM genügt als erste vertikale Scheibe: dieselben kanonischen Resultate
auswählen, einen ignorierbaren Layoutvorschlag erhalten, Foto oder „Ohne Foto“
wählen, Vorschau prüfen und Ausgabe erstellen. RESULTS, ATHLETE/HERO und TEAM
bleiben die fachlich sinnvollen nächsten Familien, sind aber keine
Voraussetzung, um den gemeinsamen Daten-/Format-/Renderer-Vertrag zu beweisen.
Gemeinsam genutzte Komponenten (Titel, Teilnehmerliste, Ergebniszeile, Badge,
Footer) werden wiederverwendet; keine Familie bekommt eigene Ergebnisfelder.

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

**Priorität für die erste vertikale Scheibe:** statischer Feed 4:5
(1080×1350), danach statische Story 9:16 (1080×1920). A3-Hochformat folgt
nachdem dieselbe PODIUM-Projektion auf Bildschirm und Druck geprüft ist.
Alle statischen Varianten bieten Vorschau und PNG; A3 zusätzlich PDF.

**Nächste Formatstufe:** dynamischer Monitor 16:9 (1920×1080) für dieselbe
PODIUM-Auswahl, nach statischer Parität. Dynamische Story 9:16 als HTML/CSS/JS
folgt danach; Sequenzen bleiben aus denselben Result-IDs aufgebaut.
Website/Embed und allgemeiner Videoexport sind Post-MVP. `sports-broadcast.html`
hat einen spezialisierten Videoexport; das begründet noch keinen einheitlichen
Videoencoder.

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
einen Redesign-Neustart. Der bestehende Social-Renderer rendert aktuell
1080×1080 und 1080×1920; der separate Standard-Poster-Renderer rendert
1080×1350. Die gemeinsame 4:5-Ausgabe adapterisiert daher das etablierte
SLZB-Posterdesign, statt eine bestehende 4:5-Social-Implementierung
vorauszusetzen. Der Bildschirm-Renderer liefert bereits 1920×1080,
A3-Renderer nutzen Montserrat und Druckränder.

**Konsolidierter visueller Vertrag**

- **Typografie und Rangfolge:** Montserrat wie in den Bestandsrenderern.
  Bei PODIUM zuerst Platz + vollständiger Name + belegte Leistung, danach
  Disziplin/Wettkampf, dann Datum/Ort und zuletzt Zusatztext. Name, Ergebnis
  und Status müssen auf einem Mobiltelefon ohne Zoom lesbar bleiben; lange
  Namen werden umbrochen oder das Layout wechselt, nie still abgeschnitten.
  Bei mehreren Ergebnissen wechselt die Ausgabe zu Kartenfolge statt
  Minischrift.
- **Farben:** Output-Primärpalette aus `SLZB_COLORS`: Dunkelblau `#003366`,
  Rot `#E2001A`, dunkler Hintergrund `#1B1C1F`, Weiß `#FFFFFF`, Gold
  `#E3B23C`, Silber `#BFC8D2`, Bronze `#C2783A`. UI-CSS-Farben werden nicht
  ungeprüft als Posterfarben übernommen. Sportartfarben aus `style.css` sind
  sekundäre Rand-/Flächenakzente, nie alleiniger Bedeutungsträger und nie
  Ersatz für SLZB-Branding.
- **Raster und Safe Areas:** gemeinsames 8er-Abstandsraster mit
  formatabhängigen Außenrändern. Feed 4:5 nutzt die vorhandene 1080×1350-
  Komposition; 9:16 hält alle wesentlichen Informationen aus oberen und
  unteren Plattform-Overlayzonen heraus; 16:9 priorisiert Fernlesbarkeit und
  ruhige Flächen. A3 berücksichtigt die vorhandenen Druckränder und die
  physische Ausgabegröße statt Pixelwerte als Druckmaß zu behandeln.
- **Logo:** vorhandene SLZB-Logo-Datei unverzerrt mit Original-Seitenverhältnis
  und freier Schutzzone verwenden; nicht neu zeichnen, strecken oder in
  Beschnitt-/Textzonen setzen. Größe/Variante muss auf Story und Monitor
  lesbar bleiben.
- **Foto/Crop:** ein freigegebenes Foto darf Formatfläche füllen, aber
  Gesichter und wesentliche Personen nicht abschneiden; Fokuspunkte werden
  pro Medium in der Output Definition gespeichert. Text/Badges liegen nicht
  über Gesichtern. Fehlendes, gesperrtes oder nicht ladbares Foto führt zum
  typografischen No-Foto-Layout, nie zum Renderfehler.
- **Medaillen und Auszeichnungen:** Medaillenfarben/-symbole nur bei einer
  explizit gesetzten kanonischen Medaille ungleich `keine` anzeigen; eine
  Platzierung allein erzeugt keine Medaille. Immer mit Text/Platzangabe, nie
  nur durch Farbe. Strukturierte PB/SB/NR/NJR/SR/CR-
  Auszeichnungen erhalten ein kontrastreiches Textbadge mit Quelllabel.
  Kürzel nicht aus Ergebnis-, Disziplin- oder Meldungstext ableiten und nicht
  ohne belegte Bedeutung ausschreiben.
- **Static/Dynamic:** Typografie, Farben, Crop, Badge und Hierarchie bleiben
  gleich. Animation darf Informationen zeitlich staffeln, aber nicht ändern;
  die statische Ausgabe bleibt ohne Ton und Bewegung vollständig verständlich.

1:1 bleibt als bestehende Option erhalten, ist aber nicht die bevorzugte neue
Feed-Ausgabe. Formatadaptionen übernehmen Layout- und Brandingbausteine der
Bestandsrenderer; sie rechtfertigen keinen Big-Bang-Rewrite.

## 9. Sports-Editorial-Regeln

Vorschläge sind nachvollziehbar, ignorierbar und an die verwendeten Result-IDs
gebunden. Sie gewichten belegte Leistungen; Auswahl und Text bleiben
menschlicher Redaktion vorbehalten.

| D-Cup-Fall | Sichere Empfehlung | Redaktionelle Grenze |
|---|---|---|
| 500 m: Maria 1, Nele 2, Helena 3 | PODIUM als Einzelhighlight, wenn die drei ausgewählten Resultate zur selben Veranstaltung/Disziplin/Runde gehören und sportlich verwendbar sind. Rang, Name und tatsächlich vorhandene Leistung aus dem Ergebnis übernehmen. | Kein fehlender Zeitwert wird ergänzt. Keine weiteren Personen/Plätze werden aus Meldungstext abgeleitet. |
| Alexandra: drei Siege | ATHLETE mit drei explizit ausgewählten, bestätigten Platz-1-Resultaten vorschlagen; kompakter Posterentwurf oder Karussell mit drei Ergebnisfolien. | „Drei Siege“ nur zählen, wenn die drei unterschiedlichen kanonischen Resultate ausgewählt sind. Zeitraum, Titel und Gewichtung bestätigt die Redaktion. |
| Mixed Relay: Maria + Samuel, Platz 2, NJR | TEAM mit beiden geordneten Teilnehmenden, Platz 2 und strukturierter NJR-Auszeichnung vorschlagen. | Kein Silbermedaillen-Badge, wenn die kanonische Medaille `keine` ist. Kein Rekordclaim oder Ausschreiben von NJR ohne strukturierte Bedeutung. |
| Viele D-Cup-Resultate | RESULTS als Veranstaltungsbilanz oder Karussell vorschlagen. | Auswahl, Reihenfolge und welche Resultate ein Highlight sind, redaktionell bestätigen; keine automatische Rang-/Punktesumme. |

Einzelhighlight bedeutet eine ausgewählte Leistung mit klarer Hierarchie;
Veranstaltungsbilanz ist eine kuratierte Menge und kein automatisch
zusammengezählter Medaillenspiegel. Mehrfacherfolge werden erst nach
expliziter Auswahl gezählt. Rekorde werden visuell hervorgehoben, wenn eine
strukturierte Auszeichnung vorliegt; Konflikte oder unvollständige Statuswerte
werden zur Prüfung markiert, nicht als sicherer Titel ausgegeben. Kein
Vorschlag löst Erstellung oder Veröffentlichung automatisch aus.

## 10. Sports-Data-Anforderungen

SPORT-IMPORT-002 bietet einen belastbaren gemeinsamen Anker mit den
Ergebnisfamilien Zeit/Geschwindigkeit, Messwert, Punkte/Wertung, Rangliste,
Match, Team/Staffel, Mehrkampf und Teilnahme. Das View Model liefert
Ergebnis-ID, Disziplin/Runde/Kategorie, Platz/Medaille, Rohtext/Zahl/Einheit,
getrennte Ergebnis-/Publikationsstatus, strukturierte Auszeichnung,
geordnete Beteiligte, Komponenten und Provenienz. Es ist ausreichend für
eine ehrliche MVP-Darstellung vorhandener Fakten, aber nicht für jede
sportartspezifische Wertung.

| Einstufung | Daten und Darstellungsregel |
|---|---|
| **MVP-SAFE** | Platzierung, explizite Medaille, offizieller Ergebnistext bzw. vorhandener Zahlenwert mit Einheit, Disziplin/Runde, strukturierte Auszeichnung, getrennte Statuswerte und geordnete Profile/Teammitglieder aus dem View Model. Vorhandene Ergebnisfamilien sind direkt nutzbar, soweit die jeweilige Quelle diese Felder liefert. |
| **MVP-MIT-FALLBACK** | Schwimmen und Eisschnelllauf: Zeit/Strecke/Status nur so anzeigen, wie sie strukturiert geliefert wurden; unveränderten offiziellen Rohtext bevorzugen und fehlende Zeit weglassen. Leichtathletik: Zeit oder Messwert/Einheit anzeigen; Wind nur bei strukturiertem Quellenfeld. Turnen/Mehrkampf: gelieferte, beschriftete Geräte-/Teilkomponenten einzeln zeigen; keine ungekennzeichnete Summe bilden. Staffel/Team: alle geordneten Personen und Reservekennzeichen verwenden; nur gelieferten Teamnamen und Gesamtwert zeigen. Spielsport: gelieferten Endstand zeigen; fehlende Sätze/Perioden weglassen. |
| **POST-MVP-DATENMODELL** | Fachlich typisierte Schwimm-/Rundenzeiten und Splits, Eisschnelllauf-Runden-/Paarungsdaten, Leichtathletik-Wind/Versuchsserien, Geräte-/Mehrkampfformeln, Staffelabschnitte sowie Spielsport-Sätze/Perioden und Tie-Break-Regeln. Diese benötigen echte Quellbeispiele und fachliche Validierung; sie sind keine Layoutfelder. |

`components` und `source_data` reichen als quellgetreuer MVP-Fallback, wenn
Objekte samt Label nur unverändert wiedergegeben werden. Sie tragen keine
rendererseitige Sportsemantik: fehlende Werte dürfen weder daraus noch aus
Textmustern erraten, umgerechnet oder als Rekord/Medaille interpretiert werden.
Renderer dürfen niemals Namen, Beteiligtenzahl/-reihenfolge, Disziplin,
Kategorie, Rang, Zeit-/Punktewert, Einheit, Status, Medaille, Rekord,
Wind/Splits oder Spielstand aus Freitext, Layout oder Nachbarresultaten
rekonstruieren. Keine Parserimplementierung oder Schema-Migration ist Teil
dieses Designs.

## 11. Social-Media-Empfehlungen

| Familie | Feed 4:5 | Story/Reel 9:16 | Karussell / dynamische Sequenz |
|---|---|---|---|
| **PODIUM** | Bevorzugte Einzelgrafik für ein vollständiges, ausgewähltes Podium; Platz + Name + vorhandene Leistung vor Veranstaltungsdetails. | Kompakte Story bei wenigen Feldern; Overlay-Safe-Areas frei halten. | Eine gemeinsame Podiumskarte oder gestaffelte Plätze; nur wenn die statische Einzelfolie mobil lesbar bleibt. |
| **ATHLETE/HERO** | Einzelperson und eine herausragende Leistung; kein Lebenslauf in der Grafik. | Kurz-Highlight/Teaser, Detail in Folgekarten. | Mehrfacherfolge als Titelkarte plus Ergebnis je Folie; Alexandra: drei explizit gewählte Siege statt eng gesetzter Liste. |
| **RESULTS** | Nur kleine, klar begrenzte Auswahl; nicht alle Veranstaltungsresultate in eine Grafik pressen. | Kurze Ergebnisfolge mit deutlicher Disziplin-/Gruppierung. | Bevorzugt für Sammelergebnisse; Karte je Disziplin/Gruppe, Detailumfang kuratieren. |
| **TEAM** | Team-/Staffelbild mit allen Namen und gemeinsamem Resultat; ausreichend Raum für lange Namen. | Geeignet für ein einzelnes Teamresultat, sofern Namen und Ergebnis lesbar bleiben. | Beteiligte und Rollen gemeinsam zeigen; sequenzielle Vorstellung nur ergänzend, Gesamtresultat muss sichtbar bleiben. |

Feed 4:5 ist der Standard für einzelne Posts; 9:16 für Story/Reel und kurze,
lesbare Sequenzen; Karussell für kuratierte Mehrfacherfolge/-resultate.
16:9 ist für Schulmonitor/Veranstaltungsloop, nicht als Social-Feed-Ersatz.
Statische Inhalte bleiben vollständig verständlich; dynamische Fassungen
verwenden dieselben IDs und Fakten. Foto ist visuelle Unterstützung, nie
Voraussetzung. Lange Caption-Texte gehören nicht in die Grafik.

## 12. Everyday-User-UX

Der normale Workflow lautet: „Was möchtest du zeigen?“ → Inhalte auswählen →
„Wo möchtest du es verwenden?“ → geeignetes Design vorgeschlagen bekommen →
Foto oder „Ohne Foto“ → Vorschau → „Erstellen“. Erst danach gibt es getrennt
„Veröffentlichen“. Vorschläge sind optional; Auswahl und Ergebnisdaten sind
nicht durch die Ausgabe bearbeitbar. Technische Begriffe, IDs und
Seitenverhältnisse bleiben unsichtbar.

| Aufgabe | Erwartetes, verständliches Ergebnis |
|---|---|
| 500-m-Ergebnis als Instagram-Beitrag | „Podium“ auswählen, 500-m-Ergebnisse prüfen, Feed-Design übernehmen oder Vorschlag ignorieren, Vorschau und Ausgabe erstellen. |
| Alexandras drei Siege als Poster | Drei kanonische Siege explizit auswählen; das System kann ein Personenposter/Karussell vorschlagen, die Redaktion bestätigt Überschrift und Reihenfolge. |
| D-Cup auf Schulmonitor | Veranstaltung und angezeigte Resultate auswählen; Ergebnisübersicht für den Monitor, kein technischer Formatentscheid nötig. |
| Mixed Relay als Story | TEAM/Mixed Relay wählen; Maria, Samuel, Platz 2 und strukturierte NJR-Auszeichnung gemeinsam anzeigen. |
| Kein geeignetes Foto | „Ohne Foto“ wählen; Vorschau zeigt eine vollständige typografische Alternative, die trotzdem erstellt werden kann. |

Bezeichnungen wie „Output Definition“, „Renderer“, „View Model“ oder
„Aspect Ratio“ erscheinen nicht im normalen Workflow. Die Oberfläche zeigt
klar, ob sie eine Vorschau, einen Download/Entwurf oder eine Veröffentlichung
erzeugt. Änderungen an Redaktionstexten oder Layout überschreiben nie
Resultate oder Meldungen; fehlende optionale Felder blockieren die Ausgabe
nicht. Nur eine eigenständige Datenschutz-/Freigabesperre kann eine
personenbezogene Veröffentlichung verhindern.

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

### 14.1 Autoritativ bestätigte Ergebnisverknüpfung

Im autoritativen Production-Schema existiert `public.achievements.result_id`
mit Typ `uuid` und Constraint `achievements_result_id_fkey` auf
`competition_results.id`. Die aktuelle Nutzung ist `linked_achievements = 0`
und `distinct_results = 0`; bestehende Meldungen müssen nicht migriert oder
nachträglich verknüpft werden. Die frühere offene Entscheidung Nr. 1 ist
geschlossen. Die bestehende FK-Beziehung darf für künftige Outputs verwendet
werden; dieses Design ändert sie nicht. Die einzelne FK-Spalte verknüpft ein
Achievement mit höchstens einem Resultat. Mehrere Resultate in einem Output
werden unabhängig referenziert; eine Mehrfachverknüpfung pro Achievement wird
nicht vorausgesetzt.

Für verknüpfte Meldungen kommen sportliche Fakten ausschließlich aus
`competition_results`, `competition_result_participants` und dem kanonischen
Result View Model; `achievements` liefert redaktionellen Kontext. Unverknüpfte
Meldungen behalten ihre bisherigen redaktionellen Daten und funktionieren
weiter ohne Ergebnisbezug. Es ist weder Backfill noch Schema-/Datenmigration
Teil dieses Designs.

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
5. **Erste vertikale Scheibe:** nur PODIUM mit bestehenden Canvas-Renderern
   adapterisieren; dieselben Result-IDs in Feed 4:5 und Story 9:16 verwenden.
   Weitere Familien folgen jeweils mit eigener Paritätsprüfung.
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

## 16. MVP und OUTPUT-002-Empfehlung

**Entscheidung:** Nicht alle vier Familien gleichzeitig implementieren.
OUTPUT-002 soll als kleinste nutzbare vertikale Scheibe PODIUM liefern:

- lesende Auswahl kanonischer Ergebnis-IDs und Ableitung des View Models;
- Output Definition mit Inhaltsreferenzen und Darstellungsentscheidungen,
  nie kopierten Ergebniswerten;
- Adapter zu bestehenden SLZB-Renderern, kein Big-Bang-Rewrite;
- Feed 4:5 zuerst, Story 9:16 als nächste statische Ausgabe; A3 nach
  geprüftem Druckrand-/Papierformatnachweis;
- Foto oder „Ohne Foto“, Vorschau, Erstellen/Export und getrennte manuelle
  Veröffentlichung;
- keine Neueingabe oder Bearbeitung kanonischer Platzierung, Zeit, Punkte,
  Medaille oder Beteiligter.

Danach folgen in dieser Reihenfolge: A3; dynamischer Monitor 16:9 für dieselbe
PODIUM-Auswahl; dynamische Story 9:16; RESULTS für D-Cup-Bilanzen;
ATHLETE/HERO für Alexandras drei Siege; TEAM für Mixed Relay. Diese
Reihenfolge hält die erste Implementierung klein, deckt aber die wesentlichen
Formatpfade und Adapter ab, bevor weitere Inhaltshierarchien hinzukommen.

**Nicht im MVP:** allgemeiner Videoencoder, freier Grafikeditor, beliebige
Drag-and-drop-Seitengestaltung, automatische Veröffentlichung, hunderte
Templates, vollständige Satz-/Wind-/Gerätewertung für jede Sportart,
Web-Embed oder neue Ergebnis-/Achievement-Migration.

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

## 18. Konkrete Acceptance-Tests

Alle Tests verwenden synthetische oder freigegebene lokale Fixtures, niemals
Staging/Produktion. Die ersten acht Tests sind Eintrittskriterien für die
OUTPUT-002-PODIUM-Scheibe; die übrigen sichern Folgefamilien und Kompatibilität.

1. **D-Cup-Podium:** Mit drei Ergebnis-IDs derselben 500-m-Disziplin zeigt
   Feed 4:5 exakt Maria Hübner Platz 1, Nele Pechstein Platz 2 und Helena
   Unterdörfel Platz 3. Rangfolge und Name kommen aus der kanonischen
   Projektion; ein nicht gelieferter Zeitwert bleibt weg. Keine anderen
   Resultate/Plätze werden still ergänzt.
2. **Formatparität:** Feed 4:5 und statische Story 9:16 referenzieren exakt
   dieselben drei IDs und zeigen dieselben sportlichen Werte/Badges. Story-
   Overlays verdecken weder Name noch Resultat; lange Namen bleiben vollständig.
3. **Ohne Foto:** Für beide Formate rendert dieselbe Auswahl erfolgreich ohne
   Medienobjekt, zeigt keinen leeren Bildrahmen und exportiert eine lesbare
   typografische SLZB-Ausgabe.
4. **Keine Faktenbearbeitung:** In der Oberfläche gibt es für kanonisch
   vorliegende Platzierung, Wert/Einheit, Medaille und Beteiligte kein
   Eingabefeld. Eine geänderte Überschrift ändert weder Result-IDs noch
   sportliche Fakten; Speichern überschreibt weder Ergebnis noch Meldung.
5. **Status:** Ein vorläufiges Resultat wird sichtbar als vorläufig markiert
   und nicht als bestätigter Sieg empfohlen. DNS/DNF/DSQ/WDR/ABORTED werden
   nicht als Podiumsleistung präsentiert. Sportlicher Ergebnisstatus und
   Veröffentlichungsstatus bleiben getrennt.
6. **Vorschlag und Veröffentlichung:** PODIUM-Vorschlag erklärt seine
   Ergebnis-IDs und kann ignoriert werden. Vorschau/Erstellen/Export publiziert
   nichts; Veröffentlichung ist ein separater, expliziter Schritt.
7. **Foto-Freigabe:** Ein Bild wird nur nach bestehender kanalbezogener
   Datenschutzprüfung verwendet. Fehlende Fotoeinwilligung wechselt zum
   No-Foto-Layout; unabhängig erforderliche Freigabe für personenbezogene
   Inhalte wird weiterhin durchgesetzt.
8. **Alltagsworkflow:** Eine nichttechnische Person kann Veranstaltung →
   Podium → Instagram Feed → Foto/Ohne Foto → Vorschau → Erstellen
   abschließen. Sichtbar sind keine Renderer-, JSON-, UUID-, View-Model- oder
   Seitenverhältnis-Begriffe.
9. **Alexandra / ATHLETE-Folgefamilie:** Drei explizit ausgewählte,
   unterschiedliche, bestätigte kanonische Platz-1-Resultate ergeben genau
   drei Siege. Die Empfehlung nennt die Resultate; eine Änderung der
   Überschrift ändert die Auswahl nicht. Es werden keine Siege aus Text gezählt.
10. **Mixed Relay / TEAM-Folgefamilie:** Maria und Samuel erscheinen in der
    kanonischen Teilnehmerreihenfolge, mit Platz 2 und strukturierter
    Auszeichnung NJR. Wenn die Medaille kanonisch `keine` ist, erscheint kein
    Silbermedaillen-Badge. NJR wird nicht aus Freitext rekonstruiert.
11. **RESULTS-Folgefamilie:** D-Cup-Resultate werden nur nach expliziter
    Auswahl/Gruppierung als Bilanz oder Karussell gezeigt; keine automatisch
    berechneten Summen oder fehlenden Disziplinwerte.
12. **Dynamic/Adapter-Parität:** Monitor 16:9 und danach Story-HTML verwenden
    dieselben IDs, Teilnehmer, Status und Auszeichnungen wie die statische
    Ausgabe; Bewegung ändert nur Zeit/Übergang. Bestehende Broadcast-URLs,
    Monitorausgaben und Studioaktionen bleiben beim Adapter-Rollout nutzbar.
13. **Markenregression:** Referenzbilder für 4:5, 9:16, 16:9 und A3 prüfen
    SLZB-Palette, Logo-Proportion/Schutzzone, Montserrat, Badge-Lesbarkeit,
    Sportartakzent und No-Foto-Layout. Ergebnisinformationen bleiben in
    Plattform-Safe-Areas.
14. **Schema-/Legacy-Parität:** Eine verknüpfte Meldung bezieht Sportfakten
    ausschließlich aus `competition_results` und Teilnehmenden; widersprüchliche
    Legacy-Werte überschreiben sie nicht. Eine unverknüpfte Meldung bleibt
    ohne Ergebnis-ID mit ihren vorhandenen redaktionellen Daten verwendbar.

## 19. Verifikationsstatus und Implementierungsbedingungen

1. **Geschlossen – Verknüpfung Meldung ↔ Resultat:** `achievements.result_id`
   ist im autoritativen Production-Schema als `uuid` bestätigt; der
   `achievements_result_id_fkey` verweist auf `competition_results.id`.
   Aktuelle Nutzung: `linked_achievements = 0`, `distinct_results = 0`.
   Es besteht keine Migration von vorhandenen Meldungen. Dies schließt die
   frühere offene Entscheidung Nr. 1.
2. **Kein fachlicher Blocker:** Foto bleibt optional; die bestehende
   Datenschutzprüfung wird wiederverwendet und fail-closed behandelt, ohne
   fehlende Fotos als Fehlergrund zu nutzen. Zielkanal-/Profilfreigabe bleibt
   vor einer personenbezogenen Ausgabe verpflichtend.
3. **Kanonische Fakten:** Legacy-Abweichungen werden sichtbar gemacht und
   redaktionell geklärt; keine stille Überschreibung oder Faktenmischung.
4. **Betrieb:** öffentliche Monitor-Authentisierung, Cache/Offline-Verhalten
   und Rechte für spätere Video-/Embed-Ziele sind Implementierungsprüfungen
   der jeweiligen Ausbaustufe, keine offene Entscheidung für die erste
   PODIUM-Scheibe. Bestehende Ziele bleiben bis zur Parität erhalten.

## Multi-Agent Design Review

- **Sports Data:** Bestehende Ergebnisfamilien und das kanonische View Model
  tragen PODIUM und belegte Basisfelder. `components`/`source_data` genügen
  nur als beschrifteter Rohdaten-Fallback; sportartspezifische Splits,
  Geräte-/Wind-/Satzdaten bleiben Post-MVP. Renderer erraten keine Fakten.
- **Sports Editorial:** 500-m-Podium ist ein einzelnes Highlight;
  Alexandras drei Siege gehören in eine explizit ausgewählte ATHLETE-Ausgabe;
  Mixed Relay ist TEAM mit beiden Beteiligten und NJR. Regeln schlagen vor,
  Redaktion bestätigt Gewichtung, Status und Text.
- **Social Media:** Feed 4:5 ist Standard für einzelne Posts, 9:16 für Story
  und kurze Sequenzen, Karussell für kuratierte Mehrfacherfolge/RESULTS und
  16:9 für Monitor. PODIUM/ATHLETE/RESULTS/TEAM erhalten getrennte
  Informationshierarchien; fehlende Fotos verändern nicht die Machbarkeit.
- **Visual Design:** SLZB-Instagram-/Poster-Look, Montserrat, Primärblau/Rot,
  Logo und No-Foto-Komposition bleiben erhalten. Die gemeinsame Spezifikation
  klärt Hierarchie, Farben, Safe Areas, Crop und Badges für Static/Dynamic;
  bestehende Renderer werden über Adapter eingebunden.
- **Everyday User:** Der Pfad bleibt „Was zeigen? → Inhalte → Wo verwenden? →
  Vorschlag → Foto/Ohne Foto → Vorschau → Erstellen“, Veröffentlichung
  getrennt. Sichtbare Technikbegriffe und faktische Neueingaben entfallen.

**Konsolidierte Entscheidung:** OUTPUT-002 beginnt mit PODIUM und statischem
Feed 4:5, erweitert danach Story 9:16, A3 und dynamische Ausgabe. RESULTS,
ATHLETE/HERO und TEAM folgen einzeln nach Paritätsnachweis. Ein gemeinsames
Output-Modell referenziert Quellen; Static und Dynamic sind Projektionen
derselben Result-IDs, Vorschläge sind optional und es gibt keine automatische
Veröffentlichung.

## Review-Empfehlung

**READY_FOR_OUTPUT_IMPLEMENTATION.** Die fünf Perspektiven wurden
konsolidiert, der MVP ist auf eine vertikale PODIUM-Scheibe begrenzt, und die
Acceptance-Tests definieren überprüfbare Fakten-, UX-, Format-, Datenschutz-
und Adapterkriterien. Die Schemafrage `achievements.result_id` ist autoritativ
geschlossen; es besteht kein fachlicher Blocker. Dieses Ergebnis autorisiert
weder Implementierung noch Migration oder Staging-/Production-Mutation.

# OUTPUT-005F.2 – gemeinsame Broadcast-Referenzlayouts

Die Veranstaltungsdialoge „Aktuelle Ergebnisse“ und „Athlet vorstellen“
verwendeten bisher eigene Vorschau-Markups in `broadcast-studio.js`; ihre
Zielausgabe in `sports-broadcast.html` verwendete `render` beziehungsweise
`renderAthlete`. Die aus den Vorschauen herausgelösten Komponenten
`sportsStoryReferenceResultHtml` und `sportsStoryReferenceAthleteHtml` und
deren gemeinsame Styles werden nun von beiden Dialogen, den betreffenden
Zielmodi und den Sports-Story-Monitorszenen verwendet. Das Standalone-HTML
enthält dieselben Komponenten und Styles. `achievement-layout-renderers.js`
und `athlete-renderers.js` sind Canvas-Renderer anderer Ausgabewege und waren
für diese beiden Broadcast-Dialoge nicht die Referenzrenderer.

Ergebnisse bleiben über ihre kanonischen IDs gebunden; Profilinformationen
werden nur über die ausgewählte Profil-ID ergänzt. Die vorhandene
Foto-Freigabe und die formatbezogenen Ausschnitte bleiben maßgeblich.
Mehrere Ergebnisse werden in den bestehenden Sports-Story-Seiten angezeigt.
Die Szenensteuerung einschließlich Logo-Wipe und Reduced Motion bleibt
unverändert.

Abweichungen: Die Veranstaltungsdialoge zeigen eine einzelne Ergebnisvorschau
beziehungsweise die verfügbaren Ergebnisse einer Person; Sports Stories
zeigen die explizite Auswahl und paginieren diese. PODIUM, Social-Feed,
A3 und die übrigen Modi von `sports-broadcast.html` behalten ihre bisherigen
Renderer. Die direkte Athletenausgabe zeigt die vorhandenen zugeordneten
Ergebnisse; sie bietet keine separate Ergebnisauswahl. Bei übergroßem
Sports-Story-Inhalt blockiert die bestehende Überlaufprüfung den Export;
die direkte Athletenausgabe paginiert dagegen nicht und kann bei sehr vielen
Ergebnissen scrollbaren Inhalt zeigen. Bei mehreren gewählten Fotos dient
das erste als Hintergrund, weitere erscheinen am jeweiligen Ergebnis.

Prüfungen: `node --test tests/output/podium-output.test.mjs
tests/output/sports-story-output.test.mjs tests/output/result-media.test.mjs`
und die gezielten Playwright-Tests in `tests/e2e/output-layout-polish.spec.mjs`
und `tests/e2e/podium-workspace.spec.mjs`.
