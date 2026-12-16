import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  broadcastResultMediaCanonicalId,
  broadcastResultMediaDateiZulaessig,
  broadcastResultMediaPersistOne,
  broadcastErgebnisseNachIdFiltern
} = require('../../slzb-v3/features/output/broadcast-studio.js');

const resultId = '00000000-0000-4000-8000-000000000001';
const file = { name: 'synthetic.webp', type: 'image/webp' };

test('result-scoped broadcast includes only the selected canonical result ID', () => {
  const rows = [
    { id: resultId, discipline: '100 m' },
    { id: '00000000-0000-4000-8000-000000000002', discipline: '200 m' }
  ];

  assert.deepEqual(
    broadcastErgebnisseNachIdFiltern(rows, resultId),
    [rows[0]]
  );
  assert.deepEqual(
    broadcastErgebnisseNachIdFiltern(rows, 'missing-result'),
    []
  );
  assert.deepEqual(
    broadcastErgebnisseNachIdFiltern(rows, null),
    rows
  );
});

function installBackend({
  uploadError = null,
  insertError = null,
  removeError = null,
  removeThrow = null
} = {}) {
  const calls = [];
  globalThis.Auth = { id: () => 'synthetic-user' };
  globalThis.Backend = {
    client: {
      storage: {
        from(bucket) {
          return {
            async upload(path, uploadedFile, options) {
              calls.push({ operation: 'upload', bucket, path, uploadedFile, options });
              return {
                data: { path },
                error: uploadError
              };
            },
            async remove(paths) {
              calls.push({ operation: 'remove', bucket, paths });
              if (removeThrow) throw removeThrow;
              return { error: removeError };
            }
          };
        }
      },
      from(table) {
        return {
          async insert(rows) {
            calls.push({ operation: 'insert', table, rows });
            return { error: insertError };
          }
        };
      }
    }
  };
  return calls;
}

test('only canonical saved-result UUIDs pass the media upload guard', () => {
  assert.equal(broadcastResultMediaCanonicalId(resultId), true);
  assert.equal(broadcastResultMediaCanonicalId('temporary-import-row-1'), false);
  assert.equal(broadcastResultMediaCanonicalId(''), false);
});

test('result-media upload accepts only JPEG, PNG, and WebP up to 12 MiB', () => {
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) {
    assert.equal(broadcastResultMediaDateiZulaessig({ type, size: 12 * 1024 * 1024 }), true);
  }
  assert.equal(broadcastResultMediaDateiZulaessig({ type: 'image/gif', size: 100 }), false);
  assert.equal(broadcastResultMediaDateiZulaessig({ type: 'image/jpeg', size: 12 * 1024 * 1024 + 1 }), false);
});

test('missing result ID is rejected before any storage or metadata request', async () => {
  const calls = installBackend();
  await assert.rejects(
    broadcastResultMediaPersistOne('temporary-import-row-1', file, 0),
    /gespeicherte Ergebnis-ID/
  );
  assert.deepEqual(calls, []);
});

test('failed storage upload creates no metadata reference', async () => {
  const calls = installBackend({ uploadError: { message: 'synthetic storage failure' } });
  await assert.rejects(
    broadcastResultMediaPersistOne(resultId, file, 0),
    /synthetic storage failure/
  );
  assert.deepEqual(calls.map(call => call.operation), ['upload']);
});

test('successful upload stores rights metadata, caption, and alt text on the result reference', async () => {
  const calls = installBackend();
  await broadcastResultMediaPersistOne(
    resultId,
    file,
    0,
    0,
    'Synthetic caption',
    'Athlet auf der Laufbahn',
    {
      creator: 'Synthetic Photographer',
      source: 'Synthetic Archive',
      copyrightHolder: 'Synthetic Rights Holder'
    }
  );
  const metadataCall = calls.find(call => call.operation === 'insert');
  assert.deepEqual(metadataCall.rows[0], {
    result_id: resultId,
    storage_bucket: 'achievement-media',
    storage_path: calls[0].path,
    media_type: 'image',
    creator: 'Synthetic Photographer',
    source: 'Synthetic Archive',
    copyright_holder: 'Synthetic Rights Holder',
    caption: 'Synthetic caption',
    alt_text: 'Athlet auf der Laufbahn',
    sort_order: 0,
    created_by: 'synthetic-user'
  });
});

test('missing rights details reject a new upload before storage writes', async () => {
  const calls = installBackend();
  await assert.rejects(
    broadcastResultMediaPersistOne(resultId, file, 0, 0, null, null, {
      creator: 'Photographer',
      source: ' '
    }),
    /Fotograf\/Urheber und Bildquelle/
  );
  assert.deepEqual(calls, []);
});

test('legacy upload persists existing fields without adding unavailable metadata columns', async () => {
  const calls = installBackend();
  await broadcastResultMediaPersistOne(
    resultId,
    file,
    0,
    0,
    'Legacy caption',
    'Legacy alt text'
  );
  const metadataCall = calls.find(call => call.operation === 'insert');
  assert.deepEqual(metadataCall.rows[0], {
    result_id: resultId,
    storage_bucket: 'achievement-media',
    storage_path: calls[0].path,
    media_type: 'image',
    caption: 'Legacy caption',
    alt_text: 'Legacy alt text',
    sort_order: 0,
    created_by: 'synthetic-user'
  });
});

test('failed metadata insert removes the uploaded object', async () => {
  const calls = installBackend({ insertError: { message: 'synthetic metadata failure' } });
  await assert.rejects(
    broadcastResultMediaPersistOne(resultId, file, 0),
    /Metadaten konnten nicht gespeichert werden/
  );
  assert.deepEqual(calls.map(call => call.operation), ['upload', 'insert', 'remove']);
  assert.deepEqual(calls[2].paths, [calls[0].path]);
});

test('failed cleanup reports the remaining storage path instead of hiding an orphan', async () => {
  const calls = installBackend({
    insertError: { message: 'synthetic metadata failure' },
    removeError: { message: 'synthetic cleanup failure' }
  });
  await assert.rejects(
    broadcastResultMediaPersistOne(resultId, file, 0),
    error => error.message.includes('synthetic cleanup failure') &&
      error.message.includes(calls[0].path)
  );
  assert.deepEqual(calls.map(call => call.operation), ['upload', 'insert', 'remove']);
});

test('rejected cleanup reports the remaining storage path', async () => {
  const calls = installBackend({
    insertError: { message: 'synthetic metadata failure' },
    removeThrow: new Error('synthetic cleanup rejection')
  });
  await assert.rejects(
    broadcastResultMediaPersistOne(resultId, file, 0),
    error => error.message.includes('synthetic cleanup rejection') &&
      error.message.includes(calls[0].path)
  );
  assert.deepEqual(calls.map(call => call.operation), ['upload', 'insert', 'remove']);
});
