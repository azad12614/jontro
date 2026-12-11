import { inspectPdfjs, openPdfjs, pageHasImage, readPageText } from "../pdf/pdfjs";
import type { WorkerTool } from "../worker/serve-tool";

/** Under this many letters and digits, a page that shows an image looks scanned (D-074). */
const SCANNED_BELOW = 20;

/**
 * PDF to text (PRD tool 11, D-074). One input, no options. One output: UTF-8 JSON
 * `{ pages: [{ text, scanned }] }`, one entry per page. `scanned` marks a page that shows an image
 * and has almost no text, such as a scan with only an app's watermark. PDF.js only, so this Worker
 * never loads pdf-lib.
 */
export const pdfToTextTool: WorkerTool = {
  name: "pdf-to-text",
  inspect: inspectPdfjs,
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    if (input === undefined || inputs.length !== 1 || options !== undefined) {
      return { ok: false, error: { kind: "invalid-options" } };
    }
    const opened = await openPdfjs(input);
    if (!opened.ok) return opened;
    const { pdf, close } = opened.document;
    try {
      const pages = [];
      for (let page = 1; page <= pdf.numPages; page++) {
        const text = await readPageText(pdf, page);
        const letters = text.replace(/[^\p{L}\p{N}]/gu, "").length;
        const scanned = letters < SCANNED_BELOW && (await pageHasImage(pdf, page));
        pages.push({ text, scanned });
        reportProgress(page / pdf.numPages);
      }
      return { ok: true, outputs: [new TextEncoder().encode(JSON.stringify({ pages }))] };
    } finally {
      await close();
    }
  },
};
