import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);
const manifestPath = path.join(
  root,
  "supabase/staging/replay-manifest.json"
);
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

export function canonicalSqlSha256(source) {
  const canonicalSource = source.replace(/\r\n?/g, "\n");
  return createHash("sha256").update(canonicalSource).digest("hex");
}

export function inspectReplaySources({
  repositoryRoot = root,
  replayManifest = manifest
} = {}) {
  const migrationTexts = [];
  const migrationSources = new Map();
  const missingFiles = [];
  const missingEvidence = replayManifest.schemaEvidence.filter(evidence => {
    return !fs.existsSync(path.join(repositoryRoot, evidence));
  });

  for (const migration of replayManifest.migrations) {
    const filePath = path.join(repositoryRoot, migration);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(migration);
    } else {
      const source = fs.readFileSync(filePath, "utf8");
      migrationTexts.push(source);
      migrationSources.set(migration, source);
    }
  }

  const base = migrationTexts[0] || "";
  const allSources = migrationTexts.join("\n");
  const schemaMigration = migrationSources.get(
    replayManifest.workspaceE2e.schemaMigration
  );
  const schemaMigrationSha256 = schemaMigration
    ? canonicalSqlSha256(schemaMigration)
    : null;
  const schemaContractMatches =
    schemaMigrationSha256 === replayManifest.workspaceE2e.schemaMigrationSha256;
  const missingRelations = replayManifest.workspaceE2e.requiredRelations
    .filter(relation => {
      const escaped = relation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return !new RegExp(
        `CREATE TABLE(?:\\s+IF\\s+NOT\\s+EXISTS)?\\s+"public"\\."${escaped}"\\s*\\(`,
        "i"
      ).test(allSources);
    });

  const nextRoutines = [
    ...allSources.matchAll(
      /CREATE OR REPLACE FUNCTION "public"\."next_achievement_no"\(\)\s+RETURNS[\s\S]*?\bAS \$\$([\s\S]*?)\$\$;/gi
    )
  ];
  const nextRoutine =
    nextRoutines.at(-1)?.[1] || "";
  const achievementTable = base.match(
    /CREATE TABLE IF NOT EXISTS "public"\."achievements"\s*\([\s\S]*?\n\);/i
  )?.[0] || "";
  const sequenceChecks = {
    achievementNoSequence: /CREATE SEQUENCE IF NOT EXISTS "public"\."achievement_no_seq"/i.test(allSources),
    erfolgSequence: /CREATE SEQUENCE IF NOT EXISTS "public"\."erfolg_seq"/i.test(allSources),
    achievementDefault: /"achievement_no"\s+"text"\s+DEFAULT[\s\S]*?"public"\."achievement_no_seq"/i.test(
      achievementTable
    ),
    achievementDefaultOverrideAbsent: !/ALTER TABLE\s+(?:ONLY\s+)?(?:"public"\.)?"achievements"[\s\S]{0,200}?ALTER COLUMN\s+"achievement_no"\s+(?:SET|DROP)\s+DEFAULT/i.test(
      allSources
    ),
    nextAchievementNoUsesErfolgSequence: /nextval\('erfolg_seq'\)/i.test(nextRoutine)
  };
  const sequenceSemanticsPreserved =
    Object.values(sequenceChecks).every(Boolean);

  return {
    missingFiles,
    schemaEvidence: manifest.schemaEvidence,
    missingEvidence,
    missingRelations,
    schemaMigrationSha256,
    schemaContractMatches,
    sequenceChecks,
    sequenceSemanticsPreserved,
    ready:
      missingFiles.length === 0 &&
      missingEvidence.length === 0 &&
      missingRelations.length === 0 &&
      schemaContractMatches &&
      sequenceSemanticsPreserved
  };
}

function printBundle() {
  const result = inspectReplaySources();
  if (result.missingFiles.length) {
    throw new Error(
      `Replay source files are missing: ${result.missingFiles.join(", ")}`
    );
  }
  if (result.missingEvidence.length) {
    throw new Error(
      `Approved schema evidence files are missing: ${result.missingEvidence.join(", ")}`
    );
  }
  if (!result.schemaContractMatches) {
    throw new Error(
      `Workspace schema baseline does not match its approved SHA-256 (expected ${manifest.workspaceE2e.schemaMigrationSha256}, got ${result.schemaMigrationSha256 || "missing"}).`
    );
  }
  if (!result.sequenceSemanticsPreserved) {
    throw new Error(
      "Authoritative achievement sequence semantics changed or are absent."
    );
  }
  if (result.missingRelations.length) {
    throw new Error(
      `Workspace E2E schema relations are missing: ${result.missingRelations.join(", ")}`
    );
  }
  for (const migration of manifest.migrations) {
    process.stdout.write(
      `\n-- Replay source: ${migration}\n`
    );
    process.stdout.write(
      fs.readFileSync(path.join(root, migration), "utf8")
    );
    process.stdout.write("\n");
  }
}

function main() {
  if (process.argv.includes("--bundle")) {
    printBundle();
    return;
  }

  const result = inspectReplaySources();
  if (result.missingFiles.length) {
    console.error(
      `FAIL: missing replay files: ${result.missingFiles.join(", ")}`
    );
    process.exitCode = 1;
    return;
  }

  if (result.missingEvidence.length) {
    console.error(
      `FAIL: approved schema evidence files are missing: ${result.missingEvidence.join(", ")}`
    );
    process.exitCode = 1;
    return;
  }

  if (!result.schemaContractMatches) {
    console.error(
      `FAIL: workspace schema baseline does not match its approved SHA-256 (expected ${manifest.workspaceE2e.schemaMigrationSha256}, got ${result.schemaMigrationSha256 || "missing"}).`
    );
    process.exitCode = 1;
    return;
  }

  if (result.missingRelations.length) {
    console.error(
      `BLOCKED: workspace E2E schema definitions are absent for: ${result.missingRelations.join(", ")}`
    );
    process.exitCode = 1;
    return;
  }

  if (!result.sequenceSemanticsPreserved) {
    console.error(
      "FAIL: authoritative achievement sequence semantics changed or are absent."
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `PASS: ${manifest.migrations.length} repository migration sources and ${result.schemaEvidence.length} approved schema evidence files found; both achievement sequences and current semantics are preserved.`
  );
  console.log(
    `PASS: all ${manifest.workspaceE2e.requiredRelations.length} workspace E2E relations are present in the replay migrations.`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
