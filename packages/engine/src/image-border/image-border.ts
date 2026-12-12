import { canvasFits } from "../image/canvas-limit";
import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { isHexColour, type OutputOptions, parseOutputOptions } from "../image/output-options";
import type { WorkerTool } from "../worker/serve-tool";

/** The widest border we accept, in pixels. A larger image still meets the canvas limit first. */
const MAX_BORDER = 1000;
const MAX_RADIUS = 100_000;

/** A border around the image, and round outer corners. All in pixels of the image. */
export interface Frame {
  readonly border: number;
  readonly colour: `#${string}`;
  readonly radius: number;
}

/** The output size: the border goes outside the image, so nothing of the image is covered. */
export function framedSize(width: number, height: number, { border }: Frame) {
  return { width: width + 2 * border, height: height + 2 * border };
}

/**
 * Draws the image in its frame at (0, 0). The page's preview draws with it too, on a scaled
 * context, so the preview matches the output (D-105). Outside the round corners stays transparent.
 * The inner corners follow the outer ones, less the border, so the border keeps one width.
 */
export function drawFrame(
  context: OffscreenCanvasRenderingContext2D,
  image: CanvasImageSource,
  width: number,
  height: number,
  frame: Frame,
): void {
  const { border, colour, radius } = frame;
  const outer = framedSize(width, height, frame);
  context.save();
  context.beginPath();
  context.roundRect(0, 0, outer.width, outer.height, radius);
  context.clip();
  if (border > 0) {
    context.fillStyle = colour;
    context.fillRect(0, 0, outer.width, outer.height);
  }
  context.beginPath();
  context.roundRect(border, border, width, height, Math.max(0, radius - border));
  context.clip();
  context.drawImage(image, border, border, width, height);
  context.restore();
}

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Border and rounded corners (PRD tool 24, D-105). One input. Options: `{ frame, output }`. Output:
 * one image. Round corners are transparent in PNG and WebP, and the background colour in JPG.
 */
export const imageBorderTool: WorkerTool = {
  name: "image-border",
  inspect: inspectImage,
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const parsed = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || parsed === undefined) return invalidOptions;
    const decoded = await decodeImage(input);
    if (!decoded.ok) return decoded;
    const { bitmap } = decoded;
    const size = framedSize(bitmap.width, bitmap.height, parsed.frame);
    if (!canvasFits(size.width, size.height)) {
      bitmap.close();
      return { ok: false, error: { kind: "image-too-large" } };
    }
    const canvas = new OffscreenCanvas(size.width, size.height);
    const context = canvas.getContext("2d");
    if (context === null) {
      bitmap.close();
      return { ok: false, error: { kind: "internal" } };
    }
    drawFrame(context, bitmap, bitmap.width, bitmap.height, parsed.frame);
    bitmap.close();
    const encoded = await encodeOutput(canvas, parsed.output, parsed.output.forceWebpFallback);
    if (!encoded.ok) return encoded;
    reportProgress(1);
    return { ok: true, outputs: [encoded.bytes] };
  },
};

function parseOptions(
  options: unknown,
): { readonly frame: Frame; readonly output: OutputOptions } | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
    return undefined;
  }
  if (!("frame" in options) || !("output" in options)) return undefined;
  const frame = parseFrame(options.frame);
  const output = parseOutputOptions(options.output);
  return frame === undefined || output === undefined ? undefined : { frame, output };
}

/** `{ border, colour, radius }`: whole pixels (border up to 1000) and a `#rrggbb` colour. */
export function parseFrame(value: unknown): Frame | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 3) {
    return undefined;
  }
  if (!("border" in value) || !("colour" in value) || !("radius" in value)) return undefined;
  const { border, colour, radius } = value;
  if (!wholeUpTo(border, MAX_BORDER) || !wholeUpTo(radius, MAX_RADIUS)) return undefined;
  if (typeof colour !== "string" || !isHexColour(colour)) return undefined;
  return { border, colour, radius };
}

function wholeUpTo(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}
