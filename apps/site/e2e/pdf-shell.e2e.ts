// M2 step 4: the shared PDF parts on the pdf-shell test page (test build only, D-048). The Worker
// inspects a PDF as soon as it is added (D-067), so the warning, the page count and a refusal show
// before the run.
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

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
  const field = page.getByLabel("Pages");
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
  await expect(page.getByLabel("Pages")).toHaveCount(0);
});
