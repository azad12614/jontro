import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { type OutputOptions, parseOutputOptions } from "../image/output-options";
import type { WorkerTool } from "../worker/serve-tool";

export type Turn = 0 | 90 | 180 | 270;

const TURNS: readonly Turn[] = [0, 90, 180, 270];

export interface Region {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface CropOptions {
  readonly region: Region;
  readonly turn: Turn;
  readonly flipHorizontal: boolean;
  readonly flipVertical: boolean;
  readonly shape: "rectangle" | "circle";
  readonly output: OutputOptions;
}

/** The image's size after a turn of `turn` degrees clockwise. */
export function turnedSize(width: number, height: number, turn: Turn) {
  return turn === 90 || turn === 270 ? { width: height, height: width } : { width, height };
}

/**
 * The canvas transform `[a, b, c, d, e, f]` that draws the source image turned clockwise by `turn`,
 * then flipped, then moved so the region's top-left corner is at (0, 0). Flips act on the turned
 * image, as the person sees it.
 */
export function placement(
  width: number,
  height: number,
  options: Pick<CropOptions, "turn" | "flipHorizontal" | "flipVertical"> & {
    readonly region: Pick<Region, "x" | "y">;
  },
): readonly [number, number, number, number, number, number] {
  const turned = turnedSize(width, height, options.turn);
  // Turn: source (x, y) to turned (a*x + c*y + e, b*x + d*y + f).
  const turns: Record<Turn, readonly [number, number, number, number, number, number]> = {
    0: [1, 0, 0, 1, 0, 0],
    90: [0, 1, -1, 0, height, 0],
    180: [-1, 0, 0, -1, width, height],
    270: [0, -1, 1, 0, 0, width],
  };
  const [a, b, c, d, e, f] = turns[options.turn];
  const sx = options.flipHorizontal ? -1 : 1;
  const sy = options.flipVertical ? -1 : 1;
  const ox = (options.flipHorizontal ? turned.width : 0) - options.region.x;
  const oy = (options.flipVertical ? turned.height : 0) - options.region.y;
  return [sx * a, sy * b, sx * c, sy * d, sx * e + ox, sy * f + oy];
}

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Crop image (PRD tool 18, M3 step 4b). One input. Options: `{ region, turn, flipHorizontal,
 * flipVertical, shape, output }`; `region` is in pixels of the turned and flipped image, as the
 * person drew it. A circle fills the region's ellipse; outside it is transparent, or the JPG
 * background (D-037). Output: one image.
 */
export const cropImageTool: WorkerTool = {
  name: "crop-image",
  inspect: inspectImage,
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const parsed = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || parsed === undefined) return invalidOptions;
    const decoded = await decodeImage(input);
    if (!decoded.ok) return decoded;
    const { bitmap } = decoded;
    const turned = turnedSize(bitmap.width, bitmap.height, parsed.turn);
    const { region } = parsed;
    if (region.x + region.width > turned.width || region.y + region.height > turned.height) {
      bitmap.close();
      return invalidOptions;
    }
    const canvas = new OffscreenCanvas(region.width, region.height);
    const context = canvas.getContext("2d");
    if (context === null) {
      bitmap.close();
      return { ok: false, error: { kind: "internal" } };
    }
    if (parsed.shape === "circle") {
      const [rx, ry] = [region.width / 2, region.height / 2];
      context.beginPath();
      context.ellipse(rx, ry, rx, ry, 0, 0, 2 * Math.PI);
      context.clip();
    }
    context.setTransform(...placement(bitmap.width, bitmap.height, parsed));
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const encoded = await encodeOutput(canvas, parsed.output, parsed.output.forceWebpFallback);
    if (!encoded.ok) return encoded;
    reportProgress(1);
    return { ok: true, outputs: [encoded.bytes] };
  },
};

function parseOptions(options: unknown): CropOptions | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 6) {
    return undefined;
  }
  if (
    !("region" in options) ||
    !("turn" in options) ||
    !("flipHorizontal" in options) ||
    !("flipVertical" in options) ||
    !("shape" in options) ||
    !("output" in options)
  ) {
    return undefined;
  }
  const region = parseRegion(options.region);
  const turn = TURNS.find((known) => known === options.turn);
  const output = parseOutputOptions(options.output);
  const { flipHorizontal, flipVertical, shape } = options;
  if (region === undefined || turn === undefined || output === undefined) return undefined;
  if (typeof flipHorizontal !== "boolean" || typeof flipVertical !== "boolean") return undefined;
  if (shape !== "rectangle" && shape !== "circle") return undefined;
  return { region, turn, flipHorizontal, flipVertical, shape, output };
}

/** Whole pixels: x and y from 0, width and height from 1. */
function parseRegion(value: unknown): Region | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 4) {
    return undefined;
  }
  if (!("x" in value) || !("y" in value) || !("width" in value) || !("height" in value)) {
    return undefined;
  }
  const { x, y, width, height } = value;
  const whole = (n: unknown, min: number): n is number =>
    Number.isSafeInteger(n) && Number(n) >= min;
  if (!whole(x, 0) || !whole(y, 0) || !whole(width, 1) || !whole(height, 1)) return undefined;
  return { x, y, width, height };
}
