// Image encoding through the browser's canvas encoder. Browsers silently fall back to PNG for a type
// they cannot encode (Safari for WebP, every tested browser for AVIF), so the result's type is
// always checked (ROADMAP.md, "Always check blob.type").

export type OutputImageType = "image/jpeg" | "image/png" | "image/webp";

/** The part of OffscreenCanvas the encoder uses. A real OffscreenCanvas fits it, and tests use a fake. */
export interface Encodable {
  convertToBlob(options: { type: string; quality?: number }): Promise<Blob>;
}

interface UnsupportedOutputTypeError {
  readonly kind: "unsupported-output-type";
}

export type EncodeResult =
  | { readonly ok: true; readonly bytes: Uint8Array<ArrayBuffer> }
  | { readonly ok: false; readonly error: UnsupportedOutputTypeError };

/**
 * Encodes the canvas as `type`. Fails, never falls back, when the browser returns another type.
 * The canvas must have a rendering context: Chromium throws on one that was never drawn to.
 */
export async function encodeImage(
  canvas: Encodable,
  type: OutputImageType,
  quality?: number,
): Promise<EncodeResult> {
  const blob = await canvas.convertToBlob(quality === undefined ? { type } : { type, quality });
  if (blob.type !== type) return { ok: false, error: { kind: "unsupported-output-type" } };
  return { ok: true, bytes: new Uint8Array(await blob.arrayBuffer()) };
}
