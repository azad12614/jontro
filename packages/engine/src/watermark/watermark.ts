import { degrees, type PDFPage, rgb, StandardFonts } from "@cantoo/pdf-lib";

import { detectFileType } from "../file-type";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { parsePageRanges } from "../pdf/page-ranges";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import { firstNonLatin } from "../pdf/win-ansi";
import type { WorkerTool } from "../worker/serve-tool";

const SIZES = { small: 24, medium: 48, large: 72 } as const;
const COLORS = {
  gray: rgb(0.45, 0.45, 0.45),
  red: rgb(0.75, 0.1, 0.1),
  blue: rgb(0.1, 0.25, 0.65),
} as const;
const ANGLES = [0, 45, 90] as const;
const SCALES = [0.25, 0.5, 0.75] as const;
/** Grid places: 0 to 8, left to right, top to bottom; 4 is the centre. */
const PLACES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const MAX_TEXT = 100;
/** The mark keeps half an inch from the page edge and fits inside the rest. */
const EDGE = 36;

interface Common {
  readonly pages: string;
  readonly opacity: number;
  readonly angle: (typeof ANGLES)[number];
  readonly place: (typeof PLACES)[number];
}

type Mark =
  | (Common & {
      readonly kind: "text";
      readonly text: string;
      readonly size: keyof typeof SIZES;
      readonly color: keyof typeof COLORS;
    })
  | (Common & { readonly kind: "image"; readonly scale: (typeof SCALES)[number] });

/**
 * Watermark (PRD tool 6, D-080). Inputs: the PDF, and for an image mark a PNG or JPG second.
 * Options: `{ kind, pages, opacity (0.1 to 1), angle (0, 45, 90), place (0 to 8) }`, plus `text`,
 * `size` and `color` for text, or `scale` (share of the page width) for an image. The mark is
 * placed on the page as shown, shrunk to fit inside the edge. Text outside WinAnsi is refused.
 */
