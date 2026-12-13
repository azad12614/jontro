import { expect, test } from "@playwright/test";

test("the header and footer link to How privacy works, which shows the sent CSP", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("banner").getByRole("link", { name: "How privacy works" }).click();
  await expect(page).toHaveURL(/\/privacy\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "How privacy works" })).toBeVisible();
  // Read from public/_headers at build time.
  await expect(page.getByRole("listitem").filter({ hasText: "connect-src 'self'" })).toBeVisible();

  const footer = page.getByRole("navigation", { name: "Site" });
  await expect(footer.getByRole("link", { name: "How privacy works" })).toHaveAttribute(
    "href",
    "/privacy/",
  );
  await footer.getByRole("link", { name: "Credits" }).click();
  await expect(page).toHaveURL(/\/credits\/$/);
});

test("credits name each part, and licenses.txt holds the full texts", async ({ page }) => {
  await page.goto("/credits/");
  const parts = page.getByRole("list", { name: "Open source code" }).getByRole("listitem");
  await expect(parts.filter({ hasText: "PDF.js" })).toContainText("Apache-2.0");
  await expect(parts.filter({ hasText: "React" })).toContainText("MIT");
  await expect(page.getByRole("link", { name: "Full license texts" })).toHaveAttribute(
    "href",
    "/licenses.txt",
  );
  const texts = await (await page.request.get("/licenses.txt")).text();
  for (const expected of ["Meta Platforms", "libwebp", "pdfjs-dist", "OFL"]) {
    expect(texts).toContain(expected);
  }
  expect(texts).not.toContain("@jontro/");
});
