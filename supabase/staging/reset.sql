-- Delete only fixed STAGING-002 fixture IDs and positively marked parents.
-- Apply only through scripts/staging/fixtures.mjs after the separate reset gate.
BEGIN;

DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.competitions
    WHERE id = 'STAGING-002-E2E-COMPETITION'
      AND (
        name IS DISTINCT FROM 'STAGING-002 Synthetic Workspace E2E'
        OR organizer IS DISTINCT FROM 'STAGING-002 synthetic fixture'
      )
  ) THEN
    RAISE EXCEPTION 'Reset refused: competition marker does not match.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.sports
    WHERE id = 'STAGING-002-E2E-SPORT'
      AND (
        code IS DISTINCT FROM 'STAGING-002'
        OR name IS DISTINCT FROM 'STAGING-002 synthetic athletics'
      )
  ) THEN
    RAISE EXCEPTION 'Reset refused: sport marker does not match.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.athleten_profile
    WHERE id IN (
      '02000000-0000-4000-8000-000000000001',
      '02000000-0000-4000-8000-000000000002',
      '02000000-0000-4000-8000-000000000003',
      '02000000-0000-4000-8000-000000000004'
    )
    AND name NOT LIKE 'STAGING-002 Synthetic Athlete %'
  ) THEN
    RAISE EXCEPTION 'Reset refused: athlete fixture marker does not match.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.competition_entries
    WHERE id IN (
      '02000000-0000-4000-8000-000000000201',
      '02000000-0000-4000-8000-000000000202',
      '02000000-0000-4000-8000-000000000203',
      '02000000-0000-4000-8000-000000000204',
      '02000000-0000-4000-8000-000000000205',
      '02000000-0000-4000-8000-000000000206'
    )
    AND (
      competition_id IS DISTINCT FROM 'STAGING-002-E2E-COMPETITION'
      OR source_data->>'fixture_marker' IS DISTINCT FROM 'STAGING-002'
    )
  ) THEN
    RAISE EXCEPTION 'Reset refused: entry fixture marker does not match.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.competition_results
    WHERE id IN (
      '02000000-0000-4000-8000-000000000401',
      '02000000-0000-4000-8000-000000000402',
      '02000000-0000-4000-8000-000000000403'
    )
    AND (
      competition_id IS DISTINCT FROM 'STAGING-002-E2E-COMPETITION'
      OR source_data->>'fixture_marker' IS DISTINCT FROM 'STAGING-002'
    )
  ) THEN
    RAISE EXCEPTION 'Reset refused: result fixture marker does not match.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.competition_participants
    WHERE id IN (
      '02000000-0000-4000-8000-000000000101',
      '02000000-0000-4000-8000-000000000102',
      '02000000-0000-4000-8000-000000000103',
      '02000000-0000-4000-8000-000000000104'
    )
    AND competition_id IS DISTINCT FROM 'STAGING-002-E2E-COMPETITION'
  ) THEN
    RAISE EXCEPTION 'Reset refused: participant is outside the fixture competition.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.competition_participants actual
    JOIN (
      VALUES
        ('02000000-0000-4000-8000-000000000101'::uuid, '02000000-0000-4000-8000-000000000001'::uuid),
        ('02000000-0000-4000-8000-000000000102'::uuid, '02000000-0000-4000-8000-000000000002'::uuid),
        ('02000000-0000-4000-8000-000000000103'::uuid, '02000000-0000-4000-8000-000000000003'::uuid),
        ('02000000-0000-4000-8000-000000000104'::uuid, '02000000-0000-4000-8000-000000000004'::uuid)
    ) AS expected(id, athlete_profile_id)
      ON actual.id = expected.id
    WHERE actual.athlete_profile_id IS DISTINCT FROM expected.athlete_profile_id
  ) THEN
    RAISE EXCEPTION 'Reset refused: participant athlete is outside the fixture set.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.competition_entry_participants
    WHERE id IN (
      '02000000-0000-4000-8000-000000000301',
      '02000000-0000-4000-8000-000000000302',
      '02000000-0000-4000-8000-000000000303',
      '02000000-0000-4000-8000-000000000304',
      '02000000-0000-4000-8000-000000000305',
      '02000000-0000-4000-8000-000000000306'
    )
    AND entry_id NOT IN (
      '02000000-0000-4000-8000-000000000201',
      '02000000-0000-4000-8000-000000000202',
      '02000000-0000-4000-8000-000000000203',
      '02000000-0000-4000-8000-000000000204',
      '02000000-0000-4000-8000-000000000205',
      '02000000-0000-4000-8000-000000000206'
    )
  ) THEN
    RAISE EXCEPTION 'Reset refused: entry participant is outside fixture entries.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.competition_entry_participants actual
    JOIN (
      VALUES
        ('02000000-0000-4000-8000-000000000301'::uuid, '02000000-0000-4000-8000-000000000201'::uuid, '02000000-0000-4000-8000-000000000001'::uuid),
        ('02000000-0000-4000-8000-000000000302'::uuid, '02000000-0000-4000-8000-000000000202'::uuid, '02000000-0000-4000-8000-000000000002'::uuid),
        ('02000000-0000-4000-8000-000000000303'::uuid, '02000000-0000-4000-8000-000000000203'::uuid, '02000000-0000-4000-8000-000000000003'::uuid),
        ('02000000-0000-4000-8000-000000000304'::uuid, '02000000-0000-4000-8000-000000000204'::uuid, '02000000-0000-4000-8000-000000000004'::uuid),
        ('02000000-0000-4000-8000-000000000305'::uuid, '02000000-0000-4000-8000-000000000205'::uuid, '02000000-0000-4000-8000-000000000001'::uuid),
        ('02000000-0000-4000-8000-000000000306'::uuid, '02000000-0000-4000-8000-000000000206'::uuid, '02000000-0000-4000-8000-000000000002'::uuid)
    ) AS expected(id, entry_id, athlete_profile_id)
      ON actual.id = expected.id
    WHERE actual.entry_id IS DISTINCT FROM expected.entry_id
       OR actual.athlete_profile_id IS DISTINCT FROM expected.athlete_profile_id
  ) THEN
    RAISE EXCEPTION 'Reset refused: entry participant IDs do not match fixture links.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.competition_result_participants
    WHERE id IN (
      '02000000-0000-4000-8000-000000000501',
      '02000000-0000-4000-8000-000000000502',
      '02000000-0000-4000-8000-000000000503'
    )
    AND result_id NOT IN (
      '02000000-0000-4000-8000-000000000401',
      '02000000-0000-4000-8000-000000000402',
      '02000000-0000-4000-8000-000000000403'
    )
  ) THEN
    RAISE EXCEPTION 'Reset refused: result participant is outside fixture results.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.competition_result_participants actual
    JOIN (
      VALUES
        ('02000000-0000-4000-8000-000000000501'::uuid, '02000000-0000-4000-8000-000000000401'::uuid, '02000000-0000-4000-8000-000000000001'::uuid),
        ('02000000-0000-4000-8000-000000000502'::uuid, '02000000-0000-4000-8000-000000000402'::uuid, '02000000-0000-4000-8000-000000000002'::uuid),
        ('02000000-0000-4000-8000-000000000503'::uuid, '02000000-0000-4000-8000-000000000403'::uuid, '02000000-0000-4000-8000-000000000003'::uuid)
    ) AS expected(id, result_id, athlete_profile_id)
      ON actual.id = expected.id
    WHERE actual.result_id IS DISTINCT FROM expected.result_id
       OR actual.athlete_profile_id IS DISTINCT FROM expected.athlete_profile_id
  ) THEN
    RAISE EXCEPTION 'Reset refused: result participant IDs do not match fixture links.';
  END IF;
