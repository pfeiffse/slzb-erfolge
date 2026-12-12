import fs from "node:fs";
import path from "node:path";

const [command, taskId, value] =
  process.argv.slice(2);

if (!command || !taskId) {
  console.error(
    "Usage: node scripts/agent/agent-state.mjs " +
    "<init|show|status|cycle> TASK-ID [value]"
  );
  process.exit(1);
}

const runDir =
  path.join(
    ".agent",
    "runs",
    taskId
  );

const statePath =
  path.join(
    runDir,
    "state.json"
  );

function readState() {
  if (!fs.existsSync(statePath)) {
    throw new Error(
      `Kein Run-State für ${taskId}.`
    );
  }

  return JSON.parse(
    fs.readFileSync(
      statePath,
      "utf8"
    )
  );
}

function writeState(state) {
  fs.mkdirSync(
    runDir,
    {
      recursive: true
    }
  );

  state.updatedAt =
    new Date().toISOString();

  fs.writeFileSync(
    statePath,
    JSON.stringify(
      state,
      null,
      2
    ) + "\n",
    "utf8"
  );
}

if (command === "init") {
  if (fs.existsSync(statePath)) {
    console.error(
      `Run-State ${taskId} existiert bereits.`
    );
    process.exit(1);
  }

  const now =
    new Date().toISOString();

  writeState({
    schemaVersion: 2,
    task: taskId,
    status: "PLANNED",
    branch: null,
    repairCycle: 0,
    maxRepairCycles: 2,
    implementation: "pending",
    review: "pending",
    tests: "pending",
    remotePublished: false,
    humanReview: "pending",
    createdAt: now
  });

  console.log(
    `[OK] ${taskId} initialisiert.`
  );

  process.exit(0);
}

if (command === "show") {
  console.log(
    JSON.stringify(
      readState(),
      null,
      2
    )
  );

  process.exit(0);
}

if (command === "status") {
  if (!value) {
    throw new Error(
      "Statuswert fehlt."
    );
  }

  const state =
    readState();

  state.status =
    value;

  writeState(state);

  console.log(
    `[OK] ${taskId}: ${value}`
  );

  process.exit(0);
}

if (command === "cycle") {
  const state =
    readState();

  state.repairCycle++;

  if (
    state.repairCycle >
    state.maxRepairCycles
  ) {
    state.status =
      "BLOCKED";

    writeState(state);

    console.error(
      "[BLOCKED] Maximale Reparaturzyklen erreicht."
    );

    process.exit(2);
  }

  writeState(state);

  console.log(
    `[OK] Reparaturzyklus ${state.repairCycle}`
  );

  process.exit(0);
}

console.error(
  "Unbekannter Befehl: " +
  command
);

process.exit(1);
