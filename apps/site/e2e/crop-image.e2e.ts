// Crop image (PRD tool 18, M3 step 4b): the real tool page, in all three browsers. It also proves the
// region selector (D-094): number fields, dragging the box and a corner, and the arrow keys.
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { fixture, openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

async function open(page: Page, image: string, search = ""): Promise<void> {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto(`/images/crop-image/${search}`);
  await waitForToolPrepared(page);
  await page.getByLabel("Add an image").setInputFiles(fixture(image));
  await expect(page.getByLabel("Width (px)")).toBeVisible();
}

/** Crops, downloads, and returns the file name and the browser's decode of the result. */
async function cropAndRead(page: Page, button: string, points: readonly [number, number][]) {
  await page.getByRole("button", { name: "Crop image", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: button }).click();
  const bytes = await readFile(await (await download).path());
  const decoded = await page.evaluate(
    async ({ base64, points }) => {
      const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data]));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      context?.drawImage(bitmap, 0, 0);
      const pixels = points.map(([x, y]) => [...(context?.getImageData(x, y, 1, 1).data ?? [])]);
      return { width: bitmap.width, height: bitmap.height, pixels };
    },
    { base64: bytes.toString("base64"), points },
  );
  return { name: (await download).suggestedFilename(), bytes, ...decoded };
}

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });

test("the fields crop the upright photo to the exact box, in its own format", async ({ page }) => {
  await open(page, "phone-gps.jpg");
  // Stored 400 x 300 with orientation 6: shown, and cropped, as 300 x 400.
  await expect(field(page, "Width (px)")).toHaveValue("300");
  await expect(field(page, "Height (px)")).toHaveValue("400");
  await field(page, "X (px)").fill("10");
  await field(page, "Y (px)").fill("20");
  await field(page, "Width (px)").fill("100");
  await field(page, "Height (px)").fill("50");
  const result = await cropAndRead(page, "Download JPG", []);
  expect(result.name).toBe("phone-gps-cropped.jpg");
  expect([result.width, result.height]).toEqual([100, 50]);
  expect(result.bytes.toString("latin1")).not.toContain("Fixture Cam");
});

test("turn right and flip across act on the pixels as the preview shows", async ({ page }) => {
  // transparent.png is 4 x 4: left half red, right half transparent.
  await open(page, "transparent.png");
  await page.getByRole("button", { name: "Turn right" }).click();
  const turned = await cropAndRead(page, "Download PNG", [
    [0, 0],
    [0, 3],
  ]);
  // Turned clockwise, the red left half is now the top half.
  expect(turned.pixels[0]?.[3]).toBe(255);
  expect(turned.pixels[1]?.[3]).toBe(0);

  await page.getByRole("button", { name: "Turn left" }).click();
  await page.getByRole("button", { name: "Flip across" }).click();
  const flipped = await cropAndRead(page, "Download PNG", [
    [0, 0],
    [3, 0],
  ]);
  expect(flipped.pixels[0]?.[3]).toBe(0);
  expect(flipped.pixels[1]?.[3]).toBe(255);
});

test("a circle locks 1:1 and leaves the corners transparent in PNG", async ({ page }) => {
  await open(page, "phone-gps.jpg");
  await page.getByLabel("Circle").check();
  await expect(page.getByLabel("16:9")).toHaveCount(0);
  await expect(field(page, "Width (px)")).toHaveValue("300");
  await expect(field(page, "Height (px)")).toHaveValue("300");
  await openOutput(page);
  await page.getByLabel("PNG").check();
  const result = await cropAndRead(page, "Download PNG", [
    [0, 0],
    [150, 150],
  ]);
  expect([result.width, result.height]).toEqual([300, 300]);
  expect(result.pixels[0]?.[3]).toBe(0);
  expect(result.pixels[1]?.[3]).toBe(255);
});

test("a ratio sets the box, and the box moves by drag and by the arrow keys", async ({ page }) => {
  await open(page, "phone-gps.jpg");
  await page.getByLabel("16:9").check();
  await expect(field(page, "Width (px)")).toHaveValue("300");
  await expect(field(page, "Height (px)")).toHaveValue("169");
  await expect(field(page, "Y (px)")).toHaveValue("115");

  const box = page.getByRole("group", { name: /^Crop box/ });
  await box.focus();
  await page.keyboard.press("ArrowUp");
  await expect(field(page, "Y (px)")).toHaveValue("114");
  await page.keyboard.press("Shift+ArrowUp");
  await expect(field(page, "Y (px)")).toHaveValue("104");

  // The stage draws the 300 x 400 photo taller than it is: one CSS pixel is under one image pixel.
  // The mouse works in the viewport, so the box must be on screen first.
  await box.scrollIntoViewIfNeeded();
  const area = await box.boundingBox();
  if (area === null) throw new Error("The crop box is not drawn");
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2 + 200, { steps: 5 });
  await page.mouse.up();
  await expect(field(page, "Y (px)")).not.toHaveValue("104");
});

test("dragging a corner resizes the box and keeps the opposite corner", async ({ page }) => {
  await open(page, "phone-gps.jpg");
  const handle = page.getByRole("button", { name: "Resize from the bottom right corner" });
  await handle.scrollIntoViewIfNeeded();
  const at = await handle.boundingBox();
  if (at === null) throw new Error("The corner handle is not drawn");
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x - 100, at.y - 150, { steps: 5 });
  await page.mouse.up();
  await expect(field(page, "X (px)")).toHaveValue("0");
  await expect(field(page, "Y (px)")).toHaveValue("0");
  const width = Number(await field(page, "Width (px)").inputValue());
  expect(width).toBeLessThan(300);
  expect(width).toBeGreaterThan(100);
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await expect(field(page, "Width (px)")).toHaveValue(String(width + 1));
});

test("?webp-fallback crops to WebP through our encoder, and a PDF is refused", async ({ page }) => {
  await open(page, "transparent.png", "?webp-fallback");
  await openOutput(page);
  await page.getByLabel("WebP").check();
  const result = await cropAndRead(page, "Download WEBP", []);
  expect(result.name).toBe("transparent-cropped.webp");
  expect(result.bytes.subarray(8, 12).toString("latin1")).toBe("WEBP");

  // The Photo Stage takes the tray's place: remove the image to add another (D-128).
  await page.getByRole("button", { name: "Remove transparent.png" }).click();
  await page.getByLabel("Add an image").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("alert")).toContainText("hello.pdf");
});
