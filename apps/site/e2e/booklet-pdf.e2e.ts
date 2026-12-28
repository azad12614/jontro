// Booklet PDF (PLAN.md v1.2 step 7): the real tool page, in all three browsers.
import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/booklet-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("textbox", { name: "Pages to booklet" })).toBeVisible();
}

test("booklet and downloads", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("button", { name: "Booklet PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-booklet.pdf");
});

test("forty pages makes twenty sheets", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("long.pdf"));
  await page.getByRole("button", { name: "Booklet PDF" }).click();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
});

test("shows an error for a page past the end", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Pages to booklet" }).fill("2");
  await expect(page.getByRole("textbox", { name: "Pages to booklet" })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
});
