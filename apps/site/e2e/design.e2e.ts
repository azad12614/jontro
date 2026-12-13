import { expect, test } from "@playwright/test";

const LIGHT_GROUND = "rgb(228, 231, 226)"; // #E4E7E2
const DARK_GROUND = "rgb(18, 21, 19)"; // #121513

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
});

test("the self-hosted fonts load under the CSP", async ({ page }) => {
  await page.goto("/");
  const loaded = await page.evaluate(async () => {
    const faces = [
      '400 16px "Barlow"',
      '600 16px "Barlow"',
      '700 16px "Barlow Condensed"',
      '400 16px "Chivo Mono"',
    ];
    // document.fonts.check() is also true for a font that is not declared, so count loaded faces.
    // Hind Siliguri is not a page font since the footer lost its Bangla word (D-130): Watermark
    // and Add text load it themselves, and their tests draw with it.
    const results = await Promise.all(faces.map((face) => document.fonts.load(face, "Jontro")));
    return results.map((loadedFaces) =>
      loadedFaces.some((fontFace) => fontFace.status === "loaded"),
    );
  });
  expect(loaded).toEqual([true, true, true, true]);
});

test("the page follows the system colour scheme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_GROUND);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("body")).toHaveCSS("background-color", DARK_GROUND);

  await page.evaluate(() => {
    document.documentElement.dataset.theme = "light";
  });
  await expect(page.locator("body")).toHaveCSS("background-color", LIGHT_GROUND);
});

test("the theme switch overrides the system and remembers the choice", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", DARK_GROUND);

  // system -> light -> dark -> system
  await page.getByRole("button", { name: "Theme: follows your system. Switch theme" }).click();
  await expect(body).toHaveCSS("background-color", LIGHT_GROUND);

  // The choice survives a reload, applied before the island loads.
  await page.reload();
  await expect(body).toHaveCSS("background-color", LIGHT_GROUND);

  await page.getByRole("button", { name: "Theme: light. Switch theme" }).click();
  await page.getByRole("button", { name: "Theme: dark. Switch theme" }).click();
  await expect(
    page.getByRole("button", { name: "Theme: follows your system. Switch theme" }),
  ).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("jontro-theme"))).toBeNull();
});

test("an unknown address shows the 404 page with a way home", async ({ page }) => {
  const response = await page.goto("/no-such-page/");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Tools that never upload your files.",
  );
});
