import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import { stagingProxyTarget } from "../e2e/staging-proxy.mjs";
import { APPROVED_STAGING_REF, APPROVED_STAGING_URL } from "../../scripts/staging/target.mjs";

const repo = path.resolve(import.meta.dirname, "../..");
const migration = fs.readFileSync(
  path.join(repo, "supabase/migrations/20261226070000_output007b1_architecture_completion.sql"),
  "utf8"
);
const privacy = fs.readFileSync(
  path.join(repo, "slzb-v3/features/privacy/privacy.js"),
  "utf8"
);

test("FINDING-1: publication RPC trusts caller-supplied names", () => {
  assert.match(migration, /output_resolve_source_identity/);
  assert.match(migration, /p_source_type,p_source_ids/);
  assert.doesNotMatch(migration, /v_dataset_hash\s*:=\s*'sha256-'[\s\S]*array_to_string\(p_names/);
});

test("FINDING-2: publication triggers recheck facts and the current privacy-list hash", () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.output_007b1_authorized_result_publication/);
  const resultTrigger = migration.slice(
    migration.indexOf("CREATE OR REPLACE FUNCTION public.output_007b1_authorized_result_publication"),
    migration.indexOf("DROP TRIGGER IF EXISTS output_007b1_authorized_result_publication")
  );
  assert.match(resultTrigger, /output_authorization_is_current/);
  assert.match(resultTrigger, /a\.source_ids \? NEW\.id::text/);
  assert.match(migration, /output_007b1_revoke_on_privacy_list_change/);
});

test("FINDING-3: direct export paths have no central authorization or delivery-token call", () => {
  const exports = [
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js"
  ];
  for (const file of exports) {
    const source = fs.readFileSync(path.join(repo, file), "utf8");
    assert.match(source, /datenschutzPrepareOutputDelivery/);
  }
  assert.match(privacy, /datenschutz_pruefe_ausgabe/);
  assert.match(privacy, /output_request_publication/);
  assert.match(privacy, /output_issue_delivery_token/);
  assert.match(privacy, /output_validate_delivery/);
});

test("FINDING-4: staging proxy rejects storage paths outside its documented auth/REST allowlist", () => {
  const local = "http://127.0.0.1:4174";
  const gates = {
    url: APPROVED_STAGING_URL,
    ref: APPROVED_STAGING_REF,
    anonKey: "sb_publishable_abcdefghijklmnopqrst"
  };
  assert.throws(() =>
    stagingProxyTarget(`${local}/__staging/storage/v1/object`, local, gates)
  );
});

test("FINDING-5: automatic publication is disabled in the verified browser guard", () => {
  const broadcast = fs.readFileSync(
    path.join(repo, "slzb-v3/sports-broadcast.html"),
    "utf8"
  );
  assert.match(broadcast, /Broadcast-Manifeste sind bis zur serverseitigen Datenschutzprüfung deaktiviert/i);
});
