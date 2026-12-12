import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";

const workspaceSource = fs.readFileSync(
  "slzb-v3/features/events/workspace.js",
  "utf8"
);

function loadWorkspace(storage) {
  const sandbox = { console: { warn() {} } };
  if (typeof storage === "function") {
    Object.defineProperty(sandbox, "localStorage", { get: storage });
  } else {
    sandbox.localStorage = storage;
  }
  sandbox.window = sandbox;
  const context = vm.createContext(sandbox);
  vm.runInContext(workspaceSource, context);
  return context;
}

test("workspace array reads safely handle empty, invalid, and valid storage", () => {
  const values = new Map();
  const workspace = loadWorkspace({
    getItem(key) {
      return values.get(key) ?? null;
    }
  });

  assert.equal(
    JSON.stringify(workspace.workspaceReadJsonArray("missing")),
    "[]"
  );
  values.set("invalid", "{");
  assert.equal(
    JSON.stringify(workspace.workspaceReadJsonArray("invalid")),
    "[]"
  );
  values.set("not-an-array", '{"event":"stored"}');
  assert.equal(
    JSON.stringify(workspace.workspaceReadJsonArray("not-an-array")),
    "[]"
  );

  const saved = [{ id: "event-1", veranstaltung: "Wettkampf" }];
  values.set("valid", JSON.stringify(saved));
  assert.equal(
    JSON.stringify(workspace.workspaceReadJsonArray("valid")),
    JSON.stringify(saved)
  );
});

test("workspace storage wrappers catch access, serialization, and quota failures", () => {
  const fallback = [{ id: "fallback" }];
  const blockedStorage = loadWorkspace({
    getItem() {
      throw new DOMException("blocked", "SecurityError");
    },
    setItem() {
      throw new DOMException("full", "QuotaExceededError");
    },
    removeItem() {
      throw new DOMException("blocked", "SecurityError");
    }
  });

  assert.equal(
    JSON.stringify(blockedStorage.workspaceReadJsonArray("events", fallback)),
    JSON.stringify(fallback)
  );
  assert.equal(
    blockedStorage.workspaceWriteLocalStorage("events", [{ id: "event-1" }]),
    false
  );
  assert.equal(
    blockedStorage.workspaceRemoveLocalStorage("events"),
    false
  );

  const inaccessibleStorage = loadWorkspace(() => {
    throw new DOMException("blocked", "SecurityError");
  });
  assert.equal(
    JSON.stringify(inaccessibleStorage.workspaceReadJsonArray("events", fallback)),
    JSON.stringify(fallback)
  );

  const cyclic = {};
  cyclic.self = cyclic;
  assert.equal(
    blockedStorage.workspaceWriteLocalStorage("events", cyclic),
    false
  );
});

test("workspace storage wrappers save and remove valid values", () => {
  const values = new Map();
  const workspace = loadWorkspace({
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    }
  });

  const saved = [{ id: "event-1", veranstaltung: "Wettkampf" }];
  assert.equal(workspace.workspaceWriteLocalStorage("events", saved), true);
  assert.equal(
    JSON.stringify(workspace.workspaceReadJsonArray("events")),
    JSON.stringify(saved)
  );
  assert.equal(workspace.workspaceRemoveLocalStorage("events"), true);
  assert.equal(
    JSON.stringify(workspace.workspaceReadJsonArray("events")),
    "[]"
  );
});
