// Crop PDF (PRD tool 13, M2 step 9a, D-079): the real tool page, in all three browsers.

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/pdf/crop-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
  await expect(page.getByRole("group", { name: "What to do" })).toBeVisible();
}

const crop = (page: Page) => page.getByRole("region", { name: "Crop" });

test("drag an edge, then fine-tune with the keys, then crop", async ({ page }) => {
  await addPdf(page, "bookmarks.pdf");
  const view = crop(page);
  await expect(view.locator("[data-drawn]")).toBeVisible();
  const run = page.getByRole("button", { name: "Crop PDF" });
  await expect(run).toBeDisabled();
  const top = view.getByRole("slider", { name: "top edge" });
  // Mouse moves are in window coordinates, so the handle must be on screen first.
  await top.scrollIntoViewIfNeeded();
  const handle = await top.boundingBox();
  const frame = await view.locator("[data-drawn]").boundingBox();
  if (handle === null || frame === null) throw new Error("not laid out");
  const x = handle.x + handle.width / 2;
  await page.mouse.move(x, handle.y + handle.height / 2);
  await page.mouse.down();
  // 10% stays inside the 720 px window; a move past the window edge is not a fair drag.
  await page.mouse.move(x, frame.y + frame.height * 0.1, { steps: 5 });
  await page.mouse.up();
  await expect(
    page.getByText(/^Cut: top (9|10|11)%, right 0%, bottom 0%, left 0%\./),
  ).toBeVisible();
  await view.getByRole("slider", { name: "left edge" }).focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(view.getByRole("slider", { name: "left edge" })).toHaveAttribute(
    "aria-valuenow",
    "11",
  );
  await expect(page.getByRole("note")).toContainText("hidden, not deleted");
  await run.click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("bookmarks-cropped.pdf");
});

test("a page can have its own crop, and the others keep the shared one", async ({ page }) => {
  await addPdf(page, "bookmarks.pdf");
  const view = crop(page);
  const top = view.getByRole("slider", { name: "top edge" });
  await top.focus();
  await page.keyboard.press("Shift+ArrowDown");
  await view.getByRole("button", { name: "Next page" }).click();
  await expect(view.getByText("Page 2")).toBeVisible();
  await page.getByRole("checkbox", { name: "Different crop for this page" }).check();
  await top.focus();
  await page.keyboard.press("Shift+ArrowDown");
  await expect(top).toHaveAttribute("aria-valuenow", "20");
  await expect(page.getByText("Own crop: page 2.")).toBeVisible();
  await view.getByRole("button", { name: "Previous page" }).click();
  await expect(top).toHaveAttribute("aria-valuenow", "10");
});

test("resize and margins run on the chosen pages; a bad margin is caught", async ({ page }) => {
  await addPdf(page, "bookmarks.pdf");
  await page.getByLabel("Resize pages").check();
  await page.getByLabel("Letter").check();
  await page.getByRole("button", { name: "Resize pages" }).click();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeVisible();
  await page.getByLabel("Add margins").check();
  await page.getByLabel("Top", { exact: true }).fill("500");
  await expect(page.getByText("Each margin is a number from 0 to 200 mm.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add margins" })).toBeDisabled();
  await page.getByLabel("Top", { exact: true }).fill("20");
  await page.getByRole("button", { name: "Add margins" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("bookmarks-margins.pdf");
});

test("the crop box fits a narrow screen: no sideways scroll", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByLabel("Add a PDF").setInputFiles(fixture("bookmarks.pdf"));
  await expect(page.getByRole("slider", { name: "right edge" })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBe(0);
});
