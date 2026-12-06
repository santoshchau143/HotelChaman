import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 120000,
  expect: { timeout: 14000 },
  workers: 1,
  reporter: "list",
  use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:3101", trace: "off" },
  webServer: {
    command: "node --env-file-if-exists=.env.local scripts/e2e-server.js", url: "http://127.0.0.1:3101",
    timeout: 120000, reuseExistingServer: false
  }
})

