import {
  execFileSync
} from "node:child_process";

import fs from "node:fs";


function run(
  command,
  args = []
) {
  console.log("");
  console.log(
    "$ " +
    [command, ...args].join(" ")
  );

  execFileSync(
    command,
    args,
    {
      stdio: "inherit"
    }
  );
}


function output(
  command,
  args = []
) {
  return execFileSync(
    command,
    args,
    {
      encoding: "utf8"
    }
  ).trim();
}


console.log("");
console.log("SLZB Agent Verify V2.1");
console.log("====================");


console.log("");
console.log("[1/5] Git-Status");

run(
  "git",
  ["status", "--short"]
);


console.log("");
console.log("[2/5] JavaScript-Syntax");

const changedFiles =
  new Set();

for (const args of [
  ["diff", "--name-only", "HEAD"],
  ["diff", "--cached", "--name-only"],
  ["ls-files", "--others", "--exclude-standard"]
]) {

  const text =
    output(
      "git",
      args
    );

  for (
    const file of text.split(/\r?\n/)
  ) {

    if (
      file &&
      /\.(?:js|mjs)$/i.test(file)
    ) {
      changedFiles.add(file);
    }
  }
}


if (
  changedFiles.size === 0
) {
  console.log(
    "Keine geänderten JS/MJS-Dateien."
  );
}


for (
  const file of changedFiles
) {

  if (
    !fs.existsSync(file)
  ) {
    continue;
  }

  console.log(
    "CHECK " + file
  );

  run(
    process.execPath,
    [
      "--check",
      file
    ]
  );
}


console.log("");
console.log("[3/5] Git Diff Check");

run(
  "git",
  [
    "diff",
    "--check"
  ]
);


console.log("");
console.log("[4/5] Agent- und Workspace-Selftests");

run(
  process.execPath,
  [
    "--test",
    "scripts/agent/task-graph.test.mjs",
    "scripts/dev/start-management-safety.test.mjs",
    "scripts/dev/prod003-release-blockers.test.mjs",
    "scripts/dev/workspace-storage.test.mjs",
    "scripts/dev/workspace-dashboard.test.mjs",
    "scripts/staging/target.test.mjs",
    "scripts/staging/public-key.test.mjs",
    "scripts/staging/schema-replay.test.mjs",
    "scripts/staging/fixtures.test.mjs"
  ]
);


console.log("");
console.log("[5/5] Smoke-Test");

run(
  process.execPath,
  [
    "scripts/audit/smoke-test.mjs"
  ]
);


console.log("");
console.log("==============================");
console.log("ALLE PFLICHTPRUEFUNGEN BESTANDEN");
console.log("==============================");
