import { expect, test } from "bun:test";

import { pdfToImageTool } from "../src/pdf-to-image/pdf-to-image";
import { fixture } from "./fixture";

// Drawing needs OffscreenCanvas, which Bun lacks: the real drawing is proven in all three browsers
// (apps/site/e2e/pdf-to-image.e2e.ts). Here: the options and refusals, which fail before any drawing.

async function run(name: string, options: unknown): Promise<string> {
  const result = await pdfToImageTool.run([await fixture(name)], options, () => undefined);
  return result.ok ? "ok" : result.error.kind;
}

const valid = { format: "webp", dpi: 150, pages: "1", forceWebpFallback: false };

test("unknown or out-of-range options are refused", async () => {
  for (const options of [
    { ...valid, format: "gif" },
    { ...valid, dpi: 600 },
    { ...valid, pages: "3" },
    { ...valid, pages: "" },
    { ...valid, forceWebpFallback: "yes" },
    { format: "webp", dpi: 150, pages: "1" },
    { ...valid, quality: 1 },
    undefined,
  ]) {
    expect(await run("bookmarks.pdf", options)).toBe("invalid-options");
  }
});

test("a protected PDF or a non-PDF is refused", async () => {
  const options = { ...valid, format: "png", dpi: 72 };
  expect(await run("restricted.pdf", options)).toBe("protected-pdf");
  expect(await run("transparent.png", options)).toBe("broken-pdf");
});
