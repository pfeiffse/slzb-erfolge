import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.mjs",
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4174",
    serviceWorkers: "block",
    trace: "off",
    ...devices["Desktop Chrome"]
  },
  projects: [
    {
      name: "staging-proxy-safety",
      testMatch: "**/staging-proxy.spec.mjs"
    },
    {
      name: "staging-proxy-auth",
      testMatch: "**/auth.setup.mjs",
      metadata: { stagingProxy: true }
    },
    {
      name: "staging-proxy-workspace",
      testMatch: "**/workspace-auth.spec.mjs",
      dependencies: ["staging-proxy-auth"],
      metadata: { stagingProxy: true },
      use: { storageState: ".auth/staging-state.json" }
    }
  ],
  webServer: {
    command: "node scripts/e2e/server.mjs",
    env: { PORT: "4174" },
    url: "http://127.0.0.1:4174/",
    reuseExistingServer: false,
    timeout: 30_000
  }
});
