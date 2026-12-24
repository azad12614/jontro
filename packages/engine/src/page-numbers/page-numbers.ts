import { rgb, StandardFonts } from "@cantoo/pdf-lib";

import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { STAMP_SIZES } from "../pdf/mark-layout";
import { pagesInRanges, parsePageRanges } from "../pdf/page-ranges";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import { place, shownSize } from "../pdf/place";
import { embedStampFont } from "../pdf/stamp-font";
import { firstNonLatin } from "../pdf/win-ansi";
import { STAMP_FORMATS, stampLine, type StampText } from "./stamp-line";
import type { WorkerTool } from "../worker/serve-tool";

/** Top left, centre, right; bottom left, centre, right: places on the 3 x 3 grid. */
const PLACES = [0, 1, 2, 6, 7, 8] as const;
const MAX_TEXT = 60;
const MAX_PREFIX = 20;
const MAX_START = 999_999;
/** Every fixed character a stamp line can add: labels, digits, date hyphens, separators. */
const STAMP_FIXED = "Pageof /·-0123456789";

interface Stamp extends StampText {
  readonly pages: string;
  readonly start: number;
  readonly place: (typeof PLACES)[number];
  readonly size: keyof typeof STAMP_SIZES;
}

/**
 * Page numbers and stamps (PRD tool 7, D-081). Inputs: the PDF, and for text outside WinAnsi the
 * Hind Siliguri font bytes second (D-152). Options: `{ pages, format, prefix, text, date, start,
 * place, size }`. The chosen pages are counted from `start`, in page order. `date` is the day the
 * page gives (YYYY-MM-DD) or null. One line per page, upright on the page as shown. WinAnsi text
 * stays in black Helvetica; any other text is refused if the font cannot write it.
 */
export const pageNumbersTool: WorkerTool = {
  name: "pdf-page-numbers",
  render: createThumbnailRenderer(),
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    // The whole file is kept; only a digital signature breaks, as the file is rewritten.
    const losses = copyLosses(opened.pdf).filter((loss) => loss === "signature");
    const pageSizes = opened.pdf.getPages().map((page) => shownSize(page));
    return { ok: true, info: { pageCount: pageSizes.length, losses, pageSizes } };
  },
  async run(inputs, options, reportProgress) {
    const [input, fontBytes] = inputs;
    const stamp = parseOptions(options);
    if (input === undefined || stamp === undefined) return invalidOptions;
    const userText = stamp.text + stamp.prefix;
    const needsFont = firstNonLatin(userText) !== undefined;
    if (inputs.length !== (needsFont ? 2 : 1)) return invalidOptions;
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const { pdf } = opened;
    const pages = pdf.getPages();
    const ranges = parsePageRanges(stamp.pages, pages.length);
    if (!ranges.ok) return invalidOptions;
    const chosen = pagesInRanges(ranges.ranges);
    const embedded = await embedStampFont(
      pdf,
      StandardFonts.Helvetica,
      userText + (needsFont ? STAMP_FIXED : ""),
      needsFont ? fontBytes : undefined,
    );
    if (!embedded.ok) return embedded;
    const { font } = embedded;
    const size = STAMP_SIZES[stamp.size];
    const height = font.heightAtSize(size, { descender: false });
    const last = stamp.start + chosen.length - 1;
    for (const [index, number] of chosen.entries()) {
      const page = pages[number - 1];
      if (page === undefined) continue;
      const line = stampLine(stamp, stamp.start + index, last);
      const at = place(page, font.widthOfTextAtSize(line, size), height, {
        angle: 0,
        place: stamp.place,
      });
      page.drawText(line, { ...at, size: size * at.fit, font, color: rgb(0, 0, 0) });
    }
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await pdf.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

function parseOptions(options: unknown): Stamp | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 8) {
    return undefined;
  }
  if (!("pages" in options) || !("format" in options) || !("prefix" in options)) return undefined;
  if (!("text" in options) || !("date" in options) || !("start" in options)) return undefined;
  if (!("place" in options) || !("size" in options)) return undefined;
  const { pages, prefix, text, date, start } = options;
  const format = STAMP_FORMATS.find((known) => known === options.format);
  const spot = PLACES.find((known) => known === options.place);
  const size = (["small", "medium", "large"] as const).find((known) => known === options.size);
  if (
    typeof pages !== "string" ||
    format === undefined ||
    spot === undefined ||
    size === undefined
  ) {
    return undefined;
  }
  if (typeof text !== "string" || text.length > MAX_TEXT) return undefined;
  if (typeof prefix !== "string" || prefix.length > MAX_PREFIX) return undefined;
  // A prefix belongs to Bates numbers only.
  if (format !== "bates" && prefix !== "") return undefined;
  if (date !== null && (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
    return undefined;
  }
  if (typeof start !== "number" || !Number.isSafeInteger(start) || start < 0 || start > MAX_START) {
    return undefined;
  }
  return { pages, format, prefix, text, date, start, place: spot, size };
}
