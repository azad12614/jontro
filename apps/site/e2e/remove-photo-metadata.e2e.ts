// Remove photo metadata (PRD tool 19, M3 step 6): the real tool page, in all three browsers. It proves
// the M3 done-when line: a JPEG with GPS comes out without it, with the same pixels and its profile.
import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { fixture } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/images/remove-photo-metadata/");
  await waitForToolPrepared(page);
});

const rows = (page: Page) => page.getByRole("region", { name: "Input tray" }).getByRole("listitem");

/** Whether the browser decodes both to the same size and the same RGBA pixels. */
async function samePixels(page: Page, a: Uint8Array, b: Uint8Array) {
  return page.evaluate(
    async ({ first, second }) => {
      const pixels = async (base64: string) => {
        const data = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([data]));
        const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
        context?.drawImage(bitmap, 0, 0);
        return {
          size: `${String(bitmap.width)} x ${String(bitmap.height)}`,
          data: context?.getImageData(0, 0, bitmap.width, bitmap.height).data ?? [],
        };
      };
      const [x, y] = await Promise.all([pixels(first), pixels(second)]);
      const same =
        x.data.length === y.data.length && x.data.every((value, i) => value === y.data[i]);
      return { size: x.size, sameSize: x.size === y.size, same };
    },
    { first: Buffer.from(a).toString("base64"), second: Buffer.from(b).toString("base64") },
  );
}

test("a phone photo shows its GPS, then loses it with the same pixels, profile and way up", async ({
  page,
}) => {
  await page.getByLabel("Add images").setInputFiles(fixture("phone-gps.jpg"));
  const found = page.getByRole("table", { name: "Found in phone-gps.jpg" });
  await expect(found.getByRole("row", { name: /GPS position/ })).toContainText(
    "51.47722° N, 0.00139° W",
  );
  await expect(found.getByRole("row", { name: /Camera/ })).toContainText("Jontro Test Fixture Cam");
  await expect(found.getByRole("row", { name: /Colour profile/ })).toContainText("Kept");

  await page.getByRole("button", { name: "Remove metadata" }).click();
  await expect(page.getByRole("status")).toContainText("The pixels are unchanged");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download image" }).click();
  expect((await download).suggestedFilename()).toBe("phone-gps-clean.jpg");
  const cleaned = await readFile(await (await download).path());
  const text = cleaned.toString("latin1");
  for (const gone of [
    "Fixture Cam",
    "Xmp Fixture Author",
    "Iptc Fixture Author",
    "Comment Fixture",
  ]) {
    expect(text).not.toContain(gone);
  }
  expect(text).toContain("ICC_PROFILE");
  const original = await readFile(fixture("phone-gps.jpg"));
  // Still turned by its kept orientation: stored 400 x 300, shown 300 x 400.
  expect(await samePixels(page, original, cleaned)).toEqual({
    size: "300 x 400",
    sameSize: true,
    same: true,
  });
});

test("a PNG and a WebP come out clean in one ZIP, pixels unchanged", async ({ page }) => {
  const names = ["metadata.png", "metadata.webp"];
  await page.getByLabel("Add images").setInputFiles(names.map((name) => fixture(name)));
  await expect(rows(page)).toHaveCount(2);
  await expect(
    page
      .getByRole("table", { name: "Found in metadata.png" })
      .getByRole("row", { name: /Saved time/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Remove metadata from 2 images" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP (2 images)" }).click();
  expect((await download).suggestedFilename()).toBe("clean-images.zip");
  const files = unzipSync(new Uint8Array(await readFile(await (await download).path())));
  expect(Object.keys(files).sort()).toEqual(["metadata-clean.png", "metadata-clean.webp"]);
  for (const name of names) {
    const cleaned = files[name.replace(".", "-clean.")] ?? new Uint8Array();
    const text = Buffer.from(cleaned).toString("latin1");
    for (const gone of ["tIME", "tEXt", "eXIf", "EXIF", "XMP ", "Fixture Cam"]) {
      expect(text).not.toContain(gone);
    }
    expect((await samePixels(page, await readFile(fixture(name)), cleaned)).same).toBe(true);
  }
});

test("GIF and PDF files are refused", async ({ page }) => {
  await page.getByLabel("Add images").setInputFiles(fixture("tiny.gif"));
  await expect(page.getByRole("alert")).toContainText("tiny.gif");
  await page.getByLabel("Add images").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("alert")).toContainText("hello.pdf");
  await expect(rows(page)).toHaveCount(0);
});
