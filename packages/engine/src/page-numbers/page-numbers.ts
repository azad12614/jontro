import { rgb, StandardFonts } from "@cantoo/pdf-lib";

import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { parsePageRanges } from "../pdf/page-ranges";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import { place } from "../pdf/place";
import { firstNonLatin } from "../pdf/win-ansi";
import { STAMP_FORMATS, stampLine, type StampText } from "./stamp-line";
import type { WorkerTool } from "../worker/serve-tool";

const SIZES = { small: 9, medium: 11, large: 14 } as const;
/** Top left, centre, right; bottom left, centre, right: places on the 3 x 3 grid. */
const PLACES = [0, 1, 2, 6, 7, 8] as const;
const MAX_TEXT = 60;
const MAX_PREFIX = 20;
const MAX_START = 999_999;

interface Stamp extends StampText {
  readonly pages: string;
  readonly start: number;
  readonly place: (typeof PLACES)[number];
  readonly size: keyof typeof SIZES;
}

/**
 * Page numbers and stamps (PRD tool 7, D-081). One input. Options: `{ pages, format, prefix, text,
 * date, start, place, size }`. The chosen pages are counted from `start`, in page order. `date` is
 * the day the page gives (YYYY-MM-DD) or null. One line per page, black Helvetica, upright on the
 * page as shown. Text outside WinAnsi is refused (D-036).
 */
export const pageNumbersTool: WorkerTool = {
  name: "pdf-page-numbers",
  render: createThumbnailRenderer(),
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    // The whole file is kept; only a digital signature breaks, as the file is rewritten.
    const losses = copyLosses(opened.pdf).filter((loss) => loss === "signature");
    return { ok: true, info: { pageCount: opened.pdf.getPageCount(), losses } };
  },
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const stamp = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || stamp === undefined) return invalidOptions;
    if (firstNonLatin(stamp.text + stamp.prefix) !== undefined) {
      return { ok: false, error: { kind: "non-latin-text" } };
    }
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const { pdf } = opened;
    const pages = pdf.getPages();
    const ranges = parsePageRanges(stamp.pages, pages.length);
    if (!ranges.ok) return invalidOptions;
    const chosen = [
      ...new Set(
        ranges.ranges.flatMap(({ first, last }) =>
          Array.from({ length: last - first + 1 }, (_, index) => first + index),
        ),
      ),
    ].sort((a, b) => a - b);
    const font = await pdf.embedFont(StandardFonts.Helvetica);
    const size = SIZES[stamp.size];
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
