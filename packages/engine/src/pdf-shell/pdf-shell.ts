import { inspectPdf, openPdf } from "../pdf/open";
import { parsePageRanges } from "../pdf/page-ranges";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import type { WorkerTool } from "../worker/serve-tool";

/**
 * The M2 step 4 test tool: it proves the shared PDF parts (inspect, the page range field, the
 * "will be lost" warning, the thumbnail grid) on a page, and exists only in the test build (D-048). Its one option is
 * `pages`, checked again here as the engine must; the output is the input unchanged.
 */
export const pdfShellTool: WorkerTool = {
  name: "pdf-shell",
  inspect: inspectPdf,
  render: createThumbnailRenderer(),
  async run(inputs, options) {
    const [input] = inputs;
    if (input === undefined || inputs.length !== 1) return invalidOptions;
    if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
      return invalidOptions;
    }
    if (!("pages" in options) || typeof options.pages !== "string") return invalidOptions;
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const ranges = parsePageRanges(options.pages, opened.pdf.getPageCount());
    return ranges.ok ? { ok: true, outputs: [input] } : invalidOptions;
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;
