// Filters (PRD tool 22, M3 step 8): the real tool page, in all three browsers. Our own pixel code
// gives the same bytes everywhere (D-092), and the preview is a small copy drawn in the Worker (D-093).
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { fixture, openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/image-filters/");
  await waitForToolPrepared(page);
});

const preview = (page: Page) => page.getByRole("img", { name: "Preview with the filters" });

/** The preview canvas: its size and the RGBA pixel at (x, y). */
async function previewPixel(page: Page, x: number, y: number) {
  return preview(page).evaluate(
    (canvas, [px, py]) => {
      if (!(canvas instanceof HTMLCanvasElement)) return undefined;
      const data = canvas.getContext("2d")?.getImageData(px ?? 0, py ?? 0, 1, 1).data;
      return { width: canvas.width, height: canvas.height, pixel: [...(data ?? [])] };
    },
    [x, y],
  );
}

/** Runs, downloads the PNG and gives its name and the RGBA pixels at (0, 0) and (3, 0). */
async function applyAndRead(page: Page) {
  await openOutput(page);
  await page.getByLabel("PNG", { exact: true }).check();
  await page.getByRole("button", { name: "Apply filters" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const bytes = await readFile(await (await download).path());
  const pixels = await page.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([data]));
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
    context?.drawImage(bitmap, 0, 0);
    return [0, 3].map((x) => [...(context?.getImageData(x, 0, 1, 1).data ?? [])]);
  }, bytes.toString("base64"));
  return { name: (await download).suggestedFilename(), pixels };
}

test("grayscale gives the exact same bytes in every browser, and alpha stays", async ({ page }) => {
  // 4 x 4: left half opaque red, right half fully transparent.
  await page.getByLabel("Add an image").setInputFiles(fixture("transparent.png"));
  await page.getByLabel("Grayscale").check();
  const { name, pixels } = await applyAndRead(page);
  expect(name).toBe("transparent-filtered.png");
  expect(pixels[0]).toEqual([54, 54, 54, 255]); // Rec. 709 luma of red: 0.2126 x 255
  expect(pixels[1]?.[3]).toBe(0);
});

test("a slider: contrast -100 turns red to mid grey", async ({ page }) => {
  await page.getByLabel("Add an image").setInputFiles(fixture("transparent.png"));
  await page.getByLabel(/^Contrast/).fill("-100");
  const { pixels } = await applyAndRead(page);
  expect(pixels[0]).toEqual([128, 128, 128, 255]);
});

test("the preview is a small copy, and it follows the settings", async ({ page }) => {
  await page.getByLabel("Add an image").setInputFiles(fixture("large-photo.jpg"));
  await expect(preview(page)).toBeVisible();
  // 2400 x 1600 drawn with its longest side at 800.
  await expect.poll(async () => (await previewPixel(page, 0, 0))?.width).toBe(800);
  const before = await previewPixel(page, 400, 266);
  expect(before?.height).toBe(533);
  await page.getByLabel("Invert").check();
  await expect
    .poll(async () => (await previewPixel(page, 400, 266))?.pixel)
    .toEqual(before?.pixel.map((value, index) => (index === 3 ? value : 255 - value)));
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect.poll(async () => (await previewPixel(page, 400, 266))?.pixel).toEqual(before?.pixel);
});
