import { degrees, PDFDocument, type PDFPage } from "@cantoo/pdf-lib";

import { createThumbnailRenderer } from "../pdf/pdfjs";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { pagesInRanges, parsePageRanges } from "../pdf/page-ranges";
import { shownSize } from "../pdf/place";
import { place } from "../n-up/n-up";
import type { WorkerTool } from "../worker/serve-tool";

export interface BookletOptions {
  readonly pages: string;
}

/** Booklet PDF (PLAN.md v1.2 step 7): reorder pages into printer spreads for
 * saddle-stitch folding. 2-up on landscape sheets, padded to a multiple of 4.
 * Text stays selectable because source pages are embedded as Form XObjects,
 * not rasterised. */
export const bookletTool: WorkerTool = {
  name: "booklet-pdf",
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

    const sourceCount = sources.length;
    if (sourceCount === 0) return invalidOptions;
    // Pad to a multiple of 4 so the booklet folds cleanly.
    const padded = Math.ceil(sourceCount / 4) * 4;
    const outputPageCount = padded / 2;

    // Sheet size: 2 pages side by side, landscape.
    const firstPage = sources[0];
    if (firstPage === undefined) return invalidOptions;
    const shown = shownSize(firstPage);
    const sheetWidth = shown.width * 2;
    const sheetHeight = shown.height;
    const cellWidth = shown.width;
    const cellHeight = shown.height;

    const target = await PDFDocument.create({ updateMetadata: false });
    const embedded = await target.embedPages(sources, boxes);

    // Map source page number (1-indexed) -> index into `embedded`.
    const embeddedIndex: (number | undefined)[] = [];
    for (let i = 0; i < chosen.length; i++) {
      const pageNum = chosen[i];
      if (pageNum === undefined) continue;
      embeddedIndex[pageNum] = i;
    }

    for (let o = 0; o < outputPageCount; o++) {
      const out = target.addPage([sheetWidth, sheetHeight]);
      const s = Math.floor(o / 2);
      const isFront = o % 2 === 0;
      let leftPageNum: number;
      let rightPageNum: number;
      if (isFront) {
        leftPageNum = padded - 2 * s;
        rightPageNum = 2 * s + 1;
      } else {
        leftPageNum = 2 * s + 2;
        rightPageNum = padded - 2 * s - 1;
      }
      const leftIdx = embeddedIndex[leftPageNum];
      const rightIdx = embeddedIndex[rightPageNum];
      if (leftIdx !== undefined) {
        const emb = embedded[leftIdx];
        const page = sources[leftIdx];
        if (emb === undefined || page === undefined) return invalidOptions;
        const at = place(page, emb.width, emb.height, 0, 0, cellWidth, cellHeight);
        if (at === undefined) return invalidOptions;
        out.drawPage(emb, {
          x: at.x,
          y: at.y,
          width: at.width,
          height: at.height,
          rotate: degrees((360 - at.rotation) % 360),
        });
      }
      if (rightIdx !== undefined) {
        const emb = embedded[rightIdx];
        const page = sources[rightIdx];
        if (emb === undefined || page === undefined) return invalidOptions;
        const at = place(page, emb.width, emb.height, cellWidth, 0, cellWidth, cellHeight);
        if (at === undefined) return invalidOptions;
        out.drawPage(emb, {
          x: at.x,
          y: at.y,
          width: at.width,
          height: at.height,
          rotate: degrees((360 - at.rotation) % 360),
        });
      }
      reportProgress((o + 1) / (outputPageCount + 1));
    }
    return { ok: true, outputs: [ownBytes(await target.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function parseOptions(options: unknown): BookletOptions | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
    return undefined;
  }
  if (!("pages" in options)) return undefined;
  if (typeof options.pages !== "string") return undefined;
  return { pages: options.pages };
}
