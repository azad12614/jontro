// Merge PDF (PRD tool 1, M2 step 6): the real tool page, in all three browsers.

import { readFile } from "node:fs/promises";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture, makeUnreadable } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/merge-pdf/");
  await waitForToolPrepared(page);
});

async function add(page: Page, ...names: string[]): Promise<void> {
  await page.getByLabel("Add PDFs").setInputFiles(names.map(fixture));
}

const rows = (page: Page) => page.getByRole("region", { name: "Input tray" }).getByRole("listitem");

test("merges PDFs in the order set, and the page count is the sum", async ({ page }) => {
  await add(page, "hello.pdf", "bookmarks.pdf");
  await expect(rows(page)).toHaveCount(2);
  await expect(rows(page).nth(1)).toContainText("2 pages");
  await page.getByRole("button", { name: "Move bookmarks.pdf up" }).click();
  await expect(rows(page).first()).toContainText("bookmarks.pdf");
  await page.getByLabel("Output file name").fill("together");
  await page.getByRole("button", { name: "Merge 2 PDFs" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF (3 pages)" }).click();
  expect((await download).suggestedFilename()).toBe("together.pdf");
});

test("the warning names each file that loses something", async ({ page }) => {
  await add(page, "form.pdf", "hello.pdf", "signed.pdf");
  await expect(rows(page)).toHaveCount(3);
  await expect(page.getByRole("note")).toHaveText(
    "form.pdf will lose its form fields. signed.pdf will lose its digital signature.",
  );
  await page.getByRole("button", { name: "Remove form.pdf" }).click();
  await expect(page.getByRole("note")).toHaveText("signed.pdf will lose its digital signature.");
});

test("a protected PDF is refused on add and named, and the others stay", async ({ page }) => {
  await add(page, "hello.pdf", "restricted.pdf", "bookmarks.pdf");
  await expect(page.getByRole("alert")).toContainText("restricted.pdf:");
  await expect(page.getByRole("alert")).toContainText("protected with a password");
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Merge 2 PDFs" })).toBeEnabled();
});

test("a file that cannot be read is named, and later files are still checked", async ({ page }) => {
  await makeUnreadable(page, "gone.pdf");
  // Payloads, not paths: one file needs a name no fixture has.
  const pdf = async (name: string, from = name) => ({
    name,
    mimeType: "application/pdf",
    buffer: await readFile(fixture(from)),
  });
  await page
    .getByLabel("Add PDFs")
    .setInputFiles([
      await pdf("hello.pdf"),
      await pdf("gone.pdf", "hello.pdf"),
      await pdf("bookmarks.pdf"),
    ]);
  await expect(page.getByRole("alert")).toContainText("gone.pdf:");
  await expect(page.getByRole("alert")).toContainText("cannot read this file");
  await expect(rows(page)).toHaveCount(2);
  await expect(page.getByRole("button", { name: "Merge 2 PDFs" })).toBeEnabled();
});

test("one PDF is not enough to merge", async ({ page }) => {
  await add(page, "hello.pdf");
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Merge PDFs" })).toBeDisabled();
});
