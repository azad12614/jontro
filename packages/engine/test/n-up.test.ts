import { expect, test } from "bun:test";

import { PDFDocument } from "@cantoo/pdf-lib";

import { nupTool } from "../src/n-up/n-up";
import { organizeTool } from "../src/organize/organize";
import { fixture } from "./fixture";

/** Runs the tool, then reopens the output PDF. */
async function runNup(inputs: readonly Uint8Array<ArrayBuffer>[], options: unknown) {
  const result = await nupTool.run(inputs, options, () => undefined);
  if (!result.ok) return { ok: false, error: result.error.kind };
  const [output] = result.outputs;
  if (output === undefined) return { ok: false, error: "no-output" };
  const pdf = await PDFDocument.load(new Uint8Array(output));
  return { ok: true, pdf, pageCount: pdf.getPageCount() };
}

const BASE_OPTIONS = {
  pages: "1-",
  perSheet: 2,
  paper: "a4",
  marginMm: 10,
  gutterMm: 5,
} as const;

test("two-up on one page makes one landscape sheet", async () => {
  const found = await runNup([await fixture("hello.pdf")], BASE_OPTIONS);
  if (!found.ok || found.pdf === undefined) throw new Error(found.error ?? "failed");
  expect(found.pageCount).toBe(1);
  const sheet = found.pdf.getPages()[0];
  if (sheet === undefined) throw new Error("no sheet");
  // A4 long side first because 2-up is landscape.
  expect([Math.round(sheet.getCropBox().width), Math.round(sheet.getCropBox().height)]).toEqual([
    842,
    595,
  ]);
});

test("four-up keeps portrait sheets", async () => {
  const found = await runNup([await fixture("bookmarks.pdf")], { ...BASE_OPTIONS, perSheet: 4 });
  if (!found.ok || found.pdf === undefined) throw new Error(found.error ?? "failed");
  expect(found.pageCount).toBe(1);
  const sheet = found.pdf.getPages()[0];
  if (sheet === undefined) throw new Error("no sheet");
  expect([Math.round(sheet.getCropBox().width), Math.round(sheet.getCropBox().height)]).toEqual([
    595,
    842,
  ]);
});

test("nine-up on forty pages makes five sheets", async () => {
  const found = await runNup([await fixture("long.pdf")], { ...BASE_OPTIONS, perSheet: 9 });
  if (!found.ok) throw new Error(found.error ?? "failed");
  expect(found.pageCount).toBe(Math.ceil(40 / 9));
});

test("rotated pages still reopen", async () => {
  const turned = await organizeTool.run(
    [await fixture("hello.pdf")],
    { pages: [{ page: 1, rotation: 90 }] },
    () => undefined,
  );
  const [page] = turned.ok ? turned.outputs : [];
  if (page === undefined) throw new Error("turn failed");
  const found = await runNup([page], BASE_OPTIONS);
  if (!found.ok) throw new Error(found.error ?? "failed");
  expect(found.pageCount).toBe(1);
});

test("refuses an invalid per-sheet count", async () => {
  const result = await nupTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, perSheet: 3 },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses a margin that leaves no room", async () => {
  const result = await nupTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, marginMm: 200 },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses a page past the end", async () => {
  const result = await nupTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, pages: "2" },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses extra keys", async () => {
  const result = await nupTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, extra: 1 },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});
