import { decodeImage, inspectImage } from "../image/decode";
import { encodeImage } from "../image/encode";
import { isHexColour } from "../image/output-options";
import { scaleImage } from "../image/scale";
import type { WorkerTool } from "../worker/serve-tool";
import { writeIco } from "./ico";

/** The sizes inside favicon.ico. */
export const ICO_SIZES = [16, 32, 48, 256] as const;
/** The PNG files, in output order after the ICO: 16, 32, the Apple touch icon, then Android's two. */
export const PNG_SIZES = [16, 32, 180, 192, 512] as const;
/** The Apple touch icon's size: iOS shows see-through parts as black, so it gets white there. */
const APPLE = 180;

const invalidOptions = { ok: false, error: { kind: "invalid-options" } } as const;

/**
 * Favicon and ICO (PRD tool 25, D-111). One input. Options: `{ background }`, "transparent" or a
 * colour "#rrggbb". The whole image is fitted inside each square, centred. Outputs: favicon.ico, then
 * one PNG for each of `PNG_SIZES`.
 */
export const faviconTool: WorkerTool = {
  name: "favicon",
  inspect: inspectImage,
  async run(inputs, options, reportProgress) {
    const [input] = inputs;
    if (typeof options !== "object" || options === null || Object.keys(options).length !== 1) {
      return invalidOptions;
    }
    const background = "background" in options ? options.background : undefined;
    if (typeof background !== "string") return invalidOptions;
    if (background !== "transparent" && !isHexColour(background)) return invalidOptions;
    if (input === undefined || inputs.length !== 1) return invalidOptions;
    const decoded = await decodeImage(input);
    if (!decoded.ok) return decoded;
    const { bitmap } = decoded;

    const sizes = [...new Set([...ICO_SIZES, ...PNG_SIZES])];
    const pngs = new Map<number, Uint8Array<ArrayBuffer>>();
    try {
      for (const [index, size] of sizes.entries()) {
        const fill = background === "transparent" && size === APPLE ? "#ffffff" : background;
        const square = fitSquare(bitmap, size, fill);
        if (square === undefined) return { ok: false, error: { kind: "internal" } };
        const encoded = await encodeImage(square, "image/png");
        if (!encoded.ok) return encoded;
        pngs.set(size, encoded.bytes);
        reportProgress((index + 1) / sizes.length);
      }
    } finally {
      bitmap.close();
    }
    const ico = writeIco(
      ICO_SIZES.map((size) => ({ size, png: pngs.get(size) ?? new Uint8Array() })),
    );
    const outputs = [ico, ...PNG_SIZES.map((size) => pngs.get(size) ?? new Uint8Array())];
    return { ok: true, outputs };
  },
};

/** `bitmap` fitted inside a `size` square, centred, on `fill` or see-through. */
function fitSquare(bitmap: ImageBitmap, size: number, fill: string): OffscreenCanvas | undefined {
  const scale = size / Math.max(bitmap.width, bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const scaled = scaleImage(bitmap, width, height);
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext("2d");
  if (context === null) return undefined;
  if (fill !== "transparent") {
    context.fillStyle = fill;
    context.fillRect(0, 0, size, size);
  }
  context.drawImage(scaled, Math.floor((size - width) / 2), Math.floor((size - height) / 2));
  return canvas;
}
