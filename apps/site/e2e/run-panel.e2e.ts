import { expect, type Page, test } from "@playwright/test";

import { makeUnreadable } from "./fixture";
import { waitForToolPrepared } from "./tool-ready";

test.beforeEach(async ({ page }) => {
  // Tests never send page views to Cloudflare: the real beacon is blocked.
  await page.route("https://static.cloudflareinsights.com/**", (route) => route.abort());
});

async function open(page: Page, path = "/test/reverse-bytes/"): Promise<void> {
  await page.goto(path);
  await waitForToolPrepared(page);
}

async function addFile(page: Page): Promise<void> {
  await page.getByLabel("Add files").setInputFiles({
    name: "data.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([1, 2, 3, 4]),
  });
}

test("the key is off until a file is added", async ({ page }) => {
  await open(page);
  const key = page.getByRole("button", { name: "Reverse bytes" });
  await expect(key).toBeDisabled();
  await addFile(page);
  await expect(key).toBeEnabled();
});

test("a run ends in Done, and no request happens after the file is added", async ({ page }) => {
  await open(page);
  await addFile(page);
  await page.getByRole("button", { name: "Reverse bytes" }).click();

  const done = page.getByRole("region", { name: "Done" });
  await expect(done).toBeVisible();
  await expect(done.getByText("4 B")).toBeVisible();
  await expect(done.getByText("1 file ready.")).toBeVisible();
  // The proof line counts the requests made while the tool ran (D-129).
  await expect(
    done.getByText("0 requests while it ran. Your file did not leave this device."),
  ).toBeVisible();

  // The Worker code loaded before the file arrived, so the log still shows 0 (D-052).
  const log = page.getByRole("group", { name: "Network log for this page" });
  await expect(log.getByText("Your files have not left this device")).toBeVisible();
});

test("Cancel stops a running job and returns to ready", async ({ page }) => {
  await open(page, "/test/reverse-bytes/?pause=5000");
  await addFile(page);
  await page.getByRole("button", { name: "Reverse bytes" }).click();

  const working = page.getByRole("region", { name: "Working" });
  await expect(working).toBeVisible();
  await expect(page.getByRole("button", { name: "Reverse bytes" })).toBeDisabled();
  await working.getByRole("button", { name: "Cancel" }).click();

  await expect(working).toBeHidden();
  await expect(page.getByRole("region", { name: "Done" })).toBeHidden();
  await expect(page.getByRole("button", { name: "Reverse bytes" })).toBeEnabled();
});

test("a typed error from the Worker shows the Error panel with a plain message", async ({
  page,
}) => {
  // The engine rejects a pause over 10 s as an unknown option.
  await open(page, "/test/reverse-bytes/?pause=20000");
  await addFile(page);
  await page.getByRole("button", { name: "Reverse bytes" }).click();

  // The Error panel is an alert, so screen readers announce it.
  const error = page.getByRole("alert", { name: "Error" });
  await expect(error).toBeVisible();
  await expect(error.getByText("The tool got a setting it does not know.")).toBeVisible();
});

test("a file that cannot be read at run time shows the Error panel, not a stuck Working", async ({
  page,
}) => {
  await open(page);
  await makeUnreadable(page, "data.bin");
  await addFile(page);
  await page.getByRole("button", { name: "Reverse bytes" }).click();
  const error = page.getByRole("alert", { name: "Error" });
  await expect(error).toContainText("data.bin:");
  await expect(error).toContainText("cannot read this file");
});

test("adding a file while a job runs stops that job, and the next run works", async ({ page }) => {
  // A slow file read, so the second file arrives while the first run still reads its files,
  // before its job exists. CI hit that gap by chance.
  await page.addInitScript(() => {
    File.prototype.arrayBuffer = async function (this: File) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return new Response(this).arrayBuffer();
    };
  });
  await open(page, "/test/reverse-bytes/?pause=2000");
  await addFile(page);
  const key = page.getByRole("button", { name: "Reverse bytes" });
  await key.click();
  const working = page.getByRole("region", { name: "Working" });
  await expect(working).toBeVisible();

  await addFile(page);
  await expect(working).toBeHidden();
  await key.click();

  // The second run covers both files. The stopped job never shows its old result.
  const done = page.getByRole("region", { name: "Done" });
  await expect(done.getByText("2 files ready.")).toBeVisible();
  await expect(page.getByRole("alert", { name: "Error" })).toBeHidden();
});
