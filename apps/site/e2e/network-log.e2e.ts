import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/");
});

test("the log lists the page load, and its count matches the rows", async ({ page }) => {
  const log = page.getByRole("group", { name: "Network log for this page" });
  await expect(log.getByText("Your files have not left this device")).toBeVisible();

  // The offline copy pass adds rows after the load (D-054). Count once it has finished.
  await expect(page.locator("html")).toHaveAttribute("data-offline-ready", "true", {
    timeout: 15_000,
  });
  await log.getByText("Show details").click();
  await expect(log.getByRole("cell", { name: "/ (this page)" })).toBeVisible();
  const rows = log.locator("tbody tr");
  expect(await rows.count()).toBeGreaterThan(1);
  // A late request can add a row between two reads, so the summary and the rows are read together.
  const summary = log.getByText(/^Loading this page: \d+ requests/);
  await expect
    .poll(async () => {
      const text = await summary.textContent();
      return (
        text ===
        `Loading this page: ${String(await rows.count())} requests, none carry your files. After you added a file: 0 requests.`
      );
    })
    .toBe(true);
});

test("a request after a file is added shows up, with no claim about its size", async ({ page }) => {
  const log = page.getByRole("group", { name: "Network log for this page" });
  // WebKit loads island chunks after the load event. A file is added after the page is quiet.
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    dispatchEvent(new Event("jontro:file-added"));
    await fetch("/?probe");
  });

  await expect(log.getByText("The page made 1 request after you added a file")).toBeVisible();
  await expect(log.getByText("Your files have not left this device")).toHaveCount(0);
  await log.getByText("Show details").click();
  await expect(log.getByRole("cell", { name: "fetch (after you added a file)" })).toBeVisible();
  await expect(log.getByText(/After you added a file: 1 request\.$/)).toBeVisible();
});
