// Redact PDF (PLAN.md v1.2 step 5): the real tool page, in all three browsers.
import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/redact-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("textbox", { name: "X (points)" })).toBeVisible();
}

test("adds a redaction box and downloads", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Width (points)" }).fill("72");
  await page.getByRole("textbox", { name: "Height (points)" }).fill("36");
  await page.getByRole("button", { name: "Add box" }).click();
  await expect(page.getByText("Redaction boxes (1)")).toBeVisible();
  await page.getByRole("button", { name: "Redact PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-redacted.pdf");
});

test("the preview shows the redaction box", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Width (points)" }).fill("72");
  await page.getByRole("textbox", { name: "Height (points)" }).fill("36");
  await page.getByRole("button", { name: "Add box" }).click();
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  await expect(preview.locator("[data-mark]")).toBeVisible();
});

test("deletes a redaction box", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Width (points)" }).fill("72");
  await page.getByRole("textbox", { name: "Height (points)" }).fill("36");
  await page.getByRole("button", { name: "Add box" }).click();
  await expect(page.getByText("Redaction boxes (1)")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No boxes yet. Add one above.")).toBeVisible();
});
