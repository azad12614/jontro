import { PDFName, PDFNumber, type PDFRawStream } from "@cantoo/pdf-lib";

import { encodeImage } from "../image/encode";
import { unzlibSync } from "fflate";

/** An image re-encoded by the browser: its bytes and its new pixel size. */
export interface Reencoded {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly width: number;
  readonly height: number;
}

export type Reencode = (
  bytes: Uint8Array<ArrayBuffer>,
  maxSide: number,
  quality: number,
  grayscale?: boolean,
) => Promise<Reencoded | undefined>;

export type ReencodeFlate = (
  image: PDFRawStream,
  maxSide: number,
  quality: number,
  grayscale?: boolean,
) => Promise<Reencoded | undefined>;

export type ReencodeJpx = (
  data: Uint8Array,
  width: number,
  height: number,
  maxSide: number,
  quality: number,
  grayscale?: boolean,
) => Promise<Reencoded | undefined>;

/**
 * Converts a canvas to gray in place with own pixel code. The filters tool uses the same approach
 * (D-092) because Safari has no `ctx.filter`.
 */
export function toGrayscale(canvas: OffscreenCanvas): void {
  const context = canvas.getContext("2d");
  if (context === null) return;
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = Math.round(
      0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0),
    );
    data[i] = gray;
    data[i + 1] = gray;
    data[i + 2] = gray;
  }
  context.putImageData(imageData, 0, 0);
}

/**
 * Decodes an image with the browser, shrinks it so its longer side is at most `maxSide`, and encodes
 * it again as JPEG at `quality` (0 to 1). Undefined when the browser cannot decode it. When
 * `grayscale` is set the pixels are converted to gray before encoding.
 */
export const reencodeImage: Reencode = async (bytes, maxSide, quality, grayscale = false) => {
  let bitmap: ImageBitmap;
  try {
    // A PDF reader ignores a profile inside the image; converting by it would shift the colours.
    bitmap = await createImageBitmap(new Blob([bytes]), { colorSpaceConversion: "none" });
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
  if (grayscale) toGrayscale(canvas);
  const encoded = await encodeImage(canvas, "image/jpeg", quality);
  return encoded.ok ? { bytes: encoded.bytes, width, height } : undefined;
};

/**
 * Re-encodes a FlateDecode image (a PNG export or screenshot stored as raw deflate data) as JPEG.
 * Decompresses with fflate, paints the pixels on a canvas, scales, and encodes like `reencodeImage`.
 * Undefined when it cannot be decoded.
 */
export async function reencodeFlateImage(
  image: PDFRawStream,
  maxSide: number,
  quality: number,
  grayscale = false,
): Promise<Reencoded | undefined> {
  const { dict } = image;
  const width = dict.lookupMaybe(PDFName.of("Width"), PDFNumber)?.asNumber() ?? 0;
  const height = dict.lookupMaybe(PDFName.of("Height"), PDFNumber)?.asNumber() ?? 0;
  if (width === 0 || height === 0) return undefined;

  let decoded: Uint8Array;
  try {
    decoded = unzlibSync(image.contents);
  } catch {
    return undefined;
  }

  const space = dict.lookup(PDFName.of("ColorSpace"));
  let components = 3;
  if (space === PDFName.of("DeviceGray")) components = 1;
  else if (space !== PDFName.of("DeviceRGB")) return undefined;

  const expected = width * height * components;
  if (decoded.length < expected) return undefined;

  const rgba = expandToRgba(decoded, width, height, components);

  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context === null) return undefined;
  const imageData = context.createImageData(width, height);
  imageData.data.set(rgba);
  context.putImageData(imageData, 0, 0);

  const scale = Math.min(1, maxSide / Math.max(width, height));
  const drawWidth = Math.max(1, Math.round(width * scale));
  const drawHeight = Math.max(1, Math.round(height * scale));
  const scaledCanvas = new OffscreenCanvas(drawWidth, drawHeight);
  const scaledContext = scaledCanvas.getContext("2d");
  if (scaledContext === null) return undefined;
  scaledContext.imageSmoothingQuality = "high";
  scaledContext.drawImage(canvas, 0, 0, drawWidth, drawHeight);
  if (grayscale) toGrayscale(scaledCanvas);
  const encoded = await encodeImage(scaledCanvas, "image/jpeg", quality);
  return encoded.ok ? { bytes: encoded.bytes, width: drawWidth, height: drawHeight } : undefined;
}

/**
 * Re-encodes a JPEG 2000 image (decoded by PDF.js as raw RGBA pixels) as JPEG. Scales and encodes
 * like `reencodeImage`. Undefined when it cannot be encoded.
 */
export async function reencodeJpxImage(
  data: Uint8Array,
  width: number,
  height: number,
  maxSide: number,
  quality: number,
  grayscale = false,
): Promise<Reencoded | undefined> {
  if (width === 0 || height === 0) return undefined;

  const rgba = new Uint8Array(width * height * 4);
  if (data.length >= width * height * 4) {
    rgba.set(data.subarray(0, width * height * 4));
  } else if (data.length >= width * height * 3) {
    // RGB without alpha
    for (let i = 0, j = 0; j < width * height * 4; i += 3, j += 4) {
      rgba[j] = data[i] ?? 0;
      rgba[j + 1] = data[i + 1] ?? 0;
      rgba[j + 2] = data[i + 2] ?? 0;
      rgba[j + 3] = 255;
    }
  } else {
    return undefined;
  }

  const canvas = new OffscreenCanvas(width, height);
  const context = canvas.getContext("2d");
  if (context === null) return undefined;
  const imageData = context.createImageData(width, height);
  imageData.data.set(rgba);
  context.putImageData(imageData, 0, 0);

  const scale = Math.min(1, maxSide / Math.max(width, height));
  const drawWidth = Math.max(1, Math.round(width * scale));
  const drawHeight = Math.max(1, Math.round(height * scale));
  const scaledCanvas = new OffscreenCanvas(drawWidth, drawHeight);
  const scaledContext = scaledCanvas.getContext("2d");
  if (scaledContext === null) return undefined;
  scaledContext.imageSmoothingQuality = "high";
  scaledContext.drawImage(canvas, 0, 0, drawWidth, drawHeight);
  if (grayscale) toGrayscale(scaledCanvas);
  const encoded = await encodeImage(scaledCanvas, "image/jpeg", quality);
  return encoded.ok ? { bytes: encoded.bytes, width: drawWidth, height: drawHeight } : undefined;
}

function expandToRgba(
  decoded: Uint8Array,
  width: number,
  height: number,
  components: number,
): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0, j = 0; i < decoded.length; j += 4) {
    if (components === 1) {
      const gray = decoded[i] ?? 0;
      rgba[j] = gray;
      rgba[j + 1] = gray;
      rgba[j + 2] = gray;
      i += 1;
    } else {
      rgba[j] = decoded[i] ?? 0;
      rgba[j + 1] = decoded[i + 1] ?? 0;
      rgba[j + 2] = decoded[i + 2] ?? 0;
      i += 3;
    }
    rgba[j + 3] = 255;
  }
  return rgba;
}
