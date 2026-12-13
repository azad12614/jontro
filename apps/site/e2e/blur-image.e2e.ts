// Blur and pixelate (PRD tool 21, M3 step 8): the real tool page, in all three browsers. Each box has
// its own effect (D-108); inside a box no original pixel is left, outside it nothing changes.
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { fixture, openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/blur-image/");
  await waitForToolPrepared(page);
  // Stored 400 x 300 with orientation 6: upright it is 300 x 400.
  await page.getByLabel("Add an image").setInputFiles(fixture("phone-gps.jpg"));
  await expect(page.getByLabel("X (px)")).toBeVisible();
});

async function setBox(page: Page, x: number, y: number, width: number, height: number) {
  // Size first, so the new position always fits inside the image.
  await page.getByLabel("Width (px)").fill(String(width));
  await page.getByLabel("Height (px)").fill(String(height));
  await page.getByLabel("X (px)").fill(String(x));
  await page.getByLabel("Y (px)").fill(String(y));
}

/** Applies, downloads the PNG, and gives the RGBA pixels at the points in it and in the original. */
async function applyAndRead(page: Page, points: readonly [number, number][]) {
  await openOutput(page);
  await page.getByLabel("PNG", { exact: true }).check();
  await page.getByRole("button", { name: /^Apply/ }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("phone-gps-blurred.png");
  const result = await readFile(await (await download).path());
  const original = await readFile(fixture("phone-gps.jpg"));
  return page.evaluate(
    async ({ files, points }) => {
      const read = async (base64: string) => {
        const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([data]));
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
        context?.drawImage(bitmap, 0, 0);
        return points.map(([x, y]) => [...(context?.getImageData(x, y, 1, 1).data ?? [])]);
      };
      return { after: await read(files[0] ?? ""), before: await read(files[1] ?? "") };
    },
    { files: [result.toString("base64"), original.toString("base64")], points },
  );
}

test("a black box covers its pixels, and the rest stays exactly as it was", async ({ page }) => {
  await setBox(page, 0, 0, 100, 100);
  await page.getByLabel("Black box").check();
  const { after, before } = await applyAndRead(page, [
    [50, 50],
    [99, 99],
    [100, 100],
    [250, 350],
  ]);
  expect(after[0]).toEqual([0, 0, 0, 255]);
  expect(after[1]).toEqual([0, 0, 0, 255]);
  expect(after[2]).toEqual(before[2]);
  expect(after[3]).toEqual(before[3]);
});

test("two boxes with their own effects; a click selects, and a box can go", async ({ page }) => {
  await setBox(page, 0, 0, 100, 100);
  await page.getByRole("button", { name: "Add box" }).click();
  await expect(page.getByRole("group", { name: "Effect for box 2" })).toBeVisible();
  await page.getByLabel("Pixelate").check();
  await setBox(page, 200, 300, 100, 100);
  await page.getByRole("button", { name: "Select Box 1, blur" }).click();
  await expect(page.getByRole("group", { name: "Effect for box 1" })).toBeVisible();
  await expect(page.getByLabel("Blur", { exact: true })).toBeChecked();

  // A 100 px box has 13 px blocks (an eighth): two pixels in one block are the same.
  const { after, before } = await applyAndRead(page, [
    [201, 301],
    [210, 310],
    [50, 50],
  ]);
  expect(after[0]).toEqual(after[1]);
  expect(after[0]).not.toEqual(before[0]);
  expect(after[2]).not.toEqual(before[2]);
  expect(after[2]).not.toEqual([0, 0, 0, 255]);

  await page.getByRole("button", { name: "Delete box 1" }).click();
  await expect(page.getByRole("button", { name: /^Select Box/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Delete box 1" })).toBeDisabled();
});
