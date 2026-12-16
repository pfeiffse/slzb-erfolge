# CORE-001B3 – Sammelmeldungen

Eine Sammelmeldung bleibt ein Datensatz in `achievements`. Die additive
Relation `achievement_result_links` speichert die ausgewählten kanonischen
`competition_results.id`-Werte, ihre Reihenfolge und die Gruppierung.
Teilnehmernamen werden nicht zum Verknüpfen von Ergebnissen verwendet.

`save_achievement_group_report` legt den Meldungsdatensatz und alle
Ergebnislinks in einer Datenbanktransaktion an oder aktualisiert sie. Die
Funktion läuft als `SECURITY INVOKER`; Tabellenzugriffe bleiben an die
vorhandenen RLS-Helfer gebunden. Die Ausgabe verwendet die vorhandenen
Meldungsrenderer. Teilnehmernamen werden dabei nicht in den generischen
Ergebnistextexport übernommen.

Die Migration
`supabase/migrations/20261216093000_core_001b3_group_reports.sql` ist nur
vorbereitet. Sie wurde in dieser Arbeit nicht auf einer Datenbank ausgeführt.
Vor dem Einsatz muss sie nach dem üblichen menschlich freigegebenen
Migrationsverfahren angewendet werden.

OUTPUT-006 bereitet zusätzlich
`supabase/migrations/20261216110000_output_006_single_achievement_result_links.sql`
vor. Sie erweitert ausschließlich den vorhandenen Validierungstrigger, damit
Einzel- und Teamerfolge genau ein kanonisches Ergebnis referenzieren können.
Die bestehende Tabelle, RLS-Policies und Sammelmeldungs-RPC bleiben erhalten.
Auch diese Migration wurde nicht angewendet.
