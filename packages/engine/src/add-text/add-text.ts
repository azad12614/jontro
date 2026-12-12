import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { parseOutputOptions } from "../image/output-options";
import { createFontAdder, fontFamilies } from "../image/text-fonts";
import type { WorkerTool } from "../worker/serve-tool";
import { parseTextSettings, renderText } from "./text-layout";

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Add text (PRD tool 23, D-110). Options: `{ text, output }` (see `parseTextSettings`). Inputs: the
 * `fontFamilies(text.font)` files, then the image. Output: one image, taller by a caption bar.
 */
export function addTextTool(): WorkerTool {
  const addFonts = createFontAdder();
  return {
    name: "add-text",
    inspect: inspectImage,
    async run(inputs, options, reportProgress) {
      if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
        return invalidOptions;
      }
      const settings = "text" in options ? parseTextSettings(options.text) : undefined;
      const output = "output" in options ? parseOutputOptions(options.output) : undefined;
      if (settings === undefined || output === undefined) return invalidOptions;
      const fonts = fontFamilies(settings.font).length;
      const input = inputs[fonts];
      if (inputs.length !== fonts + 1 || input === undefined) return invalidOptions;
      if (!(await addFonts(settings.font, inputs.slice(0, fonts)))) {
        return { ok: false, error: { kind: "internal" } };
      }
      const decoded = await decodeImage(input);
      if (!decoded.ok) return decoded;
      const canvas = renderText(decoded.bitmap, settings);
      decoded.bitmap.close();
      if (canvas === undefined) return { ok: false, error: { kind: "image-too-large" } };
      const encoded = await encodeOutput(canvas, output, output.forceWebpFallback);
      if (!encoded.ok) return encoded;
      reportProgress(1);
      return { ok: true, outputs: [encoded.bytes] };
    },
  };
}
