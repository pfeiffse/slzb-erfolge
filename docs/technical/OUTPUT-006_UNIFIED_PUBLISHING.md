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

## OUTPUT-006B2a native result scenes

The Sports Story monitor and reel use `sportsStoryReferenceResultHtml` and
`SPORTS_STORY_REFERENCE_CSS` directly. Each selected result has its own scene,
in selection order; team and relay participants remain in canonical order.
The image and HTML standalone outputs use the same scene timer and reduced
motion controller as the live native team/result player. Reduced motion stops automatic advance; keyboard-focusable
previous/next controls remain available for multi-result outputs. Export is
blocked if a result overflows or its selected image is not embedded.

Monitor Full is 1920 × 1080, Monitor Split 1080 × 1215, and Reel 1080 × 1920.
Preview and download use the same self-contained HTML. The existing PODIUM
renderer produces a complete document with its own timed scene sequence, not
an independent result fragment. It continues to be used unchanged through
the PODIUM workflow; it is not integrated into the shared image/HTML scene
controller.
