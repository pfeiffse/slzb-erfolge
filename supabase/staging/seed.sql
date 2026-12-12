-- Synthetic STAGING-002 workspace fixture only.
-- Apply only through scripts/staging/fixtures.mjs after all human gates.
BEGIN;

DO $guard$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.competitions
    WHERE id = 'STAGING-002-E2E-COMPETITION'
      AND (
        name <> 'STAGING-002 Synthetic Workspace E2E'
        OR organizer IS DISTINCT FROM 'STAGING-002 synthetic fixture'
      )
  ) THEN
    RAISE EXCEPTION 'Fixture competition ID is occupied by a non-fixture row.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.sports
    WHERE id = 'STAGING-002-E2E-SPORT'
      AND (
        code <> 'STAGING-002'
        OR name <> 'STAGING-002 synthetic athletics'
      )
  ) THEN
    RAISE EXCEPTION 'Fixture sport ID is occupied by a non-fixture row.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.athleten_profile
    WHERE id IN (
      '02000000-0000-4000-8000-000000000001',
      '02000000-0000-4000-8000-000000000002',
      '02000000-0000-4000-8000-000000000003',
      '02000000-0000-4000-8000-000000000004'
    )
    AND name NOT IN (
      'STAGING-002 Synthetic Athlete 01',
      'STAGING-002 Synthetic Athlete 02',
      'STAGING-002 Synthetic Athlete 03',
      'STAGING-002 Synthetic Athlete 04'
    )
  ) THEN
    RAISE EXCEPTION 'Fixture athlete ID is occupied by a non-fixture row.';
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
    WHERE actual.competition_id IS DISTINCT FROM 'STAGING-002-E2E-COMPETITION'
       OR actual.athlete_profile_id IS DISTINCT FROM expected.athlete_profile_id
  ) THEN
    RAISE EXCEPTION 'Fixture participant ID is occupied by a non-fixture row.';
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
    RAISE EXCEPTION 'Fixture entry-participant ID is occupied by a non-fixture row.';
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
    RAISE EXCEPTION 'Fixture result-participant ID is occupied by a non-fixture row.';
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
      competition_id <> 'STAGING-002-E2E-COMPETITION'
      OR source_data->>'fixture_marker' IS DISTINCT FROM 'STAGING-002'
    )
  ) THEN
    RAISE EXCEPTION 'Fixture entry ID is occupied by a non-fixture row.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.competition_results
    WHERE id IN (
      '02000000-0000-4000-8000-000000000401',
      '02000000-0000-4000-8000-000000000402',
      '02000000-0000-4000-8000-000000000403'
    )
    AND (
      competition_id <> 'STAGING-002-E2E-COMPETITION'
      OR source_data->>'fixture_marker' IS DISTINCT FROM 'STAGING-002'
    )
  ) THEN
    RAISE EXCEPTION 'Fixture result ID is occupied by a non-fixture row.';
  END IF;
END
$guard$;