export const watermarkTool: WorkerTool = {
  name: "watermark-pdf",
  render: createThumbnailRenderer(),
  async inspect(input) {
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    // The whole file is kept; only a digital signature breaks, as the file is rewritten.
    const losses = copyLosses(opened.pdf).filter((loss) => loss === "signature");
    return { ok: true, info: { pageCount: opened.pdf.getPageCount(), losses } };
  },
  async run(inputs, options, reportProgress) {
    const parsed = parseOptions(options);
    if (parsed === undefined) return invalidOptions;
    if (parsed.kind === "text" && firstNonLatin(parsed.text) !== undefined) {
      return { ok: false, error: { kind: "non-latin-text" } };
    }
    const [input, image] = inputs;
    if (input === undefined || inputs.length !== (parsed.kind === "image" ? 2 : 1)) {
      return invalidOptions;
    }
    const opened = await openPdf(input);
    if (!opened.ok) return opened;
    const { pdf } = opened;
    const pages = pdf.getPages();
    const ranges = parsePageRanges(parsed.pages, pages.length);
    if (!ranges.ok) return invalidOptions;

    let draw: (page: PDFPage) => void;
    if (parsed.kind === "text") {
      const font = await pdf.embedFont(StandardFonts.HelveticaBold);
      const size = SIZES[parsed.size];
      const width = font.widthOfTextAtSize(parsed.text, size);
      const height = font.heightAtSize(size, { descender: false });
      draw = (page) => {
        const at = place(page, width, height, parsed);
        page.drawText(parsed.text, {
          ...at,
          size: size * at.fit,
          font,
          color: COLORS[parsed.color],
          opacity: parsed.opacity,
        });
      };
    } else {
      if (image === undefined) return invalidOptions;
      const type = detectFileType(image);
      if (!type.ok || (type.type !== "png" && type.type !== "jpeg")) {
        return { ok: false, error: { kind: "unknown-file-type" } };
      }
      let embedded;
      try {
        embedded = type.type === "png" ? await pdf.embedPng(image) : await pdf.embedJpg(image);
      } catch {
        return { ok: false, error: { kind: "broken-image" } };
      }
      draw = (page) => {
        const width = shownSize(page).width * parsed.scale;
        const height = (width * embedded.height) / embedded.width;
        const at = place(page, width, height, parsed);
        page.drawImage(embedded, {
          ...at,
          width: width * at.fit,
          height: height * at.fit,
          opacity: parsed.opacity,
        });
      };
    }
    for (const { first, last } of ranges.ranges) {
      for (let number = first; number <= last; number++) {
        const page = pages[number - 1];
        if (page !== undefined) draw(page);
      }
    }
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await pdf.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/** The page size as shown, its /Rotate applied. */
function shownSize(page: PDFPage): { readonly width: number; readonly height: number } {
  const { width, height } = page.getCropBox();
  return page.getRotation().angle % 180 === 0
    ? { width, height }
    : { width: height, height: width };
}

/**
 * Where to draw a mark of `width` x `height` (before turning) so that, on the page as shown, it is
 * turned by `angle`, sits at its grid place and fits inside the edge. `fit` (at most 1) shrinks it.
 * The origin and the turn are given in the page's own (stored) space.
 */
export function place(
  page: PDFPage,
  width: number,
  height: number,
  { angle, place: spot }: Pick<Common, "angle" | "place">,
): { x: number; y: number; rotate: ReturnType<typeof degrees>; fit: number } {
  const shown = shownSize(page);
  const radians = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const boundsWidth = width * cos + height * sin;
  const boundsHeight = width * sin + height * cos;
  const fit = Math.min(
    1,
    (shown.width - 2 * EDGE) / boundsWidth,
    (shown.height - 2 * EDGE) / boundsHeight,
  );
  const [halfWidth, halfHeight] = [(boundsWidth * fit) / 2, (boundsHeight * fit) / 2];
  const column = spot % 3;
  const row = Math.floor(spot / 3);
  const centreX = [EDGE + halfWidth, shown.width / 2, shown.width - EDGE - halfWidth][column] ?? 0;
  const centreY = [shown.height - EDGE - halfHeight, shown.height / 2, EDGE + halfHeight][row] ?? 0;
  // The mark turns about its origin (lower left), so the origin sits half the turned mark away.
  const [w, h] = [(width * fit) / 2, (height * fit) / 2];
  const shownX = centreX - (w * cos - h * sin);
  const shownY = centreY - (w * sin + h * cos);
  const box = page.getCropBox();
  const rotation = page.getRotation().angle;
  const turns = ((Math.round(rotation / 90) % 4) + 4) % 4;
  const stored = [
    [box.x + shownX, box.y + shownY],
    [box.x + box.width - shownY, box.y + shownX],
    [box.x + box.width - shownX, box.y + box.height - shownY],
    [box.x + shownY, box.y + box.height - shownX],
  ][turns] ?? [0, 0];
  const [x = 0, y = 0] = stored;
  return { x, y, rotate: degrees(angle + turns * 90), fit };
}

function parseOptions(options: unknown): Mark | undefined {
  if (typeof options !== "object" || options === null) return undefined;
  if (!("kind" in options) || !("pages" in options) || !("opacity" in options)) return undefined;
  if (!("angle" in options) || !("place" in options)) return undefined;
  const { pages, opacity } = options;
  const angle = ANGLES.find((known) => known === options.angle);
  const spot = PLACES.find((known) => known === options.place);
  if (typeof pages !== "string" || angle === undefined || spot === undefined) return undefined;
  if (typeof opacity !== "number" || !(opacity >= 0.1 && opacity <= 1)) return undefined;
  const common = { pages, opacity, angle, place: spot };
  const keys = Object.keys(options).length;
  if (
    options.kind === "text" &&
    keys === 8 &&
    "text" in options &&
    "size" in options &&
    "color" in options
  ) {
    const { text } = options;
    const size = (["small", "medium", "large"] as const).find((known) => known === options.size);
    const color = (["gray", "red", "blue"] as const).find((known) => known === options.color);
    if (typeof text !== "string" || text.trim() === "" || text.length > MAX_TEXT) return undefined;
    return size === undefined || color === undefined
      ? undefined
      : { ...common, kind: "text", text, size, color };
  }
  if (options.kind === "image" && keys === 6 && "scale" in options) {
    const scale = SCALES.find((known) => known === options.scale);
    return scale === undefined ? undefined : { ...common, kind: "image", scale };
  }
  return undefined;
}
