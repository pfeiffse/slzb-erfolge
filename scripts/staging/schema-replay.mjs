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

export function inspectReplaySources() {
  const migrationTexts = [];
  const missingFiles = [];

  for (const migration of manifest.migrations) {
    const filePath = path.join(root, migration);
    if (!fs.existsSync(filePath)) {
      missingFiles.push(migration);
    } else {
      migrationTexts.push(fs.readFileSync(filePath, "utf8"));
    }
  }

  const base = migrationTexts[0] || "";
  const allSources = migrationTexts.join("\n");
  const missingRelations = manifest.workspaceE2e.requiredRelations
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
    missingRelations,
    sequenceChecks,
    sequenceSemanticsPreserved,
    ready:
      missingFiles.length === 0 &&
      missingRelations.length === 0 &&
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

  if (!result.sequenceSemanticsPreserved) {
    console.error(
      "FAIL: authoritative achievement sequence semantics changed or are absent."
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `PASS: ${manifest.migrations.length} repository migration sources found; both achievement sequences and current semantics are preserved.`
  );
  if (result.missingRelations.length) {
    console.log(
      `BLOCKED: workspace E2E schema definitions are absent for: ${result.missingRelations.join(", ")}`
    );
    console.log(
      "No schema was synthesized from metadata; staging schema replay is not ready."
    );
  } else {
    console.log("PASS: workspace E2E relations are defined in the base migration.");
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
