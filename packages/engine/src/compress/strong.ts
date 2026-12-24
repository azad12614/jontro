import { PDFDocument } from "@cantoo/pdf-lib";

import { encodeImage } from "../image/encode";
import type { EngineError } from "../worker/protocol";
import { openPdfjs, renderPage, type PDFDocumentProxy } from "../pdf/pdfjs";
import { toGrayscale } from "./reencode";

/** One flattened page: its JPEG and its size in points, with the page's own rotation included. */
interface StrongPage {
  readonly jpeg: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
}

export type StrongResult =
  | { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> }
  | { readonly ok: false; readonly error: EngineError };

/** Strong mode keeps a flattened page clean, so it does not use the level's lossy quality. */
const STRONG_QUALITY = 0.85;

export type RenderPageToJpeg = (
  pdf: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  grayscale: boolean,
) => Promise<Uint8Array<ArrayBuffer>>;

/**
 * Compress PDF in strong mode: every page is rendered by PDF.js to a JPEG and the PDF is rebuilt
 * with one image per page. Text, links, form fields and bookmarks are gone (TECH.md, step 5). The
 * page size is the page's rotated size in points, so the picture fills it exactly. Refuses an
 * encrypted PDF like every other PDF tool (D-066). Returns the input's bytes only after the caller
 * applies the 5% rule.
 */
export async function strongCompress(
  input: Uint8Array<ArrayBuffer>,
  dpi: number,
  grayscale: boolean,
  reportProgress: (fraction: number) => void,
  render: RenderPageToJpeg = renderPageToJpeg,
): Promise<StrongResult> {
  const opened = await openPdfjs(input.slice());
  if (!opened.ok) return opened;
  try {
    const pdf = opened.document.pdf;
    const pages: StrongPage[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1, rotation: page.rotate });
      let jpeg: Uint8Array<ArrayBuffer>;
      try {
        jpeg = await render(pdf, pageNumber, dpi / 72, grayscale);
      } catch (error) {
        if (error instanceof StrongFailure) return { ok: false, error: error.error };
        // PDF.js could not draw the page: the file is not something strong mode can flatten.
        return { ok: false, error: { kind: "broken-pdf" } };
      }
      pages.push({ jpeg, width: viewport.width, height: viewport.height });
      reportProgress(pageNumber / (pdf.numPages + 1));
    }
    try {
      return { ok: true, bytes: await buildImagePdf(pages) };
    } catch {
      return { ok: false, error: { kind: "broken-pdf" } };
    }
  } finally {
    await opened.document.close();
  }
}

/** Draws one page at `scale` times 72 dpi, optionally gray, and encodes it as JPEG. */
export async function renderPageToJpeg(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  grayscale: boolean,
): Promise<Uint8Array<ArrayBuffer>> {
  const canvas = await renderPage(pdf, pageNumber, scale, 0);
  try {
    if (grayscale) toGrayscale(canvas);
    const encoded = await encodeImage(canvas, "image/jpeg", STRONG_QUALITY);
    if (!encoded.ok) throw new StrongFailure(encoded.error);
    return encoded.bytes;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

/** Rebuilds a PDF with one image per page, in order. Each page is exactly the image's size. */
async function buildImagePdf(pages: readonly StrongPage[]): Promise<Uint8Array<ArrayBuffer>> {
  const pdf = await PDFDocument.create();
  for (const page of pages) {
    const image = await pdf.embedJpg(page.jpeg);
    const placed = pdf.addPage([page.width, page.height]);
    placed.drawImage(image, { x: 0, y: 0, width: page.width, height: page.height });
  }
  return pdf.save({ useObjectStreams: true });
}

/** Carries an encode's typed error out of the render loop, so the run returns it, not `internal`. */
class StrongFailure extends Error {
  constructor(readonly error: EngineError) {
    super(error.kind);
  }
}
