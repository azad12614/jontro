// PDF.js runs in this thread: the engine is already inside a Worker, and a Worker has no
// `document`, so canvases come from OffscreenCanvas and fonts are drawn as paths (M2 step 1).
import "pdfjs-dist/build/pdf.worker.mjs";
import { getDocument, OPS, type PDFDocumentProxy } from "pdfjs-dist";
import type { EngineError } from "../worker/protocol";

export type { PDFDocumentProxy } from "pdfjs-dist";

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

/**
 * Where PDF.js's own files (fonts, cmaps, WASM decoders) live: /pdfjs/ on our domain, copied there by
 * apps/site/scripts/copy-pdfjs-assets.ts. Bun tests have no location, so PDF.js uses its built-in
 * fallbacks there.
 */
const assetBase =
  typeof globalThis.location === "undefined" ? undefined : `${globalThis.location.origin}/pdfjs/`;

const ASSET_FOLDERS: Record<string, string | undefined> = {
  cMapUrl: "cmaps/",
  standardFontDataUrl: "standard_fonts/",
  wasmUrl: "wasm/",
};

/**
 * Answers PDF.js's requests for its own files (D-068). It fetches only plain file names from /pdfjs/
 * on our own origin, never user data. The GPL Liberation fonts are not served, so they fail here with
 * no request and PDF.js falls back to the browser's sans-serif font.
 */
class OwnAssetFactory {
  async fetch({ kind, filename }: { kind: string; filename: string }): Promise<Uint8Array> {
    const folder = ASSET_FOLDERS[kind];
    // Letters, digits, dots and dashes, but never only dots: ".." would climb out of the folder.
    if (
      assetBase === undefined ||
      folder === undefined ||
      !/^[\w.-]+$/.test(filename) ||
      /^\.+$/.test(filename)
    ) {
      throw new Error(`No PDF.js file for ${kind}: ${filename}`);
    }
    if (/liberation/i.test(filename)) throw new Error(`Not served (GPL, D-068): ${filename}`);
    // eslint-disable-next-line no-restricted-globals -- PDF.js's own static files from our origin (D-068)
    const response = await fetch(`${assetBase}${folder}${filename}`);
    if (!response.ok) throw new Error(`PDF.js file missing: ${filename}`);
    return new Uint8Array(await response.arrayBuffer());
  }
}

/** A PDF opened with PDF.js. `close` frees it; call it when the PDF is no longer needed. */
export interface PdfjsDocument {
  readonly pdf: PDFDocumentProxy;
  readonly close: () => Promise<void>;
}

export type PdfjsOpenResult =
  | { readonly ok: true; readonly document: PdfjsDocument }
  | {
      readonly ok: false;
      readonly error: Extract<EngineError, { kind: "protected-pdf" | "broken-pdf" }>;
    };

/**
 * Opens a PDF with PDF.js for drawing and reading. Like `openPdf`, it refuses every encrypted PDF,
 * restricted ones too, which PDF.js would otherwise open (D-066). PDF.js takes ownership of `bytes`.
 */
export async function openPdfjs(bytes: Uint8Array<ArrayBuffer>): Promise<PdfjsOpenResult> {
  const task = getDocument({
    data: bytes,
    CanvasFactory: OffscreenCanvasFactory,
    FilterFactory: NoFilterFactory,
    disableFontFace: true,
    ...(assetBase === undefined
      ? {}
      : {
          standardFontDataUrl: `${assetBase}standard_fonts/`,
          cMapUrl: `${assetBase}cmaps/`,
          wasmUrl: `${assetBase}wasm/`,
          // PDF.js's own Worker-side fetch is off, so every file goes through OwnAssetFactory. Set
          // explicitly: its default reads document.baseURI, which a Worker lacks.
          useWorkerFetch: false,
          BinaryDataFactory: OwnAssetFactory,
        }),
  });
  // A failed load can fail its destroy too; that must not hide the typed error.
  const close = (): Promise<void> => task.destroy().catch(() => undefined);
  try {
    const pdf = await task.promise;
    const { info } = await pdf.getMetadata();
    if (isEncrypted(info)) {
      await close();
      return { ok: false, error: { kind: "protected-pdf" } };
    }
    return { ok: true, document: { pdf, close } };
  } catch (error) {
    await close();
    // A user-password PDF fails with a PasswordException before any page is read.
    const kind =
      error instanceof Error && error.name === "PasswordException" ? "protected-pdf" : "broken-pdf";
    return { ok: false, error: { kind } };
  }
}

function isEncrypted(info: unknown): boolean {
  return (
    typeof info === "object" &&
    info !== null &&
    "EncryptFilterName" in info &&
    info.EncryptFilterName !== null &&
    info.EncryptFilterName !== undefined
  );
}

/**
 * Draws one page (numbered from 1) on a new canvas, at `scale` times 72 dpi, turned `rotation`
 * degrees clockwise on top of the page's own rotation.
 */
