// M2 step 1 (TECH.md, "File format claims to verify"): PDF.js renders a page and reads its text
// inside our own Worker, in all three browsers, and that Worker may compile WASM.
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

const helloPdf = fileURLToPath(
  new URL("../../../packages/engine/fixtures/hello.pdf", import.meta.url),
);

test("PDF.js renders and reads a page inside our Worker", async ({ page }) => {
  await page.goto("/test/probe/pdfjs/");
  await page.locator("#pdf").setInputFiles(helloPdf);
  const output = page.locator("#result");
  await expect(output).not.toBeEmpty({ timeout: 15_000 });
  const result: unknown = JSON.parse((await output.textContent()) ?? "");
  expect(result).toMatchObject({ text: expect.arrayContaining(["Hello"]) });
  expect(result).toMatchObject({ width: expect.any(Number), wasm: expect.any(Boolean) });
  // Something was drawn: an empty page is all white.
  expect(result).not.toMatchObject({ darkPixels: 0 });
});
