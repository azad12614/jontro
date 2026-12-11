// PDF.js runs in this thread: the engine is already inside a Worker, and a Worker has no
// `document`, so canvases come from OffscreenCanvas and fonts are drawn as paths (M2 step 1).
import "pdfjs-dist/build/pdf.worker.mjs";

import { getDocument, type PDFDocumentLoadingTask } from "pdfjs-dist";

class OffscreenCanvasFactory {
  create(width: number, height: number) {
    const canvas = new OffscreenCanvas(width, height);
    return { canvas, context: canvas.getContext("2d") };
  }
  reset(target: { canvas: OffscreenCanvas }, width: number, height: number): void {
    target.canvas.width = width;
    target.canvas.height = height;
  }
  destroy(target: { canvas: OffscreenCanvas | null; context: unknown }): void {
    if (target.canvas) target.canvas.width = target.canvas.height = 0;
    target.canvas = null;
    target.context = null;
  }
  getNoAlphaContext(canvas: OffscreenCanvas) {
    return canvas.getContext("2d", { alpha: false });
  }
}

// shortcut: transfer-function and highlight filters (SVG, needs a document) are skipped, so a rare
// page that uses them renders without them. Upgrade when a fixture shows the difference.
class NoFilterFactory {
  addFilter(): string {
    return "none";
  }
  addHCMFilter(): string {
    return "none";
  }
  addAlphaFilter(): string {
    return "none";
  }
  addLuminosityFilter(): string {
    return "none";
  }
  addKnockoutFilter(): string {
    return "none";
  }
  addHighlightHCMFilter(): string {
    return "none";
  }
  addSelectionHCMFilter(): string {
    return "none";
  }
  addSelectionFilter(): string {
    return "none";
  }
  createSelectionStyle(): null {
    return null;
  }
  destroy(): void {
    // Nothing to free: this factory makes no filters.
  }
}

/** Opens a PDF with PDF.js. PDF.js takes ownership of `bytes`, so pass a copy if you still need them. */
function openPdf(bytes: Uint8Array<ArrayBuffer>): PDFDocumentLoadingTask {
  return getDocument({
    data: bytes,
    CanvasFactory: OffscreenCanvasFactory,
    FilterFactory: NoFilterFactory,
    disableFontFace: true,
  });
}

/** Draws one page (numbered from 1) on a new canvas, at `scale` times 72 dpi. */
export async function renderPage(
  bytes: Uint8Array<ArrayBuffer>,
  pageNumber: number,
  scale: number,
): Promise<OffscreenCanvas> {
  const task = openPdf(bytes);
  try {
    const page = await (await task.promise).getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const canvas = new OffscreenCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("No 2D context");
    await page.render({ canvas: null, canvasContext: context, viewport }).promise;
    return canvas;
  } finally {
    await task.destroy();
  }
}

/** The text of one page (numbered from 1), one string per text run. */
export async function readPageText(
  bytes: Uint8Array<ArrayBuffer>,
  pageNumber: number,
): Promise<string[]> {
  const task = openPdf(bytes);
  try {
    const content = await (await (await task.promise).getPage(pageNumber)).getTextContent();
    return content.items.flatMap((item) => ("str" in item ? [item.str] : []));
  } finally {
    await task.destroy();
  }
}
