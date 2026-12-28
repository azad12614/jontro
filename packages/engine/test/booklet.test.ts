import { expect, test } from "bun:test";

import { PDFDocument } from "@cantoo/pdf-lib";

import { bookletTool } from "../src/booklet/booklet";
import { organizeTool } from "../src/organize/organize";
import { fixture } from "./fixture";

/** Runs the tool, then reopens the output PDF. */
async function runBooklet(inputs: readonly Uint8Array<ArrayBuffer>[], options: unknown) {
  const result = await bookletTool.run(inputs, options, () => undefined);
  if (!result.ok) return { ok: false, error: result.error.kind };
  const [output] = result.outputs;
  if (output === undefined) return { ok: false, error: "no-output" };
  const pdf = await PDFDocument.load(new Uint8Array(output));
  return { ok: true, pdf, pageCount: pdf.getPageCount() };
}

const BASE_OPTIONS = {
  pages: "1-",
} as const;

test("one page makes two booklet sheets", async () => {
  const found = await runBooklet([await fixture("hello.pdf")], BASE_OPTIONS);
  if (!found.ok || found.pdf === undefined) throw new Error(found.error ?? "failed");
  // 1 page padded to 4, 2 pages per sheet => 2 output sheets.
  expect(found.pageCount).toBe(2);
});

test("forty pages makes twenty booklet sheets", async () => {
  const found = await runBooklet([await fixture("long.pdf")], BASE_OPTIONS);
  if (!found.ok || found.pdf === undefined) throw new Error(found.error ?? "failed");
  // 40 pages is already a multiple of 4 => 20 output sheets.
  expect(found.pageCount).toBe(20);
});

test("rotated pages still reopen", async () => {
  const turned = await organizeTool.run(
    [await fixture("hello.pdf")],
    { pages: [{ page: 1, rotation: 90 }] },
    () => undefined,
  );
  const [page] = turned.ok ? turned.outputs : [];
  if (page === undefined) throw new Error("turn failed");
  const found = await runBooklet([page], BASE_OPTIONS);
  if (!found.ok || found.pdf === undefined) throw new Error(found.error ?? "failed");
  expect(found.pageCount).toBe(2);
});

test("refuses a page past the end", async () => {
  const result = await bookletTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, pages: "2" },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses extra keys", async () => {
  const result = await bookletTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, extra: 1 },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses non-object options", async () => {
  const result = await bookletTool.run(
    [await fixture("hello.pdf")],
    "1-",
    () => undefined,
  );
  expect(result.ok).toBe(false);
});
