import {
  concatTransformationMatrix,
  drawObject,
  PDFDocument,
  type PDFImage,
  popGraphicsState,
  pushGraphicsState,
} from "@cantoo/pdf-lib";

import { detectFileType } from "../file-type";
import { decodeImage } from "../image/decode";
import { encodeImage } from "../image/encode";
import type { Orientation } from "../image/exif";
import { jpegOrientation } from "../image/jpeg-metadata";
import { isAnimated } from "../image/read-header";
import { ownBytes } from "../pdf/copy-pages";
import type { EngineError } from "../worker/protocol";
import type { WorkerTool } from "../worker/serve-tool";

const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;
const MM = 72 / 25.4;
const MARGINS = { none: 0, small: 10 * MM, large: 25 * MM } as const;
/** "Same as image": one pixel is 1/96 inch, as the browser shows it at 100% (D-076). */
const POINTS_PER_PIXEL = 0.75;
/** Acrobat refuses a page side over 200 inches. */
const MAX_SIDE = 14400;

type PageSize = "image" | keyof typeof PAGE_SIZES;
type Margin = keyof typeof MARGINS;

/**
 * Image to PDF (PRD tool 4, D-076). Inputs: JPG, PNG, WebP, BMP or GIF, one page each, in order.
 * Options: `{ pageSize: "image" | "a4" | "letter", margin: "none" | "small" | "large" }`. JPG and
 * PNG go in unchanged; a JPG's EXIF orientation turns its drawing, not its pixels. WebP, BMP and
 * GIF are decoded by the browser and stored as PNG. Animated images give their first frame.
 */
export const imageToPdfTool: WorkerTool = {
  name: "image-to-pdf",
  async inspect(input) {
    const read = await readImage(await PDFDocument.create(), input);
    if (!read.ok) return read;
    return { ok: true, info: { pageCount: 1, losses: read.animated ? ["animation"] : [] } };
  },
  async run(inputs, options, reportProgress) {
    const parsed = parseOptions(options);
    if (parsed === undefined || inputs.length === 0) {
      return { ok: false, error: { kind: "invalid-options" } };
    }
    const document = await PDFDocument.create({ updateMetadata: false });
    for (const [index, input] of inputs.entries()) {
      const read = await readImage(document, input);
      if (!read.ok) return read;
      placeImage(document, read.image, read.orientation, parsed.pageSize, MARGINS[parsed.margin]);
      reportProgress((index + 1) / inputs.length);
    }
    return { ok: true, outputs: [ownBytes(await document.save())] };
  },
};

type ReadImage =
  | {
      readonly ok: true;
      readonly image: PDFImage;
      readonly orientation: Orientation;
      readonly animated: boolean;
    }
  | { readonly ok: false; readonly error: EngineError };

const brokenImage = { ok: false, error: { kind: "broken-image" } } as const;

