import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/test/reverse-bytes/");
});

test("the tool page template has every part, in the DESIGN.md order", async ({ page }) => {
  await expect(page).toHaveTitle("Reverse bytes | Jontro");
  // Test pages (D-048) are not in the registry, so the breadcrumb shows the tool name alone.
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveText("Reverse bytes");
  const parts = [
    page.getByRole("heading", { level: 1, name: "Reverse bytes" }),
    page.getByRole("region", { name: "Input tray" }),
    page.getByText(/^Limits: /),
    page.getByRole("group", { name: "Network log for this page" }),
    page.getByRole("heading", { name: "How to use it" }),
    page.getByRole("heading", { name: "Stays on your device" }),
  ];
  let previousTop = -1;
  for (const part of parts) {
    await expect(part).toBeVisible();
    const box = await part.boundingBox();
    // The how-to and the "Stays on your device" box share a row, so equal tops are fine.
    expect(box?.y ?? -1).toBeGreaterThanOrEqual(previousTop);
    previousTop = box?.y ?? previousTop;
  }
});

test("the test page is kept out of search results", async ({ page }) => {
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
});

test("a large file gets a warning", async ({ page }) => {
  await page.getByLabel("Add files").setInputFiles([
    { name: "small.bin", mimeType: "application/octet-stream", buffer: Buffer.alloc(10) },
    { name: "big.bin", mimeType: "application/octet-stream", buffer: Buffer.alloc(1_500_000) },
  ]);
  const warning = page.getByText(
    "Large file. It may be slow, or fail if this device runs out of memory.",
  );
  await expect(warning).toHaveCount(1);
  await expect(page.getByRole("listitem").filter({ hasText: "big.bin" })).toContainText(
    "Large file.",
  );
});
