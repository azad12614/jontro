import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // .e2e.ts, not .spec.ts: bun test picks up *.spec.ts, and these files are for Playwright only.
  testMatch: "**/*.e2e.ts",
  forbidOnly: Boolean(process.env.CI),
  // CI retries a failed test once and records a trace of the retry, so a flaky test does not block
  // the deploy, still shows as "flaky" in the log and leaves evidence in the report (D-086).
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  workers: 1,
  use: { baseURL: "http://localhost:4329", trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        // Firefox saves a WebP, then opens it in a tab because it can show WebP itself, and Playwright
        // then reports no download. An empty list makes it a plain download, as in the other two.
        launchOptions: {
          firefoxUserPrefs: { "browser.download.viewableInternally.enabledTypes": "" },
        },
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  // Port 4329, not 4321: a preview you run yourself keeps 4321. Astro 7 keeps a lock file and exits when
  // another preview runs, so --ignore-lock lets the tests start their own server anyway.
  webServer: [
    {
      // The test build also has the tool shell test pages (D-048).
      command: "JONTRO_TEST_PAGES=1 bun run build && bun run preview -- --port 4329 --ignore-lock",
      url: "http://localhost:4329/",
      reuseExistingServer: false,
    },
    {
      command: "bun e2e/other-host.ts",
      url: "http://127.0.0.1:4399/hits",
      reuseExistingServer: false,
    },
  ],
});
