// PDF inspector (PRD tool 14, M2 step 10a, D-082): the real tool page, in all three browsers.
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

test.beforeEach(async ({ page }) => {
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/tools/pdf-inspector/");
  await waitForToolPrepared(page);
});

test("the report shows at once, with hidden data", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("rich-metadata.pdf"));
  const report = page.getByRole("region", { name: "Report" });
  await expect(report.getByRole("table", { name: "File" })).toContainText("PDF version");
  const hidden = report.getByRole("table", { name: "Hidden data" });
  await expect(hidden.getByRole("row", { name: /^Author / })).toContainText("Info Author");
  await expect(hidden.getByRole("row", { name: "Comment authors" })).toContainText("Annot Author");
});

test("a protected PDF shows file and security only", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("user-password.pdf"));
  const report = page.getByRole("region", { name: "Report" });
  await expect(report.getByRole("table", { name: "Security" })).toContainText("Password to open");
  await expect(report.getByRole("table")).toHaveCount(2);
});

test("a file that is not a PDF is refused", async ({ page }) => {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("transparent.png"));
  await expect(page.getByRole("alert")).toContainText("damaged");
});
