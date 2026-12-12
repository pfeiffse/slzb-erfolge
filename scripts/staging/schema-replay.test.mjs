import assert from "node:assert/strict";
import test from "node:test";
import { inspectReplaySources } from "./schema-replay.mjs";

test("replay sources preserve both achievement sequences and their distinct use", () => {
  const result = inspectReplaySources();
  assert.deepEqual(result.missingFiles, []);
  assert.equal(result.sequenceSemanticsPreserved, true);
  assert.deepEqual(result.sequenceChecks, {
    achievementNoSequence: true,
    erfolgSequence: true,
    achievementDefault: true,
    achievementDefaultOverrideAbsent: true,
    nextAchievementNoUsesErfolgSequence: true
  });
});

test("replay check reports missing workspace schema instead of fabricating it", () => {
  const result = inspectReplaySources();
  assert.ok(result.missingRelations.includes("competition_entries"));
  assert.ok(result.missingRelations.includes("competition_results"));
  assert.equal(result.ready, false);
});
