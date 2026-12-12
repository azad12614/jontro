// Encodes an image tool's result as JPG, PNG or WebP (M3 step 3). JPEG has no transparency, so
// transparent areas get a background colour, white unless the person chose another (D-037). WebP
// falls back to our own encoder where the canvas cannot encode it (Safari, D-028).
import { encodeImage, type EncodeResult, type OutputImageType } from "./encode";

export interface OutputFormat {
  readonly type: OutputImageType;
  /** 0 to 1, for JPEG and WebP. The browser's default when left out. */
  readonly quality?: number;
  /** The colour behind transparent areas in a JPEG, as `#rrggbb`. White when left out. */
  readonly background?: `#${string}`;
}

/**
 * Encodes the canvas in the format asked for. `forceWebpFallback` takes the WebP fallback even where
 * the canvas encodes WebP, so tests run it in every browser (D-089).
 */
export async function encodeOutput(
  canvas: OffscreenCanvas,
  format: OutputFormat,
  forceWebpFallback = false,
): Promise<EncodeResult> {
  const { type, quality } = format;
  if (type === "image/jpeg") {
    return encodeImage(onBackground(canvas, format.background ?? "#ffffff"), type, quality);
  }
  if (type === "image/png") return encodeImage(canvas, type);
  if (!forceWebpFallback) {
    const native = await encodeImage(canvas, type, quality);
    if (native.ok) return native;
  }
  const context = context2d(canvas);
  // Loaded only now, so browsers that encode WebP never download it (D-028).
  const { encodeWebp } = await import("./webp");
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  return { ok: true, bytes: await encodeWebp(pixels, quality) };
}

/** The canvas's 2D context. Throws (the runner reports `internal`) rather than encode without it. */
function context2d(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D context");
  return context;
}

/** A copy of the canvas drawn over a solid colour. */
function onBackground(canvas: OffscreenCanvas, colour: string): OffscreenCanvas {
  const flat = new OffscreenCanvas(canvas.width, canvas.height);
  const context = context2d(flat);
  context.fillStyle = colour;
  context.fillRect(0, 0, flat.width, flat.height);
  context.drawImage(canvas, 0, 0);
  return flat;
}
