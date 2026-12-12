import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { type OutputOptions, parseOutputOptions } from "../image/output-options";
import { scaleImage } from "../image/scale";
import { preferSmaller } from "../output/prefer-smaller";
import type { EngineError } from "../worker/protocol";
import type { WorkerTool } from "../worker/serve-tool";
import { fitTarget } from "./target-size";

/** The smallest and largest target we accept: 1 KB to 1 GB. */
const MIN_TARGET = 1000;
const MAX_TARGET = 1_000_000_000;

/** `quality`: one encode at the output quality. `size`: the search for a byte target (D-091). */
type Goal = { readonly by: "quality" } | { readonly by: "size"; readonly bytes: number };

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Compress image (PRD tool 15, D-091, D-103). Inputs: one or more images. Options: `{ goal, output }`.
 * Outputs: one image per input, in order. Never a bigger file: where the result is not smaller, the
 * output is the input unchanged (D-037), so the page knows it by its size. With a target, the output
 * quality is the highest the search tries.
 */
export const compressImageTool: WorkerTool = {
  name: "compress-image",
  inspect: inspectImage,
  async run(inputs, options, reportProgress) {
    if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
      return invalidOptions;
    }
    const goal = "goal" in options ? parseGoal(options.goal) : undefined;
    const output = "output" in options ? parseOutputOptions(options.output) : undefined;
    if (goal === undefined || output === undefined || inputs.length === 0) return invalidOptions;
    const outputs = [];
    for (const [index, input] of inputs.entries()) {
      const decoded = await decodeImage(input);
      if (!decoded.ok) return decoded;
      const { bitmap } = decoded;
      try {
        const encodeAt = (scale: number, quality: number) =>
          encodeScaled(bitmap, scale, { ...output, quality });
        const bytes =
          goal.by === "quality"
            ? await encodeAt(1, output.quality)
            : await fitTarget({
                encodeAt,
                target: goal.bytes,
                top: output.quality,
                lossy: output.type !== "image/png",
                longSide: Math.max(bitmap.width, bitmap.height),
              });
        outputs.push(preferSmaller(input, bytes).bytes);
      } catch (error) {
        if (error instanceof EncodeFailure) return { ok: false, error: error.error };
        throw error;
      } finally {
        bitmap.close();
      }
      reportProgress((index + 1) / inputs.length);
    }
    return { ok: true, outputs };
  },
};

/** Carries an encode's typed error out of the search, so the run returns it, not `internal`. */
class EncodeFailure extends Error {
  constructor(readonly error: EngineError) {
    super(error.kind);
  }
}

/** The image at a share of its size, encoded. An encode failure throws an EncodeFailure. */
async function encodeScaled(
  bitmap: ImageBitmap,
  scale: number,
  output: OutputOptions,
): Promise<Uint8Array<ArrayBuffer>> {
  const canvas = scaleImage(
    bitmap,
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale)),
  );
  const encoded = await encodeOutput(canvas, output, output.forceWebpFallback);
  canvas.width = canvas.height = 0;
  if (!encoded.ok) throw new EncodeFailure(encoded.error);
  return encoded.bytes;
}

/** `{ by: "quality" }`, or `{ by: "size", bytes }` with whole bytes from 1 KB to 1 GB. */
export function parseGoal(value: unknown): Goal | undefined {
  if (typeof value !== "object" || value === null || !("by" in value)) return undefined;
  const keys = Object.keys(value).length;
  if (value.by === "quality" && keys === 1) return { by: "quality" };
  if (value.by !== "size" || keys !== 2 || !("bytes" in value)) return undefined;
  const { bytes } = value;
  if (typeof bytes !== "number" || !Number.isInteger(bytes)) return undefined;
  return bytes >= MIN_TARGET && bytes <= MAX_TARGET ? { by: "size", bytes } : undefined;
}
