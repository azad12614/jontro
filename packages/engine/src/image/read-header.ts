// Reads whether an image is animated without decoding its pixels (D-076, D-037).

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
