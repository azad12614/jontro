// Resize image (PRD tool 16, M3 step 5): the real tool page, in all three browsers. The shape is
// always kept (D-102), and downscaling halves step by step (D-097).
import { readFile } from "node:fs/promises";

import { expect, type Download, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { fixture } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

async function open(page: Page): Promise<void> {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/resize-image/");
  await waitForToolPrepared(page);
}

const rows = (page: Page) => page.getByRole("region", { name: "Input tray" }).getByRole("listitem");

async function add(page: Page, names: readonly string[]): Promise<void> {
  await page.getByLabel("Add images").setInputFiles(names.map((name) => fixture(name)));
  await expect(rows(page)).toHaveCount(names.length);
}

/** Resizes what is in the tray and downloads the result. */
async function resizeAndDownload(page: Page, button: string): Promise<Download> {
  await page.getByRole("button", { name: /^Resize/ }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: button }).click();
  return download;
}

/** The browser's own decode of the bytes: width, height and the alpha at (x, 0). */
async function decoded(page: Page, bytes: Uint8Array, x = 0) {
  return page.evaluate(
    async ({ base64, x }) => {
      const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data]));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      context?.drawImage(bitmap, 0, 0);
      const alpha = context?.getImageData(x, 0, 1, 1).data[3];
      return { width: bitmap.width, height: bitmap.height, alpha };
    },
    { base64: Buffer.from(bytes).toString("base64"), x },
  );
}

test("a width alone: the height follows, and the JPG stays a JPG", async ({ page }) => {
  await open(page);
  await add(page, ["large-photo.jpg"]);
  await page.getByLabel("Width (px)").fill("600");
  const download = await resizeAndDownload(page, "Download JPG");
  expect(download.suggestedFilename()).toBe("large-photo-resized.jpg");
  const bytes = await readFile(await download.path());
  expect(await decoded(page, bytes)).toMatchObject({ width: 600, height: 400 });
});

test("a width and a height make a box: an upright photo fits by its height", async ({ page }) => {
  await open(page);
  // Stored 400 x 300 with orientation 6: upright it is 300 x 400.
  await add(page, ["phone-gps.jpg"]);
  await page.getByLabel("Width (px)").fill("200");
  await page.getByLabel("Height (px)").fill("200");
  const bytes = await readFile(await (await resizeAndDownload(page, "Download JPG")).path());
  expect(await decoded(page, bytes)).toMatchObject({ width: 150, height: 200 });
});

test("a percent resizes a batch into one ZIP with unique names", async ({ page }) => {
  await open(page);
  await add(page, ["tiny.webp", "tiny.bmp"]);
  await page.getByLabel("Percent", { exact: true }).check();
  await page.getByLabel("Percent (%)").fill("300");
  const download = await resizeAndDownload(page, "Download ZIP (2 images)");
  expect(download.suggestedFilename()).toBe("resized-images.zip");
  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(Object.keys(files).sort()).toEqual(["tiny-resized-2.webp", "tiny-resized.webp"]);
  for (const bytes of Object.values(files)) {
    expect(await decoded(page, bytes)).toMatchObject({ width: 6, height: 6 });
  }
});

test("a preset sets the longest side, and a PNG keeps its transparency", async ({ page }) => {
  await open(page);
  await add(page, ["transparent.png"]);
  await page.getByLabel("Preset").check();
  await page.getByLabel("Longest side").selectOption("640");
  const download = await resizeAndDownload(page, "Download PNG");
  expect(download.suggestedFilename()).toBe("transparent-resized.png");
  const bytes = await readFile(await download.path());
  expect(await decoded(page, bytes, 639)).toEqual({ width: 640, height: 640, alpha: 0 });
});

test("a bad number blocks Resize, and a size past the canvas limit is refused", async ({
  page,
}) => {
  await open(page);
  await add(page, ["large-photo.jpg"]);
  const resize = page.getByRole("button", { name: /^Resize/ });
  await expect(resize).toBeDisabled();
  await page.getByLabel("Width (px)").fill("12.5");
  await expect(page.getByText("Type a whole number from 1 to 65535.")).toBeVisible();
  await expect(resize).toBeDisabled();
  await page.getByLabel("Width (px)").fill("65535");
  await resize.click();
  await expect(page.getByRole("alert")).toContainText("That size is too big for this browser.");
});
