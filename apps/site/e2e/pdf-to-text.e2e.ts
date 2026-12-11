// PDF to text (PRD tool 11, M2 step 7a, D-074): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/pdf-to-text/");
  await waitForToolPrepared(page);
});

async function getText(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
  await page.getByRole("button", { name: "Get text" }).click();
}

test("shows the text by page in a scroll box, and downloads it as TXT", async ({ page }) => {
  await getText(page, "bookmarks.pdf");
  const box = page.getByLabel("Text", { exact: true });
  await expect(box).toHaveValue(/^Page 1\n\n.+\n\n\nPage 2\n\n/s);
  await expect(box).toHaveCSS("overflow-y", "auto");
  await expect(page.getByRole("note")).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download TXT" }).click();
  expect((await download).suggestedFilename()).toBe("bookmarks.txt");
});

test("a scan with only a watermark says it looks scanned and offers no download", async ({
  page,
}) => {
  await getText(page, "scanned.pdf");
  await expect(page.getByRole("note")).toHaveText(
    "No text found. This PDF looks scanned, so its pages are pictures.",
  );
  await expect(page.getByLabel("Text", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download TXT" })).toBeDisabled();
});

test("a protected PDF is refused on add", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("restricted.pdf"));
  await expect(page.getByRole("alert")).toContainText("restricted.pdf:");
  await expect(page.getByRole("button", { name: "Get text" })).toBeDisabled();
});
