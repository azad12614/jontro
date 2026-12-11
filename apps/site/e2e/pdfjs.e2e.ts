// PDF.js inside our own Worker (TECH.md, "File format claims to verify"), in all three browsers:
// M2 step 1 (render, text, WASM) and step 5a (own files from /pdfjs/, protected PDFs refused, D-068).
import { fileURLToPath } from "node:url";

import { expect, type Page, test } from "@playwright/test";

const fixture = (name: string): string =>
  fileURLToPath(new URL(`../../../packages/engine/fixtures/${name}`, import.meta.url));

/** Runs the probe on one fixture. Returns its answer and every /pdfjs/ file request with its status. */
async function probe(page: Page, name: string): Promise<{ result: unknown; files: string[] }> {
  const files: string[] = [];
  page.on("response", (response) => {
    const { pathname } = new URL(response.url());
    if (pathname.startsWith("/pdfjs/")) files.push(`${String(response.status())} ${pathname}`);
  });
  page.on("requestfailed", (request) => {
    files.push(`failed ${new URL(request.url()).pathname}`);
  });
  await page.goto("/test/probe/pdfjs/");
  await page.locator("#pdf").setInputFiles(fixture(name));
  const output = page.locator("#result");
  await expect(output).not.toBeEmpty({ timeout: 15_000 });
  const result: unknown = JSON.parse((await output.textContent()) ?? "");
  return { result, files };
}

test("PDF.js renders and reads a page inside our Worker", async ({ page }) => {
  const { result, files } = await probe(page, "hello.pdf");
  expect(result).toMatchObject({ text: expect.arrayContaining(["Hello"]), wasm: true });
  // Something was drawn: an empty page is all white.
  expect(result).not.toMatchObject({ darkPixels: 0 });
  // Helvetica is not embedded and Liberation Sans is not served (GPL, D-068): no request, no 404.
  expect(files).toEqual([]);
});

test("a JPEG 2000 image decodes with the WASM decoder from our own domain", async ({ page }) => {
  const { result, files } = await probe(page, "jpx-image.pdf");
  expect(result).toMatchObject({ centre: [0, 0, 255, 255] });
  expect(files).toEqual(["200 /pdfjs/wasm/openjpeg.wasm"]);
});

test("a restricted PDF is refused, which PDF.js alone would open (D-066)", async ({ page }) => {
  const { result } = await probe(page, "restricted.pdf");
  expect(result).toEqual({ kind: "protected-pdf" });
});
