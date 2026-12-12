import assert from "node:assert/strict";
import test from "node:test";
import { assertSupabasePublicKey } from "./public-key.mjs";

function jwtWithRole(role) {
  const encode = value =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return [
    encode({ alg: "HS256", typ: "JWT" }),
    encode({ role }),
    Buffer.from("synthetic-signature").toString("base64url")
  ].join(".");
}

test("accepts only legacy JWTs whose parsed payload role is anon", () => {
  assert.equal(assertSupabasePublicKey(jwtWithRole("anon")), "legacy-anon");
});

test("accepts the current Supabase publishable key format", () => {
  assert.equal(
    assertSupabasePublicKey(
      "sb_publishable_0123456789abcdefghij"
    ),
    "publishable"
  );
});

test("rejects privileged, malformed, missing-role, and unrecognized keys", () => {
  for (const key of [
    jwtWithRole("service_role"),
    jwtWithRole("trainer"),
    jwtWithRole(undefined),
    "not-a-jwt",
    "a.b.c",
    [
      Buffer.from("{}").toString("base64url"),
      Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url"),
      Buffer.from("signature").toString("base64url")
    ].join("."),
    "eyJhbGciOiJIUzI1NiJ9.@@@.signature",
    "sb_publishable_short",
    "sb_secret_0123456789abcdefghij",
    "opaque-unrecognized-public-key"
  ]) {
    assert.throws(() => assertSupabasePublicKey(key));
  }
});
