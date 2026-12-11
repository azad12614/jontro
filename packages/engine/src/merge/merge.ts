import { PDFDocument } from "@cantoo/pdf-lib";

import { inspectPdf, openPdf } from "../pdf/open";
import type { WorkerTool } from "../worker/serve-tool";

/**
 * Merge PDF (PRD tool 1): the pages of every input, in input order, in one new PDF. Two or more
 * inputs, and no options. Any protected or broken input fails the whole run (D-066); the page
 * refuses such a file on add, so this is the engine's own check.
 */
export const mergeTool: WorkerTool = {
  name: "merge-pdf",
  inspect: inspectPdf,
  async run(inputs, options, reportProgress) {
    if (inputs.length < 2 || !hasNoOptions(options)) return invalidOptions;
    // No Producer or dates from pdf-lib: the new file says nothing about the tool.
    const merged = await PDFDocument.create({ updateMetadata: false });
    for (const [index, input] of inputs.entries()) {
      const opened = await openPdf(input);
      if (!opened.ok) return opened;
      const pages = await merged.copyPages(opened.pdf, opened.pdf.getPageIndices());
      for (const page of pages) merged.addPage(page);
      reportProgress((index + 1) / (inputs.length + 1));
    }
    const saved = await merged.save();
    return { ok: true, outputs: [ownBytes(saved)] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function hasNoOptions(options: unknown): boolean {
  return (
    options === undefined ||
    (typeof options === "object" && options !== null && Object.keys(options).length === 0)
  );
}

/** pdf-lib types its output over any buffer; it is a plain ArrayBuffer, so no copy is needed. */
function ownBytes(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const { buffer } = bytes;
  return buffer instanceof ArrayBuffer
    ? new Uint8Array(buffer, bytes.byteOffset, bytes.byteLength)
    : new Uint8Array(bytes);
}
