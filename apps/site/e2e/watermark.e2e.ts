// Watermark (PRD tool 6, M2 step 9b, D-080): the real tool page, in all three browsers.

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/watermark-pdf/");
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

test("Bangla text is accepted", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  await page.getByRole("textbox", { name: "Text" }).fill("খসড়া");
  await expect(page.getByRole("button", { name: "Add watermark" })).toBeEnabled();
  await page.getByLabel("Red").check();
  await page.getByRole("button", { name: "Top right" }).click();
  await page.getByRole("button", { name: "Add watermark" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-watermarked.pdf");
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

test("the preview draws the mark where the settings put it", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  await expect(preview.locator("[data-drawn]")).toBeVisible();
  const mark = preview.locator("[data-mark]");
  await expect(mark).toHaveText("DRAFT");
  const centre = await mark.boundingBox();
  await page.getByRole("button", { name: "Top left" }).click();
  await expect.poll(async () => (await mark.boundingBox())?.y).toBeLessThan(centre?.y ?? 0);
  await page.getByRole("textbox", { name: "Text" }).fill("গোপন");
  await expect(mark).toHaveText("গোপন");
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
