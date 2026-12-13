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

test("files past the limits are refused with the reason, and the rest are added (D-126)", async ({
  page,
}) => {
  // The test page's limits: 2 MB a file, 3 files and 3 MB in all.
  const bin = (name: string, size: number) => ({
    name,
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(size),
  });
  const tray = page.getByRole("region", { name: "Input tray" });
  await page
    .getByLabel("Add files")
    .setInputFiles([bin("huge.bin", 2_500_000), bin("a.bin", 1_500_000)]);
  await expect(tray.getByRole("alert")).toHaveText(
    "huge.bin was not added. It is bigger than 2.0 MB, the most this tool takes in one file.",
  );
  await expect(tray).toContainText("Input tray · 1 file");

  await page.getByLabel("Add files").setInputFiles([bin("b.bin", 1_600_000), bin("c.bin", 10)]);
  await expect(tray.getByRole("alert")).toHaveText(
    "b.bin was not added. All files together may be at most 3.0 MB.",
  );
  await page.getByLabel("Add files").setInputFiles([bin("d.bin", 10), bin("e.bin", 10)]);
  await expect(tray.getByRole("alert")).toHaveText(
    "e.bin was not added. This tool takes at most 3 files at a time.",
  );
  await expect(tray).toContainText("Input tray · 3 files");
});
