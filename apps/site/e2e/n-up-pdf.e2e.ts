// N-up PDF (PLAN.md v1.2 step 6): the real tool page, in all three browsers.
import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/n-up-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("textbox", { name: "Margin (mm)" })).toBeVisible();
}

test("two-up and downloads", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Margin (mm)" }).fill("10");
  await page.getByRole("textbox", { name: "Gutter (mm)" }).fill("5");
  await page.getByRole("button", { name: "N-up PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-n-up.pdf");
});

test("four-up on bookmarks", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("bookmarks.pdf"));
  await page.getByLabel("Pages per sheet").selectOption("4");
  await page.getByRole("button", { name: "N-up PDF" }).click();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
});

test("refuses a margin that leaves no room", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Margin (mm)" }).fill("200");
  await expect(page.getByRole("button", { name: "N-up PDF" })).toBeDisabled();
});
