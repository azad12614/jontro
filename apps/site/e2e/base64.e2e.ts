// Image to Base64 (PRD tool 26, M3 step 9): the real tool page, in all three browsers. Our own
// encoder gives exactly Node's Base64, and the data URL names the type from the file's bytes (D-112).
import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/image-to-base64/");
  // No Worker here: wait for the island itself to be live.
  await page.locator("astro-island:not([ssr])").first().waitFor({ state: "attached" });
});

test("a PNG gives its exact Base64 and a PNG data URL, with sizes", async ({ page }) => {
  await page.getByLabel("Add an image").setInputFiles(fixture("transparent.png"));
  const base64 = (await readFile(fixture("transparent.png"))).toString("base64");
  await expect(page.getByLabel(/^Base64/)).toHaveValue(base64);
  await expect(page.getByLabel(/^Data URL/)).toHaveValue(`data:image/png;base64,${base64}`);
  await expect(page.getByRole("status")).toContainText("about a third bigger");
  await expect(page.getByRole("button", { name: "Copy data url" })).toBeVisible();
});

test("the type comes from the bytes, not the name, and a non-image is refused", async ({
  page,
}) => {
  // A tiny JPEG: a big one makes WebKit fill the field too slowly under full-suite load.
  const jpeg = await readFile(fixture("orientation-6.jpg"));
  await page
    .getByLabel("Add an image")
    .setInputFiles({ name: "photo.png", mimeType: "image/png", buffer: jpeg });
  await expect(page.getByLabel(/^Data URL/)).toHaveValue(/^data:image\/jpeg;base64,\/9j\//);
  await page
    .getByLabel("Add an image")
    .setInputFiles({ name: "notes.png", mimeType: "image/png", buffer: Buffer.from("hello") });
  await expect(page.getByRole("alert")).toHaveText(
    "notes.png is not a JPG, PNG, WebP, BMP or GIF image.",
  );
});
