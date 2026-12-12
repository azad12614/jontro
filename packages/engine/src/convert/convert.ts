import { decodeImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { parseOutputOptions } from "../image/output-options";
import type { WorkerTool } from "../worker/serve-tool";

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Convert image (PRD tool 17, M3 step 4a). Inputs: one or more JPG, PNG, WebP, BMP or GIF images.
 * Options: `{ output }`, the shared output options. Outputs: one image per input, in order. The
 * browser applies a JPG's EXIF orientation, so the result is the right way up with no EXIF left.
 * Animated images give their first frame; `inspect` reports it so the page can say so (D-037).
 */
export const convertTool: WorkerTool = {
  name: "convert",
  async inspect(input) {
    const decoded = await decodeImage(input);
    if (!decoded.ok) return decoded;
    decoded.bitmap.close();
    return { ok: true, info: { pageCount: 1, losses: decoded.animated ? ["animation"] : [] } };
  },
  async run(inputs, options, reportProgress) {
    if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
      return invalidOptions;
    }
    const output = "output" in options ? parseOutputOptions(options.output) : undefined;
    if (output === undefined || inputs.length === 0) return invalidOptions;
    const outputs = [];
    for (const [index, input] of inputs.entries()) {
      const decoded = await decodeImage(input);
      if (!decoded.ok) return decoded;
      const { bitmap } = decoded;
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const context = canvas.getContext("2d");
      if (context === null) return { ok: false, error: { kind: "internal" } };
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      const encoded = await encodeOutput(canvas, output, output.forceWebpFallback);
      if (!encoded.ok) return encoded;
      outputs.push(encoded.bytes);
      reportProgress((index + 1) / inputs.length);
    }
    return { ok: true, outputs };
  },
};
