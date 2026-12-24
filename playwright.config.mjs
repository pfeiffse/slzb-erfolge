import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.mjs",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    ...devices["Desktop Chrome"]
  },
  projects: [
    {
      name: "public-smoke",
      testMatch: "**/public-smoke.spec.mjs"
    },
    {
      name: "result-import-browser",
      testMatch: "**/result-import-browser.spec.mjs"
    },
    {
      name: "achievement-number-browser",
      testMatch: "**/achievement-number.spec.mjs"
    },
    {
      name: "podium-workspace",
      testMatch: ["**/podium-workspace.spec.mjs", "**/output-layout-polish.spec.mjs"],
      use: {
        serviceWorkers: "block"
      }
    },
    {
      name: "windows-e2e-diagnostics",
      testMatch: "**/windows-e2e-diagnostics.spec.mjs",
      use: {
        serviceWorkers: "block"
      }
    },
    {
      name: "service-worker",
      testMatch: "**/service-worker.spec.mjs"
    },
    {
      name: "staging-auth-setup",
      testMatch: "**/auth.setup.mjs",
      use: {
        trace: "off"
      }
    },
    {
      name: "staging-authenticated",
      testMatch: "**/workspace-auth.spec.mjs",
      dependencies: ["staging-auth-setup"],
      use: {
        storageState: ".auth/staging-state.json",
        trace: "off"
      }
    }
  ],
  webServer: {
    command: "node scripts/e2e/server.mjs",
    url: "http://127.0.0.1:4173/",
    reuseExistingServer: !process.env.CI,
    timeout: 30_000
  }
});
