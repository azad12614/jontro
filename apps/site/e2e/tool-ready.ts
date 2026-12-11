import type { Page } from "@playwright/test";

/**
 * Waits until the tool's Worker code has loaded. It loads when the page is idle (D-052), so a
 * visitor adds a file after that. Network idle is not enough: it can come before the idle callback.
 */
export async function waitForToolPrepared(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    performance
      .getEntriesByType("resource")
      .some((entry) => /\/worker-[\w-]+\.js$/.test(new URL(entry.name).pathname)),
  );
}
