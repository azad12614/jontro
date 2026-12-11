// Watermark (PRD tool 6, M2 step 9b, D-080): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/watermark-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
  await expect(page.getByRole("group", { name: "Mark" })).toBeVisible();
}

test("a text mark on chosen pages downloads", async ({ page }) => {
  await addPdf(page, "bookmarks.pdf");
  await page.getByRole("textbox", { name: "Text" }).fill("CONFIDENTIAL");
  await page.getByLabel("Red").check();
  await page.getByRole("button", { name: "Top right" }).click();
  await expect(page.getByRole("button", { name: "Top right" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("textbox", { name: "Pages to mark" }).fill("2");
  await page.getByRole("button", { name: "Add watermark" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("bookmarks-watermarked.pdf");
});

test("Bangla text is caught as it is typed, before the run", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  await page.getByRole("textbox", { name: "Text" }).fill("খসড়া");
  await expect(page.getByText('Latin text only for now. "খ" cannot be written yet.')).toBeVisible();
  await expect(page.getByRole("button", { name: "Add watermark" })).toBeDisabled();
});

test("an image mark takes a PNG, and refuses another file type on pick", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  await page.getByLabel("Image", { exact: true }).check();
  const run = page.getByRole("button", { name: "Add watermark" });
  await expect(run).toBeDisabled();
  await page.getByLabel("Choose a PNG or JPG").setInputFiles(fixture("tiny.gif"));
  await expect(page.getByRole("alert")).toHaveText("tiny.gif is not a PNG or JPG image.");
  await page.getByLabel("Choose a PNG or JPG").setInputFiles(fixture("transparent.png"));
  await expect(page.getByText("transparent.png")).toBeVisible();
  await run.click();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeVisible();
});
