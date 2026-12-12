import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { type OutputOptions, parseOutputOptions } from "../image/output-options";
import type { WorkerTool } from "../worker/serve-tool";
import { applyEffect, type Box, type Effect } from "./pixels";

const EFFECTS = ["blur", "pixelate", "black"] as const;
const MAX_BOXES = 50;

interface EffectBox {
  readonly box: Box;
  readonly effect: Effect;
}

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Blur and pixelate (PRD tool 21, D-108). One input. Options: `{ boxes, output }`, each box
 * `{ x, y, width, height, effect }` in pixels of the upright image. Boxes apply in order, so a later
 * box over an earlier one wins. Output: one image; inside each box no original pixel is left.
 */
export const blurTool: WorkerTool = {
  name: "blur-image",
  inspect: inspectImage,
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    const parsed = parseOptions(options);
    if (input === undefined || inputs.length !== 1 || parsed === undefined) return invalidOptions;
    const decoded = await decodeImage(input);
    if (!decoded.ok) return decoded;
    const { bitmap } = decoded;
    const { width, height } = bitmap;
    const outside = parsed.boxes.some(
      ({ box }) => box.x + box.width > width || box.y + box.height > height,
    );
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (outside || context === null) {
      bitmap.close();
      return outside ? invalidOptions : { ok: false, error: { kind: "internal" } };
    }
    context.drawImage(bitmap, 0, 0);
    bitmap.close();
    const image = context.getImageData(0, 0, width, height);
    for (const { box, effect } of parsed.boxes) applyEffect(image, box, effect);
    context.putImageData(image, 0, 0);
    const encoded = await encodeOutput(canvas, parsed.output, parsed.output.forceWebpFallback);
    if (!encoded.ok) return encoded;
    reportProgress(1);
    return { ok: true, outputs: [encoded.bytes] };
  },
};

function parseOptions(
  options: unknown,
): { readonly boxes: readonly EffectBox[]; readonly output: OutputOptions } | undefined {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
    return undefined;
  }
  if (!("boxes" in options) || !("output" in options)) return undefined;
  const output = parseOutputOptions(options.output);
  const { boxes } = options;
  if (output === undefined || !Array.isArray(boxes)) return undefined;
  if (boxes.length === 0 || boxes.length > MAX_BOXES) return undefined;
  const parsed: EffectBox[] = [];
  for (const value of boxes) {
    const box = parseEffectBox(value);
    if (box === undefined) return undefined;
    parsed.push(box);
  }
  return { boxes: parsed, output };
}

/** `{ x, y, width, height, effect }`: whole pixels, a size of at least 1, a known effect. */
export function parseEffectBox(value: unknown): EffectBox | undefined {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 5) {
    return undefined;
  }
  if (
    !("x" in value) ||
    !("y" in value) ||
    !("width" in value) ||
    !("height" in value) ||
    !("effect" in value)
  ) {
    return undefined;
  }
  const effect = EFFECTS.find((known) => known === value.effect);
  const { x, y, width, height } = value;
  if (effect === undefined || !whole(x, 0) || !whole(y, 0)) return undefined;
  if (!whole(width, 1) || !whole(height, 1)) return undefined;
  return { box: { x, y, width, height }, effect };
}

function whole(value: unknown, min: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= min;
}
