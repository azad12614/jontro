// Image to PDF (PRD tool 4, M2 step 7c, D-076): the real tool page, in all three browsers.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/image-to-pdf/");
  await waitForToolPrepared(page);
});

const rows = (page: Page) => page.getByRole("region", { name: "Input tray" }).getByRole("listitem");

test("all five image types become one PDF, one page each, in the order set", async ({ page }) => {
  const names = ["orientation-6.jpg", "transparent.png", "tiny.webp", "tiny.bmp", "tiny.gif"];
  await page.getByLabel("Add images").setInputFiles(names.map(fixture));
  await expect(rows(page)).toHaveCount(5);
  await page.getByRole("button", { name: "Move tiny.gif up" }).click();
  await expect(rows(page).nth(3)).toContainText("tiny.gif");
  await page.getByLabel("A4").check();
  await page.getByLabel("Small (10 mm)").check();
  await page.getByLabel("Output file name").fill("trip-photos");
  await page.getByRole("button", { name: "Make PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF (5 pages)" }).click();
  expect((await download).suggestedFilename()).toBe("trip-photos.pdf");
  const bytes = await readFile(await (await download).path());
  expect(bytes.subarray(0, 5).toString("latin1")).toBe("%PDF-");
});

test("with the name field empty, one image downloads under its own name", async ({ page }) => {
  await page.getByLabel("Add images").setInputFiles(fixture("orientation-6.jpg"));
  await expect(page.getByLabel("Output file name")).toHaveAttribute(
    "placeholder",
    "orientation-6.pdf",
  );
  await page.getByRole("button", { name: "Make PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF (1 page)" }).click();
  expect((await download).suggestedFilename()).toBe("orientation-6.pdf");
});

test("an animated GIF says only its first frame is used", async ({ page }) => {
  await page.getByLabel("Add images").setInputFiles(fixture("animated.gif"));
  await expect(page.getByRole("note")).toHaveText(
    "animated.gif will lose its animation (only the first frame is used).",
  );
});

test("a damaged image and a PDF are refused on add, and the others stay", async ({ page }) => {
  const webp = Buffer.from("RIFF\x10\x00\x00\x00WEBPVP8 \x04\x00\x00\x00junk", "latin1");
  await page.getByLabel("Add images").setInputFiles(fixture("tiny.bmp"));
  await expect(rows(page)).toHaveCount(1);
  await page
    .getByLabel("Add images")
    .setInputFiles({ name: "broken.webp", mimeType: "image/webp", buffer: webp });
  await expect(page.getByRole("alert")).toContainText("broken.webp:");
  await expect(page.getByRole("alert")).toContainText("This image is damaged");
  await page.getByLabel("Add images").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("alert")).toContainText("hello.pdf:");
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Make PDF" })).toBeEnabled();
});
