import { PDFName, type PDFPage } from "@cantoo/pdf-lib";

import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { parsePageRanges } from "../pdf/page-ranges";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import type { WorkerTool } from "../worker/serve-tool";

/** Top, right, bottom, left, as the page is shown (its /Rotate applied). */
export type Sides = readonly [number, number, number, number];

type Mode =
  | { readonly mode: "resize"; readonly size: keyof typeof PAGE_SIZES }
  | { readonly mode: "margins"; readonly margins: Sides }
  | {
      readonly mode: "crop";
      readonly crop: Sides;
      readonly exceptions: readonly { readonly page: number; readonly crop: Sides }[];
    };

const PAGE_SIZES = {
  a4: [595.28, 841.89],
  letter: [612, 792],
  a3: [841.89, 1190.55],
  a5: [419.53, 595.28],
} as const;
const MM = 72 / 25.4;
const MAX_MARGIN_MM = 200;
/** A crop keeps at least a tenth of the page each way. */
const MAX_CROP = 0.9;

/**
 * Crop PDF (PRD tool 13, D-079). One input. Options: `{ pages, mode, ... }`:
 * - `resize`, `size`: the page becomes A4, Letter, A3 or A5, turned to suit; content scaled to fit, centred.
 * - `margins`, `margins` (mm): the page grows; content keeps its size.
 * - `crop`, `crop` and `exceptions`: shares (0 to 1) of the page as shown, cut from each side; an
 *   exception gives one chosen page its own crop. The cut is hidden (CropBox), not deleted.
 * Pages not chosen stay as they are.
 */
export const cropTool: WorkerTool = {
  name: "crop-pdf",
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
    const parsed = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || parsed === undefined) return invalidOptions;
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const pages = opened.pdf.getPages();
    const ranges = parsePageRanges(parsed.pages, pages.length);
    if (!ranges.ok) return invalidOptions;
    const chosen = new Set(
      ranges.ranges.flatMap(({ first, last }) =>
        Array.from({ length: last - first + 1 }, (_, index) => first + index),
      ),
    );
    const { mode } = parsed;
    if (mode.mode === "crop" && mode.exceptions.some(({ page }) => !chosen.has(page))) {
      return invalidOptions;
    }
    for (const number of chosen) {
      const page = pages[number - 1];
      if (page === undefined) return invalidOptions;
      if (mode.mode === "resize") resize(page, PAGE_SIZES[mode.size]);
      else if (mode.mode === "margins")
        addMargins(
          page,
          mode.margins.map((mm) => mm * MM),
        );
      else
        crop(
          page,
          mode.exceptions.find((exception) => exception.page === number)?.crop ?? mode.crop,
        );
    }
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await opened.pdf.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * The sides as shown, in the page's own unrotated order (top, right, bottom, left). /Rotate turns
 * the page clockwise, so at 90 the shown top is the stored left.
 */
export function storedSides(shown: readonly number[], rotation: number): Sides {
  const turns = ((Math.round(rotation / 90) % 4) + 4) % 4;
  const at = (stored: number): number => shown[(stored + turns) % 4] ?? 0;
  return [at(0), at(1), at(2), at(3)];
}

/** Sets the visible page, and drops the print boxes that no longer match it. */
function setBox(page: PDFPage, x: number, y: number, width: number, height: number): void {
  page.setMediaBox(x, y, width, height);
  page.setCropBox(x, y, width, height);
  for (const box of ["BleedBox", "TrimBox", "ArtBox"]) page.node.delete(PDFName.of(box));
}

function resize(page: PDFPage, [short, long]: readonly [number, number]): void {
  const box = page.getCropBox();
  // Turned to suit the page as shown; a page at 90 or 270 is stored the other way round.
  const turned = page.getRotation().angle % 180 !== 0;
  const shownLandscape = turned ? box.height > box.width : box.width > box.height;
  const [width, height] = shownLandscape !== turned ? [long, short] : [short, long];
  const scale = Math.min(width / box.width, height / box.height);
  page.scaleContent(scale, scale);
  page.scaleAnnotations(scale, scale);
  setBox(
    page,
    box.x * scale - (width - box.width * scale) / 2,
    box.y * scale - (height - box.height * scale) / 2,
    width,
    height,
  );
}

function addMargins(page: PDFPage, shown: readonly number[]): void {
  const [top, right, bottom, left] = storedSides(shown, page.getRotation().angle);
  const box = page.getCropBox();
  setBox(page, box.x - left, box.y - bottom, box.width + left + right, box.height + top + bottom);
}

function crop(page: PDFPage, shown: Sides): void {
  const [top, right, bottom, left] = storedSides(shown, page.getRotation().angle);
  const box = page.getCropBox();
  page.setCropBox(
    box.x + left * box.width,
    box.y + bottom * box.height,
    box.width * (1 - left - right),
    box.height * (1 - top - bottom),
  );
}

function parseOptions(
  options: unknown,
): { readonly pages: string; readonly mode: Mode } | undefined {
  if (typeof options !== "object" || options === null) return undefined;
  if (!("pages" in options) || typeof options.pages !== "string" || !("mode" in options)) {
    return undefined;
  }
  const keys = Object.keys(options).length;
  const { pages } = options;
  if (options.mode === "resize" && keys === 3 && "size" in options) {
    const size = (["a4", "letter", "a3", "a5"] as const).find((known) => known === options.size);
    return size === undefined ? undefined : { pages, mode: { mode: "resize", size } };
  }
  if (options.mode === "margins" && keys === 3 && "margins" in options) {
    const margins = parseSides(options.margins, (value) => value <= MAX_MARGIN_MM);
    return margins === undefined ? undefined : { pages, mode: { mode: "margins", margins } };
  }
  if (options.mode === "crop" && keys === 4 && "crop" in options && "exceptions" in options) {
    const crop = parseCrop(options.crop);
    const { exceptions } = options;
    if (crop === undefined || !Array.isArray(exceptions)) return undefined;
    const parsed: { page: number; crop: Sides }[] = [];
    for (const exception of exceptions) {
      const one = parseException(exception);
      if (one === undefined || parsed.some(({ page }) => page === one.page)) return undefined;
      parsed.push(one);
    }
    return { pages, mode: { mode: "crop", crop, exceptions: parsed } };
  }
  return undefined;
}

function parseException(value: unknown): { page: number; crop: Sides } | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 2)
    return undefined;
  if (!("page" in value) || !("crop" in value)) return undefined;
  const { page } = value;
  const crop = parseCrop(value.crop);
  return typeof page === "number" && Number.isSafeInteger(page) && page >= 1 && crop !== undefined
    ? { page, crop }
    : undefined;
}

function parseCrop(value: unknown): Sides | undefined {
  const sides = parseSides(value, (share) => share < 1);
  if (sides === undefined) return undefined;
  const [top, right, bottom, left] = sides;
  return top + bottom <= MAX_CROP && left + right <= MAX_CROP ? sides : undefined;
}

/** Four finite numbers from 0, each passing `fits`. */
function parseSides(value: unknown, fits: (side: number) => boolean): Sides | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  const sides: number[] = [];
  for (const side of value) {
    if (typeof side !== "number" || !Number.isFinite(side) || side < 0 || !fits(side)) {
      return undefined;
    }
    sides.push(side);
  }
  const [top = 0, right = 0, bottom = 0, left = 0] = sides;
  return [top, right, bottom, left];
}
