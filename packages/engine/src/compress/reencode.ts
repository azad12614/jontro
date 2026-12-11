import { encodeImage } from "../image/encode";

/** A JPEG re-encoded by the browser: its bytes and its new pixel size. */
interface Reencoded {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
}

export type Reencode = (
  jpeg: Uint8Array<ArrayBuffer>,
  maxSide: number,
  quality: number,
) => Promise<Reencoded | undefined>;

/**
 * Decodes a JPEG with the browser, shrinks it so its longer side is at most `maxSide`, and encodes
 * it again at `quality` (0 to 1). Undefined when the browser cannot decode it.
 */
export const reencodeJpeg: Reencode = async (jpeg, maxSide, quality) => {
  let bitmap: ImageBitmap;
  try {
    // A PDF reader ignores a profile inside the JPEG; converting by it would shift the colours.
    bitmap = await createImageBitmap(new Blob([jpeg]), { colorSpaceConversion: "none" });
  } catch {
    return undefined;
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context === null) {
    bitmap.close();
    return undefined;
  }
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const encoded = await encodeImage(canvas, "image/jpeg", quality);
  return encoded.ok ? { bytes: encoded.bytes, width, height } : undefined;
};
