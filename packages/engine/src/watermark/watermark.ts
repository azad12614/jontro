import {
  concatTransformationMatrix,
  drawObject,
  type PDFPage,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  rotateDegrees,
  setGraphicsState,
  StandardFonts,
  translate,
} from "@cantoo/pdf-lib";

import { detectFileType } from "../file-type";
import { jpegOrientation } from "../image/jpeg-metadata";
import { ownBytes } from "../pdf/copy-pages";
import { copyLosses, openPdf } from "../pdf/open";
import { WATERMARK_COLORS, WATERMARK_SIZES } from "../pdf/mark-layout";
import { orientationMatrix } from "../pdf/orientation";
import { pagesInRanges, parsePageRanges } from "../pdf/page-ranges";
import { place, shownSize } from "../pdf/place";
import { createThumbnailRenderer } from "../pdf/pdfjs";
import { embedStampFont } from "../pdf/stamp-font";
import { firstNonLatin } from "../pdf/win-ansi";
import type { WorkerTool } from "../worker/serve-tool";

const COLORS = {
  gray: rgb(...WATERMARK_COLORS.gray),
  red: rgb(...WATERMARK_COLORS.red),
  blue: rgb(...WATERMARK_COLORS.blue),
} as const;
const ANGLES = [0, 45, 90] as const;
const SCALES = [0.25, 0.5, 0.75] as const;
/** Grid places: 0 to 8, left to right, top to bottom; 4 is the centre. */
const PLACES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const MAX_TEXT = 100;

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
      readonly size: keyof typeof WATERMARK_SIZES;
      readonly color: keyof typeof COLORS;
    })
  | (Common & { readonly kind: "image"; readonly scale: (typeof SCALES)[number] });

/**
 * Watermark (PRD tool 6, D-080). Inputs: the PDF, and for an image mark a PNG or JPG second, or for
 * text outside WinAnsi the Hind Siliguri font bytes second (D-152). Options: `{ kind, pages, opacity
 * (0.1 to 1), angle (0, 45, 90), place (0 to 8) }`, plus `text`, `size` and `color` for text, or
 * `scale` (share of the page width) for an image. The mark is placed on the page as shown, shrunk to
 * fit inside the edge. Text in WinAnsi stays in Helvetica; any other text is refused if the font
 * cannot write it.
 */
export const watermarkTool: WorkerTool = {
  name: "watermark-pdf",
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
    const parsed = parseOptions(options);
    if (parsed === undefined) return invalidOptions;
    const needsFont = parsed.kind === "text" && firstNonLatin(parsed.text) !== undefined;
    const [input, extra] = inputs;
    if (input === undefined || inputs.length !== (parsed.kind === "image" || needsFont ? 2 : 1)) {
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
      const embedded = await embedStampFont(
        pdf,
        StandardFonts.HelveticaBold,
        parsed.text,
        needsFont ? extra : undefined,
      );
      if (!embedded.ok) return embedded;
      const { font } = embedded;
      const size = WATERMARK_SIZES[parsed.size];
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
      const image = extra;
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
      // The mark is placed as it is shown: a JPG its EXIF turns swaps its sides.
      const orientation = type.type === "jpeg" ? jpegOrientation(image) : 1;
      const turned = orientation >= 5;
      const ratio = turned ? embedded.width / embedded.height : embedded.height / embedded.width;
      draw = (page) => {
        const width = shownSize(page).width * parsed.scale;
        const height = width * ratio;
        const at = place(page, width, height, parsed);
        const name = page.node.newXObject("Image", embedded.ref);
        const opacity = pdf.context.obj({ Type: "ExtGState", ca: parsed.opacity });
        page.pushOperators(
          pushGraphicsState(),
          setGraphicsState(page.node.newExtGState("GS", opacity)),
          translate(at.x, at.y),
          rotateDegrees(at.rotate.angle),
          concatTransformationMatrix(
            ...orientationMatrix(orientation, 0, 0, width * at.fit, height * at.fit),
          ),
          drawObject(name),
          popGraphicsState(),
        );
      };
    }
    // Each page once: overlapping ranges ("1-3, 2-4") must not stamp a page twice.
    for (const number of pagesInRanges(ranges.ranges)) {
      const page = pages[number - 1];
      if (page !== undefined) draw(page);
    }
    reportProgress(0.5);
    return { ok: true, outputs: [ownBytes(await pdf.save())] };
  },
};

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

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
