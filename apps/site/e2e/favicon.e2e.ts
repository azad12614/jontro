// Favicon and ICO maker (PRD tool 25, M3 step 9): the real tool page, in all three browsers. The whole
// image fits inside each square (D-111), and our own ICO writer holds four PNGs.
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/favicon-maker/");
  await waitForToolPrepared(page);
  // 200 x 100, red: fitted, it fills the middle half of each square.
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(200, 100);
    const context = canvas.getContext("2d");
    if (context === null) return "";
    context.fillStyle = "#ff0000";
    context.fillRect(0, 0, 200, 100);
    const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
    return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  });
  await page.getByLabel("Add an image").setInputFiles({
    name: "logo.png",
    mimeType: "image/png",
    buffer: Buffer.from(base64, "base64"),
  });
});

/** Runs, downloads the ZIP and gives its files. */
async function makeAndUnzip(page: Page) {
  await page.getByRole("button", { name: "Make favicon" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP" }).click();
  expect((await download).suggestedFilename()).toBe("favicon.zip");
  return unzipSync(new Uint8Array(await readFile(await (await download).path())));
}

/** A PNG's size and its RGBA at the points. */
async function readPng(page: Page, bytes: Uint8Array, points: readonly [number, number][]) {
  return page.evaluate(
    async ({ base64, points }) => {
      const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data]));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      context?.drawImage(bitmap, 0, 0);
      return {
        size: [bitmap.width, bitmap.height],
        pixels: points.map(([x, y]) => [...(context?.getImageData(x, y, 1, 1).data ?? [])]),
      };
    },
    { base64: Buffer.from(bytes).toString("base64"), points },
  );
}

test("a see-through favicon: the ICO, five PNGs, the manifest and the HTML", async ({ page }) => {
  const files = await makeAndUnzip(page);
  expect(Object.keys(files).sort()).toEqual([
    "android-chrome-192x192.png",
    "android-chrome-512x512.png",
    "apple-touch-icon.png",
    "favicon-16x16.png",
    "favicon-32x32.png",
    "favicon.ico",
    "site.webmanifest",
  ]);
  // The ICO: type 1, four images of 16, 32, 48 and 256 (written 0).
  const ico = files["favicon.ico"] ?? new Uint8Array();
  expect([...ico.subarray(0, 6)]).toEqual([0, 0, 1, 0, 4, 0]);
  expect([0, 1, 2, 3].map((index) => ico[6 + 16 * index])).toEqual([16, 32, 48, 0]);
  // Red in the middle band, see-through above it.
  const png32 = await readPng(page, files["favicon-32x32.png"] ?? new Uint8Array(), [
    [16, 16],
    [16, 2],
  ]);
  expect(png32.size).toEqual([32, 32]);
  expect(png32.pixels[0]).toEqual([255, 0, 0, 255]);
  expect(png32.pixels[1]?.[3]).toBe(0);
  // The Apple icon is white where it would be see-through.
  const apple = await readPng(page, files["apple-touch-icon.png"] ?? new Uint8Array(), [[90, 5]]);
  expect(apple.size).toEqual([180, 180]);
  expect(apple.pixels[0]).toEqual([255, 255, 255, 255]);
  await expect(page.getByRole("img", { name: "Icon 32 × 32" })).toBeVisible();
  await expect(page.getByLabel("HTML for your page's head")).toHaveValue(/href="\/favicon\.ico"/);
});

test("a chosen colour fills the square around the image", async ({ page }) => {
  await page.getByLabel("Colour", { exact: true }).check();
  await page.getByLabel("Background colour").fill("#00ff00");
  const files = await makeAndUnzip(page);
  const png = await readPng(page, files["android-chrome-512x512.png"] ?? new Uint8Array(), [
    [256, 20],
    [256, 256],
  ]);
  expect(png.size).toEqual([512, 512]);
  expect(png.pixels).toEqual([
    [0, 255, 0, 255],
    [255, 0, 0, 255],
  ]);
});
