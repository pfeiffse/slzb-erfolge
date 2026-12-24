import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);
const appRoot = path.join(root, "slzb-v3");
const productionBasePath = "/slzb-erfolge/slzb-v3";
const port = Number(process.env.PORT ?? 4173);
const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".woff2", "font/woff2"]
]);

const server = http.createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400).end("Bad request");
    return;
  }

  const isProductionAppPath =
    pathname === productionBasePath ||
    pathname.startsWith(`${productionBasePath}/`);
  const requestedPath = pathname === "/"
    ? path.join(root, "index.html")
    : isProductionAppPath
      ? path.resolve(appRoot, `.${pathname.slice(productionBasePath.length)}`)
      : path.resolve(root, `.${pathname}`);
  const isPublicPage = requestedPath === path.join(root, "index.html");
  const isBlankE2eFixture =
    requestedPath === path.join(root, "tests/e2e/blank.html");
  const isAppAsset =
    requestedPath === appRoot ||
    requestedPath.startsWith(`${appRoot}${path.sep}`);
  if (!isPublicPage && !isBlankE2eFixture && !isAppAsset) {
    response.writeHead(404).end("Not found");
    return;
  }

  const filePath = isAppAsset && fs.existsSync(requestedPath) &&
    fs.statSync(requestedPath).isDirectory()
    ? path.join(requestedPath, "index.html")
    : requestedPath;

  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    response.writeHead(404).end("Not found");
    return;
  }

  response.writeHead(200, {
    "Content-Type": contentTypes.get(path.extname(filePath)) ?? "application/octet-stream",
    "X-Content-Type-Options": "nosniff"
  });
  if (request.method === "HEAD") {
    response.end();
    return;
  }
  fs.createReadStream(filePath).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  const address = server.address();
  console.log(`E2E server listening on http://127.0.0.1:${address.port}`);
});
