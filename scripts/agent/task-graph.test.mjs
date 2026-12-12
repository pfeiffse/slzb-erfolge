import assert from "node:assert/strict";
import test from "node:test";
import { analyzeTaskGraph, TaskGraphError } from "./task-graph.mjs";

test("returns all currently executable tasks as one parallel group", () => {
  const graph = analyzeTaskGraph({
    id: "parallel-example",
    tasks: [
      { id: "a", dependsOn: [] },
      { id: "b", dependsOn: [] },
      { id: "c", dependsOn: ["a"] }
    ]
  });

  assert.deepEqual(graph.executable, ["a", "b"]);
  assert.deepEqual(graph.parallelizable, ["a", "b"]);
  assert.deepEqual(graph.blocked, [{ id: "c", waitingOn: ["a"] }]);
});

test("unblocks dependent tasks when completion is supplied or stored", () => {
  const graph = analyzeTaskGraph({
    tasks: [
      { id: "a", dependsOn: [], status: "done" },
      { id: "b", dependsOn: ["a"] },
      { id: "c", dependsOn: ["b"] }
    ]
  });

  assert.deepEqual(graph.completed, ["a"]);
  assert.deepEqual(graph.executable, ["b"]);
  assert.deepEqual(
    analyzeTaskGraph(
      { tasks: [{ id: "a", dependsOn: [] }, { id: "b", dependsOn: ["a"] }] },
      ["a"]
    ).executable,
    ["b"]
  );
});

test("rejects missing dependency IDs", () => {
  assert.throws(
    () => analyzeTaskGraph({ tasks: [{ id: "a", dependsOn: ["missing"] }] }),
    error => error instanceof TaskGraphError && /missing task missing/.test(error.message)
  );
});

test("detects and reports dependency cycles", () => {
  assert.throws(
    () => analyzeTaskGraph({
      tasks: [
        { id: "a", dependsOn: ["c"] },
        { id: "b", dependsOn: ["a"] },
        { id: "c", dependsOn: ["b"] }
      ]
    }),
    error =>
      error instanceof TaskGraphError &&
      /Dependency cycle detected:/.test(error.message) &&
      /a.*c.*b.*a/.test(error.message)
  );
});

test("rejects duplicate task IDs", () => {
  assert.throws(
    () => analyzeTaskGraph({
      tasks: [{ id: "a", dependsOn: [] }, { id: "a", dependsOn: [] }]
    }),
    error => error instanceof TaskGraphError && /Duplicate task id/.test(error.message)
  );
});

test("rejects malformed dependencies and unknown completed IDs", () => {
  assert.throws(
    () => analyzeTaskGraph({ tasks: [{ id: "a" }] }),
    error => error instanceof TaskGraphError && /invalid or duplicate dependsOn list/.test(error.message)
  );
  assert.throws(
    () => analyzeTaskGraph({ tasks: [{ id: "a", dependsOn: "b" }] }),
    /invalid or duplicate dependsOn list/
  );
  assert.throws(
    () => analyzeTaskGraph({ tasks: [{ id: "a", dependsOn: ["a", "a"] }] }),
    /invalid or duplicate dependsOn list/
  );
  assert.throws(
    () => analyzeTaskGraph({ tasks: [{ id: "a" }] }, ["missing"]),
    /Completed task does not exist/
  );
  assert.throws(
    () => analyzeTaskGraph({ tasks: [] }, "not-a-list"),
    /Completed task IDs must be a list/
  );
});