INSERT INTO public.sports (id, name, code, active, disciplines)
VALUES (
  'STAGING-002-E2E-SPORT',
  'STAGING-002 synthetic athletics',
  'STAGING-002',
  true,
  ARRAY['Synthetic sprint', 'Synthetic relay']::text[]
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  code = EXCLUDED.code,
  active = EXCLUDED.active,
  disciplines = EXCLUDED.disciplines;

INSERT INTO public.competitions (
  id, name, organizer, location, starts_on, ends_on, level, sport_id
)
VALUES (
  'STAGING-002-E2E-COMPETITION',
  'STAGING-002 Synthetic Workspace E2E',
  'STAGING-002 synthetic fixture',
  'Synthetic test venue',
  DATE '2030-07-14',
  DATE '2030-07-14',
  'school',
  'STAGING-002-E2E-SPORT'
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  organizer = EXCLUDED.organizer,
  location = EXCLUDED.location,
  starts_on = EXCLUDED.starts_on,
  ends_on = EXCLUDED.ends_on,
  level = EXCLUDED.level,
  sport_id = EXCLUDED.sport_id;

INSERT INTO public.athleten_profile (
  id, name, vorname, nachname, sportart, aktiv, notizen
)
VALUES
  ('02000000-0000-4000-8000-000000000001', 'STAGING-002 Synthetic Athlete 01', 'Synthetic', 'Athlete 01', 'STAGING-002 synthetic athletics', true, 'STAGING-002 fixture'),
  ('02000000-0000-4000-8000-000000000002', 'STAGING-002 Synthetic Athlete 02', 'Synthetic', 'Athlete 02', 'STAGING-002 synthetic athletics', true, 'STAGING-002 fixture'),
  ('02000000-0000-4000-8000-000000000003', 'STAGING-002 Synthetic Athlete 03', 'Synthetic', 'Athlete 03', 'STAGING-002 synthetic athletics', true, 'STAGING-002 fixture'),
  ('02000000-0000-4000-8000-000000000004', 'STAGING-002 Synthetic Athlete 04', 'Synthetic', 'Athlete 04', 'STAGING-002 synthetic athletics', true, 'STAGING-002 fixture')
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  vorname = EXCLUDED.vorname,
  nachname = EXCLUDED.nachname,
  sportart = EXCLUDED.sportart,
  aktiv = EXCLUDED.aktiv,
  notizen = EXCLUDED.notizen;

INSERT INTO public.competition_participants (
  id, competition_id, athlete_profile_id, status, klasse, kader, notiz
)
VALUES
  ('02000000-0000-4000-8000-000000000101', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000001', 'geplant', 'Synthetic', 'Synthetic', 'STAGING-002 fixture'),
  ('02000000-0000-4000-8000-000000000102', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000002', 'geplant', 'Synthetic', 'Synthetic', 'STAGING-002 fixture'),
  ('02000000-0000-4000-8000-000000000103', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000003', 'geplant', 'Synthetic', 'Synthetic', 'STAGING-002 fixture'),
  ('02000000-0000-4000-8000-000000000104', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000004', 'geplant', 'Synthetic', 'Synthetic', 'STAGING-002 fixture')
ON CONFLICT (id) DO UPDATE SET
  competition_id = EXCLUDED.competition_id,
  athlete_profile_id = EXCLUDED.athlete_profile_id,
  status = EXCLUDED.status,
  klasse = EXCLUDED.klasse,
  kader = EXCLUDED.kader,
  notiz = EXCLUDED.notiz;

INSERT INTO public.competition_entries (
  id, competition_id, athlete_profile_id, discipline, round, start_number,
  status, entry_type, source_type, source_external_id, source_data, start_date
)
VALUES
  ('02000000-0000-4000-8000-000000000201', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000001', 'Synthetic sprint 01', 'Final', 'S-01', 'geplant', 'individual', 'manual', 'STAGING-002:entry:01', '{"fixture_marker":"STAGING-002"}'::jsonb, DATE '2030-07-14'),
  ('02000000-0000-4000-8000-000000000202', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000002', 'Synthetic sprint 01', 'Final', 'S-02', 'geplant', 'individual', 'manual', 'STAGING-002:entry:02', '{"fixture_marker":"STAGING-002"}'::jsonb, DATE '2030-07-14'),
  ('02000000-0000-4000-8000-000000000203', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000003', 'Synthetic sprint 02', 'Final', 'S-03', 'geplant', 'individual', 'manual', 'STAGING-002:entry:03', '{"fixture_marker":"STAGING-002"}'::jsonb, DATE '2030-07-14'),
  ('02000000-0000-4000-8000-000000000204', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000004', 'Synthetic sprint 02', 'Final', 'S-04', 'geplant', 'individual', 'manual', 'STAGING-002:entry:04', '{"fixture_marker":"STAGING-002"}'::jsonb, DATE '2030-07-14'),
  ('02000000-0000-4000-8000-000000000205', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000001', 'Synthetic relay', 'Final', 'R-01', 'geplant', 'individual', 'manual', 'STAGING-002:entry:05', '{"fixture_marker":"STAGING-002"}'::jsonb, DATE '2030-07-14'),
  ('02000000-0000-4000-8000-000000000206', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000002', 'Synthetic relay', 'Final', 'R-02', 'geplant', 'individual', 'manual', 'STAGING-002:entry:06', '{"fixture_marker":"STAGING-002"}'::jsonb, DATE '2030-07-14')
ON CONFLICT (id) DO UPDATE SET
  competition_id = EXCLUDED.competition_id,
  athlete_profile_id = EXCLUDED.athlete_profile_id,
  discipline = EXCLUDED.discipline,
  round = EXCLUDED.round,
  start_number = EXCLUDED.start_number,
  status = EXCLUDED.status,
  entry_type = EXCLUDED.entry_type,
  source_type = EXCLUDED.source_type,
  source_external_id = EXCLUDED.source_external_id,
  source_data = EXCLUDED.source_data,
  start_date = EXCLUDED.start_date;

INSERT INTO public.competition_entry_participants (
  id, entry_id, athlete_profile_id, participant_role, position, is_reserve
)
VALUES
  ('02000000-0000-4000-8000-000000000301', '02000000-0000-4000-8000-000000000201', '02000000-0000-4000-8000-000000000001', 'athlete', 1, false),
  ('02000000-0000-4000-8000-000000000302', '02000000-0000-4000-8000-000000000202', '02000000-0000-4000-8000-000000000002', 'athlete', 1, false),
  ('02000000-0000-4000-8000-000000000303', '02000000-0000-4000-8000-000000000203', '02000000-0000-4000-8000-000000000003', 'athlete', 1, false),
  ('02000000-0000-4000-8000-000000000304', '02000000-0000-4000-8000-000000000204', '02000000-0000-4000-8000-000000000004', 'athlete', 1, false),
  ('02000000-0000-4000-8000-000000000305', '02000000-0000-4000-8000-000000000205', '02000000-0000-4000-8000-000000000001', 'athlete', 1, false),
  ('02000000-0000-4000-8000-000000000306', '02000000-0000-4000-8000-000000000206', '02000000-0000-4000-8000-000000000002', 'athlete', 1, false)
ON CONFLICT (id) DO UPDATE SET
  entry_id = EXCLUDED.entry_id,
  athlete_profile_id = EXCLUDED.athlete_profile_id,
  participant_role = EXCLUDED.participant_role,
  position = EXCLUDED.position,
  is_reserve = EXCLUDED.is_reserve;

INSERT INTO public.competition_results (
  id, competition_id, entry_id, athlete_profile_id, result_type,
  competition_name, event_date, location, sport_id, discipline, round,
  placement, result_text, status, source_type, source_external_id, source_data
)
VALUES
  ('02000000-0000-4000-8000-000000000401', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000201', '02000000-0000-4000-8000-000000000001', 'individual', 'STAGING-002 Synthetic Workspace E2E', DATE '2030-07-14', 'Synthetic test venue', 'STAGING-002-E2E-SPORT', 'Synthetic sprint 01', 'Final', 1, 'Synthetic result 1', 'vorlaeufig', 'manual', 'STAGING-002:result:01', '{"fixture_marker":"STAGING-002"}'::jsonb),
  ('02000000-0000-4000-8000-000000000402', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000202', '02000000-0000-4000-8000-000000000002', 'individual', 'STAGING-002 Synthetic Workspace E2E', DATE '2030-07-14', 'Synthetic test venue', 'STAGING-002-E2E-SPORT', 'Synthetic sprint 01', 'Final', 2, 'Synthetic result 2', 'vorlaeufig', 'manual', 'STAGING-002:result:02', '{"fixture_marker":"STAGING-002"}'::jsonb),
  ('02000000-0000-4000-8000-000000000403', 'STAGING-002-E2E-COMPETITION', '02000000-0000-4000-8000-000000000203', '02000000-0000-4000-8000-000000000003', 'individual', 'STAGING-002 Synthetic Workspace E2E', DATE '2030-07-14', 'Synthetic test venue', 'STAGING-002-E2E-SPORT', 'Synthetic sprint 02', 'Final', 3, 'Synthetic result 3', 'vorlaeufig', 'manual', 'STAGING-002:result:03', '{"fixture_marker":"STAGING-002"}'::jsonb)
ON CONFLICT (id) DO UPDATE SET
  competition_id = EXCLUDED.competition_id,
  entry_id = EXCLUDED.entry_id,
  athlete_profile_id = EXCLUDED.athlete_profile_id,
  result_type = EXCLUDED.result_type,
  competition_name = EXCLUDED.competition_name,
  event_date = EXCLUDED.event_date,
  location = EXCLUDED.location,
  sport_id = EXCLUDED.sport_id,
  discipline = EXCLUDED.discipline,
  round = EXCLUDED.round,
  placement = EXCLUDED.placement,
  result_text = EXCLUDED.result_text,
  status = EXCLUDED.status,
  source_type = EXCLUDED.source_type,
  source_external_id = EXCLUDED.source_external_id,
  source_data = EXCLUDED.source_data;

INSERT INTO public.competition_result_participants (
  id, result_id, athlete_profile_id, participant_role, position, is_reserve
)
VALUES
  ('02000000-0000-4000-8000-000000000501', '02000000-0000-4000-8000-000000000401', '02000000-0000-4000-8000-000000000001', 'athlete', 1, false),
  ('02000000-0000-4000-8000-000000000502', '02000000-0000-4000-8000-000000000402', '02000000-0000-4000-8000-000000000002', 'athlete', 1, false),
  ('02000000-0000-4000-8000-000000000503', '02000000-0000-4000-8000-000000000403', '02000000-0000-4000-8000-000000000003', 'athlete', 1, false)
ON CONFLICT (id) DO UPDATE SET
  result_id = EXCLUDED.result_id,
  athlete_profile_id = EXCLUDED.athlete_profile_id,
  participant_role = EXCLUDED.participant_role,
  position = EXCLUDED.position,
  is_reserve = EXCLUDED.is_reserve;

COMMIT;
