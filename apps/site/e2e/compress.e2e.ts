// Compress PDF (PRD tool 10, M2 step 10c, D-084): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/compress-pdf/");
  await waitForToolPrepared(page);
});

test("the scan shrinks by more than half with the browser's own encoder", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("scanned.pdf"));
  await expect(page.getByLabel(/^Recommended/)).toBeChecked();
  await page.getByRole("button", { name: "Compress PDF" }).click();
  const result = page.getByRole("status").filter({ hasText: "smaller" });
  await expect(result).toBeVisible({ timeout: 30_000 });
  const cut = Number(/(\d+)% smaller/.exec((await result.textContent()) ?? "")?.[1]);
  expect(cut).toBeGreaterThan(50);
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await downloading).suggestedFilename()).toBe("scanned-compressed.pdf");
});

test("a PDF that cannot shrink is kept, with no download", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("form.pdf"));
  await page.getByRole("button", { name: "Compress PDF" }).click();
  await expect(page.getByRole("status").filter({ hasText: "already small" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeDisabled();
});
