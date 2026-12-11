import { expect, test } from "bun:test";

import { PDFDocument } from "@cantoo/pdf-lib";

import { imageToPdfTool, orientationMatrix } from "../src/image-to-pdf/image-to-pdf";
import { isAnimated, jpegOrientation } from "../src/image/read-header";

// WebP, BMP and GIF need the browser's decoder, which Bun lacks: they are proven in all three
// browsers (apps/site/e2e/image-to-pdf.e2e.ts). JPG and PNG go in unchanged, so they run here.

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

async function pageSizes(names: readonly string[], options: unknown): Promise<unknown> {
  const inputs = await Promise.all(names.map(fixture));
  const result = await imageToPdfTool.run(inputs, options, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  if (output === undefined) return undefined;
  const document = await PDFDocument.load(output);
  return document.getPages().map((page) => page.getSize());
}

test("headers: EXIF orientation from a JPEG, animation from a GIF", async () => {
  expect(jpegOrientation(await fixture("orientation-6.jpg"))).toBe(6);
  expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBe(1);
  expect(isAnimated("gif", await fixture("animated.gif"))).toBe(true);
  expect(isAnimated("gif", await fixture("tiny.gif"))).toBe(false);
  expect(isAnimated("png", await fixture("transparent.png"))).toBe(false);
});

test("same as image: a turned phone photo gets an upright page, 96 pixels per inch", async () => {
  // orientation-6.jpg is stored 4x2 and shown 2x4.
  expect(
    await pageSizes(["orientation-6.jpg", "transparent.png"], {
      pageSize: "image",
      margin: "none",
    }),
  ).toEqual([
    { width: 1.5, height: 3 },
    { width: 3, height: 3 },
  ]);
});

test("A4 turns to suit each image; the margin is added around a same-size page", async () => {
  const a4 = await pageSizes(["orientation-6.jpg"], { pageSize: "a4", margin: "small" });
  expect(a4).toEqual([{ width: 595.28, height: 841.89 }]);
  const framed = await pageSizes(["transparent.png"], { pageSize: "image", margin: "large" });
  expect(framed).toEqual([{ width: 3 + 50 * (72 / 25.4), height: 3 + 50 * (72 / 25.4) }]);
});

test("the matrix draws the stored image upright in the box", () => {
  expect(orientationMatrix(1, 10, 20, 100, 200)).toEqual([100, -0, 0, 200, 10, 20]);
  // Turned a quarter clockwise: the stored left edge becomes the top.
  expect(orientationMatrix(6, 10, 20, 100, 200)).toEqual([0, -200, 100, -0, 10, 220]);
});

test("a PDF, an unknown file, no inputs or a bad option is refused; inspect names animation", async () => {
  const options = { pageSize: "a4", margin: "none" };
  expect(await pageSizes(["hello.pdf"], options)).toBe("unknown-file-type");
  expect(await pageSizes([], options)).toBe("invalid-options");
  expect(await pageSizes(["tiny.gif"], { pageSize: "a3", margin: "none" })).toBe("invalid-options");
  expect(await pageSizes(["tiny.gif"], { ...options, fit: "cover" })).toBe("invalid-options");
  const broken = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  expect((await imageToPdfTool.inspect?.(broken))?.ok).toBe(false);
  expect(await imageToPdfTool.inspect?.(await fixture("transparent.png"))).toEqual({
    ok: true,
    info: { pageCount: 1, losses: [] },
  });
});
