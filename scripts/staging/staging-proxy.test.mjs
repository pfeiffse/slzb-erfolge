import assert from "node:assert/strict";
import test from "node:test";
import { installStagingProxy, stagingProxyTarget } from "../../tests/e2e/staging-proxy.mjs";
import { APPROVED_STAGING_REF, APPROVED_STAGING_URL } from "./target.mjs";

const local = "http://127.0.0.1:4174";
const gates = {
  url: APPROVED_STAGING_URL,
  ref: APPROVED_STAGING_REF,
  anonKey: "sb_publishable_abcdefghijklmnopqrst"
};

function fakeContext() {
  return {
    async routeWebSocket(_pattern, handler) { this.websocket = handler; },
    async route(_pattern, handler) { this.handler = handler; }
  };
}

function fakeRoute(url, status = 200) {
  return {
    request: () => ({
      url: () => url,
      allHeaders: async () => ({
        host: "127.0.0.1:4174",
        origin: local,
        cookie: "local-cookie",
        authorization: "Bearer staging-token",
        apikey: gates.anonKey,
        "content-type": "application/json",
        accept: "application/json",
        prefer: "return=representation",
        range: "0-9",
        "x-client-info": "test-client/1",
        connection: "keep-alive, x-hop",
        "x-hop": "must-not-forward",
        upgrade: "websocket"
      })
    }),
    async abort() { this.aborted = true; },
    async continue() { this.continued = true; },
    async fetch(options) {
      this.fetchOptions = options;
      return {
        status: () => status,
        headers: () => ({
          "content-type": "application/json",
          "content-range": "0-0/1",
          connection: "x-hop",
          "x-hop": "must-not-forward",
          "set-cookie": "private=value"
        }),
        body: async () => Buffer.from('{"ok":true}')
      };
    },
    async fulfill(options) { this.fulfilled = options; }
  };
}

test("proxy accepts only staging auth and REST paths from the local origin", () => {
  assert.equal(
    stagingProxyTarget(`${local}/__staging/rest/v1/rpc/example?a=1`, local, gates),
    `${APPROVED_STAGING_URL}/rest/v1/rpc/example?a=1`
  );
  for (const url of [
    "https://example.com/__staging/rest/v1/rpc/example",
    `${local}/__staging/storage/v1/object`,
    `${local}/__staging/rest/v1%2frpc/example`,
    `${local}/__staging/rest/v1/../../auth/v2/test`
  ]) {
    assert.throws(() => stagingProxyTarget(url, local, gates));
  }
  assert.throws(() => stagingProxyTarget(
    `${local}/__staging/auth/v1/token`,
    local,
    { ...gates, url: "https://example.com" }
  ));
});

test("proxy injects local configuration, blocks other origins and forwards without cookies", async () => {
  const context = fakeContext();
  await installStagingProxy(context, local, gates);

  let closed = false;
  context.websocket({ close() { closed = true; } });
  assert.equal(closed, true);

  const external = fakeRoute("https://example.com/config.js");
  await context.handler(external);
  assert.equal(external.aborted, true);

  const config = fakeRoute(`${local}/slzb-v3/config.js?v=1`);
  await context.handler(config);
  assert.match(config.fulfilled.body, /127\.0\.0\.1:4174\/__staging/);
  assert.doesNotMatch(config.fulfilled.body, /supabase\.co/);

  const api = fakeRoute(`${local}/__staging/rest/v1/rpc/example`);
  await context.handler(api);
  assert.equal(api.fetchOptions.url, `${APPROVED_STAGING_URL}/rest/v1/rpc/example`);
  assert.equal(api.fetchOptions.maxRedirects, 0);
  assert.equal(api.fetchOptions.headers.authorization, "Bearer staging-token");
  assert.equal(api.fetchOptions.headers.cookie, "");
  assert.equal(api.fetchOptions.headers.origin, undefined);
  for (const [name, value] of Object.entries({
    apikey: gates.anonKey,
    "content-type": "application/json",
    accept: "application/json",
    prefer: "return=representation",
    range: "0-9",
    "x-client-info": "test-client/1"
  })) assert.equal(api.fetchOptions.headers[name], value);
  for (const name of ["connection", "x-hop", "upgrade"]) {
    assert.equal(api.fetchOptions.headers[name], undefined);
  }
  assert.equal(api.fulfilled.headers["set-cookie"], undefined);
  assert.equal(api.fulfilled.headers.connection, undefined);
  assert.equal(api.fulfilled.headers["x-hop"], undefined);
  assert.equal(api.fulfilled.headers["content-range"], "0-0/1");
  assert.equal(api.fulfilled.status, 200);
  assert.equal(api.fulfilled.body.toString(), '{"ok":true}');

  const auth = fakeRoute(`${local}/__staging/auth/v1/token`);
  await context.handler(auth);
  assert.equal(auth.fetchOptions.headers.authorization, "Bearer staging-token");
  assert.equal(auth.fetchOptions.headers.apikey, gates.anonKey);

  const denied = fakeRoute(`${local}/__staging/rest/v1/rpc/example`, 401);
  await context.handler(denied);
  assert.equal(denied.fulfilled.status, 401);
  assert.equal(denied.fulfilled.body.toString(), '{"ok":true}');

  const redirect = fakeRoute(`${local}/__staging/auth/v1/token`, 302);
  await assert.rejects(() => context.handler(redirect), /refused an upstream redirect/);
  assert.equal(redirect.fulfilled, undefined);

  const failed = fakeRoute(`${local}/__staging/rest/v1/rpc/example`);
  failed.fetch = async () => { throw new Error("secret upstream detail"); };
  await assert.rejects(() => context.handler(failed), {
    message: "Staging proxy upstream request failed."
  });
});

test("proxy refuses unsafe configuration before installing routes", async () => {
  await assert.rejects(() => installStagingProxy(
    fakeContext(), "https://example.com", gates
  ));
  await assert.rejects(() => installStagingProxy(
    fakeContext(), local, { ...gates, anonKey: "sb_secret_abcdefghijklmnopqrst" }
  ));
});