/** Embeds one image into `document`. A PDF or an unknown file is refused; a damaged image too. */
async function readImage(
  document: PDFDocument,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<ReadImage> {
  const detected = detectFileType(bytes);
  if (!detected.ok || detected.type === "pdf") {
    return { ok: false, error: { kind: "unknown-file-type" } };
  }
  const { type } = detected;
  const animated = isAnimated(type, bytes);
  try {
    if (type === "jpeg") {
      return {
        ok: true,
        image: await document.embedJpg(bytes),
        orientation: jpegOrientation(bytes),
        animated,
      };
    }
    if (type === "png")
      return { ok: true, image: await document.embedPng(bytes), orientation: 1, animated };
  } catch {
    return brokenImage;
  }
  const png = await decodeToPng(bytes);
  if (!png.ok) return png;
  try {
    return { ok: true, image: await document.embedPng(png.bytes), orientation: 1, animated };
  } catch {
    return brokenImage;
  }
}

/** WebP, BMP and GIF through the browser's decoder (first frame), stored losslessly as PNG. */
async function decodeToPng(
  bytes: Uint8Array<ArrayBuffer>,
): Promise<
  | { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> }
  | { readonly ok: false; readonly error: EngineError }
> {
  const decoded = await decodeImage(bytes);
  if (!decoded.ok) return decoded;
  const { bitmap } = decoded;
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext("2d");
  if (context === null) return { ok: false, error: { kind: "internal" } };
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return encodeImage(canvas, "image/png");
}

/** Adds one page with the image fitted inside the margins and centred, never stretched or cropped. */
function placeImage(
  document: PDFDocument,
  image: PDFImage,
  orientation: Orientation,
  pageSize: PageSize,
  margin: number,
): void {
  const turned = orientation >= 5;
  const width = turned ? image.height : image.width;
  const height = turned ? image.width : image.height;
  let pageWidth: number;
  let pageHeight: number;
  let scale: number;
  if (pageSize === "image") {
    scale = Math.min(POINTS_PER_PIXEL, (MAX_SIDE - 2 * margin) / Math.max(width, height));
    pageWidth = width * scale + 2 * margin;
    pageHeight = height * scale + 2 * margin;
  } else {
    const [short, long] = PAGE_SIZES[pageSize];
    [pageWidth, pageHeight] = width > height ? [long, short] : [short, long];
    scale = Math.min((pageWidth - 2 * margin) / width, (pageHeight - 2 * margin) / height);
  }
  const boxWidth = width * scale;
  const boxHeight = height * scale;
  const page = document.addPage([pageWidth, pageHeight]);
  const name = page.node.newXObject("Image", image.ref);
  const [a, b, c, d, e, f] = orientationMatrix(
    orientation,
    (pageWidth - boxWidth) / 2,
    (pageHeight - boxHeight) / 2,
    boxWidth,
    boxHeight,
  );
  page.pushOperators(
    pushGraphicsState(),
    concatTransformationMatrix(a, b, c, d, e, f),
    drawObject(name),
    popGraphicsState(),
  );
}

/**
 * Where each orientation sends the stored image, as (dx, dy) in the shown box, both 0 to 1 from the
 * top left, written as [u, v, constant] over the stored image's (u, v), 0 to 1 from the bottom left.
 */
const SHOWN: Record<Orientation, readonly [readonly number[], readonly number[]]> = {
  1: [
    [1, 0, 0],
    [0, -1, 1],
  ],
  2: [
    [-1, 0, 1],
    [0, -1, 1],
  ],
  3: [
    [-1, 0, 1],
    [0, 1, 0],
  ],
  4: [
    [1, 0, 0],
    [0, 1, 0],
  ],
  5: [
    [0, -1, 1],
    [1, 0, 0],
  ],
  6: [
    [0, 1, 0],
    [1, 0, 0],
  ],
  7: [
    [0, 1, 0],
    [-1, 0, 1],
  ],
  8: [
    [0, -1, 1],
    [-1, 0, 1],
  ],
};

/** The PDF matrix that draws the image's unit square into the box (x, y, width, height), shown upright. */
export function orientationMatrix(
  orientation: Orientation,
  x: number,
  y: number,
  width: number,
  height: number,
): [number, number, number, number, number, number] {
  const [[xu = 0, xv = 0, x0 = 0], [yu = 0, yv = 0, y0 = 0]] = SHOWN[orientation];
  return [
    width * xu,
    -height * yu,
    width * xv,
    -height * yv,
    x + width * x0,
    y + height * (1 - y0),
  ];
}

function parseOptions(
  options: unknown,
): { readonly pageSize: PageSize; readonly margin: Margin } | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
    return undefined;
  }
  if (!("pageSize" in options) || !("margin" in options)) return undefined;
  const { pageSize, margin } = options;
  const size = (["image", "a4", "letter"] as const).find((known) => known === pageSize);
  const space = (["none", "small", "large"] as const).find((known) => known === margin);
  return size === undefined || space === undefined ? undefined : { pageSize: size, margin: space };
}
