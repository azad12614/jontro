// M2 step 4: the shared PDF parts on the pdf-shell test page (test build only, D-048). The Worker
// inspects a PDF as soon as it is added (D-067), so the warning, the page count and a refusal show
// before the run.

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/test/pdf-shell/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
}

test("a PDF with bookmarks shows the warning and its page count", async ({ page }) => {
  await addPdf(page, "bookmarks.pdf");
  await expect(page.getByRole("note")).toHaveText("The new file will not keep its bookmarks.");
  await expect(page.getByText("This PDF has 2 pages.", { exact: false })).toBeVisible();
});

test("a plain PDF shows no warning", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  await expect(page.getByText("This PDF has 1 page.", { exact: false })).toBeVisible();
  await expect(page.getByRole("note")).toHaveCount(0);
});

test("the page range field explains a bad range and holds the key until it is fixed", async ({
  page,
}) => {
  await addPdf(page, "bookmarks.pdf");
  const field = page.getByLabel("Pages", { exact: true });
  const key = page.getByRole("button", { name: "Check pages" });
  await field.fill("3");
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText('This PDF has 2 pages, so "3" is not in it.')).toBeVisible();
  await expect(key).toBeDisabled();
  await field.fill("1-2");
  await expect(field).toHaveAttribute("aria-invalid", "false");
  await key.click();
  await expect(page.getByRole("region", { name: "Done" })).toBeVisible();
});

test("a protected PDF is refused as soon as it is added (D-066)", async ({ page }) => {
  await addPdf(page, "restricted.pdf");
  const error = page.getByRole("alert", { name: "Error" });
  await expect(error).toContainText("Remove the protection first with Unlock PDF.");
  await expect(page.getByLabel("Pages", { exact: true })).toHaveCount(0);
});

// M2 step 5c: the page preview (D-070, a grid since D-133), drawn by PDF.js in our Worker through
// `render`.
test.describe("page preview", () => {
  const drawn = (page: Page) => page.locator("[data-key][data-drawn]");

  test("draws a real page, only near the view, and the tag follows the scroll", async ({
    page,
  }) => {
    await addPdf(page, "long.pdf");
    const pages = page.getByRole("list", { name: "Pages, scroll to see more" });
    await expect(pages.getByRole("img", { name: "Page 1", exact: true })).toBeVisible();
    await expect(drawn(page).first()).toBeVisible();
    // The canvas holds a real drawing: "Hello" leaves dark pixels on a white page.
    const dark = await drawn(page)
      .first()
      .locator("canvas")
      .evaluate((canvas) => {
        if (!(canvas instanceof HTMLCanvasElement)) return 0;
        const copy = new OffscreenCanvas(canvas.width, canvas.height);
        const context = copy.getContext("2d");
        context?.drawImage(canvas, 0, 0);
        const data = context?.getImageData(0, 0, copy.width, copy.height).data ?? [];
        let count = 0;
        for (let i = 0; i < data.length; i += 4) if ((data[i] ?? 255) < 128) count++;
        return count;
      });
    expect(dark).toBeGreaterThan(0);
    // The page keeps its shape: A4 is 1.414 times as tall as it is wide.
    const shape = await drawn(page)
      .first()
      .locator("canvas")
      .evaluate((canvas) => canvas.clientHeight / canvas.clientWidth);
    expect(shape).toBeCloseTo(1.414, 1);
    // 40 pages, but only those near the view are drawn.
    await page.waitForTimeout(500);
    expect(await drawn(page).count()).toBeLessThan(40);
    await expect(page.getByText("Page 1 of 40")).toBeVisible();
    await pages.evaluate((box) => {
      box.scrollTop = box.scrollHeight;
    });
    await expect(page.getByText("Page 40 of 40")).toBeVisible();
    await expect(page.locator('[data-key="40"][data-drawn]')).toBeVisible();
  });

  test("zoom steps from 100% to 400% and redraws wider", async ({ page }) => {
    await addPdf(page, "hello.pdf");
    const canvas = drawn(page).locator("canvas");
    await expect(canvas).toBeVisible();
    const widthAt100 = await canvas.evaluate((element) => element.clientWidth);
    await expect(page.getByRole("button", { name: "Zoom out" })).toBeDisabled();
    for (const step of ["150%", "200%", "400%"]) {
      await page.getByRole("button", { name: "Zoom in" }).click();
      await expect(page.locator("output", { hasText: step })).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Zoom in" })).toBeDisabled();
    expect(await canvas.evaluate((element) => element.clientWidth)).toBeGreaterThan(widthAt100);
    for (const step of ["200%", "150%", "100%"]) {
      await page.getByRole("button", { name: "Zoom out" }).click();
      await expect(page.locator("output", { hasText: step })).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Zoom out" })).toBeDisabled();
  });

  test("a run while pages draw waits for its turn instead of failing busy", async ({ page }) => {
    await addPdf(page, "long.pdf");
    await page.getByRole("button", { name: "Check pages" }).click();
    await expect(page.getByRole("button", { name: "Download PDF" })).toBeVisible();
  });
});
