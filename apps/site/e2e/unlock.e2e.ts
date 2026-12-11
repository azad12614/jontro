// Unlock PDF (PRD tool 9, M2 step 8a, D-077): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/unlock-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
}

test("a wrong password is refused, the right one unlocks, Enter runs it", async ({ page }) => {
  await addPdf(page, "restricted.pdf");
  const password = page.getByLabel("Password", { exact: true });
  await expect(page.getByRole("button", { name: "Unlock PDF" })).toBeDisabled();
  await password.fill("nope");
  await password.press("Enter");
  await expect(page.getByRole("alert")).toContainText("That password does not open this PDF.");
  await password.fill("jontro-owner");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.getByRole("button", { name: "Unlock PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("restricted-unlocked.pdf");
});

test("a PDF with no password is refused on add", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  await expect(page.getByRole("alert")).toContainText(
    "This PDF has no password, so there is nothing to unlock.",
  );
  await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
});
