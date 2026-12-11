// Split PDF (PRD tool 2, M2 step 6b, D-072): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/split-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
  await expect(page.getByRole("group", { name: "How to split" })).toBeVisible();
}

const pageButton = (page: Page, number: number) =>
  page.getByRole("button", { name: `Page ${String(number)}`, exact: true });

test("clicking pages fills the field, and the field marks the pages", async ({ page }) => {
  await addPdf(page, "long.pdf");
  const field = page.getByRole("textbox", { name: "Pages to keep" });
  await expect(pageButton(page, 1)).toHaveAttribute("aria-pressed", "true");
  await pageButton(page, 2).click();
  await pageButton(page, 3).click();
  await expect(field).toHaveValue("1-3");
  await pageButton(page, 2).click();
  await expect(field).toHaveValue("1, 3");
  await field.fill("2-3");
  await expect(pageButton(page, 1)).toHaveAttribute("aria-pressed", "false");
  await expect(pageButton(page, 2)).toHaveAttribute("aria-pressed", "true");
  // The keyboard chooses too.
  await pageButton(page, 1).focus();
  await page.keyboard.press("Space");
  await expect(field).toHaveValue("1-3");
  await page.getByRole("button", { name: "Split PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("long-pages.pdf");
});

test("every N pages gives a ZIP of several PDFs", async ({ page }) => {
  await addPdf(page, "long.pdf");
  await page.getByLabel("Every N pages").check();
  await page.getByLabel("Pages in each file").fill("41");
  await expect(page.getByText("Enter a whole number from 1 to 40.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Split PDF" })).toBeDisabled();
  await page.getByLabel("Pages in each file").fill("10");
  await page.getByRole("button", { name: "Split PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ZIP (4 PDFs)" }).click();
  expect((await download).suggestedFilename()).toBe("long-split.zip");
});

test("odd and even pages, and the warning before the run", async ({ page }) => {
  await addPdf(page, "bookmarks.pdf");
  await expect(page.getByRole("note")).toHaveText("The new file will not keep its bookmarks.");
  await page.getByLabel("Odd and even pages").check();
  // Pages are chosen only in "Pages to keep"; here the preview is read-only.
  await expect(page.getByRole("img", { name: "Page 1", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Split PDF" }).click();
  await expect(page.getByRole("button", { name: "Download ZIP (2 PDFs)" })).toBeVisible();
});

test("a protected PDF is refused on add", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("restricted.pdf"));
  await expect(page.getByRole("alert")).toContainText("restricted.pdf:");
});
