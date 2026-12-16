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
