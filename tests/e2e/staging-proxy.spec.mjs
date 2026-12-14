import { expect, test } from "@playwright/test";
import http from "node:http";
import { installStagingProxy } from "./staging-proxy.mjs";
import { APPROVED_STAGING_REF, APPROVED_STAGING_URL } from "../../scripts/staging/target.mjs";
import { requireStagingGates } from "./staging-helpers.mjs";

test("local browser uses the isolated staging proxy without service workers", async ({ page }) => {
  const local = "http://127.0.0.1:4174";
  await installStagingProxy(page.context(), local, {
    url: APPROVED_STAGING_URL,
    ref: APPROVED_STAGING_REF,
    anonKey: "sb_publishable_abcdefghijklmnopqrst"
  });
  await page.goto("/slzb-v3/");
  await expect(page.locator("#login-email")).toBeVisible();
  const urls = await page.evaluate(() => ({
    auth: String(Backend.client.authUrl),
    rest: String(Backend.client.rest.url),
    config: window.SLZB_CONFIG.supabaseUrl
  }));
  expect(urls.config).toBe(`${local}/__staging`);
  expect(urls.auth).toBe(`${local}/__staging/auth/v1`);
  expect(urls.rest).toBe(`${local}/__staging/rest/v1`);
  expect(page.context().serviceWorkers()).toHaveLength(0);
  expect(await page.evaluate(async () => {
    try {
      await fetch("https://example.com/");
      return "allowed";
    } catch {
      return "blocked";
    }
  })).toBe("blocked");
});

test("proxy preserves request headers and responses through Playwright transport", async ({ page }) => {
  const received = [];
  const server = http.createServer((request, response) => {
    const chunks = [];
    request.on("data", chunk => chunks.push(chunk));
    request.on("end", () => {
      received.push({
        url: request.url,
        headers: request.headers,
        body: Buffer.concat(chunks).toString()
      });
      response.writeHead(201, {
        "content-type": "application/json",
        "content-range": "0-0/1",
        connection: "x-hop",
        "x-hop": "discard"
      });
      response.end('{"ok":true}');
    });
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  try {
    const local = "http://127.0.0.1:4174";
    const upstream = `http://127.0.0.1:${server.address().port}`;
    const context = page.context();
    const adapter = {
      routeWebSocket: (...args) => context.routeWebSocket(...args),
      route: (pattern, handler) => context.route(pattern, route => handler({
        request: () => route.request(),
        abort: () => route.abort(),
        continue: () => route.continue(),
        fulfill: options => route.fulfill(options),
        fetch: options => {
          const target = new URL(options.url);
          if (target.origin !== APPROVED_STAGING_URL) {
            throw new Error("Unexpected proxy target");
          }
          return route.fetch({
            ...options,
            url: `${upstream}${target.pathname}${target.search}`
          });
        }
      }))
    };
    await installStagingProxy(adapter, local, {
      url: APPROVED_STAGING_URL,
      ref: APPROVED_STAGING_REF,
      anonKey: "sb_publishable_abcdefghijklmnopqrst"
    });
    await page.goto("/slzb-v3/");
    const results = await page.evaluate(async () => {
      const responses = [];
      for (const path of ["/rest/v1/rpc/example", "/auth/v1/token"]) {
        const response = await fetch(`/__staging${path}?test=1`, {
          method: "POST",
          headers: {
            authorization: "Bearer synthetic-test-token",
            apikey: "synthetic-public-key",
            "content-type": "application/json",
            accept: "application/json",
            prefer: "return=representation",
            range: "0-9",
            "x-client-info": "synthetic-client"
          },
          body: '{"test":true}'
        });
        responses.push({
          status: response.status,
          body: await response.text(),
          contentRange: response.headers.get("content-range"),
          hop: response.headers.get("x-hop")
        });
      }
      return responses;
    });
    expect(results).toEqual(Array(2).fill({
      status: 201, body: '{"ok":true}', contentRange: "0-0/1", hop: null
    }));
    expect(received.map(request => request.url)).toEqual([
      "/rest/v1/rpc/example?test=1", "/auth/v1/token?test=1"
    ]);
    for (const request of received) {
      expect(request.body).toBe('{"test":true}');
      expect(request.headers).toMatchObject({
        authorization: "Bearer synthetic-test-token",
        apikey: "synthetic-public-key",
        "content-type": "application/json",
        accept: "application/json",
        prefer: "return=representation",
        range: "0-9",
        "x-client-info": "synthetic-client"
      });
      expect(request.headers.cookie || "").toBe("");
    }
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test("trainer session reaches a protected read-only RPC through the proxy", async ({ page }) => {
  const gates = requireStagingGates();
  await installStagingProxy(page.context(), "http://127.0.0.1:4174", gates);
  await page.goto("/slzb-v3/");
  await expect(page.locator("#login-email")).toBeVisible();
  await page.evaluate(({ email, password }) => {
    document.querySelector("#login-email").value = email;
    document.querySelector("#login-passwort").value = password;
  }, { email: gates.email, password: gates.password });
  await page.locator("#login-btn").click();
  await expect(page.locator("#app")).toBeVisible();
  await expect.poll(() => page.evaluate(() => Auth.rolle())).toBe("trainer");

  const result = await page.evaluate(async () => {
    const { data: { session } } = await Backend.client.auth.getSession();
    const authenticated = await Backend.client.rpc(
      "result_import_profile_identity_metadata",
      { p_profile_ids: [] }
    );
    const anonymous = await fetch(
      "/__staging/rest/v1/rpc/result_import_profile_identity_metadata",
      {
        method: "POST",
        headers: {
          apikey: window.SLZB_CONFIG.supabaseAnonKey,
          authorization: `Bearer ${window.SLZB_CONFIG.supabaseAnonKey}`,
          "content-type": "application/json"
        },
        body: JSON.stringify({ p_profile_ids: [] })
      }
    );
    return {
      sessionPresent: !!session,
      accessTokenPresent: typeof session?.access_token === "string" && session.access_token.length > 0,
      authenticatedStatus: authenticated.status,
      authenticatedSuccess: !authenticated.error && Array.isArray(authenticated.data?.profiles),
      loginRequired: (authenticated.error?.message || "").includes("Anmeldung erforderlich."),
      anonymousStatus: anonymous.status
    };
  });
  expect(result.sessionPresent).toBe(true);
  expect(result.accessTokenPresent).toBe(true);
  expect(result.authenticatedStatus).toBe(200);
  expect(result.authenticatedSuccess).toBe(true);
  expect(result.loginRequired).toBe(false);
  expect([401, 403]).toContain(result.anonymousStatus);
});
