
# SLZB-Erfolge – Funktions-Checkliste
Stand: 29.11.2026

## 🔐 LOGIN & ROLLEN
- [ ] Login mit Trainer-Account funktioniert
- [ ] Login mit Redakteur-Account funktioniert  
- [ ] Login mit Admin-Account funktioniert
- [ ] Passwort ändern (Mein Profil) funktioniert
- [ ] Abmelden funktioniert

## 📋 MELDUNGEN ERSTELLEN
- [ ] Einzelerfolg: Athlet, Sportart, Datum, Platzierung speichern
- [ ] Einzelerfolg: Bild hochladen (max 10MB, JPG/PNG/WebP)
- [ ] Teamerfolg: Mehrere Athleten, gemeinsames Ergebnis
- [ ] Sammelmeldung: CSV-Import funktioniert
- [ ] Minimalmeldung: Nur Kurzinfo + Sportart + Datum
- [ ] Mehrtitel-Athlet: Mehrere Disziplinen eines Athleten
- [ ] Veranstaltungs-Bilanz: Gesamtergebnis einer Veranstaltung
- [ ] Fertiger Artikel: Text hochladen, KI extrahiert Daten

## ✏️ MELDUNGEN BEARBEITEN
- [ ] Kerndaten bearbeiten (Titel, Athlet, Wettbewerb, Datum)
- [ ] Bild nachträglich hochladen (Medien-Tab)
- [ ] Bild löschen funktioniert
- [ ] Status-Wechsel (Eingereicht → Freigegeben)
- [ ] Rückfrage an Trainer senden
- [ ] Meldung löschen (Papierkorb)
- [ ] Meldung duplizieren
- [ ] Meldungen zusammenfassen (Veranstaltungs-Gruppierung)

## 🖼️ AUSGABEN / POSTER
- [ ] A3-Aushang: Bild oben, Portrait, Vollbild, Split, Kein Bild
- [ ] Social Media: Story, Reel, Beitrag, Porträt
- [ ] Bildschirm: Hochformat, Querformat
- [ ] Bild-Zoom und Position verschieben funktioniert
- [ ] Poster herunterladen (PNG)
- [ ] Mehrere Athleten: Namen gleichberechtigt (dunkelblau/rot)
- [ ] Gold/Silber/Bronze-Badge erscheint korrekt
- [ ] Datenschutz-Warnung erscheint wenn Athlet auf Negativliste

## 📅 KALENDER
- [ ] Kalender zeigt Termine korrekt an
- [ ] Neuen Termin anlegen (Datum, Sportart, Veranstaltung, Ort, Land, Link)
- [ ] Termin bearbeiten
- [ ] Termin löschen
- [ ] Flagge wird automatisch erkannt (z.B. Quebec → 🇨🇦)
- [ ] Link-Vorschlag funktioniert (🔗 Vorschlag-Button)
- [ ] Countdown-Poster aus Kalender erstellen
- [ ] Wochenvorschau-Poster erstellen

## 🏃 ATHLETEN-PROFILE
- [ ] Neues Profil anlegen (Vorname, Nachname, Sportart, Bild)
- [ ] Profil bearbeiten
- [ ] Profil-Bild hochladen (wird in Supabase gespeichert)
- [ ] Erfolge im Profil laden (Laden-Button)
- [ ] Auto-Profil: Wird nach Meldungseinreichung angelegt
- [ ] Profil zu Veranstaltung hinzufügen

## 🏟️ VERANSTALTUNGEN / WORKSPACE
- [ ] Neue Veranstaltung erstellen
- [ ] Athleten zur Veranstaltung hinzufügen
- [ ] Veranstaltung speichern (Supabase + localStorage)
- [ ] Gespeicherte Veranstaltungen laden
- [ ] Ergebnis-Update: Athlet wählen, Platz, Disziplin, Bild
- [ ] Ergebnis-Update: Bild-Zoom funktioniert
- [ ] Ergebnis-Update: Poster-Vorschau erscheint
- [ ] Ergebnis-Update: „Poster + Meldung" speichert Bild in Supabase
- [ ] Veranstaltungs-Zusammenfassung: Alle Athleten mit Erfolgen
- [ ] Zusammenfassungs-Poster pro Athlet erstellen

## 🏆 ATHLETEN-VORSTELLUNG
- [ ] Neue Vorstellung erstellen (Veranstaltung, Athleten, Format)
- [ ] Athlet aus Profil laden (Bild wird übernommen)
- [ ] Teamfoto hochladen
- [ ] Bild-Zoom und Position pro Athlet
- [ ] Speicher-Button funktioniert
- [ ] Carousel/Story/Quadrat/Twitter-Format
- [ ] Alle Bilder herunterladen

## 🗳️ SPORTLER DES MONATS
- [ ] Neue Abstimmung erstellen
- [ ] Kandidaten aus Meldungen übernehmen
- [ ] Kandidaten-Bilder hochladen
- [ ] Abstimmung aktivieren
- [ ] Öffentliche Abstimmungsseite (vote.html) funktioniert
- [ ] Ergebnis anzeigen
- [ ] Sieger-Poster erstellen (A3, Social, Bildschirm)
- [ ] Sieger als Meldung speichern

## 📊 JAHRESCHRONIK / DIASHOW
- [ ] Jahreschronik zeigt freigegebene Meldungen
- [ ] Filter nach Sportart, Zeitraum funktioniert
- [ ] Diashow startet (?autostart=1)
- [ ] Diashow-Ticker zeigt Wochenvorschau
- [ ] Monats-Highlights-Karussell erstellen
- [ ] Deckblatt „Das war unser Monat"

## 🖥️ SPLITSCREEN
- [ ] Splitscreen lädt (?autostart=1)
- [ ] VP wird von GitHub geladen
- [ ] VP-Datum erscheint im Tab (z.B. „Fr 27.11.")
- [ ] Tab-Wechsel funktioniert (Heute/Morgen/Übersicht)
- [ ] Tab wechselt wenn Scroll am Ende
- [ ] K. Endesfelder Footer erscheint
- [ ] Auto-Scroll VP funktioniert
- [ ] Drag-to-Resize Divider funktioniert
- [ ] Preset-Buttons (30/70, 50/50, 60/40, 70/30)
- [ ] Livestream starten funktioniert
- [ ] Vollbild (?autostart=1&fullscreen=1) startet nach 3s

## 🔒 DATENSCHUTZ
- [ ] Negativliste importieren (Excel)
- [ ] Warnung erscheint beim Anlegen einer Meldung
- [ ] Datenschutz-Kreuz auf Postern erscheint
- [ ] Einwilligungen anzeigen

## 📱 WIDGET / WEBSITE
- [ ] Widget zeigt freigegebene Meldungen (widget-demo.html)
- [ ] Bilder erscheinen im Widget
- [ ] Abstimmungs-Widget zeigt aktive Wahl

## 📧 BENACHRICHTIGUNGEN
- [ ] E-Mail bei neuer Meldung (Edge Function notify-new-meldung)
- [ ] In-App-Benachrichtigung gespeichert

## 🔧 TECHNISCH
- [ ] Keine JS-Fehler in der Konsole
- [ ] Bilder laden korrekt (Supabase Storage)
- [ ] Offline-Modus: App lädt aus Cache
- [ ] Montserrat-Font lädt lokal (kein Google Fonts)
