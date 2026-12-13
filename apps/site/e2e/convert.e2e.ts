// Convert image (PRD tool 17, M3 step 4a): the real tool page, in all three browsers. It also proves
// the shared image parts: the format picker, before and after, and ?webp-fallback (D-098).
import { readFile } from "node:fs/promises";

import { expect, type Download, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { fixture } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

async function open(page: Page, search = ""): Promise<void> {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto(`/images/convert-image/${search}`);
  await waitForToolPrepared(page);
}

const rows = (page: Page) => page.getByRole("region", { name: "Input tray" }).getByRole("listitem");

/** Converts what is in the tray and downloads the result. */
async function convertAndDownload(page: Page, button: string): Promise<Download> {
  await page.getByRole("button", { name: /^Convert/ }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: button }).click();
  return download;
}

/** The browser's own decode of the bytes: width, height and the RGBA pixel at (x, y). */
async function decoded(page: Page, bytes: Buffer, type: string, x: number, y: number) {
  return page.evaluate(
    async ({ base64, type, x, y }) => {
      const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([data], { type }));
      const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
      context?.drawImage(bitmap, 0, 0);
      const pixel = [...(context?.getImageData(x, y, 1, 1).data ?? [])];
      return { width: bitmap.width, height: bitmap.height, pixel };
    },
    { base64: bytes.toString("base64"), type, x, y },
  );
}

test("a transparent PNG becomes a JPG with white behind the transparent half", async ({ page }) => {
  await open(page);
  await page.getByLabel("Add images").setInputFiles(fixture("transparent.png"));
  await expect(rows(page)).toHaveCount(1);
  const download = await convertAndDownload(page, "Download JPG");
  expect(download.suggestedFilename()).toBe("transparent-converted.jpg");
  const bytes = await readFile(await download.path());
  const red = await decoded(page, bytes, "image/jpeg", 0, 0);
  const clear = await decoded(page, bytes, "image/jpeg", 3, 0);
  expect(red.pixel[0]).toBeGreaterThan(200);
  expect(clear.pixel.slice(0, 3).every((channel) => channel > 240)).toBe(true);
});

test("?webp-fallback makes a WebP with our own encoder: upright, no EXIF", async ({ page }) => {
  const wasm: string[] = [];
  page.on("response", (response) => {
    if (new URL(response.url()).pathname.endsWith(".wasm")) wasm.push(response.url());
  });
  await open(page, "?webp-fallback");
  await page.getByLabel("Add images").setInputFiles(fixture("phone-gps.jpg"));
  await expect(rows(page)).toHaveCount(1);
  await page.getByLabel("WebP").check();
  const download = await convertAndDownload(page, "Download WEBP");
  expect(download.suggestedFilename()).toBe("phone-gps-converted.webp");
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(8, 12).toString("latin1")).toBe("WEBP");
  // Stored 400 x 300 with orientation 6: the browser turns it, so the WebP is 300 x 400.
  expect(await decoded(page, bytes, "image/webp", 0, 0)).toMatchObject({ width: 300, height: 400 });
  const text = bytes.toString("latin1");
  for (const gone of ["Exif", "EXIF", "Fixture Cam", "Xmp Fixture Author"]) {
    expect(text).not.toContain(gone);
  }
  expect(wasm).toHaveLength(1);
  // The Worker made that request: the Done panel and the log must still count it (D-051).
  await expect(page.getByText("1 request while it ran. The network log lists them.")).toBeVisible();
  await expect(page.getByText("The page made 1 request after you added a file")).toBeVisible();
});

test("several images download as one ZIP with unique names", async ({ page }) => {
  await open(page);
  await page.getByLabel("Add images").setInputFiles([fixture("tiny.webp"), fixture("tiny.bmp")]);
  await expect(rows(page)).toHaveCount(2);
  await page.getByLabel("PNG").check();
  const download = await convertAndDownload(page, "Download ZIP (2 images)");
  expect(download.suggestedFilename()).toBe("converted-images.zip");
  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(Object.keys(files).sort()).toEqual(["tiny-converted-2.png", "tiny-converted.png"]);
});

test("an animated WebP gets the first-frame note, and a PDF is refused", async ({ page }) => {
  await open(page);
  await page.getByLabel("Add images").setInputFiles(fixture("animated.webp"));
  await expect(page.getByRole("note")).toHaveText(
    "animated.webp will lose its animation (only the first frame is used).",
  );
  await page.getByLabel("Add images").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("alert")).toContainText("hello.pdf");
  await expect(rows(page)).toHaveCount(1);
});

test("the picker shows only what the format uses, and before and after show sizes", async ({
  page,
}) => {
  await open(page);
  await expect(page.getByLabel(/^Quality/)).toBeVisible();
  await expect(page.getByLabel("Background for transparent areas")).toBeVisible();
  await page.getByLabel("PNG").check();
  await expect(page.getByLabel(/^Quality/)).toHaveCount(0);
  await expect(page.getByLabel("Background for transparent areas")).toHaveCount(0);
  await page.getByLabel("WebP").check();
  await expect(page.getByLabel(/^Quality/)).toBeVisible();
  await expect(page.getByLabel("Background for transparent areas")).toHaveCount(0);

  await page.getByLabel("Add images").setInputFiles(fixture("phone-gps.jpg"));
  const preview = page.getByRole("region", { name: "Before and after" });
  // Shown the right way up, as the browser applies the EXIF orientation.
  await expect(preview.getByRole("figure").first()).toContainText("300 × 400 px");
  await page.getByRole("button", { name: /^Convert/ }).click();
  await expect(preview.getByRole("figure").nth(1)).toContainText(
    /KB · 300 × 400 px · (\d+% (smaller|bigger)|about the same size)/,
  );
});
