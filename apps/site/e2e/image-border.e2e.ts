// Border and rounded corners (PRD tool 24, M3 step 7): the real tool page, in all three browsers.
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { fixture, openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/image-border/");
  await waitForToolPrepared(page);
  // Stored 400 x 300 with orientation 6: upright it is 300 x 400.
  await page.getByLabel("Add an image").setInputFiles(fixture("phone-gps.jpg"));
  await expect(page.getByLabel(/^Border width/)).toBeVisible();
});

/** Runs, downloads, and gives the file name, size and the RGBA pixels asked for. */
async function runAndRead(page: Page, button: string, points: readonly [number, number][]) {
  await page.getByRole("button", { name: "Add border" }).click();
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
        size: `${String(bitmap.width)} x ${String(bitmap.height)}`,
        pixels: points.map(([x, y]) => [...(context?.getImageData(x, y, 1, 1).data ?? [])]),
      };
    },
    { base64: bytes.toString("base64"), points },
  );
  return { name: (await download).suggestedFilename(), ...read };
}

test("a red border outside the photo, with see-through round corners in PNG", async ({ page }) => {
  // The starting frame: a 9 px border (3% of 300) and 15 px corners (5%).
  await expect(page.getByRole("figure").first()).toContainText("318 × 418 px");
  await page.getByLabel("Border colour").fill("#ff0000");
  await openOutput(page);
  await page.getByLabel("PNG").check();
  const { name, size, pixels } = await runAndRead(page, "Download PNG", [
    [0, 0],
    [159, 3],
  ]);
  expect(name).toBe("phone-gps-border.png");
  expect(size).toBe("318 x 418");
  expect(pixels[0]?.[3]).toBe(0);
  expect(pixels[1]).toEqual([255, 0, 0, 255]);
});

test("no border and no radius give the photo back at its own size", async ({ page }) => {
  await page.getByLabel(/^Border width/).fill("0");
  await page.getByLabel(/^Corner radius/).fill("0");
  await expect(page.getByRole("figure").first()).toContainText("300 × 400 px");
  const { name, size } = await runAndRead(page, "Download JPG", []);
  expect(name).toBe("phone-gps-border.jpg");
  expect(size).toBe("300 x 400");
});

test("JPG round corners get the background colour, and the page says so", async ({ page }) => {
  await expect(page.getByText("JPG has no transparency")).toBeVisible();
  const { pixels } = await runAndRead(page, "Download JPG", [[0, 0]]);
  expect(pixels[0]?.slice(0, 3).every((channel) => channel > 240)).toBe(true);
  expect(pixels[0]?.[3]).toBe(255);
});
