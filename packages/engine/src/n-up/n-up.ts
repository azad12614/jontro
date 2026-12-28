import { degrees, PDFDocument, type PDFPage } from "@cantoo/pdf-lib";

import { createThumbnailRenderer } from "../pdf/pdfjs";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { pagesInRanges, parsePageRanges } from "../pdf/page-ranges";
import { shownSize } from "../pdf/place";
import type { WorkerTool } from "../worker/serve-tool";

export type NupPerSheet = 2 | 4 | 6 | 9 | 16;
export type NupPaper = "a4" | "letter";

/** N-up PDF (PLAN.md v1.2 step 6): place N source pages on each output sheet,
 * shrinking each to fit its cell without distortion. Text stays selectable because
 * source pages are embedded as Form XObjects, not rasterised. */
export interface NupOptions {
  readonly pages: string;
  readonly perSheet: NupPerSheet;
  readonly paper: NupPaper;
  readonly marginMm: number;
  readonly gutterMm: number;
}

const PER_SHEETS = [2, 4, 6, 9, 16] as const;
const PAPERS = ["a4", "letter"] as const;
/** Short side, then long side, in points (the Crop PDF sizes, D-079). */
const PAGE_SIZES: {
  readonly a4: readonly [number, number];
  readonly letter: readonly [number, number];
} = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};
/** Grid per count; only 2-up is landscape. */
const GRIDS: Record<
  NupPerSheet,
  { readonly cols: number; readonly rows: number; readonly landscape: boolean }
> = {
  2: { cols: 2, rows: 1, landscape: true },
  4: { cols: 2, rows: 2, landscape: false },
  6: { cols: 2, rows: 3, landscape: false },
  9: { cols: 3, rows: 3, landscape: false },
  16: { cols: 4, rows: 4, landscape: false },
};
const MM = 72 / 25.4;
const MAX_MARGIN_MM = 200;
const MAX_GUTTER_MM = 100;

export const nupTool: WorkerTool = {
  name: "n-up-pdf",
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
    const [input] = inputs;
    if (input === undefined || inputs.length !== 1) return invalidOptions;
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const pages = opened.pdf.getPages();
    const ranges = parsePageRanges(parsed.pages, pages.length);
    if (!ranges.ok) return invalidOptions;
    const chosen = pagesInRanges(ranges.ranges);
    const sources: PDFPage[] = [];
    const boxes = [];
    for (const number of chosen) {
      const page = pages[number - 1];
      if (page === undefined) return invalidOptions;
      const crop = page.getCropBox();
      if (crop.width <= 0 || crop.height <= 0) return invalidOptions;
      sources.push(page);
      boxes.push({
        left: crop.x,
        bottom: crop.y,
        right: crop.x + crop.width,
        top: crop.y + crop.height,
      });
    }

    const grid = GRIDS[parsed.perSheet];
    const [short, long] = PAGE_SIZES[parsed.paper];
    const sheetWidth = grid.landscape ? long : short;
    const sheetHeight = grid.landscape ? short : long;
    const margin = parsed.marginMm * MM;
    const gutter = parsed.gutterMm * MM;
    const usableWidth = sheetWidth - 2 * margin - (grid.cols - 1) * gutter;
    const usableHeight = sheetHeight - 2 * margin - (grid.rows - 1) * gutter;
    if (usableWidth <= 0 || usableHeight <= 0) return invalidOptions;
    const cellWidth = usableWidth / grid.cols;
    const cellHeight = usableHeight / grid.rows;

    const target = await PDFDocument.create({ updateMetadata: false });
    // Embed the visible area (CropBox) only; the embedder ignores /Rotate, so the turn is
    // applied again when each page is drawn (`place` below).
    const embedded = await target.embedPages(sources, boxes);

    const sheets = Math.ceil(sources.length / parsed.perSheet);
    for (let sheet = 0; sheet < sheets; sheet++) {
      const out = target.addPage([sheetWidth, sheetHeight]);
      for (let slot = 0; slot < parsed.perSheet; slot++) {
        const index = sheet * parsed.perSheet + slot;
        const page = sources[index];
        const emb = embedded[index];
        if (page === undefined || emb === undefined) continue;
        const column = slot % grid.cols;
        const row = Math.floor(slot / grid.cols);
        const cellX = margin + column * (cellWidth + gutter);
        const cellY = sheetHeight - margin - (row + 1) * cellHeight - row * gutter;
        const at = place(page, emb.width, emb.height, cellX, cellY, cellWidth, cellHeight);
        if (at === undefined) return invalidOptions;
        out.drawPage(emb, {
          x: at.x,
          y: at.y,
          width: at.width,
          height: at.height,
          rotate: degrees((360 - at.rotation) % 360),
        });
      }
      reportProgress((sheet + 1) / (sheets + 1));
    }
    return { ok: true, outputs: [ownBytes(await target.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Where to draw one embedded page so it sits centred in its cell at its shown size. `drawPage`
 * turns about its origin, so each quarter turn needs its own origin offset. Returns the page's
 * own quarter-turn so the caller can cancel it with `rotate`. Exported for the booklet tool.
 */
export function place(
  page: PDFPage,
  storedWidth: number,
  storedHeight: number,
  cellX: number,
  cellY: number,
  cellWidth: number,
  cellHeight: number,
):
  | {
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly rotation: number;
    }
  | undefined {
  const rotation = ((Math.round(page.getRotation().angle) % 360) + 360) % 360;
  const shown = shownSize(page);
  const scale = Math.min(cellWidth / shown.width, cellHeight / shown.height);
  const width = storedWidth * scale;
  const height = storedHeight * scale;
  const turned = rotation % 180 !== 0;
  const footWidth = turned ? height : width;
  const footHeight = turned ? width : height;
  const footX = cellX + (cellWidth - footWidth) / 2;
  const footY = cellY + (cellHeight - footHeight) / 2;
  switch (rotation) {
    case 0:
      return { x: footX, y: footY, width, height, rotation };
    case 90:
      return { x: footX, y: footY + width, width, height, rotation };
    case 180:
      return { x: footX + width, y: footY + height, width, height, rotation };
    case 270:
      return { x: footX + height, y: footY, width, height, rotation };
    default:
      return undefined;
  }
}

function parseOptions(options: unknown): NupOptions | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 5) {
    return undefined;
  }
  if (
    !("pages" in options) ||
    !("perSheet" in options) ||
    !("paper" in options) ||
    !("marginMm" in options) ||
    !("gutterMm" in options)
  ) {
    return undefined;
  }
  if (typeof options.pages !== "string") return undefined;
  const perSheet = PER_SHEETS.find((known) => known === options.perSheet);
  const paper = PAPERS.find((known) => known === options.paper);
  if (perSheet === undefined || paper === undefined) return undefined;
  if (
    !inRange(options.marginMm, 0, MAX_MARGIN_MM) ||
    !inRange(options.gutterMm, 0, MAX_GUTTER_MM)
  ) {
    return undefined;
  }
  return {
    pages: options.pages,
    perSheet,
    paper,
    marginMm: options.marginMm,
    gutterMm: options.gutterMm,
  };
}

function inRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}
