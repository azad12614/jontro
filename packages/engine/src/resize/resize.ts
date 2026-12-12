import { canvasFits } from "../image/canvas-limit";
import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { parseOutputOptions } from "../image/output-options";
import { scaleImage } from "../image/scale";
import type { WorkerTool } from "../worker/serve-tool";

/** The largest percent and side we accept. The canvas limit (D-095) usually stops a run sooner. */
const MAX_PERCENT = 1000;
const MAX_SIDE = 65_535;

/**
 * The new size. `percent` scales both sides. `fit` keeps the shape inside a box: a side left
 * `null` follows from the other. Both keep the aspect ratio (PRD tool 16).
 */
export type ResizeBy =
  | { readonly by: "percent"; readonly percent: number }
  | { readonly by: "fit"; readonly width: number | null; readonly height: number | null };

/** The pixel size an image of `width` x `height` gets. Each side is at least 1 pixel. */
export function resizedSize(
  width: number,
  height: number,
  size: ResizeBy,
): { readonly width: number; readonly height: number } {
  const scale =
    size.by === "percent"
      ? size.percent / 100
      : Math.min(
          size.width === null ? Infinity : size.width / width,
          size.height === null ? Infinity : size.height / height,
        );
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Resize image (PRD tool 16, D-102). Inputs: one or more images. Options: `{ size, output }`, the
 * size a `ResizeBy` and the shared output options. Outputs: one image per input, in order. A size
 * over the browser's canvas limit is `image-too-large`, not a silently smaller image.
 */
export const resizeTool: WorkerTool = {
  name: "resize",
  inspect: inspectImage,
  async run(inputs, options, reportProgress) {
    if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
      return invalidOptions;
    }
    const size = "size" in options ? parseResizeBy(options.size) : undefined;
    const output = "output" in options ? parseOutputOptions(options.output) : undefined;
    if (size === undefined || output === undefined || inputs.length === 0) return invalidOptions;
    const outputs = [];
    for (const [index, input] of inputs.entries()) {
      const decoded = await decodeImage(input);
      if (!decoded.ok) return decoded;
      const { bitmap } = decoded;
      const target = resizedSize(bitmap.width, bitmap.height, size);
      if (!canvasFits(target.width, target.height)) {
        bitmap.close();
        return { ok: false, error: { kind: "image-too-large" } };
      }
      const canvas = scaleImage(bitmap, target.width, target.height);
      bitmap.close();
      const encoded = await encodeOutput(canvas, output, output.forceWebpFallback);
      if (!encoded.ok) return encoded;
      outputs.push(encoded.bytes);
      reportProgress((index + 1) / inputs.length);
    }
    return { ok: true, outputs };
  },
};

/**
 * `{ by: "percent", percent }` with a percent above 0 up to 1000, or `{ by: "fit", width, height }`
 * with each a whole number of pixels or `null`, not both `null`. Anything else is undefined.
 */
export function parseResizeBy(value: unknown): ResizeBy | undefined {
  if (typeof value !== "object" || value === null || !("by" in value)) return undefined;
  const keys = Object.keys(value).length;
  if (value.by === "percent" && keys === 2 && "percent" in value) {
    const { percent } = value;
    if (typeof percent !== "number" || !(percent > 0 && percent <= MAX_PERCENT)) return undefined;
    return { by: "percent", percent };
  }
  if (value.by === "fit" && keys === 3 && "width" in value && "height" in value) {
    const width = side(value.width);
    const height = side(value.height);
    if (width === undefined || height === undefined || (width === null && height === null)) {
      return undefined;
    }
    return { by: "fit", width, height };
  }
  return undefined;
}

/** A side: a whole number from 1 to MAX_SIDE, or `null`. Undefined for anything else. */
function side(value: unknown): number | null | undefined {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value)) return undefined;
  return value >= 1 && value <= MAX_SIDE ? value : undefined;
}
