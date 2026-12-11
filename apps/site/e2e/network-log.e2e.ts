import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/");
});

test("the log lists the page load, and its count matches the rows", async ({ page }) => {
  const log = page.getByRole("group", { name: "Network log for this page" });
  await expect(log.getByText("0 requests, 0 B sent")).toBeVisible();
  await expect(log.getByText(/^Page load: \d+ requests?, none carry files$/)).toBeVisible();

  await log.getByText("Show all").click();
  await expect(log.getByRole("cell", { name: "/ (this page)" })).toBeVisible();
  const rows = log.locator("tbody tr");
  const count = await rows.count();
  expect(count).toBeGreaterThan(1);
  await expect(
    log.getByText(`Page load: ${String(count)} requests, none carry files`),
  ).toBeVisible();
});

test("a request after a file is added shows up, with no claim about its size", async ({ page }) => {
  const log = page.getByRole("group", { name: "Network log for this page" });
  // WebKit loads island chunks after the load event. A file is added after the page is quiet.
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    dispatchEvent(new Event("jontro:file-added"));
    await fetch("/?probe");
  });

  await expect(log.getByText("1 request, size unknown")).toBeVisible();
  await log.getByText("Show all").click();
  await expect(log.getByRole("cell", { name: "fetch (after you added a file)" })).toBeVisible();
  await expect(log.getByText("0 B sent")).toHaveCount(0);
});
