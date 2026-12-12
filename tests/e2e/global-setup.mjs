import fs from "node:fs/promises";
import path from "node:path";

export default async function globalSetup() {
  const statePath = path.resolve(".auth/staging-state.json");
  await fs.mkdir(path.dirname(statePath), { recursive: true });
  try {
    await fs.access(statePath);
  } catch {
    await fs.writeFile(
      statePath,
      JSON.stringify({ cookies: [], origins: [] }),
      { mode: 0o600 }
    );
  }
}
