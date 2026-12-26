import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));

function docker(args, input) {
  const result = spawnSync('docker', args, { cwd: root, encoding: 'utf8', input });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(result.stderr.trim() || `docker exited with status ${result.status}`);
  }
  return result.stdout.trim();
}

let container;
try {
  container = docker([
    'run', '--detach', '--rm', '--network', 'none',
    '--tmpfs', '/var/lib/postgresql/data:rw',
    '--env', 'POSTGRES_HOST_AUTH_METHOD=trust',
    'postgres:16'
  ]);
  if (!/^[a-f0-9]{64}$/.test(container)) throw new Error('Invalid container ID');

  const info = JSON.parse(docker(['inspect', container]))[0];
  if (info.HostConfig.NetworkMode !== 'none' || info.Mounts.length !== 0 ||
      Object.keys(info.HostConfig.PortBindings || {}).length !== 0) {
    throw new Error('Refusing to test outside the isolated container');
  }

  let ready = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    const probe = spawnSync('docker', ['exec', container, 'pg_isready', '-U', 'postgres'],
      { stdio: 'ignore' });
    if (probe.status === 0) {
      ready = true;
      break;
    }
    await delay(1000);
  }
  if (!ready) throw new Error('Isolated PostgreSQL did not become ready');

  const files = [
    'tests/privacy/server-security-containment-fixture.sql',
    'supabase/migrations/20261225140000_output_007b1_negative_list_matching.sql',
    'supabase/migrations/20261225211000_output_007b1_security_fixes.sql',
    'supabase/migrations/20261225220000_output_007b1_server_security_containment.sql',
    'supabase/migrations/20261225220000_output_007b1_server_security_containment.sql',
    'supabase/migrations/20261226070000_output007b1_architecture_completion.sql',
    'tests/privacy/server-security-containment.sql'
  ];
  const sql = files.map(file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'))
    .join('\n');
  docker(['exec', '-i', container, 'psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1',
    '-U', 'postgres', '-d', 'postgres'], sql);
  console.log('Isolated PostgreSQL containment checks passed.');
} finally {
  if (container && /^[a-f0-9]{64}$/.test(container)) {
    docker(['stop', container]);
  }
}
