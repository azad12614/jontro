import { encodeImage } from "../image/encode";
import { parsePageRanges } from "../pdf/page-ranges";
import { createThumbnailRenderer, inspectPdfjs, openPdfjs, renderPage } from "../pdf/pdfjs";
import type { WorkerTool } from "../worker/serve-tool";

/** Safari refuses a canvas over 4096 x 4096 pixels in area; bigger pages are drawn smaller (D-075). */
const MAX_PIXELS = 4096 * 4096;
const JPEG_QUALITY = 0.9;
const FORMATS = { jpg: "image/jpeg", png: "image/png" } as const;
const DPIS = [72, 150, 300] as const;

/**
 * PDF to image (PRD tool 5, D-075). One input. Options: `{ format: "jpg" | "png", dpi: 72 | 150 |
 * 300, pages }`, pages as typed in the field. Outputs: one image per page, in the order typed, then
 * a UTF-8 JSON report `{ shrunk: [page numbers] }` naming pages drawn smaller to fit the canvas.
 * PDF.js only, so this Worker never loads pdf-lib.
 */
export const pdfToImageTool: WorkerTool = {
  name: "pdf-to-image",
  inspect: inspectPdfjs,
  render: createThumbnailRenderer(),
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const parsed = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || parsed === undefined) return invalidOptions;
    const opened = await openPdfjs(input);
    if (!opened.ok) return opened;
    const { pdf, close } = opened.document;
    try {
      const ranges = parsePageRanges(parsed.pages, pdf.numPages);
      if (!ranges.ok) return invalidOptions;
      const pages = ranges.ranges.flatMap(({ first, last }) =>
        Array.from({ length: last - first + 1 }, (_, index) => first + index),
      );
      const outputs = [];
      const shrunk: number[] = [];
      for (const [index, number] of pages.entries()) {
        const { width, height } = (await pdf.getPage(number)).getViewport({ scale: 1 });
        const scale = fittingScale(width, height, parsed.dpi / 72);
        if (scale < parsed.dpi / 72 && !shrunk.includes(number)) shrunk.push(number);
        const canvas = await renderPage(pdf, number, scale);
        const encoded = await encodeImage(canvas, FORMATS[parsed.format], JPEG_QUALITY);
        if (!encoded.ok) return encoded;
        outputs.push(encoded.bytes);
        reportProgress((index + 1) / pages.length);
      }
      outputs.push(new TextEncoder().encode(JSON.stringify({ shrunk })));
      return { ok: true, outputs };
    } finally {
      await close();
    }
  },
};

/** The wanted scale, or the largest under it whose canvas (sides rounded up) fits MAX_PIXELS. */
function fittingScale(width: number, height: number, wanted: number): number {
  let scale = Math.min(wanted, Math.sqrt(MAX_PIXELS / (width * height)));
  while (Math.ceil(width * scale) * Math.ceil(height * scale) > MAX_PIXELS) scale *= 0.999;
  return scale;
}

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function parseOptions(options: unknown):
  | {
      readonly format: keyof typeof FORMATS;
      readonly dpi: (typeof DPIS)[number];
      readonly pages: string;
    }
  | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 3) {
    return undefined;
  }
  if (!("format" in options) || !("dpi" in options) || !("pages" in options)) return undefined;
  const { format, pages } = options;
  const dpi = DPIS.find((known) => known === options.dpi);
  if ((format !== "jpg" && format !== "png") || dpi === undefined || typeof pages !== "string") {
    return undefined;
  }
  return { format, dpi, pages };
}
