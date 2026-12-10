import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // .e2e.ts, not .spec.ts: bun test picks up *.spec.ts, and these files are for Playwright only.
  testMatch: "**/*.e2e.ts",
  forbidOnly: Boolean(process.env.CI),
  workers: 1,
  use: { baseURL: "http://localhost:4329" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  // Port 4329, not 4321: a preview you run yourself keeps 4321. Astro 7 keeps a lock file and exits when
  // another preview runs, so --ignore-lock lets the tests start their own server anyway.
  webServer: [
    {
      command: "bun run build && bun run preview -- --port 4329 --ignore-lock",
      url: "http://localhost:4329/tools/hello/",
      reuseExistingServer: false,
    },
    {
      command: "bun e2e/other-host.ts",
      url: "http://127.0.0.1:4399/hits",
      reuseExistingServer: false,
    },
  ],
});
