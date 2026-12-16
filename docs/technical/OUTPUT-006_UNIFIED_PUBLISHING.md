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

Transitions will reuse the original athlete-introduction wipe. The newer
SLZB-logo wipe with its 700 ms hold will be replaced; no new logo animation is
to be introduced. This is a binding input for OUTPUT-006B and is not
implemented in OUTPUT-006A.

## OUTPUT-006B.1 implementation scope

The dynamic `Athleten-Ergebnisse` outputs for Monitor Full 16:9, Monitor Split
8:9, and Reel 9:16 now render through `zeichneAthletQuadrat`, the same original
renderer used by the athlete-presentation preview. Standalone HTML embeds those
renderer images; the Reel omits the original header. Other story and output
formats are unchanged.

The baseline has no separate athlete-presentation wipe to reuse:
`athlete-renderers.js` renders static canvas posters, while the available
broadcast wipe is the newer SLZB logo wipe. To avoid introducing an animation
or using that prohibited wipe, athlete-result pages advance without an
animated transition. The requested original wipe therefore remains unimplemented
and this increment is not ready for visual review.
