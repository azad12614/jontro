import { expect, test } from "@playwright/test";

// PLAN.md M4 step 7: every page still renders on a phone. Desktop first (D-018), so the bar is
// "nothing is cut off": no page is wider than a 360px screen. The pages come from the sitemap.
test.use({ viewport: { width: 360, height: 780 } });

test("no page in the sitemap scrolls sideways on a 360px phone screen", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map(
    ([, path]) => path ?? "",
  );
  expect(paths.length).toBeGreaterThan(30);

  const tooWide: string[] = [];
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (overflow > 0) tooWide.push(`${path} (+${String(overflow)}px)`);
  }
  expect(tooWide).toEqual([]);
});
