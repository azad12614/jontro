import { copyPages } from "../pdf/copy-pages";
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
    const parts = [];
    for (const [index, input] of inputs.entries()) {
      const opened = await openPdf(input);
      if (!opened.ok) return opened;
      parts.push({ source: opened.pdf, pages: opened.pdf.getPageIndices() });
      reportProgress((index + 1) / (inputs.length + 1));
    }
    return { ok: true, outputs: [await copyPages(parts)] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function hasNoOptions(options: unknown): boolean {
  return (
    options === undefined ||
    (typeof options === "object" && options !== null && Object.keys(options).length === 0)
  );
}