END
$guard$;

DELETE FROM public.competition_result_participants
WHERE id IN (
  '02000000-0000-4000-8000-000000000501',
  '02000000-0000-4000-8000-000000000502',
  '02000000-0000-4000-8000-000000000503'
);

DELETE FROM public.competition_results
WHERE id IN (
  '02000000-0000-4000-8000-000000000401',
  '02000000-0000-4000-8000-000000000402',
  '02000000-0000-4000-8000-000000000403'
)
AND competition_id = 'STAGING-002-E2E-COMPETITION'
AND source_data->>'fixture_marker' = 'STAGING-002';

DELETE FROM public.competition_entry_participants
WHERE id IN (
  '02000000-0000-4000-8000-000000000301',
  '02000000-0000-4000-8000-000000000302',
  '02000000-0000-4000-8000-000000000303',
  '02000000-0000-4000-8000-000000000304',
  '02000000-0000-4000-8000-000000000305',
  '02000000-0000-4000-8000-000000000306'
);

DELETE FROM public.competition_entries
WHERE id IN (
  '02000000-0000-4000-8000-000000000201',
  '02000000-0000-4000-8000-000000000202',
  '02000000-0000-4000-8000-000000000203',
  '02000000-0000-4000-8000-000000000204',
  '02000000-0000-4000-8000-000000000205',
  '02000000-0000-4000-8000-000000000206'
)
AND competition_id = 'STAGING-002-E2E-COMPETITION'
AND source_data->>'fixture_marker' = 'STAGING-002';

DELETE FROM public.competition_participants
WHERE id IN (
  '02000000-0000-4000-8000-000000000101',
  '02000000-0000-4000-8000-000000000102',
  '02000000-0000-4000-8000-000000000103',
  '02000000-0000-4000-8000-000000000104'
)
AND competition_id = 'STAGING-002-E2E-COMPETITION';

DELETE FROM public.competitions
WHERE id = 'STAGING-002-E2E-COMPETITION'
  AND name = 'STAGING-002 Synthetic Workspace E2E'
  AND organizer = 'STAGING-002 synthetic fixture';

DELETE FROM public.athleten_profile
WHERE id IN (
  '02000000-0000-4000-8000-000000000001',
  '02000000-0000-4000-8000-000000000002',
  '02000000-0000-4000-8000-000000000003',
  '02000000-0000-4000-8000-000000000004'
)
AND name LIKE 'STAGING-002 Synthetic Athlete %';

DELETE FROM public.sports
WHERE id = 'STAGING-002-E2E-SPORT'
  AND code = 'STAGING-002'
  AND name = 'STAGING-002 synthetic athletics';

COMMIT;
