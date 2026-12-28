import { rgb } from "@cantoo/pdf-lib";

import { createThumbnailRenderer } from "../pdf/pdfjs";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { pagesInRanges, parsePageRanges } from "../pdf/page-ranges";
import { shownSize } from "../pdf/place";
import type { WorkerTool } from "../worker/serve-tool";

/** One redaction box, in PDF points from the lower-left corner of its page. */
export interface RedactBox {
  readonly page: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Redact PDF (PLAN.md v1.2 step 5). One PDF plus redaction boxes. */
export interface RedactOptions {
  readonly pages: string;
  readonly boxes: readonly RedactBox[];
}

export const redactTool: WorkerTool = {
  name: "redact-pdf",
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
    const parsed = parseOptions(options);
    if (parsed === undefined) return invalidOptions;
    const [pdf] = inputs;
    if (pdf === undefined || inputs.length < 1) return invalidOptions;
    const opened = await openPdf(pdf);
    if (!opened.ok) return opened;
    const pages = opened.pdf.getPages();
    const ranges = parsePageRanges(parsed.pages, pages.length);
    if (!ranges.ok) return invalidOptions;
    const chosen = new Set(pagesInRanges(ranges.ranges));

    // Fail safe: every redaction box must target a chosen page, so nothing is silently missed.
    for (const box of parsed.boxes) {
      if (!chosen.has(box.page)) return invalidOptions;
    }

    const boxesByPage = new Map<number, RedactBox[]>();
    for (const box of parsed.boxes) {
      const list = boxesByPage.get(box.page) ?? [];
      list.push(box);
      boxesByPage.set(box.page, list);
    }

    const reportRows: [string, string][] = [];
    for (const number of chosen) {
      const page = pages[number - 1];
      if (page === undefined) return invalidOptions;
      const boxes = boxesByPage.get(number);
      if (boxes === undefined || boxes.length === 0) continue;
      for (const box of boxes) {
        page.drawRectangle({
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          color: rgb(0, 0, 0),
          borderWidth: 0,
        });
      }
      reportRows.push([`Page ${String(number)}`, `${String(boxes.length)} redaction box(es)`]);
    }
    reportProgress(0.5);
    const report = JSON.stringify({ sections: [{ title: "Redactions", rows: reportRows }] });
    return {
      ok: true,
      outputs: [ownBytes(await opened.pdf.save()), new TextEncoder().encode(report)],
    };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function parseOptions(options: unknown): RedactOptions | undefined {
  if (typeof options !== "object" || options === null) return undefined;
  const keys = Object.keys(options);
  if (keys.length !== 2) return undefined;
  if (!("pages" in options) || !("boxes" in options)) return undefined;
  if (typeof options.pages !== "string") return undefined;
  if (!Array.isArray(options.boxes)) return undefined;
  const boxes: RedactBox[] = [];
  for (const box of options.boxes) {
    const parsedBox = parseBox(box);
    if (parsedBox === undefined) return undefined;
    boxes.push(parsedBox);
  }
  return { pages: options.pages, boxes };
}

function parseBox(box: unknown): RedactBox | undefined {
  if (typeof box !== "object" || box === null) return undefined;
  if (
    !("page" in box) ||
    !("x" in box) ||
    !("y" in box) ||
    !("width" in box) ||
    !("height" in box)
  ) {
    return undefined;
  }
  if (typeof box.page !== "number" || !Number.isInteger(box.page) || box.page < 1) return undefined;
  if (typeof box.x !== "number" || !Number.isFinite(box.x) || box.x < 0) return undefined;
  if (typeof box.y !== "number" || !Number.isFinite(box.y) || box.y < 0) return undefined;
  if (typeof box.width !== "number" || !Number.isFinite(box.width) || box.width <= 0)
    return undefined;
  if (typeof box.height !== "number" || !Number.isFinite(box.height) || box.height <= 0)
    return undefined;
  return { page: box.page, x: box.x, y: box.y, width: box.width, height: box.height };
}