export async function renderPage(
  pdf: PDFDocumentProxy,
  pageNumber: number,
  scale: number,
  rotation: Rotation = 0,
): Promise<OffscreenCanvas> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale, rotation: (page.rotate + rotation) % 360 });
  const canvas = new OffscreenCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D context");
  await page.render({ canvas: null, canvasContext: context, viewport }).promise;
  return canvas;
}

/**
 * The text of one page (numbered from 1), in the PDF's own text order, with a line break where
 * PDF.js marks the end of a line. Empty for a page with no text (a scan).
 */
export async function readPageText(pdf: PDFDocumentProxy, pageNumber: number): Promise<string> {
  const content = await (await pdf.getPage(pageNumber)).getTextContent();
  return content.items
    .map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : "") : ""))
    .join("")
    .trim();
}

const IMAGE_OPS: ReadonlySet<number> = new Set([
  OPS.paintImageXObject,
  OPS.paintImageXObjectRepeat,
  OPS.paintInlineImageXObject,
  OPS.paintInlineImageXObjectGroup,
  OPS.paintImageMaskXObject,
  OPS.paintImageMaskXObjectGroup,
  OPS.paintImageMaskXObjectRepeat,
]);

/** True when the page (numbered from 1) draws at least one image. */
export async function pageHasImage(pdf: PDFDocumentProxy, pageNumber: number): Promise<boolean> {
  const { fnArray } = await (await pdf.getPage(pageNumber)).getOperatorList();
  return fnArray.some((op) => IMAGE_OPS.has(op));
}

/** `inspect` with PDF.js alone, so text-only tools never load pdf-lib. Nothing is copied, so nothing is lost. */
export async function inspectPdfjs(input: Uint8Array<ArrayBuffer>): Promise<
  | {
      readonly ok: true;
      readonly info: { readonly pageCount: number; readonly losses: readonly [] };
    }
  | { readonly ok: false; readonly error: EngineError }
> {
  const opened = await openPdfjs(input);
  if (!opened.ok) return opened;
  const pageCount = opened.document.pdf.numPages;
  await opened.document.close();
  return { ok: true, info: { pageCount, losses: [] } };
}

/** A quarter turn clockwise, in degrees. */
export type Rotation = 0 | 90 | 180 | 270;

export const ROTATIONS = [0, 90, 180, 270] as const;

/** The widest thumbnail a page may ask for, in pixels: 660 px at 150% zoom on a 2x screen, capped. */
const MAX_THUMBNAIL_WIDTH = 1600;

type ThumbnailResult =
  | { readonly ok: true; readonly image: ImageBitmap }
  | { readonly ok: false; readonly error: EngineError };

/**
 * Makes a `render` handler for a tool (`WorkerTool.render`). It keeps the last PDF open between
 * calls, so each thumbnail does not read the whole file again. A new file closes the old one.
 * Options: `{ page, width, rotation }`: page numbered from 1, width in pixels after the turn,
 * rotation 0, 90, 180 or 270 degrees clockwise (organize shows turned pages, D-073).
 */
export function createThumbnailRenderer(): (
  input: Uint8Array<ArrayBuffer> | undefined,
  options: unknown,
) => Promise<ThumbnailResult> {
  let open: PdfjsDocument | undefined;
  return async (input, options) => {
    if (input !== undefined) {
      await open?.close();
      open = undefined;
      const opened = await openPdfjs(input);
      if (!opened.ok) return opened;
      open = opened.document;
    }
    // No file sent and none open: the page lost track of the Worker's state.
    if (open === undefined) return { ok: false, error: { kind: "malformed-message" } };
    const parsed = parseThumbnailOptions(options, open.pdf.numPages);
    if (parsed === undefined) return { ok: false, error: { kind: "invalid-options" } };
    const page = await open.pdf.getPage(parsed.page);
    const turned = page.getViewport({ scale: 1, rotation: (page.rotate + parsed.rotation) % 360 });
    const canvas = await renderPage(
      open.pdf,
      parsed.page,
      parsed.width / turned.width,
      parsed.rotation,
    );
    return { ok: true, image: canvas.transferToImageBitmap() };
  };
}

function parseThumbnailOptions(
  options: unknown,
  pageCount: number,
): { readonly page: number; readonly width: number; readonly rotation: Rotation } | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 3) {
    return undefined;
  }
  if (!("page" in options) || !("width" in options) || !("rotation" in options)) return undefined;
  const { page, width } = options;
  const rotation = ROTATIONS.find((known) => known === options.rotation);
  if (rotation === undefined) return undefined;
  if (typeof page !== "number" || !Number.isInteger(page) || page < 1 || page > pageCount) {
    return undefined;
  }
  if (typeof width !== "number" || !Number.isInteger(width) || width < 1) return undefined;
  return width > MAX_THUMBNAIL_WIDTH ? undefined : { page, width, rotation };
}
