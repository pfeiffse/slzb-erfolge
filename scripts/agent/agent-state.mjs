import fs from "node:fs";
import path from "node:path";

const [command, taskId, ...values] =
  process.argv.slice(2);

if (!command || !taskId) {
  console.error(
    "Usage: node scripts/agent/agent-state.mjs " +
    "<init|show|status|cycle|update> TASK-ID [value]"
  );
  process.exit(1);
}

const value = values[0];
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

  state.epicId ??= null;
  state.epicStatus ??= "pending";
  state.taskStatus ??= state.status ?? "PLANNED";
  state.branch ??= null;
  state.lastCheckpoint ??= null;
  state.updatedAt =
    new Date().toISOString();
  state.schemaVersion = 2.1;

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
    schemaVersion: 2.1,
    task: taskId,
    status: "PLANNED",
    taskStatus: "PLANNED",
    epicId: null,
    epicStatus: "pending",
    branch: null,
    lastCheckpoint: null,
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
  state.taskStatus =
    value;

  writeState(state);

  console.log(
    `[OK] ${taskId}: ${value}`
  );

  process.exit(0);
}

if (command === "update") {
  if (!value) {
    throw new Error(
      "JSON-Objekt mit Run-State-Feldern fehlt."
    );
  }

  const updates =
    JSON.parse(value);

  if (
    !updates ||
    typeof updates !== "object" ||
    Array.isArray(updates)
  ) {
    throw new Error(
      "Update muss ein JSON-Objekt sein."
    );
  }

  const allowedFields = new Set([
    "epicId",
    "epicStatus",
    "taskStatus",
    "status",
    "branch",
    "lastCheckpoint",
    "implementation",
    "review",
    "tests",
    "remotePublished",
    "humanReview"
  ]);
  const unknownFields =
    Object.keys(updates)
      .filter(field => !allowedFields.has(field));

  if (unknownFields.length > 0) {
    throw new Error(
      `Unbekannte Felder: ${unknownFields.join(", ")}`
    );
  }

  for (const field of ["epicId", "branch", "lastCheckpoint"]) {
    if (
      field in updates &&
      updates[field] !== null &&
      typeof updates[field] !== "string"
    ) {
      throw new Error(`${field} muss Text oder null sein.`);
    }
  }
  for (const field of ["epicStatus", "taskStatus", "status", "implementation", "humanReview"]) {
    if (field in updates && typeof updates[field] !== "string") {
      throw new Error(`${field} muss Text sein.`);
    }
  }
  if (
    "remotePublished" in updates &&
    typeof updates.remotePublished !== "boolean"
  ) {
    throw new Error("remotePublished muss true oder false sein.");
  }

  const state =
    readState();

  Object.assign(state, updates);
  if ("taskStatus" in updates) {
    state.status = updates.taskStatus;
  } else if ("status" in updates) {
    state.taskStatus = updates.status;
  }

  writeState(state);

  console.log(
    `[OK] ${taskId}: Run-State aktualisiert (${Object.keys(updates).join(", ")})`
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
    state.taskStatus =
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
