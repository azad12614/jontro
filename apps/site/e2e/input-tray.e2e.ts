import { expect, type Page, test } from "@playwright/test";

import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/test/reverse-bytes/");
  await waitForToolPrepared(page);
});

const tray = (page: Page) => page.getByRole("region", { name: "Input tray" });

test("the file picker adds files, and Remove takes one out", async ({ page }) => {
  await expect(tray(page).getByText("Input tray · 0 files")).toBeVisible();
  await page.getByLabel("Add files").setInputFiles([
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") },
    { name: "রসিদ.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(1_400_000) },
  ]);
  await expect(tray(page).getByText("Input tray · 2 files")).toBeVisible();
  await expect(tray(page).getByText("রসিদ.pdf")).toBeVisible();
  await expect(tray(page).getByText("1.4 MB")).toBeVisible();

  await page.getByRole("button", { name: "Remove notes.txt" }).click();
  await expect(tray(page).getByText("Input tray · 1 file")).toBeVisible();
  await expect(tray(page).getByText("notes.txt")).toHaveCount(0);
});

test("a file dropped anywhere on the page is added", async ({ page }) => {
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(["abc"], "dropped.bin"));
    const target = document.querySelector("h1");
    target?.dispatchEvent(
      new DragEvent("dragover", { dataTransfer: data, bubbles: true, cancelable: true }),
    );
    target?.dispatchEvent(
      new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true }),
    );
  });
  await expect(tray(page).getByText("dropped.bin")).toBeVisible();
});

test("a pasted file is added", async ({ page, browserName }) => {
  // Firefox drops clipboardData from a paste event built by a script, so it cannot be faked there.
  // A real paste in Firefox runs the same code path, but no automated test covers it.
  test.skip(browserName === "firefox", "a script cannot build a paste event with files in Firefox");
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(["abc"], "pasted.png", { type: "image/png" }));
    document.body.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }),
    );
  });
  await expect(tray(page).getByText("pasted.png")).toBeVisible();
});

test("adding a file makes no request, so the log stays at 0", async ({ page }) => {
  await page.getByLabel("Add files").setInputFiles({
    name: "secret.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("secret"),
  });
  await expect(tray(page).getByText("secret.txt")).toBeVisible();
  const log = page.getByRole("group", { name: "Network log for this page" });
  await expect(log.getByText("Your files have not left this device")).toBeVisible();
});
