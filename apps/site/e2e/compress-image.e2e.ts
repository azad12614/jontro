// Compress image (PRD tool 15, M3 step 5): the real tool page, in all three browsers. A target size
// is reached by quality first, then by pixel size (D-091); a file that cannot get smaller stays
// unchanged (D-037).
import { readFile } from "node:fs/promises";

import { expect, type Download, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { fixture, openOutput } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

async function open(page: Page): Promise<void> {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/compress-image/");
  await waitForToolPrepared(page);
}

const rows = (page: Page) => page.getByRole("region", { name: "Input tray" }).getByRole("listitem");

async function add(page: Page, names: readonly string[]): Promise<void> {
  await page.getByLabel("Add images").setInputFiles(names.map((name) => fixture(name)));
  await expect(rows(page)).toHaveCount(names.length);
}

async function compress(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Compress/ }).click();
  await expect(page.getByRole("status").filter({ hasText: /smaller|unchanged/ })).toBeVisible();
}

async function download(page: Page, button: string): Promise<Download> {
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: button }).click();
  return event;
}

/** The browser's own decode of the bytes: width and height. */
async function size(page: Page, bytes: Uint8Array) {
  return page.evaluate(async (base64) => {
    const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([data]));
    return { width: bitmap.width, height: bitmap.height };
  }, Buffer.from(bytes).toString("base64"));
}

async function setTarget(page: Page, kb: string): Promise<void> {
  await page.getByLabel("Target size", { exact: true }).check();
  await page.getByLabel("Target size (KB)").fill(kb);
}

test("a quality makes a big photo smaller at the same pixel size", async ({ page }) => {
  await open(page);
  await add(page, ["large-photo.jpg"]);
  await compress(page);
  await expect(page.getByRole("status")).toContainText(/^1\.3 MB to \d+ KB: \d+% smaller\.$/);
  const file = await download(page, "Download JPG");
  expect(file.suggestedFilename()).toBe("large-photo-compressed.jpg");
  const bytes = await readFile(await file.path());
  expect(bytes.byteLength).toBeLessThan(1_000_000);
  expect(await size(page, bytes)).toEqual({ width: 2400, height: 1600 });
});

test("a 20 KB target is met, by a smaller pixel size once quality is not enough", async ({
  page,
}) => {
  await open(page);
  await add(page, ["large-photo.jpg"]);
  await setTarget(page, "20");
  await compress(page);
  await expect(page.getByRole("status")).not.toContainText("could not reach");
  const bytes = await readFile(await (await download(page, "Download JPG")).path());
  expect(bytes.byteLength).toBeLessThanOrEqual(20_000);
  const { width, height } = await size(page, bytes);
  expect(width).toBeLessThan(2400);
  expect(width / height).toBeCloseTo(1.5, 1);
});

test("a PNG meets a target by its pixel size alone", async ({ page }) => {
  await open(page);
  await add(page, ["large-photo.jpg"]);
  await openOutput(page);
  await page.getByLabel("PNG").check();
  await setTarget(page, "200");
  await compress(page);
  const file = await download(page, "Download PNG");
  expect(file.suggestedFilename()).toBe("large-photo-compressed.png");
  const bytes = await readFile(await file.path());
  expect(bytes.byteLength).toBeLessThanOrEqual(200_000);
  expect(bytes.subarray(1, 4).toString("latin1")).toBe("PNG");
});

test("an image that cannot get smaller stays unchanged, by name too", async ({ page }) => {
  await open(page);
  await add(page, ["already-small.jpg"]);
  await compress(page);
  await expect(page.getByRole("status")).toHaveText(
    "This image is already small. Compress could not make it smaller, so it is unchanged.",
  );
  await expect(page.getByRole("button", { name: "Download JPG" })).toBeDisabled();

  await add(page, ["large-photo.jpg"]);
  await compress(page);
  await expect(page.getByRole("status")).toContainText("1 image is already small, so unchanged.");
  const zip = await download(page, "Download ZIP (2 images)");
  expect(zip.suggestedFilename()).toBe("compressed-images.zip");
  const files = unzipSync(new Uint8Array(await readFile(await zip.path())));
  expect(Object.keys(files).sort()).toEqual(["already-small.jpg", "large-photo-compressed.jpg"]);
  const original = await readFile(fixture("already-small.jpg"));
  expect(Buffer.from(files["already-small.jpg"] ?? []).equals(original)).toBe(true);
});

test("a bad target blocks Compress", async ({ page }) => {
  await open(page);
  await add(page, ["large-photo.jpg"]);
  await setTarget(page, "0");
  await expect(page.getByText("Type a whole number from 1 to 1000000.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Compress/ })).toBeDisabled();
});
