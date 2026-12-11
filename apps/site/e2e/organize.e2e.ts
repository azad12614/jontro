// Organize pages (PRD tool 3, M2 step 6c, D-073): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/organize-pdf/");
  await waitForToolPrepared(page);
  await page.getByLabel("Add a PDF").setInputFiles(fixture("bookmarks.pdf"));
  await expect(pages(page)).toHaveCount(2);
});

const pages = (page: Page) =>
  page.getByRole("list", { name: "Pages, scroll to see more" }).getByRole("button");
const action = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

test("chosen pages turn, duplicate and move, and the PDF saves with the new count", async ({
  page,
}) => {
  await expect(action(page, "Rotate right")).toBeDisabled();
  await pages(page).first().click();
  await expect(page.getByText("1 of 2 pages chosen")).toBeVisible();
  await action(page, "Rotate right").click();
  await expect(pages(page).first()).toHaveAccessibleName("Page 1, turned 90 degrees");
  // The turned page is drawn turned, in its own shape: A4 on its side, 1.414 wide to 1 tall.
  const canvas = page.locator('[data-key="1"][data-drawn] canvas');
  await expect(canvas).toBeVisible();
  await expect
    .poll(() => canvas.evaluate((element) => element.clientWidth / element.clientHeight))
    .toBeCloseTo(1.414, 1);
  await action(page, "Duplicate").click();
  await expect(pages(page)).toHaveCount(3);
  await expect(pages(page).nth(1)).toHaveAccessibleName("Page 2, from page 1, turned 90 degrees");
  await page.getByLabel("Move to position").fill("3");
  await action(page, "Move").click();
  await expect(pages(page).nth(2)).toHaveAccessibleName("Page 3, from page 1, turned 90 degrees");
  await action(page, "Save PDF").click();
  const download = page.waitForEvent("download");
  await action(page, "Download PDF (3 pages)").click();
  expect((await download).suggestedFilename()).toBe("bookmarks-organized.pdf");
});

test("delete keeps at least one page; reverse and start over act on the whole file", async ({
  page,
}) => {
  await action(page, "Choose all").click();
  await expect(action(page, "Delete")).toBeDisabled();
  await action(page, "Choose none").click();
  await action(page, "Reverse order").click();
  await expect(pages(page).first()).toHaveAccessibleName("Page 1, from page 2");
  await pages(page).first().click();
  await action(page, "Delete").click();
  await expect(pages(page)).toHaveCount(1);
  await action(page, "Start over").click();
  await expect(pages(page)).toHaveCount(2);
  await expect(pages(page).first()).toHaveAccessibleName("Page 1");
});

test("the warning shows before the save", async ({ page }) => {
  await expect(page.getByRole("note")).toHaveText("The new file will not keep its bookmarks.");
});
