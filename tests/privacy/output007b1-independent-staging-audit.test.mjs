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
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.output_request_publication[\s\S]*p_names text\[\]/);
  assert.match(migration, /datenschutz_pruefe_ausgabe\(p_names,p_channel,p_requires_photo,p_source_type,p_source_ids\[1\]\)/);
  assert.doesNotMatch(migration, /output_request_publication[\s\S]*SELECT[\s\S]*(?:participants|athleten_profile|participant)/);
});

test("FINDING-2: publication triggers do not recheck facts or the current privacy-list hash", () => {
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.output_007b1_authorized_result_publication/);
  const resultTrigger = migration.slice(
    migration.indexOf("CREATE OR REPLACE FUNCTION public.output_007b1_authorized_result_publication"),
    migration.indexOf("DROP TRIGGER IF EXISTS output_007b1_authorized_result_publication")
  );
  assert.doesNotMatch(resultTrigger, /output_privacy_list_hash|output_publication_facts/);
  assert.match(resultTrigger, /a\.source_ids \? NEW\.id::text/);
});

test("FINDING-3: direct export paths have no central authorization or delivery-token call", () => {
  const exports = [
    "slzb-v3/features/output/podium-output.js",
    "slzb-v3/features/output/sports-story-output.js"
  ];
  for (const file of exports) {
    const source = fs.readFileSync(path.join(repo, file), "utf8");
    assert.doesNotMatch(source, /output_request_publication|output_issue_delivery_token|output_validate_delivery/);
  }
  assert.match(privacy, /datenschutz_pruefe_ausgabe/);
});

test("FINDING-4: staging proxy forwards storage paths outside its documented auth/REST allowlist", () => {
  const local = "http://127.0.0.1:4174";
  const gates = {
    url: APPROVED_STAGING_URL,
    ref: APPROVED_STAGING_REF,
    anonKey: "sb_publishable_abcdefghijklmnopqrst"
  };
  assert.equal(
    stagingProxyTarget(`${local}/__staging/storage/v1/object`, local, gates),
    `${APPROVED_STAGING_URL}/storage/v1/object`
  );
});

test("FINDING-5: automatic publication is disabled in the verified browser guard", () => {
  const broadcast = fs.readFileSync(
    path.join(repo, "slzb-v3/sports-broadcast.html"),
    "utf8"
  );
  assert.match(broadcast, /Broadcast-Manifeste sind bis zur serverseitigen Datenschutzprüfung deaktiviert/i);
});
