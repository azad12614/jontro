// Compress PDF: the real tool page, in all three browsers.

import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/compress-pdf/");
  await waitForToolPrepared(page);
});

test("the scan shrinks by more than half with the browser's own encoder", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("scanned.pdf"));
  await expect(page.getByLabel(/^Medium/)).toBeChecked();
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

test("strong mode flattens a scan into pictures and warns about the loss", async ({ page }) => {
  const input = fixture("scanned.pdf");
  const inputBytes = (await readFile(input)).length;
  await page.getByLabel("Add a PDF").setInputFiles(input);
  await page.getByLabel("Strong mode: flatten to pictures").check();
  await expect(page.getByText(/Strong mode turns every page into a picture/)).toBeVisible();
  await page.getByRole("button", { name: "Compress PDF" }).click();
  await expect(page.getByRole("status").filter({ hasText: "smaller" })).toBeVisible({
    timeout: 60_000,
  });
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("scanned-compressed.pdf");
  const bytes = await readFile(await download.path());
  expect(bytes.length).toBeLessThan(inputBytes);
  expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
});

test("target size lowers the quality until the file fits", async ({ page }) => {
  const input = fixture("scanned.pdf");
  const inputBytes = (await readFile(input)).length;
  await page.getByLabel("Add a PDF").setInputFiles(input);
  await page.getByRole("radio", { name: "Target size" }).check();
  await page.getByLabel("Target size (KB)").fill("500");
  await page.getByRole("button", { name: "Compress PDF" }).click();
  await expect(page.getByRole("status").filter({ hasText: "smaller" })).toBeVisible({
    timeout: 60_000,
  });
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const bytes = await readFile(await (await downloading).path());
  expect(bytes.length).toBeLessThanOrEqual(500_000);
  expect(bytes.length).toBeLessThan(inputBytes);
});

test("a target that is too small keeps the smallest file and says so", async ({ page }) => {
  const input = fixture("scanned.pdf");
  const inputBytes = (await readFile(input)).length;
  await page.getByLabel("Add a PDF").setInputFiles(input);
  await page.getByRole("radio", { name: "Target size" }).check();
  await page.getByLabel("Target size (KB)").fill("50");
  await page.getByRole("button", { name: "Compress PDF" }).click();
  await expect(page.getByRole("status").filter({ hasText: "could not reach 50 KB" })).toBeVisible({
    timeout: 60_000,
  });
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const bytes = await readFile(await (await downloading).path());
  expect(bytes.length).toBeGreaterThan(50_000);
  expect(bytes.length).toBeLessThan(inputBytes);
});

test("grayscale converts the pictures and still shrinks the file", async ({ page }) => {
  const input = fixture("scanned.pdf");
  const inputBytes = (await readFile(input)).length;
  await page.getByLabel("Add a PDF").setInputFiles(input);
  await page.getByLabel("Convert pictures to grayscale").check();
  await page.getByRole("button", { name: "Compress PDF" }).click();
  await expect(page.getByRole("status").filter({ hasText: "smaller" })).toBeVisible({
    timeout: 30_000,
  });
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("scanned-compressed.pdf");
  const bytes = await readFile(await download.path());
  expect(bytes.length).toBeLessThan(inputBytes);
  expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
});
