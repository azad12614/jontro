import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { parseOutputOptions } from "../image/output-options";
import { scaleImage } from "../image/scale";
import type { WorkerTool } from "../worker/serve-tool";
import { applyFilters, parseFilterSettings } from "./pixels";

/** The preview copy's longest side (D-093). */
const PREVIEW_SIDE = 800;

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;
const internal = { ok: false, error: { kind: "internal" } } as const;

/**
 * Filters (PRD tool 22, D-092, D-093). One input. Run options: `{ settings, output }`. Output: one
 * image. `render` is the live preview: the first call brings the image and the Worker keeps a small
 * copy; later calls bring only `{ settings }` and get that copy filtered, by the same code as Run.
 */
export function filtersTool(): WorkerTool {
  /** The preview copy's unfiltered pixels, kept between renders. */
  let original: ImageData | undefined;
  return {
    name: "filters",
    inspect: inspectImage,
    async render(input, options) {
      const settings = previewSettings(options);
      if (settings === undefined) return invalidOptions;
      if (input !== undefined) {
        original = undefined;
        const decoded = await decodeImage(input);
        if (!decoded.ok) return decoded;
        const { bitmap } = decoded;
        const scale = Math.min(1, PREVIEW_SIDE / Math.max(bitmap.width, bitmap.height));
        const small = scaleImage(
          bitmap,
          Math.max(1, Math.round(bitmap.width * scale)),
          Math.max(1, Math.round(bitmap.height * scale)),
        );
        bitmap.close();
        original = small.getContext("2d")?.getImageData(0, 0, small.width, small.height);
      }
      if (original === undefined) return internal;
      const pixels = new ImageData(
        new Uint8ClampedArray(original.data),
        original.width,
        original.height,
      );
      applyFilters(pixels.data, settings);
      const canvas = new OffscreenCanvas(pixels.width, pixels.height);
      const context = canvas.getContext("2d");
      if (context === null) return internal;
      context.putImageData(pixels, 0, 0);
      return { ok: true, image: canvas.transferToImageBitmap() };
    },
    async run(inputs, options, reportProgress) {
      const [input] = inputs;
      if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
        return invalidOptions;
      }
      const settings = "settings" in options ? parseFilterSettings(options.settings) : undefined;
      const output = "output" in options ? parseOutputOptions(options.output) : undefined;
      if (inputs.length !== 1 || settings === undefined || output === undefined) {
        return invalidOptions;
      }
      if (input === undefined) return invalidOptions;
      const decoded = await decodeImage(input);
      if (!decoded.ok) return decoded;
      const { bitmap } = decoded;
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      if (context === null) {
        bitmap.close();
        return internal;
      }
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      applyFilters(pixels.data, settings);
      context.putImageData(pixels, 0, 0);
      const encoded = await encodeOutput(canvas, output, output.forceWebpFallback);
      if (!encoded.ok) return encoded;
      reportProgress(1);
      return { ok: true, outputs: [encoded.bytes] };
    },
  };
}

/** A preview's options: `{ settings }` and nothing else. */
function previewSettings(options: unknown) {
  if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
    return undefined;
  }
  return "settings" in options ? parseFilterSettings(options.settings) : undefined;
}
