# STAGING-002 repair 01

## Finding addressed

Independent reviewer 01 reported that checking only for a configured key
allowed an operator to accidentally supply a service-role JWT to browser
configuration.

## Changes

- Added `scripts/staging/public-key.mjs`, accepting only a structurally valid
  legacy JWT with exact payload role `anon` or a Supabase `sb_publishable_`
  key.
- Rejects service-role/secret keys, malformed JWT segments or JSON, missing
  role, and any unrecognized role. Validation errors never echo the key.
- Validates at staging-gate resolution and again immediately before injecting
  the key into the local app config response.
- Added unit cases for valid anon and publishable keys, service-role, other
  roles, missing role, malformed JWT, secret prefix, short publishable key,
  and unknown key.

## Status

Validation passed: public-key tests (3 cases), full
`node scripts/dev/verify.mjs` (26 tests), and Playwright public smoke. The auth setup
and six gated E2Es skip without staging authorization/configuration. Awaiting
independent re-review. No Supabase/network operation was performed.
