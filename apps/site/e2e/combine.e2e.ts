// Combine and stitch (PRD tool 27, M3 step 7): the real tool page, in all three browsers. Each image
// keeps its size (D-106); past the canvas limit the result is scaled down to fit, and says so (D-095).
import { readFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";

import { expect, type Page, test } from "@playwright/test";

import { fixture, openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/combine-images/");
  await waitForToolPrepared(page);
});

const rows = (page: Page) => page.getByRole("region", { name: "Input tray" }).getByRole("listitem");
const status = (page: Page) => page.getByRole("status").filter({ hasText: "Output size" });

/** Runs, downloads, and gives the file name, size and the RGBA pixels asked for. */
async function combineAndRead(page: Page, button: string, points: readonly [number, number][]) {
  await page.getByRole("button", { name: /^Combine/ }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: button }).click();
  const bytes = await readFile(await (await download).path());
  const read = await page.evaluate(
    async ({ base64, points }) => {
      const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data]));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      context?.drawImage(bitmap, 0, 0);
      return {
        width: bitmap.width,
        height: bitmap.height,
        pixels: points.map(([x, y]) => [...(context?.getImageData(x, y, 1, 1).data ?? [])]),
      };
    },
    { base64: bytes.toString("base64"), points },
  );
  return { name: (await download).suggestedFilename(), ...read };
}

test("a vertical stack keeps each size, centred, with the gap in the background colour", async ({
  page,
}) => {
  // Upright 300 x 400, then 4 x 4 (left half red, right half transparent).
  await page
    .getByLabel("Add images")
    .setInputFiles([fixture("phone-gps.jpg"), fixture("transparent.png")]);
  await expect(rows(page)).toHaveCount(2);
  await page.getByLabel(/^Gap/).fill("10");
  await page.getByLabel("Background colour").fill("#0000ff");
  await openOutput(page);
  await page.getByLabel("PNG", { exact: true }).check();
  await expect(status(page)).toHaveText("Output size: 300 × 414 px.");
  const { name, width, height, pixels } = await combineAndRead(page, "Download PNG", [
    [150, 405],
    [148, 410],
    [151, 410],
    [0, 412],
  ]);
  expect(name).toBe("phone-gps-combined.png");
  expect([width, height]).toEqual([300, 414]);
  expect(pixels[0]).toEqual([0, 0, 255, 255]); // the gap
  expect(pixels[1]).toEqual([255, 0, 0, 255]); // the small image, centred: x = (300 - 4) / 2
  expect(pixels[2]).toEqual([0, 0, 255, 255]); // its transparent half shows the background
  expect(pixels[3]).toEqual([0, 0, 255, 255]); // beside the small image
});

test("the order follows the tray, and a row aligns to the top", async ({ page }) => {
  await page
    .getByLabel("Add images")
    .setInputFiles([fixture("phone-gps.jpg"), fixture("transparent.png")]);
  await expect(rows(page)).toHaveCount(2);
  await page.getByRole("button", { name: "Move transparent.png up" }).click();
  await page.getByLabel("Horizontal", { exact: true }).check();
  await page.getByLabel("Top").check();
  await openOutput(page);
  await page.getByLabel("PNG", { exact: true }).check();
  await expect(status(page)).toHaveText("Output size: 304 × 400 px.");
  const { name, pixels } = await combineAndRead(page, "Download PNG", [[0, 0]]);
  expect(name).toBe("transparent-combined.png");
  expect(pixels[0]).toEqual([255, 0, 0, 255]);
});

test("a grid of three tiny images in two columns", async ({ page }) => {
  await page
    .getByLabel("Add images")
    .setInputFiles([fixture("tiny.webp"), fixture("tiny.bmp"), fixture("tiny.gif")]);
  await expect(rows(page)).toHaveCount(3);
  await page.getByLabel("Grid").check();
  await expect(status(page)).toHaveText("Output size: 4 × 4 px.");
  await page.getByLabel(/^Columns/).fill("3");
  await expect(status(page)).toHaveText("Output size: 6 × 2 px.");
});

/** A solid red RGB PNG, built here so the test needs no large fixture file. */
function redPng(width: number, height: number): Buffer {
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, Buffer.from([255, 0, 0]))]);
  const raw = Buffer.concat(Array.from({ length: height }, () => row));
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

test("past the canvas limit the page warns, and the result is scaled down to fit", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const tall = redPng(4, 35_000);
  await page.getByLabel("Add images").setInputFiles([
    { name: "tall-1.png", mimeType: "image/png", buffer: tall },
    { name: "tall-2.png", mimeType: "image/png", buffer: tall },
  ]);
  await expect(rows(page)).toHaveCount(2);
  await expect(status(page)).toContainText("Output size: 4 × 70000 px.");
  // Measured on 12 December 2026 (D-106): Chromium and Firefox refuse a canvas side over 65,535
  // pixels, so 4 x 70,000 is too big there. WebKit limits only the area (16,384 squared), so it
  // fits there; its area limit is proven by the engine test with the same search.
  const limited = test.info().project.name !== "webkit";
  if (limited) await expect(status(page)).toContainText("scales the whole image down to fit");
  else await page.waitForTimeout(500);
  const warned = (await status(page).textContent())?.includes("scales the whole image down");
  expect(warned).toBe(limited);
  const { width, height } = await combineAndRead(page, "Download PNG", []);
  if (warned === true) {
    expect(height).toBeLessThanOrEqual(65_535);
    expect(height).toBeGreaterThan(65_000);
    await expect(page.getByRole("figure").filter({ hasText: "Result" })).toContainText(
      "scaled down to fit",
    );
  } else {
    expect([width, height]).toEqual([4, 70_000]);
  }
});

test("the preview follows the layout before the run", async ({ page }) => {
  await page
    .getByLabel("Add images")
    .setInputFiles([fixture("phone-gps.jpg"), fixture("transparent.png")]);
  const images = page.getByRole("region", { name: "Preview", exact: true }).locator("img");
  await expect(images).toHaveCount(2);
  const top = async (index: number) => (await images.nth(index).boundingBox())?.y ?? 0;
  await expect.poll(async () => (await top(1)) > (await top(0))).toBe(true);
  await page.getByLabel("Horizontal").check();
  const left = async (index: number) => (await images.nth(index).boundingBox())?.x ?? 0;
  await expect.poll(async () => (await left(1)) > (await left(0))).toBe(true);
});
