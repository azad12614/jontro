import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";
import { unzipSync } from "fflate";

import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
  await page.goto("/test/reverse-bytes/");
  await waitForToolPrepared(page);
});

test("one output downloads as one file with the suffix name", async ({ page }) => {
  await page.getByLabel("Add files").setInputFiles({
    name: "data.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([1, 2, 3, 4]),
  });
  await page.getByRole("button", { name: "Reverse bytes" }).click();
  // In Done, Download is the one amber key and the Run key is gone (One Key Rule).
  await expect(page.getByRole("button", { name: "Reverse bytes" })).toBeHidden();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("data-reversed.bin");
  expect([...(await readFile(await download.path()))]).toEqual([4, 3, 2, 1]);

  const log = page.getByRole("group", { name: "Network log for this page" });
  await expect(log.getByText("Your files have not left this device")).toBeVisible();
});

test("several outputs download as one ZIP with unique UTF-8 names", async ({ page }) => {
  await page.getByLabel("Add files").setInputFiles([
    { name: "রসিদ.txt", mimeType: "text/plain", buffer: Buffer.from("ab") },
    { name: "same.txt", mimeType: "text/plain", buffer: Buffer.from("cd") },
    { name: "same.txt", mimeType: "text/plain", buffer: Buffer.from("ef") },
  ]);
  await page.getByRole("button", { name: "Reverse bytes" }).click();

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("reversed-files.zip");

  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(Object.keys(files)).toEqual([
    "রসিদ-reversed.txt",
    "same-reversed.txt",
    "same-reversed-2.txt",
  ]);
  expect(new TextDecoder().decode(files["same-reversed-2.txt"])).toBe("fe");
});

test("the again button clears the tray and brings the Run key back", async ({ page }) => {
  await page.getByLabel("Add files").setInputFiles({
    name: "a.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("a"),
  });
  await page.getByRole("button", { name: "Reverse bytes" }).click();
  await page.getByRole("button", { name: "Reverse other files" }).click();
  await expect(page.getByText("Input tray · 0 files")).toBeVisible();
  await expect(page.getByRole("button", { name: "Reverse bytes" })).toBeDisabled();
});
