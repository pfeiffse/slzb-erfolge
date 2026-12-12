# STAGING-002 independent review 01

## Result

`CHANGES_REQUIRED` — High severity.

## Finding

The staging browser config previously checked only that
`STAGING_SUPABASE_ANON_KEY` was present. A service-role JWT could therefore be
injected as browser configuration.

## Repair

Repair 01 adds a fail-closed public-key validator. Legacy JWTs must be
structurally parseable and have payload `role` exactly `anon`; only the
`sb_publishable_` public-key format is also accepted. Secret key formats,
service-role JWTs, malformed JWTs, and other/missing roles are rejected before
the app config route is installed. No key value is included in validation
errors or logs.

Independent re-review is pending.
