import { expect, test } from "bun:test";

import { mergeTool } from "../src/merge/merge";
import { pdfToTextTool } from "../src/pdf-to-text/pdf-to-text";

async function fixture(name: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(
    await Bun.file(new URL(`../fixtures/${name}`, import.meta.url)).arrayBuffer(),
  );
}

const decoder = new TextDecoder();

async function pages(input: Uint8Array<ArrayBuffer>, options?: unknown): Promise<unknown> {
  const result = await pdfToTextTool.run([input], options, () => undefined);
  if (!result.ok) return result.error.kind;
  const [output] = result.outputs;
  return output === undefined ? undefined : JSON.parse(decoder.decode(output));
}

test("one text per page; a scan with only a watermark is marked scanned", async () => {
  const merged = await mergeTool.run(
    [await fixture("hello.pdf"), await fixture("scanned.pdf")],
    undefined,
    () => undefined,
  );
  const [mixed] = merged.ok ? merged.outputs : [];
  if (mixed === undefined) throw new Error("merge failed");
  // "Hello" is short but has no image, so it is text. The scans carry only "CamScanner".
  expect(await pages(mixed)).toEqual({
    pages: [
      { text: "Hello", scanned: false },
      { text: "CamScanner", scanned: true },
      { text: "CamScanner", scanned: true },
    ],
  });
});

test("a protected PDF, a non-PDF or any option is refused", async () => {
  expect(await pages(await fixture("restricted.pdf"))).toBe("protected-pdf");
  expect(await pages(await fixture("transparent.png"))).toBe("broken-pdf");
  expect(await pages(await fixture("hello.pdf"), { pages: "1" })).toBe("invalid-options");
});

test("inspect reads the page count with PDF.js and reports no losses", async () => {
  expect(await pdfToTextTool.inspect?.(await fixture("bookmarks.pdf"))).toEqual({
    ok: true,
    info: { pageCount: 2, losses: [] },
  });
});
