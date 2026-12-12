# STAGING-002 handoff — BLOCKED

The published STAGING-002 foundation and prior approved independent review
remain intact. The STAGING-001 analysis is now available on `main`; all three
human-approved metadata files are present on this branch. The analysis and
metadata confirm these missing repository relations:

- `competition_entries`
- `competition_participants`
- `competition_entry_participants`
- `competition_results`
- `competition_result_participants`

No schema artifact was created because the supplied metadata does not specify
all exact production definitions required for a faithful migration. The exact
missing metadata is:

- `competition_entry_participants`: exact PostgreSQL types and defaults (if
  any) for `participant_role` and `position`, `created_by` nullability, the
  `id` default, and exact RLS policy predicates (the policy evidence is
  prose-only).
- CHECK predicates for `competition_entries` (`status`, `entry_type`,
  `source_type`), `competition_results` (`result_type`, `status`, `placement`,
  `medal`, `event`), and `competition_result_participants` (`position`).
- Exact `ON UPDATE` actions for `competition_entry_participants` foreign keys;
  exact `ON DELETE` and `ON UPDATE` actions for foreign keys in
  `competition_entries`, `competition_participants`, `competition_results`,
  and `competition_result_participants`.

The branch remains **BLOCKED** pending only that structural metadata. No
Supabase remote mutation, auth-account creation, secret setup, or merge to
`main` was performed.
