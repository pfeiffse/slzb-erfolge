# OUTPUT-006 – Unified Publishing

The Broadcast Studio now distinguishes direct sporting-result outputs from
editorial-message outputs. Direct result workflows keep using the existing
PODIUM and Sports Story renderers. Result- and athlete-profile context is
passed by stable IDs into the existing Sports Story selection; names are not
used to select people or results.

Editorial-message outputs reuse the existing A3, monitor, and social poster
workflows. Only `Freigegeben` and `Veröffentlicht` messages can open those
outputs, and creating an output does not publish the message. The Broadcast
Studio displays linked canonical results and blocks output when the
single-result editorial fields disagree with the canonical result.

`achievement_result_links` remains the only result-to-message relation.
`supabase/migrations/20261216110000_output_006_single_achievement_result_links.sql`
extends its existing validation trigger to permit one result on an
`Einzelerfolg` or `Teamerfolg`; Sammelmeldungen retain their existing multiple
result order and grouping. The migration is prepared only and has not been
applied. It does not change result records, table policies, or RLS.

Known limitations: editorial outputs expose only the existing Social, A3, and
Monitor poster workflows; Reel output remains available only through the
existing direct Sports Story result workflow. Cross-source renderer parity,
automated media/consent review, and full browser coverage remain outside this
increment.

## OUTPUT-006B design decision

All dynamic outputs will use the original `Veranstaltungen → Athlet vorstellen`
design system and its event-output variants, replacing the alternative
Broadcast design. This applies to PODIUM, single and multiple results,
team/relay and group reports, event overviews, Monitor Split 8:9, Monitor Full
16:9, and Reel 9:16. Reel uses the same design system without a header.

The original athlete renderer produces static canvas posters and has no
transition wipe. Dynamic output pages therefore change directly between
scenes. The newer SLZB-logo wipe, its hold phase, and any replacement wipe are
not used.

## OUTPUT-006B.1 implementation scope

The dynamic `Athleten-Ergebnisse` outputs for Monitor Full 16:9, Monitor Split
8:9, and Reel 9:16 now render through `zeichneAthletQuadrat`, the same original
renderer used by the athlete-presentation preview. Standalone HTML embeds those
renderer images; the Reel omits the original header. Other story content and
output formats are unchanged.

## OUTPUT-006B.1a layout and transition fix

Monitor Full, Monitor Split, and Reel retain the original renderer and use
their fixed 1920×1080, 1080×1215, and 1080×1920 canvas dimensions. The browser
fits each output uniformly into the available viewport; preview and standalone
HTML use the same rendered output. Renderer card positioning is adjusted per
format without CSS zoom or a separate layout engine.

Sports Story scenes switch directly in their existing order, without the
legacy broadcast logo wipe or a substitute transition. Reduced-motion mode
keeps the existing static-page behavior. PODIUM output layouts are unchanged.
