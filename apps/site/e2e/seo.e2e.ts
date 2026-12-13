import { expect, test } from "@playwright/test";

test("a tool page has a canonical link and Open Graph tags with its category image (D-115)", async ({
  page,
}) => {
  await page.goto("/images/resize-image/");
  const pageUrl = /^https:\/\/.+\/images\/resize-image\/$/;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", pageUrl);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", pageUrl);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    "content",
    "Resize image | Jontro",
  );
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /\/og\/image\.png$/,
  );
});

test("the share images, the sitemap and robots.txt are served", async ({ request }) => {
  for (const name of ["site", "pdf", "image"]) {
    const image = await request.get(`/og/${name}.png`);
    expect(image.headers()["content-type"]).toBe("image/png");
  }
  const sitemap = await request.get("/sitemap.xml");
  expect(await sitemap.text()).toContain("/pdf/merge-pdf/</loc>");
  const robots = await request.get("/robots.txt");
  expect(await robots.text()).toContain("Sitemap: ");
});
