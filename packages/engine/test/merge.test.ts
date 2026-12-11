import { expect, test } from "bun:test";

import { mergeTool } from "../src/merge/merge";
import { openPdf } from "../src/pdf/open";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

async function pageCount(bytes: Uint8Array): Promise<number> {
  const opened = await openPdf(bytes);
  return opened.ok ? opened.pdf.getPageCount() : -1;
}

test("the merged page count equals the sum, in input order", async () => {
  const progress: number[] = [];
  const result = await mergeTool.run(
    [await fixture("bookmarks.pdf"), await fixture("hello.pdf"), await fixture("form.pdf")],
    undefined,
    (fraction) => progress.push(fraction),
  );
  if (!result.ok) throw new Error(result.error.kind);
  const [output] = result.outputs;
  expect(output === undefined ? -1 : await pageCount(output)).toBe(4);
  expect(progress.at(-1)).toBeLessThan(1);
  // Pages keep input order: hello.pdf (A4) first, then the 200x200 JPEG 2000 page.
  const sizes = async (bytes: Uint8Array): Promise<string[]> => {
    const opened = await openPdf(bytes);
    if (!opened.ok) return [];
    return opened.pdf
      .getPages()
      .map((page) => page.getSize())
      .map(({ width, height }) => `${String(Math.round(width))}x${String(Math.round(height))}`);
  };
  const hello = await fixture("hello.pdf");
  const square = await fixture("jpx-image.pdf");
  const expected = [...(await sizes(hello)), ...(await sizes(square))];
  const ordered = await mergeTool.run([hello, square], {}, () => undefined);
  if (!ordered.ok) throw new Error(ordered.error.kind);
  const [merged] = ordered.outputs;
  expect(merged === undefined ? [] : await sizes(merged)).toEqual(expected);
  expect(new Set(expected).size).toBeGreaterThan(1);
});

test("a protected or broken input fails the whole merge with its own error", async () => {
  const hello = await fixture("hello.pdf");
  expect(
    await mergeTool.run([hello, await fixture("restricted.pdf")], undefined, () => undefined),
  ).toEqual({
    ok: false,
    error: { kind: "protected-pdf" },
  });
  expect(
    await mergeTool.run([await fixture("transparent.png"), hello], undefined, () => undefined),
  ).toEqual({
    ok: false,
    error: { kind: "broken-pdf" },
  });
});

test("fewer than 2 files or any option is refused", async () => {
  const hello = await fixture("hello.pdf");
  for (const [inputs, options] of [
    [[hello], undefined],
    [[], undefined],
    [[hello, hello], { order: [1, 0] }],
    [[hello, hello], "x"],
  ] as const) {
    expect(await mergeTool.run(inputs, options, () => undefined)).toEqual({
      ok: false,
      error: { kind: "invalid-options" },
    });
  }
});
