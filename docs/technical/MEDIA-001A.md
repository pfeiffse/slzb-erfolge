# MEDIA-001A: Result/profile media implementation boundary

## Implemented without schema changes

- Imported results expose a `Foto hinzufügen` action only after the import RPC
  returns a canonical UUID for an inserted result. The action is also available
  on saved result cards.
- Uploads reuse the Broadcast Studio result-media manager, JPEG/PNG/WebP
  validation, `competition-results/<result-id>/` storage path, and
  `competition_result_media` references. A metadata insert failure attempts to
  remove the uploaded object and reports a cleanup failure explicitly.
- The profile editor can load the existing profile image and result images
  reached by `competition_results.athlete_profile_id` or
  `competition_result_participants.athlete_profile_id`. Team/relay links are
  identified as shared media. The gallery deduplicates identical bucket/path
  references and uses short-lived signed previews after the authenticated
  metadata query succeeds.
- This does not create another copy of a result image or broaden table/storage
  policies.

## Data-model limits requiring MEDIA-001B

`competition_result_media` currently stores `result_id`, storage reference,
media type, caption, alt text, ordering, uploader, and timestamps. It has no
photographer/source fields and no per-channel approval, expiry, or revocation
fields. The uploader therefore cannot persist photographer/source data, and
the profile gallery labels those values and publication approval as
unrecorded. Result media remains an internal reference; it is not evidence of
publication consent.

The existing result-to-profile and result-participant foreign keys support a
safe derived profile gallery, but there is no separate, durable profile-media
selection or media-to-person approval relationship. Team media is shown in
linked profiles only as shared Team/Staffel media; it is not treated as an
individual portrait.

The current Broadcast Studio media manager can select the result's primary
image by ordering. Output generation continues to use its existing
channel-consent checks and primary-result-media/profile-image fallback. A
per-output arbitrary media picker, a crop state scoped to each selected image,
and matching preview/export crop behavior are not added here: the current
position editor uses shared global crop values and the result-media schema
cannot persist channel approval or profile-specific selection safely.
