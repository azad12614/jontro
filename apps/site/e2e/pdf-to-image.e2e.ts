// PDF to image (PRD tool 5, M2 step 7b, D-075): the real tool page, in all three browsers.
import { readFile } from "node:fs/promises";

import { type Download, expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/pdf-to-image/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
  await expect(page.getByRole("group", { name: "Format" })).toBeVisible();
}

async function bytesOf(download: Download): Promise<Buffer> {
  const path = await download.path();
  return readFile(path);
}

/** Width and height from a PNG's IHDR chunk. */
function pngSize(bytes: Buffer): [number, number] {
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

test("one page as PNG at 72 DPI is the page's own size in pixels", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  await page.getByLabel("PNG (sharp text, bigger files)").check();
  await page.getByLabel("72 DPI (screen)").check();
  await page.getByRole("button", { name: "Make images" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("hello-page-1.png");
  // A4 is 595 x 842 points; at 72 DPI one point is one pixel.
  expect(pngSize(await bytesOf(await download))).toEqual([595, 842]);
});

test("WebP works through our own encoder too (D-058, ?webp-fallback)", async ({ page }) => {
  const wasm: string[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.endsWith(".wasm")) wasm.push(response.url());
  });
  await page.goto("/tools/pdf-to-image/?webp-fallback");
  await waitForToolPrepared(page);
  await addPdf(page, "hello.pdf");
  await page.getByLabel("WebP (smallest files, newer apps)").check();
  await page.getByLabel("72 DPI (screen)").check();
  await page.getByRole("button", { name: "Make images" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download WEBP" }).click();
  expect((await download).suggestedFilename()).toBe("hello-page-1.webp");
  const bytes = await bytesOf(await download);
  expect(bytes.subarray(8, 12).toString("latin1")).toBe("WEBP");
  expect(wasm).toHaveLength(1);
});

test("chosen pages become a ZIP of JPGs", async ({ page }) => {
  await addPdf(page, "long.pdf");
  await page.getByRole("textbox", { name: "Pages to turn into images" }).fill("2, 5");
  await expect(page.getByRole("button", { name: "Page 5", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Make images" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP (2 images)" }).click();
  expect((await download).suggestedFilename()).toBe("long-images.zip");
});

test("a poster page at 300 DPI is drawn smaller, and the Note says so", async ({ page }) => {
  await addPdf(page, "poster.pdf");
  await page.getByLabel("PNG (sharp text, bigger files)").check();
  await page.getByLabel("300 DPI (print)").check();
  await page.getByRole("button", { name: "Make images" }).click();
  await expect(page.getByRole("note")).toHaveText(
    "Page 1 was too big for this browser at 300 DPI, so the image is smaller.",
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const [width, height] = pngSize(await bytesOf(await download));
  expect(width * height).toBeLessThanOrEqual(4096 * 4096);
  // Still the A0 shape: 3370 / 2384 tall to wide.
  expect(height / width).toBeCloseTo(3370 / 2384, 2);
});
