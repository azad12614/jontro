import { expect, test } from "@playwright/test";

test("each category page lists every tool of its category in registry order (D-121)", async ({
  page,
}) => {
  await page.goto("/pdf/");
  await expect(page.getByRole("heading", { level: 1, name: "PDF tools" })).toBeVisible();
  const pdfTools = page.getByRole("main").getByRole("listitem");
  await expect(pdfTools).toHaveCount(14);
  await expect(pdfTools.first().getByRole("link")).toHaveAttribute("href", "/pdf/merge-pdf/");

  await page.goto("/images/");
  await expect(page.getByRole("heading", { level: 1, name: "Image tools" })).toBeVisible();
  const imageTools = page.getByRole("main").getByRole("listitem");
  await expect(imageTools).toHaveCount(13);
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
