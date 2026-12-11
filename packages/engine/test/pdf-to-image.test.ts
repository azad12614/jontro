import { expect, test } from "bun:test";

import { pdfToImageTool } from "../src/pdf-to-image/pdf-to-image";

// Drawing needs OffscreenCanvas, which Bun lacks: the real drawing is proven in all three browsers
// (apps/site/e2e/pdf-to-image.e2e.ts). Here: the options and refusals, which fail before any drawing.

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

async function run(name: string, options: unknown): Promise<string> {
  const result = await pdfToImageTool.run([await fixture(name)], options, () => undefined);
  return result.ok ? "ok" : result.error.kind;
}

test("unknown or out-of-range options are refused", async () => {
  for (const options of [
    { format: "webp", dpi: 150, pages: "1" },
    { format: "jpg", dpi: 600, pages: "1" },
    { format: "jpg", dpi: 150, pages: "3" },
    { format: "jpg", dpi: 150, pages: "" },
    { format: "jpg", dpi: 150 },
    { format: "jpg", dpi: 150, pages: "1", quality: 1 },
    undefined,
  ]) {
    expect(await run("bookmarks.pdf", options)).toBe("invalid-options");
  }
});

test("a protected PDF or a non-PDF is refused", async () => {
  const options = { format: "png", dpi: 72, pages: "1" };
  expect(await run("restricted.pdf", options)).toBe("protected-pdf");
  expect(await run("transparent.png", options)).toBe("broken-pdf");
});
