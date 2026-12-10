import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: Boolean(process.env["CI"]),
  workers: 1,
  use: { baseURL: "http://localhost:4321" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
  ],
  webServer: [
    {
      command: "bun run build && bun run preview -- --port 4321",
      url: "http://localhost:4321/tools/hello/",
      reuseExistingServer: false,
    },
    {
      command: "bun e2e/other-host.ts",
      url: "http://127.0.0.1:4399/hits",
      reuseExistingServer: false,
    },
  ],
});
