#!/usr/bin/env node

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const completedStatuses = new Set(["completed", "done"]);

export class TaskGraphError extends Error {
  constructor(errors) {
    super(errors.join("\n"));
    this.name = "TaskGraphError";
    this.errors = errors;
  }
}

export function readEpic(epicPath) {
  let epic;
  try {
    epic = JSON.parse(fs.readFileSync(epicPath, "utf8"));
  } catch (error) {
    throw new TaskGraphError([
      `Cannot read epic JSON at ${epicPath}: ${error.message}`
    ]);
  }

  if (!epic || typeof epic !== "object" || Array.isArray(epic)) {
    throw new TaskGraphError(["Epic must be a JSON object."]);
  }
  if (!Array.isArray(epic.tasks)) {
    throw new TaskGraphError(["Epic must define a tasks array."]);
  }
  return epic;
}

export function analyzeTaskGraph(epic, completedIds = []) {
  if (!epic || typeof epic !== "object" || !Array.isArray(epic.tasks)) {
    throw new TaskGraphError(["Epic must define a tasks array."]);
  }
  if (
    !Array.isArray(completedIds) ||
    completedIds.some(id => typeof id !== "string" || id.trim() === "")
  ) {
    throw new TaskGraphError(["Completed task IDs must be a list of non-empty strings."]);
  }

  const errors = [];
  const tasksById = new Map();
  for (const [index, task] of epic.tasks.entries()) {
    if (!task || typeof task !== "object" || Array.isArray(task)) {
      errors.push(`Task at index ${index} must be an object.`);
      continue;
    }
    if (typeof task.id !== "string" || task.id.trim() === "") {
      errors.push(`Task at index ${index} must have a non-empty string id.`);
      continue;
    }
    if (tasksById.has(task.id)) {
      errors.push(`Duplicate task id: ${task.id}`);
      continue;
    }
    if (
      !Array.isArray(task.dependsOn) ||
      task.dependsOn.some(id => typeof id !== "string" || id.trim() === "") ||
      new Set(task.dependsOn).size !== task.dependsOn.length
    ) {
      errors.push(`Task ${task.id} has an invalid or duplicate dependsOn list.`);
      continue;
    }
    tasksById.set(task.id, { ...task });
  }

  const completed = new Set(completedIds);
  for (const task of tasksById.values()) {
    if (completedStatuses.has(String(task.status ?? "").toLowerCase())) {
      completed.add(task.id);
    }
    for (const dependencyId of task.dependsOn) {
      if (!tasksById.has(dependencyId)) {
        errors.push(
          `Task ${task.id} depends on missing task ${dependencyId}.`
        );
      }
    }
  }
  for (const id of completed) {
    if (!tasksById.has(id)) {
      errors.push(`Completed task does not exist in epic: ${id}`);
    }
  }
  if (errors.length > 0) {
    throw new TaskGraphError(errors);
  }

  const cycle = findCycle(tasksById);
  if (cycle) {
    throw new TaskGraphError([`Dependency cycle detected: ${cycle.join(" -> ")}`]);
  }

  const completedList = [...completed].sort();
  const executable = [...tasksById.values()]
    .filter(task =>
      !completed.has(task.id) &&
      task.dependsOn.every(dependencyId => completed.has(dependencyId))
    )
    .map(task => task.id)
    .sort();
  const blocked = [...tasksById.values()]
    .filter(task => !completed.has(task.id) && !executable.includes(task.id))
    .map(task => ({
      id: task.id,
      waitingOn: task.dependsOn.filter(id => !completed.has(id)).sort()
    }))
    .sort((left, right) => left.id.localeCompare(right.id));

  return {
    epicId: epic.id ?? null,
    completed: completedList,
    executable,
    parallelizable: executable,
    blocked
  };
}

function findCycle(tasksById) {
  const visited = new Set();
  const active = new Set();
  const stack = [];

  function visit(id) {
    if (active.has(id)) {
      const start = stack.indexOf(id);
      return [...stack.slice(start), id];
    }
    if (visited.has(id)) return null;

    active.add(id);
    stack.push(id);
    for (const dependencyId of tasksById.get(id).dependsOn) {
      const cycle = visit(dependencyId);
      if (cycle) return cycle;
    }
    stack.pop();
    active.delete(id);
    visited.add(id);
    return null;
  }

  for (const id of tasksById.keys()) {
    const cycle = visit(id);
    if (cycle) return cycle;
  }
  return null;
}

function usage() {
  console.log(
    "Usage: node scripts/agent/task-graph.mjs <epic.json> " +
    "[--completed ID[,ID...]] [--json]"
  );
}

function runCli(args) {
  if (args.length === 0 || args.includes("--help")) {
    usage();
    return args.includes("--help") ? 0 : 1;
  }

  const epicPath = path.resolve(args[0]);
  const completedIds = [];
  let jsonOutput = false;
  for (let index = 1; index < args.length; index += 1) {
    if (args[index] === "--json") {
      jsonOutput = true;
    } else if (args[index] === "--completed") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) {
        throw new TaskGraphError(["--completed requires a task ID list."]);
      }
      completedIds.push(...value.split(",").filter(Boolean));
      index += 1;
    } else {
      throw new TaskGraphError([`Unknown option: ${args[index]}`]);
    }
  }

  const result = analyzeTaskGraph(readEpic(epicPath), completedIds);
  if (jsonOutput) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(`Epic: ${result.epicId ?? "(without id)"}`);
    console.log(`Completed: ${result.completed.join(", ") || "(none)"}`);
    console.log(`Executable / parallelizable: ${result.parallelizable.join(", ") || "(none)"}`);
    if (result.blocked.length > 0) {
      console.log("Waiting:");
      for (const task of result.blocked) {
        console.log(`  ${task.id} <- ${task.waitingOn.join(", ")}`);
      }
    }
  }
  return 0;
}

const thisFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === thisFile) {
  try {
    process.exitCode = runCli(process.argv.slice(2));
  } catch (error) {
    console.error(`[ERROR] ${error.message}`);
    process.exitCode = 1;
  }
}
