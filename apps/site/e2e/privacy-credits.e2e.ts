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
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "connect-src 'self' https://cloudflareinsights.com" }),
  ).toBeVisible();

  const footer = page.getByRole("navigation", { name: "Site" });
  await expect(footer.getByRole("link", { name: "How privacy works" })).toHaveAttribute(
    "href",
    "/privacy/",
  );
  await footer.getByRole("link", { name: "Credits" }).click();
  await expect(page).toHaveURL(/\/credits\/$/);
});

test("credits list the shipped packages and the code inside them, with license texts", async ({
  page,
}) => {
  await page.goto("/credits/");
  const packages = page.getByRole("region", { name: "Packages" });
  const react = packages
    .getByRole("listitem")
    .filter({ has: page.getByText("react", { exact: true }) });
  await expect(react).toContainText("MIT");
  await react.getByText("License text").click();
  await expect(react.getByText("Meta Platforms")).toBeVisible();
  await expect(packages.getByText("pdfjs-dist", { exact: true })).toBeVisible();
  await expect(packages.getByText("@jontro/engine")).toHaveCount(0);

  const bundled = page.getByRole("region", { name: "Code inside packages" });
  await expect(bundled.getByText("libwebp", { exact: true })).toBeVisible();
});
