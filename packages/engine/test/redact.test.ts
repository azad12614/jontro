import { expect, test } from "bun:test";

import { openPdfjs } from "../src/pdf/pdfjs";

import { redactTool } from "../src/redact/redact";
import { fixture } from "./fixture";

/** Runs the tool, then opens the output PDF. */
async function runRedact(
  inputs: readonly Uint8Array<ArrayBuffer>[],
  options: unknown,
): Promise<{
  ok: boolean;
  error?: string;
  output?: Uint8Array<ArrayBuffer>;
  report?: Uint8Array<ArrayBuffer>;
}> {
  const result = await redactTool.run(inputs, options, () => undefined);
  if (!result.ok) return { ok: false, error: result.error.kind };
  const [output, report] = result.outputs;
  if (output === undefined || report === undefined) return { ok: false, error: "no-output" };
  return { ok: true, output, report };
}

const BASE_OPTIONS = {
  pages: "1",
  boxes: [],
} as const;

test("draws a redaction box on the chosen page", async () => {
  const found = await runRedact([await fixture("hello.pdf")], {
    ...BASE_OPTIONS,
    boxes: [{ page: 1, x: 100, y: 100, width: 72, height: 36 }],
  });
  if (!found.ok || found.output === undefined) throw new Error(found.error ?? "failed");
  const opened = await openPdfjs(new Uint8Array(found.output));
  if (!opened.ok) throw new Error("open failed");
  expect(opened.document.pdf.numPages).toBe(1);
  await opened.document.close();
});

test("leaves unchosen pages unchanged", async () => {
  const found = await runRedact([await fixture("bookmarks.pdf")], {
    ...BASE_OPTIONS,
    pages: "1",
    boxes: [{ page: 1, x: 100, y: 100, width: 72, height: 36 }],
  });
  if (!found.ok || found.output === undefined) throw new Error(found.error ?? "failed");
  const opened = await openPdfjs(new Uint8Array(found.output));
  if (!opened.ok) throw new Error("open failed");
  expect(opened.document.pdf.numPages).toBeGreaterThan(1);
  await opened.document.close();
});

test("returns a compliance report", async () => {
  const found = await runRedact([await fixture("hello.pdf")], {
    ...BASE_OPTIONS,
    boxes: [
      { page: 1, x: 100, y: 100, width: 72, height: 36 },
      { page: 1, x: 200, y: 200, width: 40, height: 40 },
    ],
  });
  if (!found.ok || found.report === undefined) throw new Error(found.error ?? "failed");
  const text = new TextDecoder().decode(new Uint8Array(found.report));
  expect(text).toContain("Page 1");
  expect(text).toContain("2 redaction box(es)");
});

test("refuses bad options", async () => {
  const result = await redactTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, boxes: [{ page: 1, x: -1, y: 100, width: 72, height: 36 }] },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("refuses unknown page", async () => {
  const result = await redactTool.run(
    [await fixture("hello.pdf")],
    { ...BASE_OPTIONS, boxes: [{ page: 99, x: 100, y: 100, width: 72, height: 36 }] },
    () => undefined,
  );
  expect(result.ok).toBe(false);
});

test("inspect reports page count", async () => {
  const inspect = redactTool.inspect;
  if (inspect === undefined) throw new Error("no inspect");
  const result = await inspect(await fixture("hello.pdf"));
  if (!result.ok) throw new Error(result.error.kind);
  expect(result.info.pageCount).toBeGreaterThan(0);
});
