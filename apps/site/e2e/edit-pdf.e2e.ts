// Edit PDF (PLAN.md v1.2 step 4): the real tool page, in all three browsers.
import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";
import { fixture } from "./fixture";

test.beforeEach(async ({ page }) => {
  await page.goto("/pdf/edit-pdf/");
  await waitForToolPrepared(page);
});

async function addPdf(page: Page): Promise<void> {
  await page.getByLabel("Add a PDF").setInputFiles(fixture("hello.pdf"));
  await expect(page.getByRole("textbox", { name: "X (points)" })).toBeVisible();
}

test("adds text and downloads", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Text" }).fill("Edited by Jontro");
  await page.getByRole("textbox", { name: "X (points)" }).fill("100");
  await page.getByRole("textbox", { name: "Y (points)" }).fill("100");
  await page.getByRole("textbox", { name: "Size (points)" }).fill("24");
  await page.getByRole("button", { name: "Add edit" }).click();
  await page.getByRole("button", { name: "Edit PDF" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hello-edited.pdf");
});

test("adds a rectangle", async ({ page }) => {
  await addPdf(page);
  await page.getByLabel("Item type").selectOption("rectangle");
  await page.getByRole("textbox", { name: "X (points)" }).fill("50");
  await page.getByRole("textbox", { name: "Y (points)" }).fill("50");
  await page.getByRole("textbox", { name: "Width (points)" }).fill("100");
  await page.getByRole("textbox", { name: "Height (points)" }).fill("50");
  await page.getByRole("button", { name: "Add edit" }).click();
  await expect(page.getByText("Edits (1)")).toBeVisible();
});

test("adds an image", async ({ page }) => {
  await addPdf(page);
  await page.getByLabel("Item type").selectOption("image");
  await page.getByRole("textbox", { name: "X (points)" }).fill("100");
  await page.getByRole("textbox", { name: "Y (points)" }).fill("100");
  await page.getByRole("textbox", { name: "Width (points)" }).fill("72");
  await page.getByRole("textbox", { name: "Height (points)" }).fill("36");
  await page.getByLabel("Choose a PNG or JPG").setInputFiles(fixture("transparent.png"));
  await page.getByRole("button", { name: "Add edit" }).click();
  await expect(page.getByText("Edits (1)")).toBeVisible();
});

test("deletes an edit", async ({ page }) => {
  await addPdf(page);
  await page.getByRole("textbox", { name: "Text" }).fill("Temporary");
  await page.getByRole("button", { name: "Add edit" }).click();
  await expect(page.getByText("Edits (1)")).toBeVisible();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No edits yet. Add one above.")).toBeVisible();
});
