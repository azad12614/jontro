// Our own ICO writer (M3 step 9, D-111). Each image is stored as a PNG inside the ICO, which every
// browser and Windows since Vista reads. The layout: a 6-byte header, one 16-byte entry per image,
// then the PNG files, all numbers little-endian.

export interface IcoImage {
  /** The side in pixels, 1 to 256. */
  readonly size: number;
  readonly png: Uint8Array;
}

const HEADER = 6;
const ENTRY = 16;

/** One ICO file holding `images`, in the order given. */
export function writeIco(images: readonly IcoImage[]): Uint8Array<ArrayBuffer> {
  const total = images.reduce((sum, { png }) => sum + png.length, HEADER + ENTRY * images.length);
  const bytes = new Uint8Array(total);
  const view = new DataView(bytes.buffer);
  view.setUint16(2, 1, true); // type 1: icon
  view.setUint16(4, images.length, true);
  let offset = HEADER + ENTRY * images.length;
  for (const [index, { size, png }] of images.entries()) {
    const entry = HEADER + ENTRY * index;
    // 256 is written as 0: the field is one byte.
    view.setUint8(entry, size % 256);
    view.setUint8(entry + 1, size % 256);
    view.setUint16(entry + 4, 1, true); // colour planes
    view.setUint16(entry + 6, 32, true); // bits per pixel
    view.setUint32(entry + 8, png.length, true);
    view.setUint32(entry + 12, offset, true);
    bytes.set(png, offset);
    offset += png.length;
  }
  return bytes;
}
