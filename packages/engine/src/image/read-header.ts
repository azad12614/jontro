// Reads the two header facts image to PDF needs without decoding pixels (D-076).

/** EXIF orientation: 1 is upright; 5 to 8 swap width and height. */
export type Orientation = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

const ORIENTATIONS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
const EXIF_ID = [0x45, 0x78, 0x69, 0x66, 0, 0]; // "Exif\0\0"
const ORIENTATION_TAG = 0x0112;

/**
 * The EXIF orientation of a JPEG. A JPEG with no EXIF, or with EXIF that does not parse, is 1:
 * browsers then show it as stored, so the PDF matches what the user saw.
 */
export function jpegOrientation(bytes: Uint8Array): Orientation {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1];
    const length = view.getUint16(offset + 2);
    if (marker === 0xda) break; // Start of scan: the headers are over.
    if (marker === 0xe1 && EXIF_ID.every((byte, index) => bytes[offset + 4 + index] === byte)) {
      return tiffOrientation(view, offset + 10, offset + 2 + length);
    }
    offset += 2 + length;
  }
  return 1;
}

function tiffOrientation(view: DataView, start: number, segmentEnd: number): Orientation {
  const end = Math.min(segmentEnd, view.byteLength);
  if (start + 8 > end) return 1;
  const order = view.getUint16(start);
  if (order !== 0x4949 && order !== 0x4d4d) return 1;
  const little = order === 0x4949;
  const ifd = start + view.getUint32(start + 4, little);
  if (ifd + 2 > end) return 1;
  const count = view.getUint16(ifd, little);
  for (let index = 0; index < count; index++) {
    const entry = ifd + 2 + index * 12;
    if (entry + 12 > end) return 1;
    if (view.getUint16(entry, little) === ORIENTATION_TAG) {
      const value = view.getUint16(entry + 8, little);
      return ORIENTATIONS.find((known) => known === value) ?? 1;
    }
  }
  return 1;
}

/** True for an animated GIF, PNG (APNG) or WebP: only the first frame goes into the PDF (D-037). */
export function isAnimated(
  type: "png" | "jpeg" | "webp" | "bmp" | "gif",
  bytes: Uint8Array,
): boolean {
  switch (type) {
    case "gif":
      return gifFrames(bytes) > 1;
    case "png":
      return hasPngChunk(bytes, "acTL");
    case "webp":
      // A VP8X header with the animation flag.
      return ascii(bytes, 12, 4) === "VP8X" && ((bytes[20] ?? 0) & 0x02) !== 0;
    case "jpeg":
    case "bmp":
      return false;
  }
}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

/** True when the PNG has the chunk before its image data. */
function hasPngChunk(bytes: Uint8Array, name: string): boolean {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  while (offset + 8 <= bytes.length) {
    const type = ascii(bytes, offset + 4, 4);
    if (type === name) return true;
    if (type === "IDAT") return false;
    offset += 12 + view.getUint32(offset);
  }
  return false;
}

/** Counts image blocks, stopping at 2. */
function gifFrames(bytes: Uint8Array): number {
  const tableSize = (flags: number): number =>
    (flags & 0x80) === 0 ? 0 : 3 * 2 ** ((flags & 7) + 1);
  let offset = 13 + tableSize(bytes[10] ?? 0);
  let frames = 0;
  while (offset < bytes.length && frames < 2) {
    const block = bytes[offset];
    if (block === 0x2c) {
      frames++;
      offset = skipSubBlocks(bytes, offset + 11 + tableSize(bytes[offset + 9] ?? 0));
    } else if (block === 0x21) {
      offset = skipSubBlocks(bytes, offset + 2);
    } else {
      break; // The trailer, or damage.
    }
  }
  return frames;
}

function skipSubBlocks(bytes: Uint8Array, start: number): number {
  let offset = start;
  for (;;) {
    const size = bytes[offset];
    if (size === undefined) return offset;
    offset += 1 + size;
    if (size === 0) return offset;
  }
}
