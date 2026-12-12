import { firstUnwritable, fontString } from "../image/text-fonts";

// The image Watermark's mark (PRD tool 20, D-109): the same controls as the PDF Watermark (D-080),
// with sizes as a share of each image's width, and a tile layout. One `drawMark` draws it in the
// Worker for the run and on the page for the preview, so both match.

const SIZES = { small: 0.04, medium: 0.08, large: 0.12 } as const;
const COLORS = { gray: "#737373", red: "#bf1a1a", blue: "#1a40a6" } as const;
const ANGLES = [0, 45, 90] as const;
const SCALES = [0.25, 0.5, 0.75] as const;
/** Grid places 0 to 8, left to right, top to bottom (4 is the centre), or the mark repeated. */
const PLACES = [0, 1, 2, 3, 4, 5, 6, 7, 8, "tile"] as const;
const MAX_TEXT = 100;
/** A single mark keeps this share of the image's short side from each edge. */
const EDGE = 0.05;
/** Tiles at most: past it, the gaps grow, so a tiny mark on a huge image stays quick. */
const MAX_TILES = 2500;

interface Common {
  readonly opacity: number;
  readonly angle: (typeof ANGLES)[number];
  /** 0 to 8, or "tile": see `PLACES`. */
  readonly place: number | "tile";
}

export type Mark =
  | (Common & {
      readonly kind: "text";
      readonly text: string;
      readonly size: keyof typeof SIZES;
      readonly color: keyof typeof COLORS;
    })
  | (Common & { readonly kind: "image"; readonly scale: (typeof SCALES)[number] });

/**
 * `{ kind, opacity (0.1 to 1), angle (0, 45, 90), place (0 to 8 or "tile") }`, plus `text`, `size`
 * and `color` for text, or `scale` (share of the image width) for an image. Text is 1 to 100 UTF-16
 * units, as the text field counts, and not only spaces. Text our fonts cannot write is refused.
 */
export function parseMark(value: unknown): Mark | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  if (!("kind" in value) || !("opacity" in value) || !("angle" in value) || !("place" in value)) {
    return undefined;
  }
  const { opacity } = value;
  const angle = ANGLES.find((known) => known === value.angle);
  const place = PLACES.find((known) => known === value.place);
  if (angle === undefined || place === undefined) return undefined;
  if (typeof opacity !== "number" || !(opacity >= 0.1 && opacity <= 1)) return undefined;
  const common = { opacity, angle, place };
  const keys = Object.keys(value).length;
  if (value.kind === "text" && keys === 7 && "text" in value) {
    if (!("size" in value) || !("color" in value)) return undefined;
    const { text } = value;
    const size = Object.keys(SIZES).find((known) => known === value.size);
    const color = Object.keys(COLORS).find((known) => known === value.color);
    if (typeof text !== "string" || text.trim() === "" || text.length > MAX_TEXT) {
      return undefined;
    }
    if (firstUnwritable(text) !== undefined) return undefined;
    if (!isSize(size) || !isColor(color)) return undefined;
    return { ...common, kind: "text", text, size, color };
  }
  if (value.kind === "image" && keys === 5 && "scale" in value) {
    const scale = SCALES.find((known) => known === value.scale);
    return scale === undefined ? undefined : { ...common, kind: "image", scale };
  }
  return undefined;
}

function isSize(value: string | undefined): value is keyof typeof SIZES {
  return value !== undefined && value in SIZES;
}

function isColor(value: string | undefined): value is keyof typeof COLORS {
  return value !== undefined && value in COLORS;
}

/**
 * Draws `mark` on an image of `width` x `height` already on `context`. An image mark needs `image`.
 * Text needs Hind Siliguri added first (`createFontAdder`), and a canvas that has not drawn text yet (WebKit keeps a
 * canvas's first font, D-090).
 */
export function drawMark(
  context: OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  mark: Mark,
  image?: ImageBitmap,
): void {
  // The mark's own size, before it turns and before `fit`, and how to draw it about its centre.
  let markWidth: number;
  let markHeight: number;
  let paint: () => void;
  if (mark.kind === "text") {
    const pixels = Math.max(1, width * SIZES[mark.size]);
    context.font = fontString("hind-siliguri", pixels);
    context.fillStyle = COLORS[mark.color];
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    const metrics = context.measureText(mark.text);
    const ascent = metrics.actualBoundingBoxAscent;
    const descent = metrics.actualBoundingBoxDescent;
    markWidth = metrics.width;
    markHeight = ascent + descent;
    // The ink's middle on the centre line.
    paint = () => {
      context.fillText(mark.text, 0, (ascent - descent) / 2);
    };
  } else {
    if (image === undefined) return;
    markWidth = width * mark.scale;
    markHeight = (markWidth * image.height) / image.width;
    paint = () => {
      context.drawImage(image, -markWidth / 2, -markHeight / 2, markWidth, markHeight);
    };
  }
  if (!(markWidth > 0 && markHeight > 0)) return;

  const radians = (mark.angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
  const boundsWidth = markWidth * cos + markHeight * sin;
  const boundsHeight = markWidth * sin + markHeight * cos;
  const edge = Math.min(width, height) * EDGE;
  const fit = Math.min(1, (width - 2 * edge) / boundsWidth, (height - 2 * edge) / boundsHeight);
  const stamp = (x: number, y: number): void => {
    context.save();
    context.translate(x, y);
    // Canvas turns clockwise; the PDF tool's angles turn the other way, up the page.
    context.rotate(-radians);
    context.scale(fit, fit);
    paint();
    context.restore();
  };

  context.save();
  context.globalAlpha = mark.opacity;
  if (mark.place === "tile") {
    for (const [x, y] of tileCentres(width, height, boundsWidth * fit, boundsHeight * fit)) {
      stamp(x, y);
    }
  } else {
    const [halfWidth, halfHeight] = [(boundsWidth * fit) / 2, (boundsHeight * fit) / 2];
    const column = mark.place % 3;
    const row = Math.floor(mark.place / 3);
    const x = [edge + halfWidth, width / 2, width - edge - halfWidth][column] ?? 0;
    const y = [edge + halfHeight, height / 2, height - edge - halfHeight][row] ?? 0;
    stamp(x, y);
  }
  context.restore();
}

/**
 * Centres for a tile layout: rows half a mark apart each way, every other row moved half a step,
 * from just outside the image to just past it, so the edges are covered too.
 */
export function tileCentres(
  width: number,
  height: number,
  markWidth: number,
  markHeight: number,
): [number, number][] {
  const gap = Math.max(markWidth, markHeight) / 2;
  let stepX = markWidth + gap;
  let stepY = markHeight + gap;
  const count = (width / stepX + 3) * (height / stepY + 3);
  const grow = Math.sqrt(Math.max(1, count / MAX_TILES));
  stepX *= grow;
  stepY *= grow;
  const centres: [number, number][] = [];
  for (let row = -1; row * stepY <= height + stepY; row++) {
    const shift = row % 2 === 0 ? 0 : stepX / 2;
    for (let column = -1; column * stepX + shift <= width + stepX; column++) {
      centres.push([column * stepX + shift + stepX / 2, row * stepY + stepY / 2]);
    }
  }
  return centres;
}
