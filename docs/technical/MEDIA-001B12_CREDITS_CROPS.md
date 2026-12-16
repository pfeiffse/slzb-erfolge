# MEDIA-001B.1 / MEDIA-001B.2: Bildrechte und Ausschnitte

Die additive Migration `supabase/migrations/20261216070000_media_001b12_credits_crops.sql`
ergänzt `competition_result_media` um nullable `creator`, `source`,
`copyright_holder` und `crop_settings`. Sie erhält bestehende Zeilen und
RLS-Policies und wird nicht automatisch ausgeführt.

## Reihenfolge

1. Migration auf Staging prüfen.
2. Migration auf Staging anwenden.
3. Frontend-Funktion nach dem Deployment/Neuladen aktivieren.
4. Upload, Rechte-Metadaten, gespeicherte Ausschnitte und Exporte testen.
5. Produktion erst später nach gesonderter Freigabe migrieren.

Bis die Spalten verfügbar sind, bleiben bestehende Medienabfragen und
Uploads auf den vorhandenen Feldern. Neue Rechte-Metadaten und Ausschnitte
werden dabei nicht in andere Felder geschrieben; der Uploaddialog zeigt den
Status an. Bei verfügbarer Migration sind Urheber und Quelle für neue Uploads
erforderlich.

Dauerhafte Ausschnitte gelten nur für eindeutig identifizierte
`competition_result_media`-Zeilen. Unterstützt werden `screen-split`,
`screen-16x9`, `reel-9x16`, `feed-4x5` und `print-a3-landscape`.
Profilbilder ohne sichere Ergebnismedien-ID bleiben temporär bearbeitbar.
Crop-Einstellungen erteilen keine Einwilligung und ändern weder Freigaben
noch öffentliche Sichtbarkeit.
