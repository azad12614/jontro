import { canvasFits } from "../image/canvas-limit";
import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { isHexColour, type OutputOptions, parseOutputOptions } from "../image/output-options";
import type { WorkerTool } from "../worker/serve-tool";
import { type Align, type Arrangement, combineLayout, type Layout } from "./layout";

const ARRANGEMENTS = ["vertical", "horizontal", "grid"] as const;
const ALIGNS = ["start", "centre", "end"] as const;
const MAX_COLUMNS = 10;
const MAX_GAP = 1000;
/** Scale halvings between "fits" and "does not": close to the largest scale, at 14 checks. */
const SCALE_STEPS = 14;

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Combine and stitch (PRD tool 27, D-095, D-106). Inputs: two or more images, in order. Options:
 * `{ layout, background, output }`. Output: one image. Each image keeps its size; the background
 * colour fills the gaps. A result past the browser's canvas limit is scaled down as a whole to the
 * largest size that fits (D-095); the page sees it from the output's size.
 */
export const combineTool: WorkerTool = {
  name: "combine",
  inspect: inspectImage,
  async run(inputs, options, reportProgress) {
    const parsed = parseOptions(options);
    if (parsed === undefined || inputs.length < 2) return invalidOptions;
    // First the sizes, one image at a time, so a batch of big photos is never all in memory.
    const sizes = [];
    for (const input of inputs) {
      const decoded = await decodeImage(input);
      if (!decoded.ok) return decoded;
      sizes.push({ width: decoded.bitmap.width, height: decoded.bitmap.height });
      decoded.bitmap.close();
    }
    const placed = combineLayout(sizes, parsed.layout);
    const scale = fittingScale(placed.width, placed.height);
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(placed.width * scale)),
      Math.max(1, Math.round(placed.height * scale)),
    );
    const context = canvas.getContext("2d");
    if (context === null) return { ok: false, error: { kind: "internal" } };
    context.fillStyle = parsed.background;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.scale(scale, scale);
    for (const [index, input] of inputs.entries()) {
      const decoded = await decodeImage(input);
      if (!decoded.ok) return decoded;
      const place = placed.places[index];
      if (place !== undefined) context.drawImage(decoded.bitmap, place.x, place.y);
      decoded.bitmap.close();
      reportProgress((index + 1) / (inputs.length + 1));
    }
    const encoded = await encodeOutput(canvas, parsed.output, parsed.output.forceWebpFallback);
    if (!encoded.ok) return encoded;
    reportProgress(1);
    return { ok: true, outputs: [encoded.bytes] };
  },
};

/**
 * 1 when the size fits the canvas limit, else the largest scale under 1 that does (D-095).
 * `canvasWorks` is the browser's check; a test gives its own limit.
 */
export function fittingScale(
  width: number,
  height: number,
  canvasWorks: (width: number, height: number) => boolean = canvasFits,
): number {
  const fits = (scale: number) =>
    canvasWorks(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
  if (fits(1)) return 1;
  let low = 0;
  let high = 1;
  for (let step = 0; step < SCALE_STEPS; step++) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  return low;
}

function parseOptions(options: unknown):
  | {
      readonly layout: Layout;
      readonly background: `#${string}`;
      readonly output: OutputOptions;
    }
  | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 3) {
    return undefined;
  }
  if (!("layout" in options) || !("background" in options) || !("output" in options)) {
    return undefined;
  }
  const layout = parseLayout(options.layout);
  const output = parseOutputOptions(options.output);
  const { background } = options;
  if (layout === undefined || output === undefined) return undefined;
  if (typeof background !== "string" || !isHexColour(background)) return undefined;
  return { layout, background, output };
}

/** `{ arrangement, columns, gap, align }`: columns 2 to 10, a gap of 0 to 1000 whole pixels. */
export function parseLayout(value: unknown): Layout | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 4) {
    return undefined;
  }
  if (
    !("arrangement" in value) ||
    !("columns" in value) ||
    !("gap" in value) ||
    !("align" in value)
  ) {
    return undefined;
  }
  const arrangement: Arrangement | undefined = ARRANGEMENTS.find(
    (known) => known === value.arrangement,
  );
  const align: Align | undefined = ALIGNS.find((known) => known === value.align);
  const { columns, gap } = value;
  if (arrangement === undefined || align === undefined) return undefined;
  if (!wholeBetween(columns, 2, MAX_COLUMNS) || !wholeBetween(gap, 0, MAX_GAP)) return undefined;
  return { arrangement, columns, gap, align };
}

function wholeBetween(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
}
