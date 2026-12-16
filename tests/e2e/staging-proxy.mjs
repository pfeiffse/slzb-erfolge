import { assertStagingTarget } from "../../scripts/staging/target.mjs";
import { assertSupabasePublicKey } from "../../scripts/staging/public-key.mjs";

const prefix = "/__staging";
const hopByHopHeaders = [
  "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
  "proxy-connection", "te", "trailer", "transfer-encoding", "upgrade"
];
const excludedRequestHeaders = new Set([
  ...hopByHopHeaders, "host", "origin", "referer", "cookie", "content-length"
]);
const excludedResponseHeaders = new Set([
  ...hopByHopHeaders, "content-length", "content-encoding", "set-cookie"
]);

function forwardHeaders(headers, excluded) {
  const connectionHeaders = Object.entries(headers)
    .filter(([name]) => name.toLowerCase() === "connection")
    .flatMap(([, value]) => value.split(",").map(name => name.trim().toLowerCase()));
  return Object.fromEntries(
    Object.entries(headers).filter(([name]) =>
      !excluded.has(name.toLowerCase()) &&
      !connectionHeaders.includes(name.toLowerCase())
    )
  );
}

export function stagingProxyTarget(requestUrl, localOrigin, gates) {
  const { url } = assertStagingTarget(gates.url, gates.ref);
  const request = new URL(requestUrl);
  if (
    request.origin !== localOrigin ||
    !/^\/__staging\/(?:auth|rest|storage)\/v1(?:\/|$)/.test(request.pathname) ||
    /%2f|%5c/i.test(request.pathname)
  ) {
    throw new Error("Request is outside the permitted staging proxy paths.");
  }
  return `${url}${request.pathname.slice(prefix.length)}${request.search}`;
}

export async function installStagingProxy(context, localOrigin, gates) {
  assertStagingTarget(gates.url, gates.ref);
  assertSupabasePublicKey(gates.anonKey);
  const local = new URL(localOrigin);
  if (local.protocol !== "http:" || local.hostname !== "127.0.0.1") {
    throw new Error("Staging browser server must use loopback HTTP.");
  }

  await context.routeWebSocket("**/*", socket => socket.close());
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin !== local.origin) {
      await route.abort();
      return;
    }

    if (url.pathname === "/slzb-v3/config.js") {
      await route.fulfill({
        status: 200,
        contentType: "text/javascript; charset=utf-8",
        body: "window.SLZB_CONFIG = " + JSON.stringify({
          supabaseUrl: `${local.origin}${prefix}`,
          supabaseAnonKey: gates.anonKey,
          appName: "SLZB-Erfolge staging E2E",
          version: "3.0"
        }) + ";"
      });
      return;
    }

    if (!url.pathname.startsWith(`${prefix}/`)) {
      await route.continue();
      return;
    }

    let target;
    try {
      target = stagingProxyTarget(request.url(), local.origin, gates);
    } catch {
      await route.abort();
      return;
    }

    const headers = forwardHeaders(await request.allHeaders(), excludedRequestHeaders);
    // Prevent route.fetch from adding cookies from the browser context.
    headers.cookie = "";
    let response;
    try {
      response = await route.fetch({ url: target, headers, maxRedirects: 0 });
    } catch {
      throw new Error("Staging proxy upstream request failed.");
    }
    if (response.status() >= 300 && response.status() < 400) {
      throw new Error("Staging proxy refused an upstream redirect.");
    }
    const responseHeaders = forwardHeaders(response.headers(), excludedResponseHeaders);
    await route.fulfill({
      status: response.status(),
      headers: responseHeaders,
      body: await response.body()
    });
  });
}
