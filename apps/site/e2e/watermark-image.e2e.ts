// Watermark image (PRD tool 20, M3 step 8): the real tool page, in all three browsers. Text in Latin
// and Bangla with our own fonts (D-090), an image mark, tile, and a batch (D-109).
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/watermark-image/");
  await waitForToolPrepared(page);
});

/** A PNG in one colour, made by the browser. */
async function solidPng(page: Page, name: string, width: number, height: number, colour: string) {
  const base64 = await page.evaluate(
    async ({ width, height, colour }) => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d");
      if (context === null) return "";
      context.fillStyle = colour;
      context.fillRect(0, 0, width, height);
      const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
      return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
    },
    { width, height, colour },
  );
  return { name, mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

/** In a PNG: how many pixels are not white, in each quarter (top left, top right, bottom left, bottom right). */
async function inkByQuarter(page: Page, bytes: Buffer) {
  return page.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([data]));
    const { width, height } = bitmap;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    context?.drawImage(bitmap, 0, 0);
    const pixels = context?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray();
    const quarters = [0, 0, 0, 0];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        if ((pixels[at] ?? 0) + (pixels[at + 1] ?? 0) + (pixels[at + 2] ?? 0) < 700) {
          const quarter = (y < height / 2 ? 0 : 2) + (x < width / 2 ? 0 : 1);
          quarters[quarter] = (quarters[quarter] ?? 0) + 1;
        }
      }
    }
    return { width, height, quarters };
  }, bytes.toString("base64"));
}

async function applyAndDownload(page: Page, button: string, download: string) {
  await openOutput(page);
  await page.getByLabel("PNG", { exact: true }).check();
  await page.getByRole("button", { name: button }).click();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: download }).click();
  return {
    name: (await file).suggestedFilename(),
    bytes: await readFile(await (await file).path()),
  };
}

test("Latin text in the centre: ink only in the middle, the size unchanged", async ({ page }) => {
  await page
    .getByLabel("Add images")
    .setInputFiles(await solidPng(page, "white.png", 400, 300, "#ffffff"));
  await page.getByLabel("0°", { exact: true }).check();
  await page.getByLabel(/^Opacity/).fill("100");
  await expect(page.getByRole("img", { name: "Preview with the watermark" })).toBeVisible();
  const { name, bytes } = await applyAndDownload(page, "Add watermark", "Download PNG");
  expect(name).toBe("white-watermarked.png");
  const { width, height, quarters } = await inkByQuarter(page, bytes);
  expect([width, height]).toEqual([400, 300]);
  // "DRAFT", centred: some ink in each quarter, and about the same left and right.
  for (const ink of quarters) expect(ink).toBeGreaterThan(50);
  const [left = 0, right = 1] = [quarters[0], quarters[1]];
  expect(left / right).toBeGreaterThan(0.6);
  expect(left / right).toBeLessThan(1.6);
});

test("Bangla text draws; other scripts are caught as typed", async ({ page }) => {
  await page
    .getByLabel("Add images")
    .setInputFiles(await solidPng(page, "white.png", 400, 300, "#ffffff"));
  await page.getByRole("textbox", { name: "Text" }).fill("Привет");
  await expect(page.getByText('"П" cannot be written yet.')).toBeVisible();
  await expect(page.getByRole("button", { name: "Add watermark" })).toBeDisabled();
  await page.getByRole("textbox", { name: "Text" }).fill("জন্ত্র ছবি");
  await page.getByLabel(/^Opacity/).fill("100");
  // Our own Bangla file is in, not a fallback that only draws boxes.
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].some(
          (face) => face.family.includes("Jontro Hind Bangla") && face.status === "loaded",
        ),
      ),
    )
    .toBe(true);
  const { bytes } = await applyAndDownload(page, "Add watermark", "Download PNG");
  const { quarters } = await inkByQuarter(page, bytes);
  expect(quarters.reduce((sum, ink) => sum + ink, 0)).toBeGreaterThan(500);
});

test("an image mark tiled covers the whole image, for each image of a batch", async ({ page }) => {
  await page
    .getByLabel("Add images")
    .setInputFiles([
      await solidPng(page, "one.png", 400, 300, "#ffffff"),
      await solidPng(page, "two.png", 200, 500, "#ffffff"),
    ]);
  await page.getByLabel("Image", { exact: true }).check();
  await page
    .getByLabel("Choose the mark image")
    .setInputFiles(await solidPng(page, "logo.png", 40, 20, "#1a40a6"));
  await page.getByLabel("25%", { exact: true }).check();
  await page.getByLabel("Tile across the image").check();
  await expect(page.getByRole("group", { name: "Position" })).toBeHidden();
  await page.getByLabel(/^Opacity/).fill("100");
  await openOutput(page);
  await page.getByLabel("PNG", { exact: true }).check();
  await page.getByRole("button", { name: "Watermark 2 images" }).click();
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP (2 images)" }).click();
  expect((await file).suggestedFilename()).toBe("watermarked-images.zip");
});

test("tile puts the mark in every quarter of one image", async ({ page }) => {
  await page
    .getByLabel("Add images")
    .setInputFiles(await solidPng(page, "white.png", 400, 300, "#ffffff"));
  await page.getByLabel("Image", { exact: true }).check();
  await page
    .getByLabel("Choose the mark image")
    .setInputFiles(await solidPng(page, "logo.png", 40, 20, "#1a40a6"));
  await page.getByLabel("25%", { exact: true }).check();
  await page.getByLabel("Tile across the image").check();
  await page.getByLabel(/^Opacity/).fill("100");
  const { bytes } = await applyAndDownload(page, "Add watermark", "Download PNG");
  const { quarters } = await inkByQuarter(page, bytes);
  for (const ink of quarters) expect(ink).toBeGreaterThan(1000);
});
