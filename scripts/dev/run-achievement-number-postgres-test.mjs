import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const container = process.env.ACHIEVEMENT_NUMBER_TEST_CONTAINER;
if (!container) {
  console.error('Set ACHIEVEMENT_NUMBER_TEST_CONTAINER to a disposable, network-isolated PostgreSQL 16 container.');
  process.exit(2);
}

const user = process.env.ACHIEVEMENT_NUMBER_TEST_USER || 'postgres';
const database = `achievement_number_test_${randomUUID().replaceAll('-', '')}`;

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

function psqlArgs(databaseName, extra = []) {
  return [
    'exec',
    '-i',
    container,
    'psql',
    '-X',
    '-q',
    '-A',
    '-t',
    '-v',
    'ON_ERROR_STOP=1',
    '-U',
    user,
    '-d',
    databaseName,
    ...extra
  ];
}

function runSql(databaseName, sql) {
  run('docker', psqlArgs(databaseName, ['-f', '/dev/stdin']), { input: sql });
}

function startPsqlSession(databaseName, initialSql) {
  const child = spawn('docker', psqlArgs(databaseName, ['-f', '/dev/stdin']), {
    stdio: ['pipe', 'pipe', 'pipe']
  });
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
      throw new Error(`Timed out waiting for ${marker}: ${session.stderr}`);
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

async function verifySyncWaitsForConcurrentImport() {
  let writer;
  let synchronizer;
  try {
    writer = startPsqlSession(database, `
      BEGIN;
      INSERT INTO public.achievements (achievement_no, title)
      VALUES ('ERF-00000150', 'sequence-sync-concurrent-import');
      \\echo ACHIEVEMENT_IMPORT_WRITE_HELD
    `);
    await waitForOutput(writer, 'ACHIEVEMENT_IMPORT_WRITE_HELD');

    synchronizer = startPsqlSession(database, `
      SELECT 'ACHIEVEMENT_SYNC_PID:' || pg_backend_pid();
      SELECT public.sync_achievement_no_seq();
      \\echo ACHIEVEMENT_SYNC_COMPLETED
      \\q
    `);
    await waitForOutput(synchronizer, 'ACHIEVEMENT_SYNC_PID:');
    const pidMatch = synchronizer.stdout.match(/ACHIEVEMENT_SYNC_PID:(\d+)/);
    if (!pidMatch) throw new Error('Could not read the synchronization backend PID.');
    const synchronizerPid = Number(pidMatch[1]);

    let waitingForTableLock = false;
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      const state = run('docker', psqlArgs(database, [
        '-c',
        `SELECT EXISTS (
           SELECT 1
             FROM pg_locks
            WHERE pid = ${synchronizerPid}
              AND locktype = 'relation'
              AND relation = 'public.achievements'::regclass
              AND mode = 'AccessExclusiveLock'
              AND granted IS FALSE
         );`
      ]));
      if (state === 't') {
        waitingForTableLock = true;
        break;
      }
      if (synchronizer.child.exitCode !== null) break;
      await new Promise(resolve => setTimeout(resolve, 40));
    }
    if (!waitingForTableLock) {
      throw new Error(
        `Sequence synchronization did not wait for the in-flight import: ${synchronizer.stderr}`
      );
    }

    writer.child.stdin.write('COMMIT;\n\\q\n');
    writer.child.stdin.end();
    const [writerExit, synchronizerExit] = await Promise.all([
      waitForClose(writer.child),
      waitForClose(synchronizer.child)
    ]);
    if (writerExit.code !== 0 || synchronizerExit.code !== 0) {
      throw new Error(
        `Concurrent import/synchronization failed: ${writer.stderr} ${synchronizer.stderr}`
      );
    }

    const nextNumber = run('docker', psqlArgs(database, [
      '-c',
      `INSERT INTO public.achievements (title)
       VALUES ('sequence-after-concurrent-import')
       RETURNING achievement_no;`
    ]));
    if (nextNumber !== 'ERF-00000151') {
      throw new Error(`Expected synchronization after import to produce 151, got ${nextNumber}`);
    }
  } finally {
    if (writer?.child.exitCode === null) {
      writer.child.stdin.write('ROLLBACK;\n\\q\n');
      writer.child.stdin.end();
      await waitForClose(writer.child).catch(() => {});
    }
    if (synchronizer?.child.exitCode === null) {
      await waitForClose(synchronizer.child).catch(() => {});
    }
  }
}

async function insertConcurrently() {
  const processes = Array.from({ length: 8 }, (_, worker) => {
    const sql = `
      INSERT INTO public.achievements (title)
      SELECT 'concurrency-${worker}-' || item
        FROM generate_series(1, 25) AS item;
    `;
    const child = spawn('docker', psqlArgs(database, ['-c', sql]), {
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8').on('data', chunk => {
      stdout += chunk;
    });
    child.stderr.setEncoding('utf8').on('data', chunk => {
      stderr += chunk;
    });
    return new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', code => {
        if (code !== 0) {
          reject(new Error(stderr || `Concurrent PostgreSQL worker failed: ${stdout}`));
        } else {
          resolve();
        }
      });
    });
  });
  await Promise.all(processes);
}

let databaseCreated = false;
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

  run('docker', ['exec', container, 'createdb', '-U', user, database]);
  databaseCreated = true;

  const setup = await readFile(
    fileURLToPath(new URL('../../tests/submissions/achievement-number-postgres-setup.sql', import.meta.url)),
    'utf8'
  );
  const phaseOne = await readFile(
    fileURLToPath(new URL('../../tests/submissions/achievement-number-postgres-phase-one.sql', import.meta.url)),
    'utf8'
  );
  const phaseTwo = await readFile(
    fileURLToPath(new URL('../../tests/submissions/achievement-number-postgres-phase-two.sql', import.meta.url)),
    'utf8'
  );
  const migration = await readFile(
    fileURLToPath(new URL('../../supabase/migrations/20261221170000_fix_achievement_number_sequence.sql', import.meta.url)),
    'utf8'
  );

  runSql(database, setup);
  runSql(database, migration);
  runSql(database, phaseOne);
  runSql(database, migration);
  runSql(database, phaseTwo);
  await verifySyncWaitsForConcurrentImport();
  await insertConcurrently();

  const counts = run('docker', psqlArgs(database, ['-c', `
    SELECT count(*) || ':' || count(DISTINCT achievement_no)
      FROM public.achievements
     WHERE title LIKE 'concurrency-%';
  `]));
  if (counts !== '200:200') {
    throw new Error(`Concurrent inserts did not produce 200 unique numbers: ${counts}`);
  }
  process.stdout.write('Achievement-number PostgreSQL sequence, migration, uniqueness, and concurrency checks passed.\n');
} catch (error) {
  console.error(`Achievement-number PostgreSQL test failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  if (databaseCreated) {
    try {
      run('docker', ['exec', container, 'dropdb', '-U', user, '--if-exists', database]);
    } catch (error) {
      console.error(`Could not drop temporary test database ${database}: ${error.message}`);
      process.exitCode = 1;
    }
  }
}
