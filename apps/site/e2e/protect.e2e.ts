// Protect PDF (PRD tool 8, M2 step 8b, D-078): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/protect-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page, name: string): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture(name));
}

const field = (page: Page, label: string) => page.getByLabel(label, { exact: true });

test("the passwords must match, then the PDF downloads protected", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  const protect = page.getByRole("button", { name: "Protect PDF" });
  await field(page, "Password").fill("open sesame");
  await field(page, "Type it again").fill("open sesam");
  await expect(page.getByText("The passwords do not match.")).toBeVisible();
  await expect(protect).toBeDisabled();
  await field(page, "Type it again").fill("open sesame");
  await protect.click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-protected.pdf");
});

test("limits need an owner password that differs from the open one", async ({ page }) => {
  await addPdf(page, "hello.pdf");
  await field(page, "Password").fill("open");
  await field(page, "Type it again").fill("open");
  await page.getByLabel("Also limit printing, copying and changes").check();
  const protect = page.getByRole("button", { name: "Protect PDF" });
  await expect(protect).toBeDisabled();
  await expect(page.getByLabel("Allow printing")).toBeChecked();
  await expect(page.getByLabel("Allow copying text")).not.toBeChecked();
  await field(page, "Owner password").fill("open");
  await expect(page.getByText("Use a different password here")).toBeVisible();
  await expect(protect).toBeDisabled();
  await field(page, "Owner password").fill("owner");
  await protect.click();
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeVisible();
});

test("a protected PDF is refused on add, and a signed one is warned about", async ({ page }) => {
  await addPdf(page, "restricted.pdf");
  await expect(page.getByRole("alert")).toContainText("restricted.pdf:");
  await addPdf(page, "signed.pdf");
  await expect(page.getByRole("note")).toHaveText(
    "The new file will not keep its digital signature.",
  );
});
