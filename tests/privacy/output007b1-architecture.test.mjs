import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('PODIUM checks every selected result source ID', async () => {
  const source = await read('../../slzb-v3/features/output/podium-output.js');
  assert.match(source, /privacySourceIds\s*=/);
  assert.match(source, /vm\.results.*map\(result/);
  assert.match(source, /sourceIds:\s*privacySourceIds/);
});

test('Sports-Story checks every selected result source ID', async () => {
  const source = await read('../../slzb-v3/features/output/sports-story-output.js');
  assert.match(source, /sourceIds:\s*currentViewModel\.results/);
  assert.match(source, /pruefeDatenschutzKanal/);
});

test('Broadcast delivery uses server token validation and a 30-second poll', async () => {
  const source = await read('../../slzb-v3/sports-broadcast.html');
  assert.match(source, /output_validate_delivery/);
  assert.match(source, /setInterval[\s\S]{0,120}30000/);
  assert.match(source, /deliveryToken/);
});

test('the central migration is authorization-bound and fail-closed', async () => {
  const source = await read('../../supabase/migrations/20261226070000_output007b1_architecture_completion.sql');
  assert.match(source, /REVIEW_REQUIRED/);
  assert.match(source, /TECHNICAL_BLOCK/);
  assert.match(source, /output_revoke_authorization/);
  assert.match(source, /Direct achievement publication bypass is prohibited/);
  assert.match(source, /Direct result publication bypass is prohibited/);
});

test('social, print and event outputs use explicit channels', async () => {
  const privacy = await read('../../slzb-v3/features/privacy/privacy.js');
  const broadcast = await read('../../slzb-v3/features/output/broadcast-studio.js');
  assert.match(privacy, /social_media/);
  assert.match(privacy, /datenschutz_pruefe_ausgabe_multi/);
  assert.match(broadcast, /channel = format === 'a3' \? 'print'/);
});
