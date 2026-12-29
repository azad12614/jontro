import { expect, test } from "@playwright/test";

import { toolsIn } from "./fixture";

test("each category page lists every tool of its category in registry order (D-121)", async ({
  page,
}) => {
  await page.goto("/pdf/");
  await expect(page.getByRole("heading", { level: 1, name: "PDF tools" })).toBeVisible();
  const pdfTools = page.getByRole("main").getByRole("listitem");
  await expect(pdfTools).toHaveCount(toolsIn("pdf").length);
  await expect(pdfTools.first().getByRole("link")).toHaveAttribute("href", "/pdf/merge-pdf/");

  await page.goto("/images/");
  await expect(page.getByRole("heading", { level: 1, name: "Image tools" })).toBeVisible();
  const imageTools = page.getByRole("main").getByRole("listitem");
  await expect(imageTools).toHaveCount(toolsIn("image").length);
  await expect(imageTools.first().getByRole("link")).toHaveAttribute(
    "href",
    "/images/compress-image/",
  );
});

test("a tool page's breadcrumb links to its category page", async ({ page }) => {
  await page.goto("/pdf/image-to-pdf/");
  const crumb = page.getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumb.getByText("Image to PDF")).toHaveAttribute("aria-current", "page");
  await crumb.getByRole("link", { name: "PDF tools" }).click();
  await expect(page).toHaveURL(/\/pdf\/$/);
});

test("a tool page carries WebApplication and breadcrumb Schema.org data (D-117)", async ({
  page,
}) => {
  await page.goto("/pdf/image-to-pdf/");
  const data = page.locator('script[type="application/ld+json"]');
  await expect(data).toHaveCount(1);
  const text = (await data.textContent()) ?? "";
  expect(() => {
    JSON.parse(text);
  }).not.toThrow();
  expect(text).toContain('"@type":"WebApplication","name":"Image to PDF"');
  expect(text).toMatch(/"name":"Home".*"name":"PDF tools".*"name":"Image to PDF"/);
});
