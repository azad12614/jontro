import { expect, test } from "bun:test";

import { mergeTool } from "../src/merge/merge";
import { openPdf } from "../src/pdf/open";
import { splitTool } from "../src/split/split";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

/** Each page as "A" (A4, hello.pdf) or "S" (200x200, jpx-image.pdf), so the order shows. */
async function shapes(bytes: Uint8Array): Promise<string> {
  const opened = await openPdf(bytes);
  if (!opened.ok) return opened.error.kind;
  return opened.pdf
    .getPages()
    .map((page) => (page.getSize().width > 300 ? "A" : "S"))
    .join("");
}

/** A 5-page PDF: A S A S A. */
async function source(): Promise<Uint8Array<ArrayBuffer>> {
  const a = await fixture("hello.pdf");
  const s = await fixture("jpx-image.pdf");
  const merged = await mergeTool.run([a, s, a, s, a], undefined, () => undefined);
  const [output] = merged.ok ? merged.outputs : [];
  if (output === undefined) throw new Error("merge failed");
  return output;
}

async function split(options: unknown): Promise<string[] | string> {
  const result = await splitTool.run([await source()], options, () => undefined);
  if (!result.ok) return result.error.kind;
  return Promise.all(result.outputs.map(shapes));
}

test("keep: one PDF with the pages typed, in the order typed", async () => {
  expect(await split({ mode: "keep", pages: "1-2, 4" })).toEqual(["ASS"]);
  expect(await split({ mode: "keep", pages: "4, 1" })).toEqual(["SA"]);
});

test("ranges: one PDF per range; every: chunks; odd-even: odd then even", async () => {
  expect(await split({ mode: "ranges", pages: "1-2, 4-" })).toEqual(["AS", "SA"]);
  expect(await split({ mode: "every", every: 2 })).toEqual(["AS", "AS", "A"]);
  expect(await split({ mode: "every", every: 5 })).toEqual(["ASASA"]);
  expect(await split({ mode: "odd-even" })).toEqual(["AAA", "SS"]);
});

test("a 1-page PDF split into odd and even gives only the odd file", async () => {
  const result = await splitTool.run(
    [await fixture("hello.pdf")],
    { mode: "odd-even" },
    () => undefined,
  );
  expect(result.ok ? result.outputs.length : 0).toBe(1);
});

test("options that do not fit the file, or unknown ones, are refused", async () => {
  for (const options of [
    { mode: "keep", pages: "6" },
    { mode: "keep", pages: "" },
    { mode: "ranges", pages: "3-1" },
    { mode: "every", every: 6 },
    { mode: "every", every: 0 },
    { mode: "every", every: 1.5 },
    { mode: "odd-even", extra: true },
    { mode: "half" },
    undefined,
  ]) {
    expect(await split(options)).toBe("invalid-options");
  }
});

test("a protected PDF is refused", async () => {
  const result = await splitTool.run(
    [await fixture("restricted.pdf")],
    { mode: "odd-even" },
    () => undefined,
  );
  expect(result).toEqual({ ok: false, error: { kind: "protected-pdf" } });
});
