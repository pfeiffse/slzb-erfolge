# STAGING-002 plan

## Architecture

- Keep all staging checks local and platform-independent in Node.
- Validate only the human-approved staging URL/ref; never derive a target from
  the committed app configuration.
- Replay only repository-owned migration files and prove the two confirmed
  achievement-number sequence paths remain distinct.
- Do not reconstruct missing schema analysis or create new canonical schema
  definitions. Report incomplete workspace relation replay as a blocker.
- Keep synthetic fixture IDs and SQL in a staging-only namespace. Guard any
  future seed/reset invocation with exact URL/ref/DB-host checks plus explicit
  human/write/reset gates; run only local static checks during this task.
- Use Playwright environment-injected staging app configuration, an ignored
  auth state, and six opt-in workspace tests.
- Prepare an opt-in workflow in the requested order: repository checks,
  public smoke, then gated authenticated flows.

## Human input limitation

`docs/technical/STAGING-001_SCHEMA_NEEDS_ANALYSIS.md` does not exist in this
checkout. The Phase 1–3 approved metadata files exist and were read. No
analysis was invented.
