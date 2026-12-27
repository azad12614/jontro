// Fill PDF forms (PLAN.md v1.2 step 3): the real tool page, in all three browsers.
import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/fill-pdf-forms/");
  await waitForToolPrepared(page);
});

async function addForm(page: Page): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("form.pdf"));
  await expect(page.getByRole("textbox", { name: "name" })).toBeVisible();
}

test("fills a text field and downloads", async ({ page }) => {
  await addForm(page);
  await page.getByRole("textbox", { name: "name" }).fill("Azad Jishan");
  await page.getByRole("button", { name: "Fill form" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("form-filled.pdf");
});

test("the preview shows field markers on the page", async ({ page }) => {
  await addForm(page);
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  await expect(preview.locator("[data-mark]")).toBeVisible();
});

test("a PDF without form fields reports none", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByText("This PDF has no fillable form fields.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Fill form" })).toBeDisabled();
});
