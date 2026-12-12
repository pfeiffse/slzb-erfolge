import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const indexPath =
  path.join(root, "slzb-v3", "index.html");

if (!fs.existsSync(indexPath)) {
  console.error("[FAIL] slzb-v3/index.html fehlt.");
  process.exit(1);
}

const html =
  fs.readFileSync(indexPath, "utf8");

const resources = [];

const scriptRegex =
  /<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi;

const linkRegex =
  /<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi;

for (
  const match of html.matchAll(scriptRegex)
) {
  resources.push({
    type: "SCRIPT",
    value: match[1]
  });
}

for (
  const match of html.matchAll(linkRegex)
) {
  const tag = match[0];

  if (
    /\brel=["'][^"']*(stylesheet|icon|manifest)[^"']*["']/i
      .test(tag)
  ) {
    resources.push({
      type: "LINK",
      value: match[1]
    });
  }
}

const local =
  resources
    .map(item => ({
      ...item,
      clean:
        item.value
          .split("?")[0]
          .split("#")[0]
    }))
    .filter(item =>
      item.clean &&
      !/^(https?:)?\/\//i.test(item.clean) &&
      !item.clean.startsWith("data:")
    );

let failures = 0;

console.log("");
console.log("SLZB-v3 Smoke-Test V2");
console.log("=====================");
console.log("");

for (const item of local) {

  const filePath =
    path.resolve(
      path.dirname(indexPath),
      item.clean
    );

  if (fs.existsSync(filePath)) {

    console.log(
      `[OK] ${item.type} : ${item.clean}`
    );

  } else {

    failures++;

    console.error(
      `[FAIL] ${item.type} : ${item.clean}`
    );
  }
}

console.log("");

if (failures > 0) {
  console.error(
    `${failures} lokale Ressourcen fehlen.`
  );
  process.exit(1);
}

console.log(
  "Alle referenzierten lokalen Ressourcen vorhanden."
);

console.log("");
console.log(
  `Geprueft: ${local.length} Ressourcen`
);
