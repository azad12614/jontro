import { degrees } from "@cantoo/pdf-lib";

import { createThumbnailRenderer } from "../pdf/pdfjs";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { pagesInRanges, parsePageRanges } from "../pdf/page-ranges";
import { shownSize } from "../pdf/place";
import type { WorkerTool } from "../worker/serve-tool";

/** Signature placed on chosen pages: x, y from the lower-left corner, width and height in points. */
export type SignOptions = {
  readonly pages: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

/** Sign PDF (PLAN.md v1.2 step 2). One PDF plus one PNG signature image. */
export const signTool: WorkerTool = {
  name: "sign-pdf",
  render: createThumbnailRenderer(),
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const pageSizes = opened.pdf.getPages().map((page) => shownSize(page));
    return {
      ok: true,
      info: { pageCount: opened.pdf.getPageCount(), losses: copyLosses(opened.pdf), pageSizes },
    };
  },
  async run(inputs, options, reportProgress) {
    const [pdf, image] = inputs;
    if (pdf === undefined || image === undefined || inputs.length !== 2) {
      return invalidOptions;
    }
    const parsed = parseOptions(options);
    if (parsed === undefined) return invalidOptions;
    const opened = await openPdf(pdf);
    if (!opened.ok) return opened;
    const pages = opened.pdf.getPages();
    const ranges = parsePageRanges(parsed.pages, pages.length);
    if (!ranges.ok) return invalidOptions;
    const chosen = new Set(pagesInRanges(ranges.ranges));
    let pngImage;
    try {
      pngImage = await opened.pdf.embedPng(image);
    } catch {
      return invalidOptions;
    }
    for (const number of chosen) {
      const page = pages[number - 1];
      if (page === undefined) return invalidOptions;
      page.drawImage(pngImage, {
        x: parsed.x,
        y: parsed.y,
        width: parsed.width,
        height: parsed.height,
        rotate: degrees(0),
      });
    }
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await opened.pdf.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function parseOptions(options: unknown): SignOptions | undefined {
  if (typeof options !== "object" || options === null) return undefined;
  const keys = Object.keys(options);
  if (keys.length !== 5) return undefined;
  if (
    !("pages" in options) ||
    !("x" in options) ||
    !("y" in options) ||
    !("width" in options) ||
    !("height" in options)
  ) {
    return undefined;
  }
  if (typeof options.pages !== "string") return undefined;
  const { x, y, width, height } = options;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return undefined;
  }
  return { pages: options.pages, x, y, width, height };
}
