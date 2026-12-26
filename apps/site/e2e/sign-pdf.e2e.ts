// Sign PDF (PLAN.md v1.2 step 2): the real tool page, in all three browsers.
import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/sign-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
}

async function addSignature(page: Page): Promise<void> {
  await page.getByLabel("Choose a PNG").setInputFiles(fixture("transparent.png"));
}

test("signs chosen pages and downloads", async ({ page }) => {
  await addPdf(page);
  await addSignature(page);
  await page.getByLabel("X (points)").fill("100");
  await page.getByLabel("Y (points)").fill("100");
  await page.getByLabel("Width (points)").fill("72");
  await page.getByLabel("Height (points)").fill("36");
  await page.getByRole("button", { name: "Sign PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-signed.pdf");
});

test("refuses a non-PNG signature", async ({ page }) => {
  await addPdf(page);
  await page.getByLabel("Choose a PNG").setInputFiles(fixture("tiny.gif"));
  await expect(page.getByRole("alert")).toHaveText("tiny.gif is not a PNG image.");
  await expect(page.getByRole("button", { name: "Sign PDF" })).toBeDisabled();
});

test("refuses a bad position", async ({ page }) => {
  await addPdf(page);
  await addSignature(page);
  await page.getByLabel("Width (points)").fill("-10");
  await expect(page.getByRole("button", { name: "Sign PDF" })).toBeDisabled();
});

test("the preview shows the signature at the chosen position", async ({ page }) => {
  await addPdf(page);
  await addSignature(page);
  await page.getByLabel("X (points)").fill("100");
  await page.getByLabel("Y (points)").fill("100");
  await page.getByLabel("Width (points)").fill("72");
  await page.getByLabel("Height (points)").fill("36");
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  await expect(preview.locator("[data-mark]")).toBeVisible();
});
