import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const container = process.env.SPORT_IMPORT_TEST_CONTAINER;
if (!container) {
  console.error('Set SPORT_IMPORT_TEST_CONTAINER to a disposable, network-isolated PostgreSQL 16 container.');
  process.exit(2);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    ...options
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(result.stderr || `${command} exited with code ${result.status}`);
  }
  return result.stdout.trim();
}

function sqlLiteral(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function psqlArgs(container, user, database, extra = []) {
  return [
    'exec',
    '-i',
    container,
    'psql',
    '-X',
    '-A',
    '-t',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    user,
    '-d',
    database,
    ...extra
  ];
}

function startPsqlSession(container, user, database, initialSql) {
  const child = spawn('docker', psqlArgs(
    container,
    user,
    database,
    ['-f', '/dev/stdin']
  ), { stdio: ['pipe', 'pipe', 'pipe'] });
  const session = { child, stdout: '', stderr: '' };
  child.stdout.setEncoding('utf8').on('data', chunk => {
    session.stdout += chunk;
  });
  child.stderr.setEncoding('utf8').on('data', chunk => {
    session.stderr += chunk;
  });
  child.stdin.write(initialSql);
  return session;
}

async function waitForOutput(session, marker, timeoutMs = 10000) {
  const deadline = Date.now() + timeoutMs;
  while (!session.stdout.includes(marker)) {
    if (session.child.exitCode !== null) {
      throw new Error(
        `PostgreSQL session exited before ${marker}: ${session.stderr}`
      );
    }
    if (Date.now() >= deadline) {
      throw new Error(
        `Timed out waiting for ${marker}: ${session.stderr}`
      );
    }
    await new Promise(resolve => setTimeout(resolve, 20));
  }
}

function waitForClose(child, timeoutMs = 10000) {
  if (child.exitCode !== null) {
    return Promise.resolve({ code: child.exitCode, signal: child.signalCode });
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('Timed out waiting for PostgreSQL session to close.')),
      timeoutMs
    );
    child.once('close', (code, signal) => {
      clearTimeout(timer);
      resolve({ code, signal });
    });
  });
}

function resultImportCall(competitionId, batchId, resultId, profileId, dryRun = false) {
  const item = {
    row_number: 2,
    selected: true,
    source_type: 'test-v1',
    source_external_id: resultId,
    result: {
      result_type: 'individual',
      athlete_profile_id: profileId,
      event_date: '2026-12-13',
      discipline: 'Concurrency test',
      placement: 1,
      result_text: '1:00.00'
    },
    participants: [{
      athlete_profile_id: profileId,
      participant_role: 'athlete',
      position: 1,
      is_reserve: false,
      source_namespace: 'test-v1',
      source_external_id: 'shared-source-athlete',
      source_name_normalized: null,
      identity_context_key: 'v1:["","",""]',
      identity_confirmed: true
    }],
    source_data: {
      _import: {
        family: 'time-speed',
        result_status: 'OK'
      }
    }
  };
  return `SELECT public.import_competition_results_batch_with_identities(
    ${sqlLiteral(competitionId)},
    ${sqlLiteral(batchId)}::uuid,
    ${sqlLiteral(JSON.stringify([item]))}::jsonb,
    'test-v1', 'test-v1', ${dryRun ? 'true' : 'false'}
);`;
}

