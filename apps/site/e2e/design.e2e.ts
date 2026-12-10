import { expect, test } from "@playwright/test";

const LIGHT_GROUND = "rgb(228, 231, 226)"; // #E4E7E2
const DARK_GROUND = "rgb(18, 21, 19)"; // #121513

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
});

test("the self-hosted fonts load under the CSP", async ({ page }) => {
  await page.goto("/tools/hello/");
  const loaded = await page.evaluate(async () => {
    const faces = [
      '400 16px "Barlow"',
      '600 16px "Barlow"',
      '700 16px "Barlow Condensed"',
      '400 16px "Chivo Mono"',
      '600 16px "Hind Siliguri"',
    ];
    // document.fonts.check() is also true for a font that is not declared, so count loaded faces.
    // Hind Siliguri only has the Bengali subset, so the sample text includes Bengali.
    const results = await Promise.all(
      faces.map((face) => document.fonts.load(face, "Jontro যন্ত্র")),
    );
    return results.map((loadedFaces) =>
      loadedFaces.some((fontFace) => fontFace.status === "loaded"),
    );
  });
  expect(loaded).toEqual([true, true, true, true, true]);
});

test("the page follows the system colour scheme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/tools/hello/");
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_GROUND);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_GROUND);

  await page.evaluate(() => {
    document.documentElement.dataset.theme = "light";
  });
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_GROUND);
});
