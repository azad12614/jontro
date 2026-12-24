// Page numbers and stamps (PRD tool 7, M2 step 9c, D-081): the real tool page, in all three browsers.

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/pdf-page-numbers/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
  await expect(page.getByRole("combobox", { name: "Format" })).toBeVisible();
}

test("the example follows the settings, and the numbered PDF downloads", async ({ page }) => {
  await addPdf(page, "long.pdf");
  const example = page.locator("p", { hasText: /^Example:/ });
  await expect(example).toHaveText("Example: Page 1 of 40");
  await page.getByRole("textbox", { name: "Pages to number" }).fill("3-5");
  await page.getByRole("textbox", { name: "Start at" }).fill("10");
  await page.getByRole("textbox", { name: "Text before the number (optional)" }).fill("Draft");
  await expect(example).toHaveText("Example: Draft · Page 10 of 12");
  await page.getByLabel("Format", { exact: true }).selectOption("bates");
  await page.getByRole("textbox", { name: "Bates prefix" }).fill("ACME");
  await expect(example).toHaveText("Example: Draft · ACME000010");
  await page.getByRole("button", { name: "Top right" }).click();
  await page.getByRole("button", { name: "Add page numbers" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("long-numbered.pdf");
});

test("Bangla text is accepted and a bad start number is caught before the run", async ({
  page,
}) => {
  await addPdf(page, "hello.pdf");
  const run = page.getByRole("button", { name: "Add page numbers" });
  await page.getByRole("textbox", { name: "Text before the number (optional)" }).fill("গোপন");
  await expect(run).toBeEnabled();
  await run.click();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-numbered.pdf");

  await page.getByRole("textbox", { name: "Start at" }).fill("x");
  await expect(page.getByText("A whole number from 0 to 999999.")).toBeVisible();
  await expect(run).toBeDisabled();
});

test("the preview writes the number on the first chosen page", async ({ page }) => {
  await addPdf(page, "long.pdf");
  await page.getByRole("textbox", { name: "Pages to number" }).fill("3-5");
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  await expect(preview).toContainText("Preview · page 3");
  await expect(preview.locator("[data-mark]")).toHaveText("Page 1 of 3");
});

test("a new file replaces the preview, and old previews do not pile up", async ({ page }) => {
  for (const name of ["bookmarks.pdf", "hello.pdf", "bookmarks.pdf", "hello.pdf"]) {
    await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
    await expect(page.getByRole("region", { name: "Input tray" })).toContainText(name);
    await expect(
      page.getByRole("region", { name: "Preview", exact: true }).locator("[data-drawn]").first(),
    ).toBeVisible();
  }
  await expect(page.getByRole("region", { name: "Preview", exact: true })).toHaveCount(1);
});
