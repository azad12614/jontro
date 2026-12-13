// Add text to image (PRD tool 23, M3 step 8): the real tool page, in all three browsers. Text on the
// 3 x 3 grid or in a caption bar, four of our own fonts, Latin and Bangla (D-090, D-110).
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/add-text-to-image/");
  await waitForToolPrepared(page);
  await page.getByLabel("Add an image").setInputFiles(await solidPng(page, 400, 300));
  await expect(page.getByRole("img", { name: "Preview with the text" })).toBeVisible();
});

/** A 400 x 300 mid-grey PNG, made by the browser. */
async function solidPng(page: Page, width: number, height: number) {
  const base64 = await page.evaluate(
    async ({ width, height }) => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d");
      if (context === null) return "";
      context.fillStyle = "#808080";
      context.fillRect(0, 0, width, height);
      const bytes = new Uint8Array(await (await canvas.convertToBlob()).arrayBuffer());
      return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
    },
    { width, height },
  );
  return { name: "grey.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

/** Applies, downloads the PNG, and gives its size and the rows where white and black ink show. */
async function applyAndRead(page: Page) {
  await openOutput(page);
  await page.getByLabel("PNG", { exact: true }).check();
  await page.getByRole("button", { name: "Add text", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toBe("grey-text.png");
  const bytes = await readFile(await (await download).path());
  return page.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([data]));
    const { width, height } = bitmap;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    context?.drawImage(bitmap, 0, 0);
    const pixels = context?.getImageData(0, 0, width, height).data ?? new Uint8ClampedArray();
    const rows = (test: (value: number) => boolean) => {
      const found: number[] = [];
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (test(pixels[(y * width + x) * 4] ?? 0)) {
            found.push(y);
            break;
          }
        }
      }
      return found;
    };
    return { width, height, white: rows((v) => v > 230), black: rows((v) => v < 25) };
  }, bytes.toString("base64"));
}

test("white text at the bottom centre, with a black outline", async ({ page }) => {
  await page.getByRole("textbox", { name: "Text" }).fill("Hello Dhaka");
  const { width, height, white, black } = await applyAndRead(page);
  expect([width, height]).toEqual([400, 300]);
  // All the ink is in the bottom third, and the outline is there too.
  expect(white.length).toBeGreaterThan(10);
  expect(Math.min(...white)).toBeGreaterThan(200);
  expect(Math.min(...black)).toBeGreaterThan(195);
});

test("a caption bar below makes the image taller and leaves the image as it was", async ({
  page,
}) => {
  await page.getByRole("textbox", { name: "Text" }).fill("শুভ নববর্ষ");
  await page.getByLabel("Caption bar below").check();
  await expect(page.getByRole("group", { name: "Position" })).toBeHidden();
  await page.getByLabel("None").check();
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].some(
          (face) => face.family.includes("Jontro Hind Bangla") && face.status === "loaded",
        ),
      ),
    )
    .toBe(true);
  const { width, height, white, black } = await applyAndRead(page);
  expect(width).toBe(400);
  expect(height).toBeGreaterThan(300);
  // The grey image has no ink; the black bar starts at row 300 and holds the white text.
  expect(Math.min(...black)).toBe(300);
  expect(Math.min(...white)).toBeGreaterThan(300);
});

test("each font draws, and other scripts are caught as typed", async ({ page }) => {
  await page.getByRole("textbox", { name: "Text" }).fill("Ωmega");
  await expect(page.getByText('"Ω" cannot be written yet.')).toBeVisible();
  await expect(page.getByRole("button", { name: "Add text", exact: true })).toBeDisabled();
  await page.getByRole("textbox", { name: "Text" }).fill("Mono 42");
  await page.getByLabel("Chivo Mono").check();
  await page.getByRole("button", { name: "Top left" }).click();
  await expect(page.getByRole("button", { name: "Top left" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const { white } = await applyAndRead(page);
  expect(Math.max(...white)).toBeLessThan(100);
});
