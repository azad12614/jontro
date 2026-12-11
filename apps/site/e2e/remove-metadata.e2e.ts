// Remove PDF metadata (PRD tool 12, M2 step 10b, D-083): the real tool page, in all three browsers.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/remove-pdf-metadata/");
  await waitForToolPrepared(page);
});

test("shows the hidden data, removes it and shows what is left", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("rich-metadata.pdf"));
  const before = page.getByRole("table", { name: "Hidden data" });
  await expect(before.getByRole("row", { name: /^Author / })).toContainText("Info Author");
  await expect(page.getByLabel("Keep attached files")).not.toBeChecked();
  await page.getByRole("button", { name: "Remove metadata" }).click();
  const left = page.getByRole("table", { name: "Hidden data left" });
  await expect(left.getByRole("row", { name: /^Comment authors / })).toContainText("None");
  await expect(left.getByRole("row", { name: /^Author / })).toHaveCount(0);
  await expect(page.getByText("1 file ready.")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("rich-metadata-clean.pdf");
  const text = (await readFile(await download.path())).toString("latin1");
  expect(text).not.toContain("Info Author");
});

test("a PDF with no attachments has no keep checkbox; a protected PDF is refused", async ({
  page,
}) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("table", { name: "Hidden data" })).toBeVisible();
  await expect(page.getByLabel("Keep attached files")).toHaveCount(0);
  await page.getByLabel("Add a PDF").setInputFiles(fixture("restricted.pdf"));
  await expect(page.getByRole("alert")).toContainText("protected");
});
