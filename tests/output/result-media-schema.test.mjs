import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { competitionResultMediaSchemaPruefen } =
  require('../../slzb-v3/features/media/result-media-schema.js');

function fakeClient(error = null) {
  const calls = [];
  const client = {
    from(table) {
      calls.push({ operation: 'from', table });
      return {
        select(fields) {
          calls.push({ operation: 'select', fields });
          return {
            async limit(count) {
              calls.push({ operation: 'limit', count });
              return { error };
            }
          };
        }
      };
    }
  };
  return { client, calls };
}

test('metadata schema readiness is probed without writes and cached for the session', async () => {
  const { client, calls } = fakeClient();
  assert.deepEqual(await competitionResultMediaSchemaPruefen(client), {
    available: true,
    error: null
  });
  assert.deepEqual(await competitionResultMediaSchemaPruefen(client), {
    available: true,
    error: null
  });
  assert.deepEqual(calls, [
    { operation: 'from', table: 'competition_result_media' },
    { operation: 'select', fields: 'id,creator,source,copyright_holder,crop_settings' },
    { operation: 'limit', count: 0 }
  ]);
});

test('an unapplied migration reports unavailable without attempting metadata writes', async () => {
  const { client, calls } = fakeClient({ message: 'column does not exist' });
  assert.deepEqual(await competitionResultMediaSchemaPruefen(client), {
    available: false,
    error: 'column does not exist'
  });
  assert.equal(calls.every(call => call.operation !== 'update' && call.operation !== 'insert'), true);
});
