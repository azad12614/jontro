// Browser facts the image tools depend on (TECH.md, "File format claims to verify", M1). They run in
// all three browsers, so a browser update that changes one of them fails CI.
import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/");
});

test("JPEG encoding turns transparent pixels black", async ({ page }) => {
  const pixel = await page.evaluate(async () => {
    // Chromium cannot encode a canvas that never had a rendering context. Tools always draw first.
    const canvas = new OffscreenCanvas(4, 4);
    canvas.getContext("2d"); // fully transparent
    const jpeg = await canvas.convertToBlob({ type: "image/jpeg" });
    const decoded = await createImageBitmap(jpeg);
    const reader = new OffscreenCanvas(4, 4).getContext("2d");
    reader?.drawImage(decoded, 0, 0);
    return [...(reader?.getImageData(1, 1, 1, 1).data ?? [])];
  });
  // So "transparent to JPEG" must paint a background first (PRD: white, or a chosen colour).
  expect(pixel.slice(0, 3).every((channel) => channel < 10)).toBe(true);
});

test("createImageBitmap applies EXIF orientation by default", async ({ page }) => {
  const fixture = await readFile(
    new URL("../../../packages/engine/fixtures/orientation-6.jpg", import.meta.url),
  );
  const size = await page.evaluate(
    async (bytes) => {
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(bytes)], { type: "image/jpeg" }),
      );
      return [bitmap.width, bitmap.height];
    },
    [...fixture],
  );
  // Stored as 4x2 with orientation 6, so the right way up is 2x4.
  expect(size).toEqual([2, 4]);
});

test("WebP encoding works in all three test browsers", async ({ page }) => {
  const type = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(2, 2);
    canvas.getContext("2d");
    return (await canvas.convertToBlob({ type: "image/webp" })).type;
  });
  // Playwright's WebKit on Linux encodes WebP. Safari on macOS is a different build and is reported
  // to fall back to PNG (D-028), which CI cannot test. encodeImage turns any fallback into an error.
  expect(type).toBe("image/webp");
});
