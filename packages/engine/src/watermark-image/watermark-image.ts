import { decodeImage, inspectImage } from "../image/decode";
import { encodeOutput } from "../image/encode-output";
import { parseOutputOptions } from "../image/output-options";
import { createFontAdder, fontFamilies } from "../image/text-fonts";
import type { WorkerTool } from "../worker/serve-tool";
import { drawMark, parseMark } from "./mark";

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;
const internal = { ok: false, error: { kind: "internal" } } as const;

/**
 * Watermark for images (PRD tool 20, D-109). Options: `{ mark, output }` (see `parseMark`). Inputs:
 * for text, the `fontFamilies("hind-siliguri")` files, then the images; for an image mark, the mark,
 * then the images. Output: each image, the same size, with the mark drawn on it.
 */
export function watermarkImageTool(): WorkerTool {
  const addFonts = createFontAdder();
  return {
    name: "watermark-image",
    inspect: inspectImage,
    async run(inputs, options, reportProgress) {
      if (typeof options !== "object" || options === null || Object.keys(options).length !== 2) {
        return invalidOptions;
      }
      const mark = "mark" in options ? parseMark(options.mark) : undefined;
      const output = "output" in options ? parseOutputOptions(options.output) : undefined;
      if (mark === undefined || output === undefined) return invalidOptions;
      const lead = mark.kind === "text" ? fontFamilies("hind-siliguri").length : 1;
      const leading = inputs.slice(0, lead);
      const images = inputs.slice(lead);
      if (images.length === 0) return invalidOptions;

      let markImage: ImageBitmap | undefined;
      if (mark.kind === "text") {
        if (leading.length !== lead) return invalidOptions;
        if (!(await addFonts("hind-siliguri", leading))) return internal;
      } else {
        const [markBytes] = leading;
        if (markBytes === undefined) return invalidOptions;
        const decoded = await decodeImage(markBytes);
        if (!decoded.ok) return decoded;
        markImage = decoded.bitmap;
      }

      const outputs = [];
      try {
        for (const [index, input] of images.entries()) {
          const decoded = await decodeImage(input);
          if (!decoded.ok) return decoded;
          const { bitmap } = decoded;
          // A fresh canvas for each image: WebKit keeps a canvas's first font (D-090).
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext("2d");
          if (context === null) {
            bitmap.close();
            return internal;
          }
          context.drawImage(bitmap, 0, 0);
          bitmap.close();
          drawMark(context, canvas.width, canvas.height, mark, markImage);
          const encoded = await encodeOutput(canvas, output, output.forceWebpFallback);
          if (!encoded.ok) return encoded;
          outputs.push(encoded.bytes);
          reportProgress((index + 1) / images.length);
        }
      } finally {
        markImage?.close();
      }
      return { ok: true, outputs };
    },
  };
}