async function runIdentityConcurrencyTest(container, user, database) {
  const userId = randomUUID();
  const competitionId = `sport-import-concurrent-${randomUUID()}`;
  const profileA = randomUUID();
  const profileB = randomUUID();
  let holder;
  let contender;

  try {
    run('docker', psqlArgs(container, user, database, ['-c', `
      INSERT INTO auth.users (id) VALUES (${sqlLiteral(userId)});
      INSERT INTO public.competitions (id, name)
      VALUES (${sqlLiteral(competitionId)}, 'SPORT-IMPORT-002 concurrency fixture');
      INSERT INTO public.athleten_profile (id, name, aktiv) VALUES
        (${sqlLiteral(profileA)}, 'Concurrency Profile A', true),
        (${sqlLiteral(profileB)}, 'Concurrency Profile B', true);
    `]));

    holder = startPsqlSession(container, user, database, `
      SELECT set_config('request.jwt.claim.sub', ${sqlLiteral(userId)}, false);
      BEGIN;
      SELECT pg_advisory_xact_lock(hashtextextended(
        jsonb_build_array(
          'sport-import-participant-identity-v1',
          'test-v1',
          'external',
          'shared-source-athlete'
        )::text,
        0
      ));
      ${resultImportCall(competitionId, randomUUID(), 'concurrent-result-a', profileA)}
      \\echo SPORT_IMPORT_IDENTITY_LOCK_HELD
    `);
    await waitForOutput(holder, 'SPORT_IMPORT_IDENTITY_LOCK_HELD');

    contender = startPsqlSession(container, user, database, `
      SELECT set_config('request.jwt.claim.sub', ${sqlLiteral(userId)}, false);
      SELECT 'SPORT_IMPORT_CONTENDER_PID:' || pg_backend_pid();
      BEGIN;
      ${resultImportCall(competitionId, randomUUID(), 'concurrent-result-b', profileB)}
      COMMIT;
    `);
    await waitForOutput(contender, 'SPORT_IMPORT_CONTENDER_PID:');
    const pidMatch = contender.stdout.match(/SPORT_IMPORT_CONTENDER_PID:(\d+)/);
    if (!pidMatch) throw new Error('Could not read the competing PostgreSQL backend PID.');
    const contenderPid = Number(pidMatch[1]);

    let blockedOnAdvisoryLock = false;
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      const state = run('docker', psqlArgs(container, user, database, [
        '-c',
        `SELECT EXISTS (
           SELECT 1
             FROM pg_locks
            WHERE pid = ${contenderPid}
              AND locktype = 'advisory'
              AND granted IS FALSE
         );`
      ]));
      if (state === 't') {
        blockedOnAdvisoryLock = true;
        break;
      }
      if (contender.child.exitCode !== null) break;
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    if (!blockedOnAdvisoryLock) {
      throw new Error(
        `Competing import did not wait for the identity advisory lock: ${contender.stderr}`
      );
    }

    holder.child.stdin.write('COMMIT;\n\\q\n');
    holder.child.stdin.end();
    const [holderExit, contenderExit] = await Promise.all([
      waitForClose(holder.child),
      waitForClose(contender.child)
    ]);
    if (holderExit.code !== 0) {
      throw new Error(`Identity-lock holder failed: ${holder.stderr}`);
    }
    if (contenderExit.code === 0 || !contender.stderr.includes(
      'Eine bestätigte Quellidentität ist bereits einem anderen Profil zugeordnet.'
    )) {
      throw new Error(
        `Competing identity import was not rejected atomically: ${contender.stderr}`
      );
    }

    const persisted = run('docker', psqlArgs(container, user, database, [
      '-c',
      `SELECT
         (SELECT count(*) FROM public.competition_results
           WHERE competition_id = ${sqlLiteral(competitionId)})
         || ':' ||
         (SELECT count(*) FROM public.competition_result_participant_identities AS identity
           JOIN public.competition_results AS result ON result.id = identity.result_id
           WHERE result.competition_id = ${sqlLiteral(competitionId)})
         || ':' ||
         (SELECT count(*) FROM public.competition_result_participant_identities AS identity
           JOIN public.competition_results AS result ON result.id = identity.result_id
           WHERE result.competition_id = ${sqlLiteral(competitionId)}
             AND identity.athlete_profile_id = ${sqlLiteral(profileA)}::uuid);`
    ]));
    if (persisted !== '1:1:1') {
      throw new Error(`Concurrent conflict left unexpected partial data: ${persisted}`);
    }
  } finally {
    if (holder?.child.exitCode === null) {
      holder.child.stdin.write('ROLLBACK;\n\\q\n');
      holder.child.stdin.end();
    }
    if (holder && holder.child.exitCode === null) {
      await waitForClose(holder.child).catch(() => {});
    }
    if (contender && contender.child.exitCode === null) {
      await waitForClose(contender.child).catch(() => {});
    }
    run('docker', psqlArgs(container, user, database, ['-c', `
      DELETE FROM public.competition_results
       WHERE competition_id = ${sqlLiteral(competitionId)};
      DELETE FROM public.competitions WHERE id = ${sqlLiteral(competitionId)};
      DELETE FROM public.athleten_profile
       WHERE id IN (${sqlLiteral(profileA)}::uuid, ${sqlLiteral(profileB)}::uuid);
      DELETE FROM auth.users WHERE id = ${sqlLiteral(userId)}::uuid;
    `]));
  }
}

try {
  const inspection = JSON.parse(run('docker', [
    'inspect',
    '--format',
    '{{json .}}',
    container
  ]));
  if (
    !inspection.State?.Running ||
    !String(inspection.Config?.Image || '').startsWith('postgres:16') ||
    inspection.HostConfig?.NetworkMode !== 'none'
  ) {
    throw new Error(
      'Refusing to run: the selected container must be running PostgreSQL 16 with Docker network mode none.'
    );
  }

  const sql = await readFile(
    fileURLToPath(new URL('./result-import-postgres-test.sql', import.meta.url)),
    'utf8'
  );
  run('docker', [
    'exec',
    '-i',
    container,
    'psql',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    process.env.SPORT_IMPORT_TEST_USER || 'postgres',
    '-d',
    process.env.SPORT_IMPORT_TEST_DATABASE || 'postgres',
    '-f',
    '/dev/stdin'
  ], { input: sql });
  process.stdout.write('SPORT-IMPORT-002 PostgreSQL behavior checks passed.\n');
  await runIdentityConcurrencyTest(
    container,
    process.env.SPORT_IMPORT_TEST_USER || 'postgres',
    process.env.SPORT_IMPORT_TEST_DATABASE || 'postgres'
  );
  process.stdout.write('SPORT-IMPORT-002 PostgreSQL identity concurrency check passed.\n');
} catch (error) {
  console.error(`SPORT-IMPORT-002 PostgreSQL test failed: ${error.message}`);
  process.exitCode = 1;
}
