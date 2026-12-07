import { defineConfig, devices } from "@playwright/test";

const outputDir = process.env.MHA_TEST_OUTPUT ?? "test-results";

export default defineConfig({
  outputDir,
  testDir: "tests/e2e",
  testIgnore: "**/._*",
  // Slow or concurrent laboratory runs can opt into a larger test budget.
  timeout: Number(process.env.MHA_TEST_TIMEOUT ?? 55_000),
  expect: { timeout: 12_000 },
  workers: 1,
  reporter: [["list"], ["json", { outputFile: `${outputDir}/results.json` }]],
  use: {
    baseURL: process.env.MHA_HA_URL ?? "http://127.0.0.1:18123",
    viewport: { width: 1280, height: 840 },
    colorScheme: "light",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 840 } } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], viewport: { width: 1280, height: 840 } } },
    { name: "webkit", use: { ...devices["Desktop Safari"], viewport: { width: 1280, height: 840 } } },
  ],
});
