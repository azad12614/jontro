import { expect, test } from "bun:test";

import { PDFDocument } from "@cantoo/pdf-lib";

import { cropTool, storedSides } from "../src/crop/crop";
import { organizeTool } from "../src/organize/organize";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const round = ({ x, y, width, height }: Box): number[] =>
  [x, y, width, height].map((value) => Math.round(value * 100) / 100);

/** Runs the tool, then reads each page's [MediaBox, CropBox], rounded to 0.01 pt. */
async function boxes(input: Uint8Array<ArrayBuffer>, options: unknown): Promise<unknown> {
  const result = await cropTool.run([input], options, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  if (output === undefined) return undefined;
  const pdf = await PDFDocument.load(output);
  return pdf.getPages().map((page) => [round(page.getMediaBox()), round(page.getCropBox())]);
}

// The fixtures' pages are 595 x 842 points.
const A4 = [0, 0, 595, 842];

test("crop hides a share of each side on chosen pages; an exception has its own", async () => {
  // bookmarks.pdf: two A4 pages.
  expect(
    await boxes(await fixture("bookmarks.pdf"), {
      pages: "1-2",
      mode: "crop",
      crop: [0.1, 0, 0, 0.5],
      exceptions: [{ page: 2, crop: [0, 0, 0.5, 0] }],
    }),
  ).toEqual([
    [A4, [297.5, 0, 297.5, 757.8]],
    [A4, [0, 421, 595, 421]],
  ]);
});

test("resize scales to fit and centres; margins grow the page; other pages stay", async () => {
  const bookmarks = await fixture("bookmarks.pdf");
  // Into Letter: scale 792/842, centred across.
  const resized = await boxes(bookmarks, { pages: "1", mode: "resize", size: "letter" });
  const scale = 792 / 842;
  const left = (612 - 595 * scale) / 2;
  const box = [Math.round(-left * 100) / 100, 0, 612, 792];
  expect(resized).toEqual([
    [box, box],
    [A4, A4],
  ]);
  const margins = await boxes(bookmarks, {
    pages: "2",
    mode: "margins",
    margins: [10, 0, 0, 25.4],
  });
  const grown = [-72, 0, 595 + 72, Math.round((842 + 10 * (72 / 25.4)) * 100) / 100];
  expect(margins).toEqual([
    [A4, A4],
    [grown, grown],
  ]);
});

test("sides as shown map to the stored sides of a turned page", async () => {
  expect(storedSides([1, 2, 3, 4], 0)).toEqual([1, 2, 3, 4]);
  // At 90 the shown top is the stored left, so the stored top is the shown right.
  expect(storedSides([1, 2, 3, 4], 90)).toEqual([2, 3, 4, 1]);
  expect(storedSides([1, 2, 3, 4], 270)).toEqual([4, 1, 2, 3]);
  const turned = await organizeTool.run(
    [await fixture("hello.pdf")],
    { pages: [{ page: 1, rotation: 90 }] },
    () => undefined,
  );
  const [page] = turned.ok ? turned.outputs : [];
  if (page === undefined) throw new Error("turn failed");
  // Cutting the shown top half of a page turned 90 cuts its stored left half.
  expect(
    await boxes(page, { pages: "1", mode: "crop", crop: [0.5, 0, 0, 0], exceptions: [] }),
  ).toEqual([[A4, [297.5, 0, 297.5, 842]]]);
});

test("bad options are refused", async () => {
  const hello = await fixture("hello.pdf");
  const crop = { pages: "1", mode: "crop", exceptions: [] };
  for (const options of [
    { ...crop, crop: [0.5, 0, 0.5, 0] },
    { ...crop, crop: [0, 0, 0] },
    { ...crop, crop: [-0.1, 0, 0, 0] },
    { ...crop, crop: [0, 0, 0, 0], exceptions: [{ page: 2, crop: [0, 0, 0, 0] }] },
    { pages: "1", mode: "margins", margins: [201, 0, 0, 0] },
    { pages: "1", mode: "resize", size: "b5" },
    { pages: "3", mode: "resize", size: "a4" },
    { pages: "1", mode: "resize", size: "a4", extra: 1 },
  ]) {
    expect(await boxes(hello, options)).toBe("invalid-options");
  }
  expect(
    await boxes(await fixture("restricted.pdf"), { pages: "1", mode: "resize", size: "a4" }),
  ).toBe("protected-pdf");
});
